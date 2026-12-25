// Older hosted databases had this optional view. Keep recorded migration
// checksums intact while allowing empty databases to reach the same schema.
export function migrationSql(file, sql) {
  return file === '027_remove_obsolete_supervisor_archives.sql'
    ? sql.replace(
        'DROP VIEW public.supervisor_wards RESTRICT;',
        'DROP VIEW IF EXISTS public.supervisor_wards RESTRICT;',
      )
    : sql;
}
