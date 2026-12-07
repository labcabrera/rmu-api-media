# Security

This document describes how rmu-api-media authenticates and authorizes requests and protects secrets and sensitive data. It is intended for developers and security reviewers.

## Overview

The service exposes a REST API to the RMU Engine frontends and to rmu-api-strategic, writes to an object store and reads a public manifest. Every REST operation needs a valid access token except `GET /v1/health`, an operational endpoint outside the contract. Requests pass through `helmet`, a request limit per client IP and, when `RMU_CORS_ORIGINS` is set, CORS for those origins only.

## Inbound authentication

REST requests carry an OAuth 2.0 bearer access token issued by the Keycloak realm of RMU. The service validates its RS256 signature against the JWKS of `RMU_IAM_JWK_URI`, its issuer (`RMU_IAM_ISSUER_URI`), its audience (`RMU_IAM_AUDIENCE`) and its expiry. The keys are cached.

## Authorization

Permissions come from the `groups` claim of the token and from the owner of an image:

| Who | What it allows |
| --- | --- |
| Any signed-in user | List and read every image. |
| `rmu-user` | Upload images, and change and delete the ones it owns. |
| `rmu-admin` | Everything on user images: upload, change and delete any, delete the images of a scope, and read the stats. |
| Service account of another RMU API | The same as an administrator. rmu-api-strategic uses it to delete the images of a campaign. |

Nobody changes or deletes a base image, an administrator included: the answer is `403` `base-image-read-only`.

The checks run in the command and query handlers, through the `ImageGuardPort`. Every image is public today: the visibilities `friends` and `private` exist in the model but are not accepted yet.

The contract declares the scopes `read` and `write`, but the service does not check scopes.

## Uploads

A file is accepted only when its declared type is PNG, JPEG or WebP and sharp recognises its content as one of those formats. A larger file than `RMU_MEDIA_UPLOAD_MAX_BYTES` is rejected while it is received, and a request carries one file at most. Every accepted image is decoded and encoded again before it is stored, so the stored object is never the bytes the client sent. The key of the object is built by the service from the category and the id of the image, never from the name of the uploaded file.

## Outbound credentials

The object store is reached with `RMU_MEDIA_S3_ACCESS_KEY_ID` and `RMU_MEDIA_S3_SECRET_ACCESS_KEY` or, without them, with the default credential chain of the AWS SDK. The manifest of the base images is read without credentials. The connection to MongoDB uses what its connection string carries. The service calls no other API, so it has no service token.

## Secrets management

| Secret | Store | Injection |
| --- | --- | --- |
| `RMU_MEDIA_S3_ACCESS_KEY_ID`, `RMU_MEDIA_S3_SECRET_ACCESS_KEY` | Environment of the deployment | Environment variable at start-up |
| `RMU_MONGO_MEDIA_URI` | Environment of the deployment | Environment variable at start-up |

No rotation procedure is defined.

## Sensitive data

The service stores the Keycloak id of the owner of each user image, and the name of the uploaded file. It stores no email addresses, passwords or payment data. The uploaded images are public: whoever knows the address of a file can load it, without a token. Error responses carry a stable code and a message, never a stack trace.

## API security profile

Frontend-to-backend for the RMU Engine frontends, which sign in with Authorization Code and PKCE, and backend-to-backend for the calls of rmu-api-strategic. No exceptions are recorded.
