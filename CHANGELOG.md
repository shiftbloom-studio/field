# Changelog

All notable changes to this project are listed here.

## Unreleased

### Added
- Admin screens that an app brings itself (`"adapter": "remote"`): the app says over its service binding what to show and does the work, field draws it and passes on the person's Access token. See the README.
- Actions can ask for a date or a file, and can answer with a file, which the page then saves.
- An app with the `remote` adapter can lead its page with a headline and show a timeline: rows that run from one day to another, with the one that needs something marked. Tables can have actions of their own and show only their first rows.

### Changed
- New look on every page. The overview shows each service as a field seen from above, with the last 24 hours as furrows, and lists uptime, response time, numbers and links in one table instead of cards. Red is only used for what is down.
- Status cells show `expired` and `revoked` in the same colours as the list of API tokens.
- Deleting a grow channel also clears its room. This needs the new `GROW_ROOMS` Durable Object binding from `wrangler.jsonc`; without it field refuses to delete channels.

## 1.2.0 - 2026-12-17

### Security
- Same-origin scripts only, with a fresh CSP nonce on every response.

### Added
- Watch alerts when a production Workers Build fails.
- Watch allows higher Workers AI limits while a credit period runs.
- Error tracking and uptime metrics with PostHog.

### Changed
- Relicensed under the MIT License.
- miniflare 5, wrangler 4.175; toolchain and dependencies updated to their latest versions; the build now targets ES2025.
- Workers real-time issues are turned on.

### Fixed
- Workers Builds are queried in batches of 20 scripts.
- A 401 from the Builds API is reported as missing permissions.
- Code quality findings from SonarQube resolved.
