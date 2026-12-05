# RMU Engine Media API

[![License](https://img.shields.io/badge/license-GPL3.0-green.svg)](https://www.gnu.org/licenses/gpl-3.0.html)
[![Rolemaster](https://img.shields.io/badge/rolemaster-rmu-green.svg)](http://ironcrown.co.uk/unified-rolemaster/)

<a href="https://www.postman.com/labcabrera/workspace/rmu-engine/collection/5547717-39d04dee-7325-4251-86e5-e1f250cd99f2?action=share&creator=5547717&active-environment=5547717-f0da278a-5cc7-4d6c-8a82-8739ae0d1b0b" target="_blank">
  <img src="https://run.pstmn.io/button.svg" alt="Run in Postman"/>
</a>

REST API for Rolemaster Unified Media services.

This project is part of RMU Online: https://github.com/labcabrera/rmu-platform

> [!WARNING]
> **This application is an independent project developed by fans of Rolemaster Unified. It is not affiliated with, endorsed by, or licensed by Iron Crown Enterprises (ICE), the owners of the Rolemaster intellectual property.**
> **All Rolemaster trademarks, game systems, and materials are the property of Iron Crown Enterprises. This software is provided for personal, non-commercial use only. If you enjoy Rolemaster, please support the official publications and content from ICE.**

## Description

TODO

## Development

This API follows the platform and conventions of [rmu-api-core](https://github.com/labcabrera/rmu-api-core) (workspace
spec 020): Node.js 24 (`nvm use`), pnpm 10 through corepack, native ESM with relative `.js` imports, SWC build, Vitest
and the hexagonal + CQRS layout of core's README (**Project layout**, **HTTP contract**).

```bash
cp .env.example .env   # host ports of the rmu-platform infrastructure (make up-infra)
pnpm install
pnpm start:dev         # http://localhost:3011, Swagger UI on /api-docs, OpenAPI JSON on /api-spec
make check             # lint, typecheck, unit and e2e tests
```

| Command | What it does |
| --- | --- |
| `pnpm build` / `pnpm typecheck` | SWC build to `dist/` / `tsc --noEmit` |
| `pnpm lint` / `pnpm format` | typed ESLint + Prettier / Prettier over `src` and `test` |
| `pnpm test` | unit tests (`test/unit`) |
| `pnpm test:e2e` | one file per resource booting `AppModule` against mongodb-memory-server, with tokens signed against a local JWKS; S3 answers from an in-memory bucket and the base image manifest from a local server (`test/e2e/support`) |
| `pnpm test:cov` | unit and e2e tests with the coverage thresholds of `vitest.config.ts` (what CI runs) |
| `make docker-build` / `make docker-run` | image `labcabrera/rmu-api-media:latest` (`node:24-bookworm-slim`, `node` user, `HEALTHCHECK`); `docker-run` needs `.env.docker` |
| `make create-release` | semantic-release from a clean `develop` into `master` |

The Joi schema in `src/config/env.schema.ts` fails startup on a missing required variable. Besides `PORT` (`3011`),
`LOG_LEVEL` (`info`) and `RMU_MONGO_MEDIA_URI`, the HTTP layer reads `RMU_CORS_ORIGINS` (empty: no CORS, browsers come through the
gateway), `RMU_THROTTLE_LIMIT` / `RMU_THROTTLE_TTL_MS` (`300` per `60000` ms and client IP, `0` turns it off) and
`RMU_TRUST_PROXY` (`loopback, linklocal, uniquelocal`).

Images (spec 057) come from two sources, both in `GET /v1/images` with `source: 'base' | 'user'`:

- **base images**: the files of rmu-mfe-assets, read from its manifest at `RMU_MEDIA_BASE_MANIFEST_URI` (required, for
  example `http://rmu-mfe-assets/images/manifest.json`), cached and revalidated with its ETag at most once per
  `RMU_MEDIA_BASE_MANIFEST_TTL_MS` (`60000`). They are read-only (403 `base-image-read-only`) and their id is
  `base:<path>`.
- **user images**: uploads (PNG, JPEG or WebP, at most `RMU_MEDIA_UPLOAD_MAX_BYTES`, `10485760`: a larger one is a 413
  `payload-too-large`), stored in S3 (`RMU_MEDIA_S3_BUCKET`, `RMU_MEDIA_S3_REGION`, optional `RMU_MEDIA_S3_ENDPOINT`,
  `RMU_MEDIA_S3_FORCE_PATH_STYLE` and credentials) at `<RMU_MEDIA_S3_UPLOADS_PREFIX>/<category>/<id>.<png|jpg>`
  (prefix `uploads`), which is also their `url`. They are scaled down to `RMU_MEDIA_IMAGE_MAX_WIDTH` (`2048`), or to
  `RMU_MEDIA_CHRONICLE_MAX_WIDTH` (`4096`) for category `chronicle`.

User images may carry a `scope` (spec 102), `strategic-game:<uuid>` for now, sent as the multipart field `scope` of the
upload next to `category` (another value is a 400 `invalid-image-scope`). The listing filters on it
(`q=scope==strategic-game:<id>`; base images have none), and `DELETE /v1/images?scope=<scope>`, only for `rmu-admin`,
deletes every user image of the scope, document and object, answering `{ "deleted": n }`. Strategic calls it when a
campaign is deleted.

The listing gives the base images first, sorted by path, then the user images sorted by id; a page may span both and
`totalElements` counts both. The RSQL `q` filters both, also on `source` (`q=source==user;category==avatars`).

`scripts/move-uploads.mjs` moves the uploads stored before spec 057 (under the assets prefix) to the uploads prefix;
see its header for the usage.

Errors answer `{ statusCode, error, code, message, timestamp, path }`. Responses carry the `version` of the entity and a
`PATCH` may send it back: a stale one is a 409 `version-conflict`. `size` goes up to 100.
Open problems found during the migration are listed in `docs/reports/api-template-rollout-findings.md` of the workspace.
