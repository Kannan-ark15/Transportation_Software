-- Vehicle Master requirement update
BEGIN;

ALTER TABLE IF EXISTS vehicles
    ADD COLUMN IF NOT EXISTS tax_document_no VARCHAR(100),
    ADD COLUMN IF NOT EXISTS tax_till_date DATE,
    ADD COLUMN IF NOT EXISTS tax_amount DECIMAL(12, 2),
    ADD COLUMN IF NOT EXISTS tax_payment_mode VARCHAR(10);

ALTER TABLE IF EXISTS vehicles
    DROP CONSTRAINT IF EXISTS vehicles_tax_payment_mode_check;

ALTER TABLE IF EXISTS vehicles
    ADD CONSTRAINT vehicles_tax_payment_mode_check
    CHECK (tax_payment_mode IS NULL OR tax_payment_mode IN ('Cash', 'Bank'));

ALTER TABLE IF EXISTS vehicles
    DROP CONSTRAINT IF EXISTS vehicles_required_fields_for_non_market_check;

ALTER TABLE IF EXISTS vehicles
    ADD CONSTRAINT vehicles_required_fields_for_non_market_check
    CHECK (
        LOWER(COALESCE(own_dedicated, '')) = 'market'
        OR LOWER(COALESCE(vehicle_type, '')) = 'market'
        OR (
            vehicle_type IS NOT NULL AND BTRIM(vehicle_type) <> ''
            AND vehicle_sub_type IS NOT NULL AND BTRIM(vehicle_sub_type) <> ''
            AND vehicle_body_type IS NOT NULL AND BTRIM(vehicle_body_type) <> ''
            AND brand_name IS NOT NULL AND BTRIM(brand_name) <> ''
            AND own_dedicated IS NOT NULL AND BTRIM(own_dedicated) <> ''
            AND owner_name IS NOT NULL AND BTRIM(owner_name) <> ''
            AND recommended_km IS NOT NULL
            AND engine_no IS NOT NULL AND BTRIM(engine_no) <> ''
            AND chasis_no IS NOT NULL AND BTRIM(chasis_no) <> ''
            AND pollution_expiry_date IS NOT NULL
            AND permit_till_date IS NOT NULL
            AND fc_till_date IS NOT NULL
            AND (
                LOWER(COALESCE(own_dedicated, '')) = 'dedicated'
                OR insurance_expiry_date IS NOT NULL
            )
        )
    ) NOT VALID;

COMMIT;
