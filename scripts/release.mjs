#!/usr/bin/env node
/**
 * Deploys the commit on GitHub's `main` to production (ADR 0016):
 *
 *   pnpm release all            the API, then the worker and the three apps together
 *   pnpm release backend        API and worker
 *   pnpm release frontends      storefront, dashboard and door app
 *   pnpm release api door       any of api, worker, web, dashboard, door
 *   pnpm release all --skip-gate     the same, on a commit neither the gate nor CI has passed
 *   pnpm release frontends --no-build-cache   the apps built without Vercel's cached modules
 *
 * A push deploys nothing. The Release workflow runs this in GitHub Actions, with the tokens as
 * environment secrets; run from a Mac it is the break-glass path, with the tokens from
 * `.env.deploy`. Either way it deploys the pushed commit, never the files on disk, so uncommitted
 * work and `.env.deploy` cannot ship, and it refuses unless HEAD is that commit and the tree is
 * clean. The API and the worker run the image CI built and tested for that commit, pulled from
 * GHCR by its digest, so nothing is built at release (decision 1145); Vercel builds the apps from
 * the commit, because Next.js bakes each environment's public settings in at build time. The API
 * goes first and has to succeed before anything else starts, because its pre-deploy step runs the
 * migrations, and a frontend newer than the API took the dashboard down on 12 November 2026
 * (doc 20). Everything else then goes at once: the worker and the apps each need the API's
 * schema, and none needs another. On a Mac the tokens come from `scripts/ops.sh`, which hands
 * over only the two this needs. It refuses a commit that neither
 * `pnpm gate` stamped (decision 800) nor CI passed, and once everything is out it asks each
 * released site for a page, so a deploy that boots but serves errors is caught here rather than
 * by a buyer. Tested by `release.test.mjs`; doc 10 and `runbooks/release.md` say when to run it.
 */
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { isStamped } from './gate.mjs';

// The project and environment come from the project token itself, and each service's id from its
// name, so nothing here can point at the wrong environment.
const RAILWAY = {
  endpoint: 'https://backboard.railway.com/graphql/v2',
  services: ['api', 'worker'],
};

/**
 * The API image, one for the HTTP process, the worker and the migrations, which CI's build job
 * publishes for every commit on main, tagged with the commit (`.github/workflows/ci.yml`). It is
 * public, so Railway pulls it, and this script reads it, without credentials.
 */
const IMAGE = {
  registry: 'ghcr.io',
  repository: 'sarojadhikari076/mela-api',
  /** A single image's manifest, or the index buildx may push, in Docker's types or OCI's. */
  accept: [
    'application/vnd.oci.image.index.v1+json',
    'application/vnd.oci.image.manifest.v1+json',
    'application/vnd.docker.distribution.manifest.list.v2+json',
    'application/vnd.docker.distribution.manifest.v2+json',
  ],
};
const DIGEST = /^sha256:[0-9a-f]{64}$/;

const VERCEL = {
  endpoint: 'https://api.vercel.com',
  teamId: 'team_GmFoPKryIEnoXxq4QOvECb28',
  repository: { org: 'sarojadhikari076', repo: 'mela' },
  projects: { web: 'mela-web', dashboard: 'mela-dashboard', door: 'mela-door' },
};

/** The order a release runs in, whatever order the targets were named in. */
export const RELEASE_ORDER = ['api', 'worker', 'web', 'dashboard', 'door'];

const GROUPS = {
  all: RELEASE_ORDER,
  backend: ['api', 'worker'],
  frontends: ['web', 'dashboard', 'door'],
};

/** CI's one status that sums up every job (`.github/workflows/ci.yml`). */
const CI_CHECK = 'CI passed';

const POLL_MS = 10_000;
const TIMEOUT_MS = 30 * 60_000;
const SKIP_GATE = '--skip-gate';
/**
 * Vercel restores the last build's `node_modules`, and pnpm refuses one installed with another
 * hoist pattern (`ERR_PNPM_HOIST_PATTERN_DIFF`), so a change to it fails every app's next build
 * until one runs without the cache (decision 1075). `forceNew=1` is the API's way to ask for that.
 */
const NO_BUILD_CACHE = '--no-build-cache';
const FLAGS = new Set([SKIP_GATE, NO_BUILD_CACHE]);

/**
 * What a released target must answer once it is out. The API and the worker are asked through the
 * dashboard's `/v1` proxy, which is how every browser reaches them, with a call that needs nothing.
 */
const SMOKE = {
  web: 'https://melatickets.com/',
  dashboard: 'https://app.melatickets.com/sign-in',
  door: 'https://door.melatickets.com/',
  api: 'https://app.melatickets.com/v1/auth/get-session',
};
const SMOKE_ATTEMPTS = 6;
const SMOKE_GAP_MS = 10_000;

