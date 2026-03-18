-- Add timezone column to trips table
-- Stores the IANA timezone identifier for the trip location (e.g., 'America/New_York')
ALTER TABLE trips ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'America/New_York';
