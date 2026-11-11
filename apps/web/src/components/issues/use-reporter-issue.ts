'use client';

import { attempt, reporterIssuesControllerFind } from '@mela/api-client';
import { reporterIssueSchema, type ReporterIssue } from '@mela/contracts';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser-api';

export type ReporterIssueState =
  | { kind: 'loading' }
  /** No token in the link, or the server refused it: only the emailed link can open this. */
  | { kind: 'missing' }
  /** No reply, or a 5xx. Says nothing about the link, so the reporter is offered a retry. */
  | { kind: 'unreachable' }
  | { kind: 'ready'; issue: ReporterIssue; token: string };

/**
 * Reads a report with the token in the link's fragment, which the server never sees. Only a
 * refusal means the link is wrong, as on the order page.
 */
export function useReporterIssue(reference: string) {
  const [state, setState] = useState<ReporterIssueState>({ kind: 'loading' });
  const [loads, setLoads] = useState(0);

  useEffect(() => {
    const token = window.location.hash.slice(1);
    let isCurrent = true;

    if (!token) {
      queueMicrotask(() => {
        setState({ kind: 'missing' });
      });
      return;
    }

    void attempt(() =>
      reporterIssuesControllerFind({
        client: browserApi,
        path: { reference },
        headers: { 'x-issue-token': token },
      }),
    ).then((result) => {
      if (!isCurrent) {
        return;
      }

      if (result.ok) {
        setState({ kind: 'ready', issue: reporterIssueSchema.parse(result.data), token });
        return;
      }

      const isRefused = result.status !== null && result.status < 500;

      setState({ kind: isRefused ? 'missing' : 'unreachable' });
    });

    return () => {
      isCurrent = false;
    };
  }, [reference, loads]);

  return {
    state,
    retry: () => {
      setState({ kind: 'loading' });
      setLoads((count) => count + 1);
    },
    replace: (issue: ReporterIssue) => {
      setState((current) => (current.kind === 'ready' ? { ...current, issue } : current));
    },
  };
}
