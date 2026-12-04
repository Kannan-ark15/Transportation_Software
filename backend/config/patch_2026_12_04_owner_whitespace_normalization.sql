-- Purpose: Keep owner names and owner types consistent across master and transaction tables.

BEGIN;

CREATE OR REPLACE FUNCTION normalize_owner_whitespace(value TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
    SELECT NULLIF(REGEXP_REPLACE(BTRIM(value), '[[:space:]]+', ' ', 'g'), '');
$$;

CREATE OR REPLACE FUNCTION normalize_owner_type_text(value TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
    SELECT CASE LOWER(normalize_owner_whitespace(value))
        WHEN 'own' THEN 'Own'
        WHEN 'dedicated' THEN 'Dedicated'
        WHEN 'market' THEN 'Market'
        ELSE normalize_owner_whitespace(value)
    END;
$$;

DO $$
BEGIN
    IF to_regclass('public.owners') IS NOT NULL THEN
        UPDATE owners
        SET owner_name = normalize_owner_whitespace(owner_name),
            owner_type = normalize_owner_type_text(owner_type);
    END IF;

    IF to_regclass('public.vehicles') IS NOT NULL THEN
        UPDATE vehicles
        SET owner_name = normalize_owner_whitespace(owner_name),
            own_dedicated = normalize_owner_type_text(own_dedicated);
    END IF;

    IF to_regclass('public.loading_advances') IS NOT NULL THEN
        UPDATE loading_advances
        SET owner_name = normalize_owner_whitespace(owner_name),
            owner_type = normalize_owner_type_text(owner_type);
    END IF;

    IF to_regclass('public.dedicated_market_settlements') IS NOT NULL THEN
        UPDATE dedicated_market_settlements
        SET owner_name = normalize_owner_whitespace(owner_name),
            owner_type = normalize_owner_type_text(owner_type);
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION normalize_owner_master_row_text()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.owner_name := normalize_owner_whitespace(NEW.owner_name);
    NEW.owner_type := normalize_owner_type_text(NEW.owner_type);
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION normalize_vehicle_owner_row_text()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.owner_name := normalize_owner_whitespace(NEW.owner_name);
    NEW.own_dedicated := normalize_owner_type_text(NEW.own_dedicated);
    RETURN NEW;
END;
$$;

DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY['owners', 'loading_advances', 'dedicated_market_settlements']
    LOOP
        IF to_regclass(format('public.%s', table_name)) IS NOT NULL THEN
            EXECUTE format('DROP TRIGGER IF EXISTS normalize_owner_text_on_write ON %I', table_name);
            EXECUTE format(
                'CREATE TRIGGER normalize_owner_text_on_write BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION normalize_owner_master_row_text()',
                table_name
            );
        END IF;
    END LOOP;

    IF to_regclass('public.vehicles') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS normalize_vehicle_owner_text_on_write ON vehicles;
        CREATE TRIGGER normalize_vehicle_owner_text_on_write
            BEFORE INSERT OR UPDATE ON vehicles
            FOR EACH ROW
            EXECUTE FUNCTION normalize_vehicle_owner_row_text();
    END IF;
END;
$$;

COMMIT;
