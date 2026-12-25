import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest as handleCategoriesRequest } from '../supabase/functions/categories/index.ts';
import { setDbClient, resetDbClient } from '../supabase/functions/_shared/db.ts';

const sampleCategoryId = '44444444-4444-4444-4444-444444444444';

const testEnv = {
  NODE_ENV: 'test',
  FRONTEND_ORIGINS: 'https://waste-monitoring.vercel.app,http://localhost:5173',
};

describe('Supabase Edge Functions: reference data (categories)', () => {
  beforeEach(() => {
    resetDbClient();
  });

  afterEach(() => {
    resetDbClient();
  });

  test('GET /categories returns active waste categories', async () => {
    setDbClient({
      query: async (sql) => {
        if (sql.includes('FROM waste_categories') && sql.includes('is_active = TRUE')) {
          return {
            rows: [
              { id: sampleCategoryId, code: 'ORGANIC', name: 'Organic Waste', color_code: '#00FF00', is_active: true },
              { id: '55555555-5555-5555-5555-555555555555', code: 'PLASTIC', name: 'Plastic Waste', color_code: '#FF0000', is_active: true },
            ],
          };
        }
        return { rows: [] };
      },
    });

    const req = new Request('https://edge.example.com/categories', {
      method: 'GET',
    });

    const res = await handleCategoriesRequest(req, testEnv);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.data.length, 2);
    assert.equal(body.data[0].code, 'ORGANIC');
  });
});
