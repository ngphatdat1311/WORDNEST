-- WordNest Migration 0013: Persist B2B Quote `note` in `waitlist` (PROD-02)
-- Safe additive-only migration:
--   - Adds nullable `note TEXT` column to `waitlist` so B2B quote requests and waitlist notes
--     are persisted alongside `full_name` and `target_track`.
--   - Existing rows keep `note = NULL` for 100% backward compatibility.
-- NOTE: Do NOT run on production without founder approval.

ALTER TABLE waitlist ADD COLUMN note TEXT;
