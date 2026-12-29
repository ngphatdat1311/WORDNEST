# WordNest v3.4.0 — Production Rollback Plan

**Rollback Decision Thresholds:** Trigger immediate rollback if within 30 minutes of deployment:
- `/api/health` or Worker `/health` fails 2 consecutive checks; OR
- HTTP 5xx rate exceeds `2%` over 5 minutes; OR
- Any authentication, payment checkout/webhook, or Private R2 ACL regression is observed.

---

## Component Rollback Procedures

1. **Vercel Production Web Rollback (< 1 minute):**
   - Vercel Dashboard → `dat-fc7b/wordnest` → **Deployments** → select previous green Production deployment → **⋯ → Instant Rollback** (or `npx vercel rollback`).
2. **Cloudflare Worker Production Rollback (< 1 minute):**
   ```bash
   cd cloudflare/d1-worker
   npx wrangler deployments list
   npx wrangler rollback
   ```
   *(Verified rollback command compatibility on Staging Worker `wordnest-d1-api-staging`.)*
3. **Cloudflare D1 Database Rollback (< 5 minutes):**
   - Additive migrations (`0002`–`0014` except `0005`) are backward-compatible with older Worker code — roll back Worker/Web first without touching D1.
   - Only if data corruption occurred:
     ```bash
     npx wrangler d1 time-travel info wordnest-db -c cloudflare/d1-worker/wrangler.toml --timestamp="<PRE_DEPLOY_UTC>"
     npx wrangler d1 time-travel restore wordnest-db -c cloudflare/d1-worker/wrangler.toml --bookmark="<BOOKMARK>"
     ```
4. **R2 Assets Rollback:** Re-upload verified commit assets via `R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all`.
5. **Environment Variable / Secret Rollback:** Restore previous values from the Owner's encrypted password-manager vault on Vercel Production & `wrangler secret put` in lockstep, then redeploy.
6. **OAuth / Payment Webhook Rollback:** Keep previous Authorized Redirect URI intact in Google Cloud Console during cutover; revert PayOS Webhook URL only if Worker custom domain changed.
7. **Electron Desktop Auto-Update Rollback:** Mark faulty release as pre-release/draft in `ngphatdat1311/WORDNEST-releases` so `electron-updater` stops serving it.
