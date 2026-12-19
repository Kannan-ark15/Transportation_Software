BEGIN;

DO $$
BEGIN
    IF to_regclass('public.acknowledgements') IS NOT NULL
        AND to_regclass('public.loading_advances') IS NOT NULL THEN
        UPDATE loading_advances la
        SET driver_name = COALESCE(NULLIF(BTRIM(la.driver_name), ''), NULLIF(BTRIM(a.driver_name), '')),
            driver_id = COALESCE(la.driver_id, a.driver_id),
            driver_loading_advance = CASE
                WHEN la.driver_loading_advance IS NULL OR la.driver_loading_advance = 0
                    THEN COALESCE(a.driver_loading_advance, la.driver_loading_advance, 0)
                ELSE la.driver_loading_advance
            END,
            tds = CASE
                WHEN la.tds IS NULL OR la.tds = 0 THEN COALESCE(a.tds, la.tds, 0)
                ELSE la.tds
            END
        FROM acknowledgements a
        WHERE a.loading_advance_id = la.id
          AND LOWER(BTRIM(COALESCE(la.owner_type, ''))) = 'own';
    END IF;
END;
$$;

COMMIT;
