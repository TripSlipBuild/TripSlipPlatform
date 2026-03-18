-- Allow trips without a teacher (e.g., cloned from shared experience links)
ALTER TABLE trips ALTER COLUMN teacher_id DROP NOT NULL;
