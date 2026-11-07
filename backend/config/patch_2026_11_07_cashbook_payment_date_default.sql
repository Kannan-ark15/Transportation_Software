-- Patch Date: 2026-11-07
-- Purpose: Generate today's date automatically for cashbook payments.

BEGIN;

UPDATE cashbook_payments
SET payment_date = COALESCE(payment_date, created_at::DATE, CURRENT_DATE)
WHERE payment_date IS NULL;

ALTER TABLE cashbook_payments
    ALTER COLUMN payment_date SET DEFAULT CURRENT_DATE;

COMMIT;
