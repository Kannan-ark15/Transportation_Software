BEGIN;

ALTER TABLE IF EXISTS products
    ADD COLUMN IF NOT EXISTS product_sub_type VARCHAR(255);

ALTER TABLE IF EXISTS loading_advance_invoices
    ADD COLUMN IF NOT EXISTS product_sub_type VARCHAR(255);

COMMIT;
