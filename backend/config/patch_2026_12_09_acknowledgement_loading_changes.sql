BEGIN;

ALTER TABLE IF EXISTS products
    ADD COLUMN IF NOT EXISTS clotted_price DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS acknowledgement_invoices
    ADD COLUMN IF NOT EXISTS clotted_nos DECIMAL(12, 3) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS acknowledgements
    DROP CONSTRAINT IF EXISTS acknowledgements_status_check;

ALTER TABLE IF EXISTS acknowledgement_invoices
    DROP CONSTRAINT IF EXISTS acknowledgement_invoices_status_check;

ALTER TABLE IF EXISTS acknowledgement_invoices
    ADD CONSTRAINT acknowledgement_invoices_status_check
    CHECK (status IN ('Acknowledged', 'Clotted', 'Pending'));

UPDATE acknowledgement_invoices
SET status = 'Clotted'
WHERE status = 'Shortage';

COMMIT;
