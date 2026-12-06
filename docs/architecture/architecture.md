# Architecture

This document describes how rmu-api-media is built: its architectural style, components, technology and dependencies. It is intended for developers and architects working on or reviewing the service.

## Overview

rmu-api-media gives the other RMU Engine applications one catalog of images. It has two sources:

- **Base images** are the files of rmu-mfe-assets, the static assets of the frontends. The service reads their manifest (`images/manifest.json`) and does not store them: they are read-only, their id is `base:<path>` and they have no owner.
- **User images** are uploads. The service processes the file, stores it in an S3-compatible object store and keeps its metadata in MongoDB.

The API returns metadata and a relative `url`. It never returns the bytes of an image: the files are served as static files, the base images with the frontend assets and the uploads from the bucket.

## Architectural style

The service follows hexagonal architecture with CQRS, on the template of rmu-api-core. Each feature is a module under `src/modules/<feature>/` with four layers:

- `domain`: aggregates, entities and errors. It imports nothing from the other layers.
- `application`: commands, queries and their handlers under `cqrs/`, and the ports the handlers depend on under `ports/`.
- `infrastructure`: adapters of the ports: the Mongo repository, the S3 storage, the manifest reader and the permission rules.
- `interfaces`: REST controllers with their DTOs under `http/`.

Dependencies point inwards. Ports are interfaces with a `Symbol` token exported next to them, and each module binds the token to its adapter.

`src/modules/shared/` holds what every module uses: the base aggregate and repository, RSQL search, the JWT strategy and guard, the request limit and the error filter.

## Context

![C4 context](../diagrams/c4-context.svg)

Source: [c4-context.puml](../diagrams/c4-context.puml). Players and game masters use the RMU Engine frontends, which call this API through the gateway to list, upload and manage images, and then load the files themselves as static files. rmu-api-strategic asks it to delete the images of a campaign when the campaign is deleted. The service stores the uploads in the object store and their metadata in MongoDB, reads the manifest of rmu-mfe-assets and validates tokens issued by Keycloak.

## Components

![C4 components](../diagrams/c4-component.svg)

Source: [c4-component.puml](../diagrams/c4-component.puml).

| Component | Responsibility |
| --- | --- |
| REST controllers | Expose the operations of the [OpenAPI contract](../apis/provided/rmu-api-media-v1.yaml), receive the multipart forms, validate requests and map results to response DTOs. |
| Authentication | Validates access tokens. |
| Command and query handlers | Run the use cases: list, read, upload, update, delete, delete by scope, and the stats. |
| Image guard | Decides who uploads, changes and deletes an image. |
| Domain model | The user image and the base image, the scope of an image and its errors. |
| Image repository | Loads and saves the metadata of the user images in MongoDB, with a version check. |
| Image storage | Processes an upload with sharp and writes and deletes its object in the bucket. |
| Base image catalog | Reads the manifest of rmu-mfe-assets and keeps it in memory. |

The modules are `images`, `stats` and `shared`.

## Uploads

An upload is a `multipart/form-data` request with the file in the part `file` and its fields (`category`, `altText`, `metadata`, `visibility`, `scope`) as text parts. The service:

1. Rejects a file larger than `RMU_MEDIA_UPLOAD_MAX_BYTES` with `413`, and one whose declared type or content is not PNG, JPEG or WebP with `400`.
2. Rotates the image as its orientation says and scales it down to `RMU_MEDIA_IMAGE_MAX_WIDTH`, or to `RMU_MEDIA_CHRONICLE_MAX_WIDTH` for the category `chronicle`. It never enlarges.
3. Encodes a PNG upload as PNG and any other as JPEG.
4. Stores the object at `<RMU_MEDIA_S3_UPLOADS_PREFIX>/<category>/<id>.<png|jpg>`. That key is also the `url` of the image.
5. Saves the metadata and answers `201` with the image and its `Location`.

The key is fixed when the file is stored. Changing the category of an image later changes only its metadata; a new file sent in a `PATCH` is stored under the current category and the old object is deleted.

## Listing

`GET /v1/images` returns the base images first, sorted by path, then the user images sorted by id. A page is a window of that sequence, so it may hold the last base images and the first user ones, and `totalElements` counts both. The RSQL expression of `q` filters both sources: in memory on the base images and as a MongoDB filter on the user images.

The manifest is kept in memory and read again at most once per `RMU_MEDIA_BASE_MANIFEST_TTL_MS`, with `If-None-Match` so an unchanged manifest is not downloaded again. When it cannot be read, the last good copy stays; with none, the listing holds only the user images. The cache lives in the memory of each process.

## Technology stack

| Technology | Version | Purpose |
| --- | --- | --- |
| Node.js | 24 | Runtime. |
| TypeScript | 6 | Language, as ES modules. |
| NestJS | 12 | Application framework, with its CQRS, Swagger, Terminus and throttler modules. |
| Mongoose | 9 | MongoDB object modelling. |
| AWS SDK for JavaScript (S3 client) | 3 | Object storage. |
| sharp | 0.35 | Image processing. |
| Passport JWT and jwks-rsa | 4 | Access token validation. |
| Joi | 18 | Validation of the environment at start-up. |
| SWC | 1 | Build, without type checking. |
| Vitest | 5 | Unit and end-to-end tests. |
| pnpm | 10 | Package manager. |

## External dependencies

| Dependency | Type | Purpose | Reference |
| --- | --- | --- | --- |
| MongoDB | Database | Stores the metadata of the user images. | [Persistence](persistence.md) |
| S3-compatible object store | Object storage | Stores the files of the user images. | [Persistence](persistence.md) |
| rmu-mfe-assets | Static files | Publishes the manifest of the base images, read over HTTP. | [Configuration](configuration.md) |
| Keycloak | Identity provider | Issues the access tokens the service validates. | [Security](security.md) |

The service calls no other RMU API and uses no message broker: it publishes and consumes no events.

## Consumers of this API

The RMU Engine frontends, and rmu-api-strategic, which deletes the images of a campaign by scope with its service account.

## Related decisions

The project has no architectural decision records of its own under `docs/adr/` yet.
