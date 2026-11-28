// Shared ward authorization service for Supabase Edge Functions

import type { DbClient } from './db.ts';
import type { AuthenticatedProfile } from './auth.ts';

export async function isActorAuthorizedForWard(
  client: DbClient,
  actor: { id: string; role: string; is_active: boolean },
  wardId: string
): Promise<boolean> {
  if (!actor || !actor.id || !actor.is_active) {
    return false;
  }

  if (actor.role === 'admin') {
    return true;
  }

  if (actor.role === 'supervisor') {
    if (!wardId) return false;
    const checkSql = `
      SELECT 1
      FROM supervisor_ward_assignments
      WHERE supervisor_id = $1 AND ward_id = $2
      LIMIT 1
    `;
    const result = await client.query(checkSql, [actor.id, wardId]);
    return result.rows.length > 0;
  }

  return false;
}
