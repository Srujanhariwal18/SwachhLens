// Database adapter for Supabase Edge Functions and local testing

export interface QueryResult<T = any> {
  rows: T[];
}

export interface DbClient {
  query<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>>;
  end?(): Promise<void>;
}

let customDbClient: DbClient | null = null;
let cachedClient: DbClient | null = null;

export function setDbClient(client: DbClient | null) {
  customDbClient = client;
}

export function resetDbClient() {
  customDbClient = null;
  cachedClient = null;
}

export async function getDbClient(envOverrides?: Record<string, string>): Promise<DbClient> {
  if (customDbClient) {
    return customDbClient;
  }

  if (cachedClient) {
    return cachedClient;
  }

  const getEnv = (key: string): string | undefined => {
    if (envOverrides && envOverrides[key] !== undefined) return envOverrides[key];
    if (typeof Deno !== 'undefined' && (Deno as any).env) return (Deno as any).env.get(key);
    if (typeof process !== 'undefined' && process.env) return process.env[key];
    return undefined;
  };

  const connectionString =
    getEnv('DATABASE_URL') ||
    getEnv('SUPABASE_DB_URL') ||
    getEnv('POSTGRES_URL');

  if (!connectionString) {
    throw new Error('Database connection string is not configured (missing DATABASE_URL or SUPABASE_DB_URL).');
  }

  // Deno / Supabase Edge Runtime: use postgres.js
  if (typeof Deno !== 'undefined') {
    try {
      const postgresModule = await import('postgres');
      const postgresFn = postgresModule.default || postgresModule;
      const sql = postgresFn(connectionString, {
        max: 5,
        idle_timeout: 10,
        connect_timeout: 5,
        ssl: getEnv('DATABASE_SSL') === 'false' ? false : 'require',
      });

      cachedClient = {
        async query<T = any>(queryString: string, params: any[] = []): Promise<QueryResult<T>> {
          const rows = await sql.unsafe(queryString, params);
          return { rows: Array.from(rows) as T[] };
        },
        async end() {
          await sql.end();
        },
      };
      return cachedClient;
    } catch (err: any) {
      throw new Error('Failed to initialize database connection in Edge Runtime');
    }
  }

  // Node runtime: use pg
  try {
    const pg = await import('pg');
    const Pool = pg.Pool || (pg.default && (pg.default as any).Pool);
    const pool = new Pool({
      connectionString,
      ssl: getEnv('DATABASE_SSL') === 'false' ? false : { rejectUnauthorized: false },
    });

    cachedClient = {
      async query<T = any>(queryString: string, params: any[] = []): Promise<QueryResult<T>> {
        const result = await pool.query(queryString, params);
        return { rows: result.rows as T[] };
      },
      async end() {
        await pool.end();
      },
    };
    return cachedClient;
  } catch (err: any) {
    throw new Error('Failed to initialize database client');
  }
}