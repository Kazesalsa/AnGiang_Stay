-- V7: Allow DRAFT approval_status on homestays so newly created drafts do not enter Admin approval queue (#56)
DO $$
DECLARE
    c RECORD;
BEGIN
    FOR c IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'homestays'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%approval_status%'
    LOOP
        EXECUTE format('ALTER TABLE homestays DROP CONSTRAINT %I', c.conname);
    END LOOP;
END $$;

ALTER TABLE homestays
    ADD CONSTRAINT homestays_approval_status_check
    CHECK (approval_status IN ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED'));
