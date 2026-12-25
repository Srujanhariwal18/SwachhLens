ALTER TABLE waste_categories ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
-- Optional measurements. Existing vehicles and completed reports remain valid.
ALTER TABLE collection_vehicles ADD COLUMN capacity_kg numeric(10,2) CHECK (capacity_kg > 0);
ALTER TABLE collection_records ADD COLUMN weight_collected_kg numeric(10,2) CHECK (weight_collected_kg >= 0);
ALTER TABLE waste_reports ADD COLUMN weight_collected_kg numeric(10,2) CHECK (weight_collected_kg >= 0);

-- Publish only an opaque refresh signal. Never expose private report or GPS rows.
CREATE TABLE public.refresh_signal (id boolean PRIMARY KEY CHECK (id), revision uuid NOT NULL);
INSERT INTO public.refresh_signal VALUES (true,gen_random_uuid());
ALTER TABLE public.refresh_signal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.refresh_signal FROM PUBLIC;
CREATE POLICY read_signal ON public.refresh_signal FOR SELECT USING (true);
DO $$
BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN
   GRANT SELECT ON public.refresh_signal TO anon;
 END IF;
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='authenticated') THEN
   GRANT SELECT ON public.refresh_signal TO authenticated;
 END IF;
 IF EXISTS (SELECT FROM pg_publication WHERE pubname='supabase_realtime' AND NOT puballtables)
 AND NOT EXISTS (SELECT FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='refresh_signal') THEN
   ALTER PUBLICATION supabase_realtime ADD TABLE public.refresh_signal;
 END IF;
END $$;
CREATE FUNCTION public.signal_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE public.refresh_signal SET revision=gen_random_uuid();
 RETURN NULL;
END $$;
DO $$
DECLARE tbl text;
BEGIN
 FOREACH tbl IN ARRAY ARRAY['waste_reports','notifications','bins','collection_vehicles','report_support','worker_attendance','report_cleanup_photos','published_report_reviews'] LOOP
 EXECUTE format('CREATE TRIGGER refresh_clients AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.signal_change()',tbl);
 END LOOP;
END $$;

-- Field assignments live directly on reports. Count legacy collection records
-- once when a report exists in both representations.
CREATE VIEW collection_outcomes WITH (security_invoker=true) AS
 SELECT cr.verification_status, cr.weight_collected_kg FROM collection_records cr
 JOIN collection_assignments ca ON ca.id=cr.assignment_id
 LEFT JOIN waste_reports r ON r.id=ca.report_id
 WHERE r.deleted_at IS NULL AND (r.worker_id IS NULL OR r.status <> 'resolved')
 UNION ALL
 SELECT CASE WHEN status='resolved' THEN 'approved' ELSE 'pending' END, weight_collected_kg
 FROM waste_reports WHERE deleted_at IS NULL AND worker_id IS NOT NULL
 AND (status='resolved' OR (status='in_progress' AND proof_version IS NOT NULL));

CREATE TABLE push_subscriptions (
 endpoint text PRIMARY KEY, profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 keys jsonb NOT NULL
);
CREATE INDEX push_by_profile ON push_subscriptions(profile_id);
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE TABLE delivery_queue (
 notification_id uuid REFERENCES notifications(id) ON DELETE CASCADE,
 channel text CHECK(channel IN ('email','push')), attempts integer DEFAULT 0 NOT NULL,
 available_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(notification_id,channel)
);
ALTER TABLE delivery_queue ENABLE ROW LEVEL SECURITY;
CREATE INDEX delivery_due ON delivery_queue(available_at) WHERE attempts < 5;
CREATE FUNCTION queue_delivery() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO delivery_queue(notification_id,channel) VALUES (NEW.id,'email'),(NEW.id,'push');
 RETURN NEW;
END $$;
CREATE TRIGGER queue_delivery AFTER INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION queue_delivery();

CREATE FUNCTION notify_field_changes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
   IF NEW.reporter_id IS NULL THEN
    INSERT INTO notifications(recipient_id,title,message,type,entity_type,entity_id)
    SELECT id,'New public report',NEW.report_number,'report_update','waste_report',NEW.id FROM profiles WHERE role='admin' AND is_active;
   END IF;
   RETURN NEW;
 END IF;
 IF OLD.status='resolved' AND NEW.status='verified' THEN
   INSERT INTO notifications(recipient_id,title,message,type,entity_type,entity_id)
   SELECT id,'Report reopened',NEW.report_number,'report_update','waste_report',NEW.id FROM profiles WHERE role='admin' AND is_active;
 END IF;
 IF NEW.worker_id IS NOT NULL AND (NEW.worker_id IS DISTINCT FROM OLD.worker_id OR (OLD.proof_version IS NOT NULL AND NEW.proof_version IS NULL AND NEW.status='in_progress')) THEN
   INSERT INTO notifications(recipient_id,title,message,type,entity_type,entity_id)
   VALUES (NEW.worker_id,'Field assignment',NEW.report_number||' needs your attention.','assignment_dispatch','waste_report',NEW.id);
 END IF;
 IF NEW.proof_version IS DISTINCT FROM OLD.proof_version AND NEW.proof_version IS NOT NULL THEN
   INSERT INTO notifications(recipient_id,title,message,type,entity_type,entity_id)
   SELECT id,'Cleanup ready for review',NEW.report_number,'report_update','waste_report',NEW.id FROM profiles WHERE role='admin' AND is_active;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER field_notifications AFTER INSERT OR UPDATE ON waste_reports FOR EACH ROW EXECUTE FUNCTION notify_field_changes();
