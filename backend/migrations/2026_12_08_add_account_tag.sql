-- Adds the optional account tag and high-interest flag used by the
-- First Moves mentor steps (buffer = Cash account tagged "emergency";
-- costly debt = Liability account with high_interest).
-- Safe to run multiple times.

ALTER TABLE account ADD COLUMN IF NOT EXISTS tag VARCHAR(32);
ALTER TABLE account ADD COLUMN IF NOT EXISTS high_interest BOOLEAN NOT NULL DEFAULT FALSE;