/** The pages to ask for after releasing `targets`, each once. The worker serves none of its own. */
export function smokeChecksFor(targets) {
  const urls = targets.flatMap((target) => (target === 'worker' ? [] : [SMOKE[target]]));

  return [...new Set(urls)];
}

/** The release targets and whether the gate is skipped, from the command line. */
export function readArguments(argv) {
  return {
    names: argv.filter((argument) => !FLAGS.has(argument)),
    skipGate: argv.includes(SKIP_GATE),
    noBuildCache: argv.includes(NO_BUILD_CACHE),
  };
}

/** The targets to deploy, in release order, each once. Throws on a name it does not know. */
export function planRelease(names) {
  if (names.length === 0) {
    throw new Error(
      `Name what to release: all, backend, frontends, or ${RELEASE_ORDER.join(', ')}`,
    );
  }

  const wanted = new Set();

  for (const name of names) {
    const targets = GROUPS[name] ?? (RELEASE_ORDER.includes(name) ? [name] : undefined);

    if (!targets) {
      throw new Error(`Unknown release target "${name}"`);
    }

    for (const target of targets) {
      wanted.add(target);
    }
  }

  return RELEASE_ORDER.filter((target) => wanted.has(target));
}

/**
 * The targets in the stages they deploy in: the API alone, when it is among them, then the rest
 * together. Each stage starts only once the one before has succeeded.
 */
export function releaseStages(targets) {
  const rest = targets.filter((target) => target !== 'api');

  return [targets.includes('api') ? ['api'] : [], rest].filter((stage) => stage.length > 0);
}

/** Why this checkout cannot be released, or undefined when it can. */
export function whyNotReleasable({ branch, dirty, head, remoteHead }) {
  if (branch !== 'main') {
    return `Releases come from main, and this is ${branch}`;
  }

  if (dirty) {
    return 'The working tree has changes. Commit and push them, or stash them, first';
  }

  if (head !== remoteHead) {
    return 'HEAD is not the commit on GitHub. Push it first (or pull), since a release builds what GitHub has';
  }

  return undefined;
}

/**
 * CI's verdict on a commit from GitHub's check runs for it: `passed` once any run of the summary
 * check succeeded (so a re-run that passed counts), `running` while one is unfinished, `failed`
 * when every run failed, and `missing` when CI never ran on it.
 */
export function ciVerdict(checkRuns) {
  const runs = checkRuns.filter((run) => run.name === CI_CHECK);

  if (runs.some((run) => run.status === 'completed' && run.conclusion === 'success')) {
    return 'passed';
  }

  if (runs.some((run) => run.status !== 'completed')) {
    return 'running';
  }

  return runs.length > 0 ? 'failed' : 'missing';
}

/** Why a commit has not been proven releasable, or undefined when the gate or CI has passed it. */
export function whyNotProven({ sha, stamped, ci }) {
  if (stamped || ci === 'passed') {
    return undefined;
  }

  const short = sha.slice(0, 8);

  if (ci === 'running') {
    return `CI is still running on ${short}. Wait for it to pass`;
  }

  if (ci === 'failed') {
    return `CI failed on ${short}. Fix it, or run pnpm gate here`;
  }

  return `Neither pnpm gate nor CI has passed on ${short}. Push it and let CI run, or run pnpm gate`;
}

/**
 * The image Railway deploys: by digest, not by tag, so what runs is byte for byte what CI tested,
 * and Railway never pulls again something the tag was later pointed at.
 */
export function imageReference(digest) {
  return `${IMAGE.registry}/${IMAGE.repository}@${digest}`;
}

/** Why GHCR's answer for a commit's tag gives no image to deploy, or undefined when it does. */
export function whyNoImage({ sha, status, digest }) {
  const short = sha.slice(0, 8);

  if (status === 404) {
    return `CI hasn't published the API image for ${short}. Wait for CI's build job, or run CI on main again`;
  }

  if (status === 401 || status === 403) {
    return `GHCR showed no ${IMAGE.repository}:${short} to a reader without credentials. The image must be public, since Railway pulls it without any (runbooks/release.md)`;
  }

  if (status !== 200) {
    return `GHCR answered ${String(status)} for ${IMAGE.repository}:${short}`;
  }

  return DIGEST.test(digest ?? '')
    ? undefined
    : `GHCR answered ${IMAGE.repository}:${short} with no digest`;
}

