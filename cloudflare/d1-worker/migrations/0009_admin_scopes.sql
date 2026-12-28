-- WordNest Migration 0009: Additive Admin RBAC Scopes (`users.admin_scopes`)
-- Safe additive-only migration:
--   - Existing Owner account rows keep `admin_scopes = NULL`, which resolves to `['owner']`
--     for 100% backward compatibility.
--   - Future scoped Admin accounts store a JSON array such as `["support"]`, `["billing_ops"]`, etc.
-- NOTE: Do NOT run on production without founder approval.

ALTER TABLE users ADD COLUMN admin_scopes TEXT;
