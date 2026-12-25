import { getEnv, handleCorsPreflight, buildCorsHeaders, errorResponse } from './cors.ts';
// Use the same session verification, SQL and authorization as the primary API.
export function forward(group: 'admin' | 'reports') {
  return async function handleRequest(
    req: Request,
    env?: Record<string, string>,
    send: typeof fetch = fetch,
  ) {
    const preflight = handleCorsPreflight(req, env);
    if (preflight) return preflight;
    const { headers, isAllowed } = buildCorsHeaders(req.headers.get('origin'), env);
    if (!isAllowed) return errorResponse('Origin not allowed', 403, headers);
    const base = getEnv('EXPRESS_API_ORIGIN', env);
    if (!base || !/^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(base))
      return errorResponse('API unavailable', 503, headers);
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/functions\/v1\//, '/');
    if (path !== '/' + group && !path.startsWith('/' + group + '/'))
      return errorResponse('Not found', 404, headers);
    const pass = new Headers();
    for (const key of ['authorization', 'content-type', 'accept'])
      if (req.headers.has(key)) pass.set(key, req.headers.get(key)!);
    try {
      const init: RequestInit & { duplex?: string } = {
        method: req.method,
        headers: pass,
        redirect: 'error',
        signal: AbortSignal.timeout(25000),
      };
      if (req.body) {
        init.body = req.body;
        init.duplex = 'half';
      }
      const result = await send(new URL('/api/v1' + path + url.search, base), init);
      const out = new Headers(headers);
      for (const key of ['content-type', 'cache-control', 'content-disposition', 'retry-after'])
        if (result.headers.has(key)) out.set(key, result.headers.get(key)!);
      return new Response(result.body, { status: result.status, headers: out });
    } catch {
      return errorResponse('API unavailable', 502, headers);
    }
  };
}
