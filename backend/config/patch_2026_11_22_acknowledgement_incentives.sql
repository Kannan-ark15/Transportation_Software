-- Patch Date: 2026-11-22
-- Purpose: Add vehicle ideal mileage and calculated acknowledgement incentive/pay-cut snapshots.

BEGIN;

ALTER TABLE IF EXISTS vehicles
    ADD COLUMN IF NOT EXISTS ideal_mileage DECIMAL(12,3);

ALTER TABLE IF EXISTS vehicles
    DROP CONSTRAINT IF EXISTS vehicles_ideal_mileage_positive_check;

ALTER TABLE IF EXISTS vehicles
    ADD CONSTRAINT vehicles_ideal_mileage_positive_check
    CHECK (ideal_mileage IS NULL OR ideal_mileage > 0);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS ideal_mileage DECIMAL(12,3);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS mileage_difference DECIMAL(12,3);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS adjustment_type VARCHAR(20);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS incentive_for_driver DECIMAL(12,2);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS salary_after_incentive DECIMAL(12,2);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS paycut DECIMAL(12,2);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS salary_after_paycut DECIMAL(12,2);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS net_adjustment DECIMAL(12,2);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS previous_net_adjustment DECIMAL(12,2);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS incentive_difference DECIMAL(12,2);

ALTER TABLE IF EXISTS acknowledgements
    ADD COLUMN IF NOT EXISTS incentive_average_percentage DECIMAL(12,4);

ALTER TABLE IF EXISTS acknowledgements
    DROP CONSTRAINT IF EXISTS acknowledgements_adjustment_type_check;

ALTER TABLE IF EXISTS acknowledgements
    ADD CONSTRAINT acknowledgements_adjustment_type_check
    CHECK (adjustment_type IS NULL OR adjustment_type IN ('Incentive', 'Pay Cut'));

CREATE INDEX IF NOT EXISTS idx_acknowledgements_net_adjustment
    ON acknowledgements(net_adjustment);

COMMIT;
