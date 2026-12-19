BEGIN;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
            AND table_name = 'rate_cards'
    ) THEN
        UPDATE rate_cards
        SET tarpaulin = NULL
        WHERE LOWER(COALESCE(vehicle_body_type, '')) NOT IN ('open body', 'open container');

        ALTER TABLE rate_cards DROP CONSTRAINT IF EXISTS rate_cards_tarpaulin_open_container_check;
        ALTER TABLE rate_cards
            ADD CONSTRAINT rate_cards_tarpaulin_open_container_check
            CHECK (LOWER(COALESCE(vehicle_body_type, '')) IN ('open body', 'open container') OR tarpaulin IS NULL);
    END IF;
END;
$$;

COMMIT;
