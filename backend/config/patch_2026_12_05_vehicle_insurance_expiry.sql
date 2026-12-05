-- Patch Date: 2026-12-05
-- Purpose: Add insurance expiry tracking for vehicle validity checks.

BEGIN;

ALTER TABLE IF EXISTS vehicles
    ADD COLUMN IF NOT EXISTS insurance_expiry_date DATE;

COMMIT;
