import { migrationSql } from '../../src/config/migrationSql.js';
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { setPool } from '../../src/config/database.js';
export async function setupDb() {
  const db = new PGlite();
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  const path = new URL('../../../database/migrations/', import.meta.url);
  for (const name of readdirSync(path)
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    try {
      await db.exec(
        'BEGIN;' + migrationSql(name, readFileSync(new URL(name, path), 'utf8')) + ';COMMIT;',
      );
    } catch (e) {
      throw Error(name + ' ' + e.message + ' ' + e.detail);
    }
  }
  const client = {
    query: async (sql, args = []) => {
      const result = await db.query(sql, args);
      return { ...result, rowCount: result.affectedRows || result.rows.length };
    },
    release() {},
  };
  setPool({ ...client, connect: async () => client, end: async () => db.close() });
  return db;
}
