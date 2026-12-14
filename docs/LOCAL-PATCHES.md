# Local patches

This installation carries changes that upstream (hieunc229/mailflare) does not have. The dashboard **Update** button runs `.github/workflows/deploy-update.yml`, which replaces the whole tree with upstream and keeps only `mailflare.config.json`, so every patch below disappears after an update. Re-apply them after each update (cherry-pick the listed commit, resolve conflicts, run the checks, push).

## 1. `MAILFLARE_UNLOCK_ACCOUNTS`: Team-level entitlements without a license

- Commit: see `git log --grep "MAILFLARE_UNLOCK_ACCOUNTS"` (re-apply with `git cherry-pick <sha>`).
- What it does: when the Worker variable `MAILFLARE_UNLOCK_ACCOUNTS` is exactly `true` (case and surrounding spaces ignored), `getLicenseEntitlements` returns Team entitlements (accounts with no seat limit, shared inboxes, forwarding, branding) and `isTeamMailboxSharingEnabled` returns true. Unset or any other value changes nothing.
- Files:
  - `src/lib/licenses/unlock.ts` (new): `isAccountsUnlocked`, `UNLOCKED_ENTITLEMENTS`
  - `src/lib/licenses/service.ts`: early return at the top of `getLicenseEntitlements`
  - `src/lib/mailboxes/access-utils.ts`: early return at the top of `isTeamMailboxSharingEnabled` (reads `process.env`, which Workers fill from vars and secrets under `nodejs_compat`)
  - `env.d.ts`: `MAILFLARE_UNLOCK_ACCOUNTS?: string`
  - `tests/unlock-accounts.test.mjs` (new)
- Setting it: as a Worker secret, not in `wrangler.jsonc` (an update would overwrite that file):
  `npx wrangler secret put MAILFLARE_UNLOCK_ACCOUNTS` and enter `true`, or Cloudflare dashboard → Workers → mailflare → Settings → Variables and Secrets → Add, type Secret, name `MAILFLARE_UNLOCK_ACCOUNTS`, value `true`.
- Check after re-applying: Admin → Accounts lists accounts instead of "A Pro or Team license is required to manage accounts".
- If upstream changes `getLicenseEntitlements` or `isTeamMailboxSharingEnabled`, put the same early return back at the top of each.
- Nothing else reads `license_settings` for entitlements today; if a future upstream adds a new direct read of that table, add the same check there.
