-- Patch Date: 2026-11-22
-- Purpose: Preserve the acknowledgement-calculated driver incentive in own vehicle balance settlements.

BEGIN;

ALTER TABLE IF EXISTS own_vehicle_settlement_vouchers
    ADD COLUMN IF NOT EXISTS incentive_for_driver DECIMAL(12,2) NOT NULL DEFAULT 0;

COMMIT;
