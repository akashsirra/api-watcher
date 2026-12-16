# Security rollout (review first)

This change protects the scheduled changelog scan with a dedicated secret. Public GET sources and changes endpoints remain available for existing Android clients. Existing data is preserved.

## Deployment sequence
1. Generate a random 32-byte token locally (Termux: `openssl rand -hex 32`). Set the identical value as `WATCHER_SCAN_TOKEN` in Supabase Edge Function secrets and GitHub Actions repository secrets. Never commit it or put it into the Android app.
2. Review and pass the Deno type checks and regression tests. Deploy the staged api-watcher function with `verify_jwt=false`, including security.ts and deno.json. Its own scan authorization rejects missing credentials before scanning. Public read routes intentionally remain public.
3. Check anonymous GET sources/changes and verify that an unauthorized POST returns 401. Trigger the updated GitHub Actions workflow manually and check that all four source timestamps advance. A partial scan is reported as an HTTP failure while preserving successful source checks.
4. For the unfinished uptime subsystem, archive current deployed code securely for rollback, then deploy docs/uptime-maintenance.ts as the entrypoint for monitor-api, uptime-check, public-status and badge. No arbitrary outbound requests should run until a safe design and explicit public sharing controls are ready. This temporarily disables those four routes.
5. Review and apply docs/monitor-security-review.sql as a database migration. Verify anonymous access to monitor data is denied, owners can read their safe metadata, and public changelog endpoints still work.
6. Review scheduled workflow status after merge. GitHub can disable scheduled workflows in inactive public repositories; re-enable the workflow if necessary and verify subsequent automatic runs.

## Known limitations
HTML normalization is heuristic, not a structured feed parser. The first scan after changing normalization may produce change entries. A scan writes the source and change history separately; transactional persistence and deduplication are follow-up work. Uptime monitoring remains a separate unfinished feature; do not market it until it has passed security and end-to-end tests. No new paid services are required by this patch.
