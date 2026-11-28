ALTER TABLE report_cleanup_photos
  ADD COLUMN purpose TEXT NOT NULL DEFAULT 'cleanup'
    CHECK (purpose IN ('cleanup', 'rejection_review')),
  DROP CONSTRAINT report_cleanup_photos_pkey,
  ADD PRIMARY KEY (report_id, purpose);