/** The two deploy tokens when the environment has both, as in the Release workflow. */
export function deployTokensFrom(env) {
  const { RAILWAY_TOKEN, VERCEL_TOKEN } = env;

  return RAILWAY_TOKEN && VERCEL_TOKEN ? { RAILWAY_TOKEN, VERCEL_TOKEN } : undefined;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

/** GitHub's check runs for the summary check on `sha`, through `gh`, or none when it can't ask. */
function readCheckRuns(sha) {
  const { org, repo } = VERCEL.repository;

  try {
    const output = execFileSync(
      'gh',
      [
        'api',
        `repos/${org}/${repo}/commits/${sha}/check-runs?check_name=${encodeURIComponent(CI_CHECK)}&per_page=100`,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );

    return JSON.parse(output).check_runs ?? [];
  } catch (error) {
    console.warn(
      `Couldn't read CI's checks from GitHub: ${String(error.message ?? error).split('\n')[0]}`,
    );

    return [];
  }
}

function readTokens() {
  const fromEnvironment = deployTokensFrom(process.env);

  if (fromEnvironment) {
    return fromEnvironment;
  }

  const output = execFileSync(
    'bash',
    ['-c', 'source scripts/ops.sh; ops_tokens .env.deploy RAILWAY_TOKEN VERCEL_TOKEN'],
    { encoding: 'utf8' },
  );
  const tokens = Object.fromEntries(
    output
      .split('\n')
      .filter(Boolean)
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  );

  for (const key of ['RAILWAY_TOKEN', 'VERCEL_TOKEN']) {
    if (!tokens[key]) {
      throw new Error(`${key} is missing from .env.deploy (doc 17)`);
    }
  }

  return tokens;
}

/**
 * The image CI published for `sha`, by digest. Asks GHCR as a reader without credentials, as
 * Railway will, so an image Railway couldn't pull is refused here, before anything deploys.
 */
async function readImage(sha) {
  const { registry, repository, accept } = IMAGE;
  const scope = `repository:${repository}:pull`;
  const { token } = await fetch(
    `https://${registry}/token?scope=${encodeURIComponent(scope)}`,
  ).then((response) => (response.ok ? response.json() : {}));
  const response = await fetch(`https://${registry}/v2/${repository}/manifests/${sha}`, {
    method: 'HEAD',
    headers: { Accept: accept.join(', '), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  const digest = response.headers.get('docker-content-digest');
  const reason = whyNoImage({ sha, status: response.status, digest });

  if (reason) {
    throw new Error(reason);
  }

  return imageReference(digest);
}

async function railway(token, query, variables) {
  const response = await fetch(RAILWAY.endpoint, {
    method: 'POST',
    headers: { 'Project-Access-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const body = await response.json();

  if (body.errors?.length) {
    throw new Error(`Railway: ${body.errors.map((error) => error.message).join('; ')}`);
  }

  return body.data;
}

async function vercel(token, path, init = {}) {
  const url = new URL(path, VERCEL.endpoint);

  url.searchParams.set('teamId', VERCEL.teamId);

  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(`Vercel: ${body.error?.message ?? response.status}`);
  }

  return body;
}

/** Polls until `read` returns a state in `done`, and returns it. */
async function waitFor(label, read, done) {
  const started = Date.now();
  let last;

  while (Date.now() - started < TIMEOUT_MS) {
    const state = await read();

    if (state !== last) {
      console.log(`${label}: ${state}`);
      last = state;
    }

    if (done.includes(state)) {
      return state;
    }

    await sleep(POLL_MS);
  }

  throw new Error(`${label}: still ${last} after ${String(TIMEOUT_MS / 60_000)} minutes`);
}

/** The environment the project token is for, and its services' ids by name. */
async function railwayTargets(token) {
  const { projectToken } = await railway(token, '{ projectToken { projectId environmentId } }');
  const { project } = await railway(
    token,
    'query ($id: String!) { project(id: $id) { services { edges { node { id name } } } } }',
    { id: projectToken.projectId },
  );

  return {
    environmentId: projectToken.environmentId,
    serviceIds: new Map(project.services.edges.map(({ node }) => [node.name, node.id])),
  };
}

/**
 * Points the service at the image, then deploys it. Each service keeps its own start command, and
 * the API its pre-deploy migrations, in its Railway settings, so one image serves both.
 */
async function releaseService(token, { environmentId, serviceIds }, target, image) {
  const serviceId = serviceIds.get(target);

  if (!serviceId) {
    throw new Error(`Railway has no service called ${target}`);
  }

  await railway(
    token,
    'mutation ($serviceId: String!, $environmentId: String!, $input: ServiceInstanceUpdateInput!) { serviceInstanceUpdate(serviceId: $serviceId, environmentId: $environmentId, input: $input) }',
    { serviceId, environmentId, input: { source: { image } } },
  );

  const { serviceInstanceDeployV2: id } = await railway(
    token,
    'mutation ($serviceId: String!, $environmentId: String!) { serviceInstanceDeployV2(serviceId: $serviceId, environmentId: $environmentId) }',
    { serviceId, environmentId },
  );
  const state = await waitFor(
    `${target} (Railway ${id})`,
    async () =>
      (await railway(token, 'query ($id: String!) { deployment(id: $id) { status } }', { id }))
        .deployment.status,
    ['SUCCESS', 'FAILED', 'CRASHED', 'REMOVED', 'SKIPPED'],
  );

  if (state !== 'SUCCESS') {
    throw new Error(`${target} ended ${state}: pnpm ops railway logs --service ${target}`);
  }
}

async function releaseApp(token, target, sha, noBuildCache) {
  const project = VERCEL.projects[target];
  const path = noBuildCache ? '/v13/deployments?forceNew=1' : '/v13/deployments';
  const { id, inspectorUrl } = await vercel(token, path, {
    method: 'POST',
    body: JSON.stringify({
      name: project,
      project,
      target: 'production',
      gitSource: { type: 'github', ...VERCEL.repository, ref: 'main', sha },
    }),
  });
  const state = await waitFor(
    `${target} (Vercel ${id})`,
    async () => (await vercel(token, `/v13/deployments/${id}`)).readyState,
    ['READY', 'ERROR', 'CANCELED'],
  );

  if (state !== 'READY') {
    throw new Error(`${target} ended ${state}: ${inspectorUrl}`);
  }
}

async function main() {
  process.chdir(fileURLToPath(new URL('..', import.meta.url)));

  const { names, skipGate, noBuildCache } = readArguments(process.argv.slice(2));
  const targets = planRelease(names);

  git('fetch', '--quiet', 'origin', 'main');

  const head = git('rev-parse', 'HEAD');
  const reason = whyNotReleasable({
    branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
    dirty: git('status', '--porcelain') !== '',
    head,
    remoteHead: git('rev-parse', 'origin/main'),
  });

  if (reason) {
    throw new Error(reason);
  }

  const stamped = isStamped(git('rev-parse', '--path-format=absolute', '--git-common-dir'), head);
  const unproven = whyNotProven({
    sha: head,
    stamped,
    ci: stamped ? undefined : ciVerdict(readCheckRuns(head)),
  });

  if (unproven) {
    if (!skipGate) {
      throw new Error(`${unproven}, or add ${SKIP_GATE} to release anyway`);
    }

    console.warn(`${unproven}. Releasing anyway, as asked.`);
  }

  const { RAILWAY_TOKEN, VERCEL_TOKEN } = readTokens();
  const onRailway = targets.some((name) => RAILWAY.services.includes(name));
  // `--skip-gate` can't stand in for this: a commit CI never built has no image to deploy.
  const image = onRailway ? await readImage(head) : undefined;

  console.log(`Releasing ${head.slice(0, 8)} to production: ${targets.join(', ')}`);

  if (image) {
    console.log(`api and worker run ${image}`);
  }

  const railwayProject = onRailway ? await railwayTargets(RAILWAY_TOKEN) : undefined;
  const release = (target) =>
    RAILWAY.services.includes(target)
      ? releaseService(RAILWAY_TOKEN, railwayProject, target, image)
      : releaseApp(VERCEL_TOKEN, target, head, noBuildCache);

  for (const stage of releaseStages(targets)) {
    // Every deployment in a stage runs to its end, so one failure doesn't hide another's.
    const failed = (await Promise.allSettled(stage.map(release))).flatMap((result) =>
      result.status === 'rejected' ? [String(result.reason?.message ?? result.reason)] : [],
    );

    if (failed.length > 0) {
      throw new Error(failed.join('\n'));
    }
  }

  await smokeTest(smokeChecksFor(targets));
  console.log(`Released ${head.slice(0, 8)}: ${targets.join(', ')}`);
}

/** Asks each URL until it answers 200, a few times, since a new deployment takes a moment to serve. */
async function smokeTest(urls) {
  const failures = [];

  for (const url of urls) {
    let status = 0;

    for (let attempt = 1; attempt <= SMOKE_ATTEMPTS && status !== 200; attempt += 1) {
      status = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15_000) })
        .then((response) => response.status)
        .catch(() => 0);

      if (status !== 200 && attempt < SMOKE_ATTEMPTS) {
        await sleep(SMOKE_GAP_MS);
      }
    }

    console.log(`${url}: ${status === 0 ? 'no answer' : String(status)}`);

    if (status !== 200) {
      failures.push(url);
    }
  }

  if (failures.length > 0) {
    throw new Error(
      `Released, but these don't answer 200: ${failures.join(', ')}. runbooks/bad-deployment.md says how to roll back`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
