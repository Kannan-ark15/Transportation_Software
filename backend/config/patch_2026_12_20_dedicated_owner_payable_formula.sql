-- Persist all Dedicated/Market owner-payable deductions for settlement audit history.

BEGIN;

ALTER TABLE IF EXISTS dedicated_market_settlements
    ADD COLUMN IF NOT EXISTS driver_loading_advance DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS dedicated_market_settlements
    ADD COLUMN IF NOT EXISTS fuel_amount DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS dedicated_market_settlements
    ADD COLUMN IF NOT EXISTS total_deductions DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS dedicated_market_settlement_vouchers
    ADD COLUMN IF NOT EXISTS driver_loading_advance DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS dedicated_market_settlement_vouchers
    ADD COLUMN IF NOT EXISTS fuel_amount DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS dedicated_market_settlement_vouchers
    ADD COLUMN IF NOT EXISTS total_deductions DECIMAL(12, 2) NOT NULL DEFAULT 0;

-- Historic settlements used commission as their only deduction. Preserve that history.
UPDATE dedicated_market_settlements
SET total_deductions = commission_amount
WHERE total_deductions = 0;

UPDATE dedicated_market_settlement_vouchers
SET total_deductions = commission_amount
WHERE total_deductions = 0;

COMMIT;
