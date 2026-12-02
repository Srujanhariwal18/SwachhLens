import test from 'node:test';
import assert from 'node:assert/strict';
import { incidentMatches } from '../src/services/duplicateDetection.js';

test('incident search rejects missing and out-of-range pins', async () => {
  await assert.rejects(incidentMatches({latitude:91,longitude:0}), {statusCode:400});
});

test('incident search returns the nearest three active category matches without an age cutoff', async () => {
  const category_id = '11111111-1111-4111-8111-111111111111';
  const pin = {latitude:0,longitude:0,category_id};
  const search = distances => incidentMatches(pin, async (sql,args) => {
    assert.equal(args[0], null);
    assert.equal(args.at(-1), category_id);
    return {rows:distances.map(id => ({id,latitude:id/111195,longitude:0}))};
  });
  assert.deepEqual((await search([38,11,8,45])).map(x=>x.id),[8,11,38]);
  assert.deepEqual((await search([49,50.2])).map(x=>x.id),[49]);
});
