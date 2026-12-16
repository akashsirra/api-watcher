# Security rollout (review first)

> Historical rollout record. The approved-target uptime implementation superseded the temporary maintenance mode in step 4. Do not rerun the SQL, deploy that maintenance stub, or dispatch a live scan merely to verify recurring execution. See [current uptime scope](uptime-mvp.md) and the read-only check below.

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

## Verify recurring execution without triggering scans

Inspect the [Watcher security tests workflow](https://github.com/akashsirra/api-watcher/actions/workflows/security-tests.yml) for successful runs from the `schedule` event on `main`. The schedule is set for minute 17 and 47 each hour (UTC); GitHub can delay scheduled workflows.

```sh
curl -fsS 'https://api.github.com/repos/akashsirra/api-watcher/actions/workflows/security-tests.yml/runs?event=schedule&per_page=10' |
  jq -r '.workflow_runs[] | select(.head_branch == "main") | [.created_at, .conclusion, .html_url] | @tsv'
```

An empty list means no qualifying run is visible. Push and manual runs may update the same health data, so neither a fresh timestamp nor a passing push proves automatic execution. Before marking recurring checks verified, confirm at least two distinct successful scheduled runs and check that the four changelog and two uptime timestamps advance. Use the public GET endpoints listed in the [README](../README.md). Do not expose scanner credentials or change infrastructure during this check.
