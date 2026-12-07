# Persistence

This document describes how rmu-api-media stores its data: the metadata of the user images in a database and their files in an object store. It is intended for developers and for whoever administers either of them.

## Database

MongoDB, reached through Mongoose with the connection string of `RMU_MONGO_MEDIA_URI`. Locally it is the `rmu-mongo` container started from rmu-platform. The end-to-end tests use an in-memory server.

## Object store

An S3 bucket, or an S3-compatible store when `RMU_MEDIA_S3_ENDPOINT` is set, reached with the S3 client of the AWS SDK. The service only puts and deletes objects: it never reads them back, and it does not serve them. The files are served as static files from the bucket, by whatever the deployment puts in front of it.

The key of an upload is `<RMU_MEDIA_S3_UPLOADS_PREFIX>/<category>/<id>.<png|jpg>`, for example `uploads/avatars/0b7c1f9e-0000-4000-8000-000000000000.png`. The service deletes only objects under that prefix, so it can never remove a file of rmu-mfe-assets that shares the bucket. An object it cannot delete is logged and left behind: the deletion of the image still succeeds.

## Schema ownership

The service owns the `rmu-media` database and the objects under the uploads prefix. No other application writes them: the other RMU applications get this data through the REST API. The base images belong to rmu-mfe-assets and are not stored by this service.

## Data model

| Collection | Content |
| --- | --- |
| `images` | One document per user image: `category`, `storageKey`, `url`, `contentType`, `sizeBytes`, `width`, `height`, `originalFilename`, `altText`, `metadata`, `verified`, `visibility`, `scope`, `owner`, `version`, `createdAt` and `updatedAt`. |

`storageKey` is unique. `category`, `verified`, `scope` and `owner` are indexed. `scope` says what an image belongs to (`strategic-game:<id>`) and is fixed at upload. `visibility` is `public` for every image today; a document without it is public.

Writes use optimistic concurrency: an update is applied only while the stored `version` is still the one that was loaded, and each write adds one to it. A `PATCH` that changes nothing does not write.

## Migrations

The service runs no migrations at start-up. Mongoose creates the collection and the indexes it declares. Changes to stored documents are scripts applied with `make mongo-migrate` of rmu-platform, which records the ones already run. `scripts/move-uploads.mjs` of this repository moves the uploads of an earlier key layout to the uploads prefix, in the bucket and in the database; its header explains how to run it.

## Data retention

A user image is kept until its owner or an administrator deletes it, or until the images of its scope are deleted together, as rmu-api-strategic does when a campaign is deleted. Deleting an image deletes its document and then its object. There is no scheduled purge.
