BEGIN;

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS tarpaulin DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS city_tax DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS maintenance DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS parking_charges DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS expenditure_1 DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS expenditure_2 DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS expenditure_3 DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS clotted_deduction DECIMAL(12, 2) NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF to_regclass('public.acknowledgements') IS NOT NULL
        AND to_regclass('public.loading_advances') IS NOT NULL THEN
        UPDATE acknowledgements a
        SET tarpaulin = COALESCE(la.tarpaulin, 0),
            city_tax = COALESCE(la.city_tax, 0),
            maintenance = COALESCE(la.maintenance, 0)
        FROM loading_advances la
        WHERE la.id = a.loading_advance_id;
    END IF;
END;
$$;

COMMIT;
