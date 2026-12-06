# Observability

This document describes the logs, metrics, traces and health checks of rmu-api-media. It is intended for developers and for whoever operates the service.

## Logging

The Nest logger writes plain text lines to standard output, with the time, the level, the component and the message. `LOG_LEVEL` sets the lowest level written (`error`, `warn`, `info`, `debug` or `verbose`). Logs are not structured and carry no correlation identifier.

Two warnings are worth watching: the manifest of the base images could not be read (the service keeps its last copy, or lists no base images when it has none), and an object could not be deleted from the bucket (the image is deleted and its object stays).

## Metrics

Not applicable. The service exposes no metrics endpoint.

## Tracing

Not applicable. The service is not instrumented for distributed tracing.

## Health checks

`GET /v1/health` is public and is never rate limited. It pings MongoDB and checks that the heap and the resident memory of the process stay under 350 MB each, and answers `503` when a check fails. It does not check the object store or the manifest. The image uses it as its `HEALTHCHECK`. There are no separate liveness and readiness endpoints.

`GET /v1/info` needs a token and returns the name, the version and the uptime of the service.

Both are operational endpoints for the platform. They are not part of the OpenAPI contract.

## Dashboards and alerts

Not applicable. No dashboards or alerts are defined for the service.
