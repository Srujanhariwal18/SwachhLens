import { forward } from '../_shared/forward.ts';
export const handleRequest = forward('reports');
if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function')
  Deno.serve((req) => handleRequest(req));
