import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest as reports } from '../supabase/functions/reports/index.ts';
import { handleRequest as admin } from '../supabase/functions/admin/index.ts';
const env = {
  EXPRESS_API_ORIGIN: 'https://app.example.org',
  FRONTEND_ORIGINS: 'https://site.example.org',
};
for (const [group, handle] of [
  ['admin', admin],
  ['reports', reports],
]) {
  for (const method of ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'])
    test(group + ' forwards ' + method + ' through Express', async () => {
      const path = '/' + group + '/test?page=2';
      const req = new Request('https://edge.example.org/functions/v1' + path, {
        method,
        headers: { Authorization: 'Bearer test', 'x-test-role': 'admin' },
        body: method === 'GET' ? undefined : 'content',
      });
      const res = await handle(req, env, async (url, init) => {
        assert.equal(url.href, env.EXPRESS_API_ORIGIN + '/api/v1' + path);
        assert.equal(init.headers.get('authorization'), 'Bearer test');
        assert.equal(init.headers.get('x-test-role'), null);
        assert.equal(init.method, method);
        if (method !== 'GET') assert.equal(await new Response(init.body).text(), 'content');
        return Response.json({ message: 'Forbidden' }, { status: 403 });
      });
      assert.equal(res.status, 403);
    });
  test(group + ' rejects unapproved frontend', async () =>
    assert.equal(
      (
        await handle(
          new Request('https://edge.example.org/' + group, {
            headers: { Origin: 'https://other.invalid' },
          }),
          env,
        )
      ).status,
      403,
    ),
  );
  test(group + ' missing configuration', async () =>
    assert.equal(
      (
        await handle(new Request('https://edge.example.org/' + group), {
          ...env,
          EXPRESS_API_ORIGIN: '',
        })
      ).status,
      503,
    ),
  );
  test(group + ' fails closed on upstream failure', async () =>
    assert.equal(
      (
        await handle(new Request('https://edge.example.org/' + group), env, async () => {
          throw Error();
        })
      ).status,
      502,
    ),
  );
}
