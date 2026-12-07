# Testing

This document describes how rmu-api-media is tested and how to run its test suites. It is intended for developers working on the service.

## Strategy

Unit tests cover the domain, the handlers, the adapters and the shared module, without infrastructure. End-to-end tests start the whole application against an in-memory MongoDB and call it over HTTP, one file per resource, with real tokens checked against a local JWKS. The S3 client answers from an in-memory bucket, so an upload still goes through the image processing, and the manifest of the base images comes from a local HTTP server.

## Test types

| Type | Scope | Location | Tooling |
| --- | --- | --- | --- |
| Unit | Domain, handlers, adapters and shared module | `test/unit/` | Vitest |
| End-to-end | The whole application over HTTP | `test/e2e/` | Vitest, supertest, mongodb-memory-server |

## Running the tests

| Command | What it runs |
| --- | --- |
| `pnpm test` | Unit tests. |
| `pnpm test:e2e` | End-to-end tests. The first run downloads a `mongod` binary. |
| `pnpm test:cov` | Both suites with coverage. CI runs this. |
| `pnpm check` | Lint, type check and the unit tests. |
| `make check` | `pnpm check` and the end-to-end tests. |
| `make test` | `make test-unit` and `make test-integration`, which run `pnpm test` and `pnpm test:e2e`. |
| `make test-coverage` | `pnpm test:cov`. |
| `pnpm openapi:check` | Fails when the committed OpenAPI contract differs from the one the code generates. |
| `pnpm openapi:lint` | Validates the committed OpenAPI contract with Spectral and the rules of `.spectral.yaml`. |

## Test data

Tests create their own data: the images they upload are generated with sharp. The end-to-end support under `test/e2e/support/` starts the application, signs the tokens, holds the in-memory bucket and serves the manifest. There is no `testdata/` directory.

## Quality criteria

Coverage of both suites together must stay at or above 81 % of lines, 79 % of statements, 82 % of functions and 61 % of branches (`vitest.config.ts`). The build fails on any test failure, on a lint or type error, and on a high or critical advisory in a production dependency.
