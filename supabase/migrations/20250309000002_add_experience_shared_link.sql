-- Add shared_link_token to experiences so venues can share one link for all teachers
ALTER TABLE experiences ADD COLUMN IF NOT EXISTS shared_link_token TEXT UNIQUE;

-- Default trip date for shared-link trips (teachers pick their own date)
-- No changes needed - trip_date is already on the trips table
