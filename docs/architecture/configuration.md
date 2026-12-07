# Configuration

This document describes how rmu-api-media is configured and lists every configuration variable it reads. It is intended for developers and for whoever deploys the service.

## Configuration sources

From highest to lowest precedence:

1. Environment variables of the process.
2. The `.env` file in the working directory, when it exists. It is used for local development and is not part of the image.
3. The defaults of the Joi schema in `src/config/env.schema.ts`.

The schema is validated at start-up, and the service does not start when a required variable is missing or has the wrong type.

## Profiles and environments

The service has no profiles. The same image runs in every environment and only its environment variables change. Locally, `.env` is copied from `.env.example`, which points to the infrastructure started from rmu-platform as seen from the host. As a container on that network, `make compose-up` reads `.env.docker`, copied from `.env.docker.example`. In the full stack the variables come from the Compose files of rmu-platform. The image sets `NODE_ENV=production` and `PORT=3011`.

## Secrets

`RMU_MEDIA_S3_SECRET_ACCESS_KEY` is a secret, and `RMU_MEDIA_S3_ACCESS_KEY_ID` goes with it. `RMU_MONGO_MEDIA_URI` is a secret when it carries the database credentials. They reach the process as environment variables set by the deployment and are never committed. The example files hold only placeholders and the values of the local infrastructure.

## Configuration variables

| Name | Description | Type | Required | Default | Secret |
| --- | --- | --- | --- | --- | --- |
| `PORT` | HTTP port. | Integer | No | `3011` | No |
| `LOG_LEVEL` | Lowest log level written: `error`, `warn`, `info`, `debug` or `verbose`. | String | No | `info` | No |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Base address of the OpenTelemetry collector. Empty turns telemetry off. The other `OTEL_*` variables are in [Observability](observability.md#telemetry). | URI | No | - | No |
| `RMU_MONGO_MEDIA_URI` | Connection string of the media database. | URI | Yes | - | Yes |
| `RMU_IAM_URI` | Address of Keycloak as the browser sees it. It only builds the OAuth URLs of the Swagger UI. | URI | No | `http://localhost/sso` | No |
| `RMU_IAM_REALM` | Keycloak realm of those OAuth URLs. | String | No | `rmu` | No |
| `RMU_IAM_JWK_URI` | JWKS endpoint with the keys that sign the access tokens. | URI | Yes | - | No |
| `RMU_IAM_ISSUER_URI` | Issuer an access token must carry. | URI | Yes | - | No |
| `RMU_IAM_AUDIENCE` | Audience an access token must carry. | String | Yes | - | No |
| `RMU_MEDIA_S3_REGION` | Region of the bucket. | String | Yes | - | No |
| `RMU_MEDIA_S3_BUCKET` | Bucket the uploads are stored in. | String | Yes | - | No |
| `RMU_MEDIA_S3_UPLOADS_PREFIX` | Prefix of the keys of the uploads: `<prefix>/<category>/<id>.<ext>`. Letters, digits, `.`, `_`, `-` and `/` between segments. | String | No | `uploads` | No |
| `RMU_MEDIA_S3_ENDPOINT` | Endpoint of an S3-compatible store. Unset for AWS. | URI | No | - | No |
| `RMU_MEDIA_S3_FORCE_PATH_STYLE` | Address the bucket in the path instead of the host name, as most S3-compatible stores need. | Boolean | No | `false` | No |
| `RMU_MEDIA_S3_ACCESS_KEY_ID` | Access key of the store. Without both keys the client uses the default credential chain of the AWS SDK. | String | No | - | Yes |
| `RMU_MEDIA_S3_SECRET_ACCESS_KEY` | Secret key of the store. | String | No | - | Yes |
| `RMU_MEDIA_IMAGE_MAX_WIDTH` | Width, in pixels, an upload is scaled down to. | Integer | No | `2048` | No |
| `RMU_MEDIA_CHRONICLE_MAX_WIDTH` | Width, in pixels, an upload of the category `chronicle` is scaled down to. | Integer | No | `4096` | No |
| `RMU_MEDIA_UPLOAD_MAX_BYTES` | Largest file accepted, in bytes. A larger one is a `413`. | Integer | No | `10485760` | No |
| `RMU_MEDIA_BASE_MANIFEST_URI` | Address of the manifest of the base images, `images/manifest.json` of rmu-mfe-assets. | URI | Yes | - | No |
| `RMU_MEDIA_BASE_MANIFEST_TTL_MS` | How long the manifest is kept before asking for it again, in milliseconds. `0` asks on every request. | Integer | No | `60000` | No |
| `RMU_CORS_ORIGINS` | Origins allowed by CORS, separated by commas. Empty turns CORS off. | String | No | empty | No |
| `RMU_THROTTLE_LIMIT` | Requests allowed per client IP in each window. `0` turns the limit off. | Integer | No | `300` | No |
| `RMU_THROTTLE_TTL_MS` | Length of the request limit window, in milliseconds. | Integer | No | `60000` | No |
| `RMU_TRUST_PROXY` | Express `trust proxy` setting: the proxies whose `X-Forwarded-For` gives the client IP. | String | No | `loopback, linklocal, uniquelocal` | No |
