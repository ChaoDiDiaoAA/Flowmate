import { EvaluationCodexEndpoint } from '@flowmate/contracts';

export const evaluationCodexResponses = EvaluationCodexEndpoint + '/codex/responses';

/** Use a credential-free HTTP proxy from Chromium's route for the official Codex endpoint. */
export function evaluationCodexProxy(route: string): string | undefined {
  const match = /^PROXY ([^\s;]+)$/u.exec(route.split(';', 1)[0]?.trim() ?? '');
  if (!match) return;
  try {
    const url = new URL('http://' + match[1]);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return;
    return url.origin;
  } catch { return; }
}

export function fetchEvaluationCodexThrough(proxy: string, fetcher: typeof fetch = fetch) {
  return (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url !== evaluationCodexResponses) return fetcher(input, init);
    const config: BunFetchRequestInit = { ...init, proxy, redirect: 'error' };
    return fetcher(input, config);
  };
}
