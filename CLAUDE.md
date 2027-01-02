# CLAUDE.md

## What this is

field is the shiftbloom studio intranet hub: one Cloudflare Worker (behind Cloudflare Access) that health-checks every shiftbloom app on a 5-minute cron, stores history in D1, opens incidents after two failed checks, and offers per-app admin screens and API-token management. Public repo, MIT. The deployed instance is internal; do not put its hostname or Access details into this repo.

## Stack

TypeScript with erasable syntax only (no enums or namespaces; imports use `.ts` extensions), bundled by Wrangler. Cloudflare Workers, D1, R2, Queues, service bindings, Email Sending, Cron Trigger. Tests use `node:test` plus Miniflare. Node 26 (`.node-version`).

## Layout

- `src/index.ts` router, CSP/nonce handling, cron entry; `src/auth.ts` Cloudflare Access JWT check and roles.
- `src/health.ts` probes, uptime, incidents; `src/watch.ts` account watchers (Workers AI usage, Access changes, Workers Builds).
- `src/adapters/` one file per app (`drop`, `convert`, `grow`, `roots`, `rhizome`, `leaf`) exporting `binds`, `stats()`, `panel()`, `actions`; `index.ts` registers them. `remote` is for apps that bring their own screen over their service binding. `src/tokens.ts` API-token forms.
- `src/config.ts` reads `APPS`/`LINKS` from vars; `src/types.ts` holds `Env` and the `Adapter` type.
- `src/ui.ts`, `land.ts`, `timeline.ts`, `assets.ts`, `bloom.ts`, `brand.ts`, `legal.ts` (imprint/privacy EN+DE), `posthog.ts`.
- `migrations/` D1 schema for field-db; `test/` smoke, roles, remote, watch, alert, posthog tests with a fake-app fixture.

## Commands

```sh
npm install
cp .dev.vars.example .dev.vars
npm run dev          # wrangler dev; Access check is skipped on localhost only
npm run typecheck
npm test             # pretest runs npm run build (wrangler dry-run bundle), then node --test
npm run db:migrate   # applies migrations to field-db (remote)
npm run deploy
```

CI (`.github/workflows/ci.yml`): `npm ci --ignore-scripts`, typecheck, test.

## Deploy

The shiftbloom instance deploys with Workers Builds on push to `main` (no API token on GitHub). `wrangler.jsonc` only contains placeholders (`<your-field-db-id>` etc.); the build command writes real IDs from build variables into a separate config and deploys with `--keep-vars`. Never commit real D1/R2/account IDs, Access AUD, operator details or emails.

## Conventions

- Conventional Commits, squash merge, English, Node 26.
- New admin features are adapters. Destructive actions need a `confirm` text and are written to the audit log automatically. Add a case to `test/smoke.test.ts` for new actions.
- Adapters switch themselves off when their bindings are missing; keep that behaviour.
- The look is field's own: dark hedges, pale meadow, one colour per service (`src/land.ts` draws the overview's picture, `src/brand.ts` holds the shared styles). Bloom Red (`--bloom`, `--red`) marks what is down, failed or destructive, nothing else. On a page that an app leads (`headline` in its panel) amber (`--need`) marks the one thing that needs somebody. Pages get a per-response CSP nonce; all dynamic text goes through `esc()`.
- Update `CHANGELOG.md` and the README config table when adding vars.

## Gotchas

- Health checks prefer service bindings over public URLs (no Access in the way); roots expects `401` as healthy.
- Only the legal pages and `/health` are reachable without a valid Access token.
- API tokens are written straight into other apps' D1 tables in their format; shown once, stored as SHA-256 hashes. Matching migrations must exist in those apps.
- Account watchers and alerts stay inactive without `CF_API_TOKEN`, `ALERT_WEBHOOK` or the email binding.
