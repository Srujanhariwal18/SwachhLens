-- Supervisor roles were retired in 017. No current routes or jobs use these objects.
-- Explicit RESTRICT drops prevent accidental removal of additional dependencies.
SET LOCAL lock_timeout = '5s';
DROP VIEW public.supervisor_wards RESTRICT;
DROP TABLE public.archived_supervisor_ward_assignment_history RESTRICT;
DROP TABLE public.archived_supervisor_ward_assignments RESTRICT;
DROP FUNCTION public.prevent_ward_history_tampering() RESTRICT;
