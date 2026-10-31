-- Patch Date: 2026-10-31
-- Purpose: Preserve the actual RCL freight used for every loading-advance invoice.
-- GST bills must use this value instead of assuming RCL = KT + 1.

BEGIN;

ALTER TABLE IF EXISTS loading_advance_invoices
    ADD COLUMN IF NOT EXISTS rcl_freight DECIMAL(10, 2);

-- Preserve the current master RCL rate for historical invoice rows that did not
-- have a per-invoice RCL value. If no matching rate card exists, retain the
-- legacy fallback so old transactions remain calculable.
UPDATE loading_advance_invoices lai
SET rcl_freight = COALESCE((
    SELECT rc.rcl_freight
    FROM loading_advances la
    JOIN products pr
      ON LOWER(TRIM(pr.product_name)) = LOWER(TRIM(la.product_name))
    JOIN places p
      ON p.product_id = pr.id
     AND LOWER(TRIM(p.to_place)) = LOWER(TRIM(lai.to_place))
    JOIN place_rate_cards prc ON prc.place_id = p.id
    JOIN rate_cards rc ON rc.id = prc.rate_card_id
    WHERE la.id = lai.loading_advance_id
      AND rc.vehicle_type IS NOT DISTINCT FROM la.vehicle_type
      AND rc.vehicle_sub_type IS NOT DISTINCT FROM la.vehicle_sub_type
      AND rc.vehicle_body_type IS NOT DISTINCT FROM la.vehicle_body_type
    ORDER BY prc.id
    LIMIT 1
), lai.kt_freight + 1)
WHERE lai.rcl_freight IS NULL;

COMMIT;
