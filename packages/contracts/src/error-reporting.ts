/**
 * What an error report may carry off a server: nothing about a person (doc 09).
 *
 * Sentry 11 collects request and response bodies, headers, cookies, query strings, the signed-in
 * user and every frame's local variables unless told not to (its v11 migration guide: leaving this
 * unset "enables broader collection by default"). Left so, a checkout's 500 would send the buyer's
 * name, email and phone, and a failed sign-in its password. Every process that starts Sentry passes
 * this, each spells the type out as `Required<…>` so a category a later Sentry adds fails the build
 * until someone decides it, and `error-reporting.spec.ts` holds every one of them off.
 *
 * Plain data rather than Sentry's own type, so this package needs no Sentry; a function, because
 * Sentry's option takes a mutable array.
 */
export function errorReportDataCollection() {
  return {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    // Lines of Mela's own source around each frame, which say nothing about anyone. Sentry's own 5.
    frameContextLines: 5,
  };
}
