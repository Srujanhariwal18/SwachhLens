CREATE TABLE published_report_reviews (
  report_id UUID PRIMARY KEY REFERENCES waste_reports(id) ON DELETE CASCADE,
  review_id UUID NOT NULL DEFAULT gen_random_uuid(),
  decision TEXT NOT NULL CHECK (decision IN ('verified', 'rejected')),
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 1000),
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  image_data BYTEA NOT NULL CHECK (octet_length(image_data) BETWEEN 1 AND 5242880),
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE published_report_reviews ENABLE ROW LEVEL SECURITY;

-- Restore prior results only if the current draft was saved before that review.
INSERT INTO published_report_reviews (report_id, decision, reason, content_type, image_data, reviewed_at)
SELECT photo.report_id, review.new_status, review.reason, photo.content_type, photo.image_data, review.created_at
FROM report_cleanup_photos photo
JOIN LATERAL (
  SELECT h.new_status, h.reason, h.created_at
  FROM report_status_history h
  WHERE h.report_id = photo.report_id AND h.previous_status = 'rejected'
    AND h.new_status IN ('verified', 'rejected')
  ORDER BY h.created_at DESC, h.id DESC
  LIMIT 1
) review ON photo.uploaded_at <= review.created_at
WHERE photo.purpose = 'rejection_review' AND length(trim(review.reason)) BETWEEN 1 AND 1000;
