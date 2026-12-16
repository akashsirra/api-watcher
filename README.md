# API Watcher

A lightweight Android dashboard for developer changelog monitoring and website health.

[Android releases](https://github.com/akashsirra/api-watcher/releases) · [Privacy policy](./PRIVACY.md)

## Android v0.2.0

- Monitor changelog changes from OpenAI, Stripe, GitHub and Twilio.
- View recent change summaries, source links and last successful scan times.
- View sampled uptime, latest response time and check counts for the portfolio and ForgeAI.
- Read cached data offline, with clear stale-data indicators.
- Android 8.0+ (API 26); targets Android 16 (API 36).

The dashboard is read-only. Refresh retrieves recorded readings; it does not launch a server scan. Changelog freshness is not an API uptime guarantee. Website uptime is based on recorded samples, not a continuous SLA.

## Hosted architecture

Supabase Edge Functions and Postgres store change history and uptime samples. GitHub Actions is configured to scan every 30 minutes, subject to GitHub scheduling delays; recurring execution is not yet verified after the recent scheduler migration.

Public read endpoints:

- GET /functions/v1/api-watcher/sources
- GET /functions/v1/api-watcher/changes (up to 100 compact previews)
- GET /functions/v1/public-status?slug=ash-portfolio
- GET /functions/v1/public-status?slug=forgeai-web
- GET /functions/v1/badge?slug=ash-portfolio&metric=uptime

The scanner POST endpoints require a private server-side token. Custom monitor creation is disabled; only explicitly approved public targets are probed, with redirects blocked. Do not put scanner credentials or service-role keys into the Android application.

## Build

The native Kotlin app is in `android/`. Use JDK 17, Gradle 8.13 and Android SDK 36.

```sh
gradle -p android assembleDebug lintDebug bundleRelease
```

GitHub Actions validates Android builds and backend regression tests. Release APKs are signed using the existing repository signing secrets. Check the release checksum before installing.

## Legacy local tools

The root Node.js CLI and local REST service remain available for development:

```sh
npm install
npm start
# In a separate terminal:
npm run check
```

The legacy local service is not intended for public exposure. Keep it on a trusted local network. Telegram alert configuration exists in the legacy code; hosted notifications are not implemented in this release. The separate job-tracker directory is retained.

## Roadmap

- Verify recurring scans.
- Historical response-time charts and incidents.
- Notifications.
- Secure custom monitor management.

## License

The previous README stated MIT; a standalone license file is not yet present.
