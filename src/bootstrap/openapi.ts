import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import type { Request, Response } from 'express';

/** What the API is for and how it behaves, as the first thing a reader of the contract sees (Markdown). */
const DESCRIPTION = `
The Media API serves the images of RMU Engine: the portraits, tokens, maps and illustrations the other applications
show. RMU Engine is an online assistant for the Rolemaster Unified role-playing game: a fan project, not affiliated
with Iron Crown Enterprises.

## What it offers

- **Images**: one listing over two sources. The *base images* are the files published with the frontend assets, read
  from their manifest: they are read-only and their id is \`base:<path>\`. The *user images* are uploads: the file
  goes to an S3-compatible object store and its metadata to the database of this API.
- **Uploads**: a \`multipart/form-data\` request with the file (PNG, JPEG or WebP) and its category. The image is
  rotated as its orientation says, scaled down to a maximum width and stored as PNG (a PNG upload) or JPEG (any
  other).
- **Scopes**: an upload may say what it belongs to (\`strategic-game:<id>\`), so the images of a campaign can be
  listed and deleted together.
- **Stats**: counts of the user images for the administration.

The API returns the metadata of an image and its relative \`url\`. The file itself is served as a static file,
outside this API.

## Access

Every operation needs an access token of the RMU realm of Keycloak. Any signed-in user lists and reads the images. A
user with the role \`rmu-user\` or \`rmu-admin\` uploads. Only the owner of a user image or an administrator
(\`rmu-admin\`) changes or deletes it, and nobody changes a base image. Deleting by scope and the stats are only for
administrators.

## Conventions

- **Search**: the listing takes \`q\`, an RSQL expression (\`==\`, \`!=\`, \`<\`, \`<=\`, \`>\`, \`>=\`, \`=in=\`, \`=out=\`,
  \`=re=\` for a case-insensitive contains; \`;\` is and, \`,\` is or).
- **Paging**: \`page\` and \`size\`, up to 100 items.
- **Errors**: \`{ statusCode, error, code, message, timestamp, path }\`. \`code\` is stable and meant for clients.
- **Concurrent changes**: a user image carries a \`version\`. A \`PATCH\` may send the one it read, and gets 409
  \`version-conflict\` when the image has changed since.
- **Request limit**: requests are limited per client address, and answer 429 with \`Retry-After\` beyond the limit.
- **Upload limit**: a file larger than the configured maximum (10 MB by default) answers 413 \`payload-too-large\`.
`.trim();

/** The tags of the operations, each with the resource it groups. */
const TAGS: Record<string, string> = {
  Images: 'Base images and user images: listing, upload, metadata, replacement and deletion.',
  Stats: 'Counts for the administration.',
};

/** Identifier of the contract: the name of its file under docs/apis/provided. */
export const OPENAPI_ID = 'rmu-api-media-v1';

/**
 * The OpenAPI document of the API, from its controllers and DTOs. The Swagger UI serves it and `pnpm openapi:export`
 * writes it to docs/apis/provided, so both come from here. It takes the Keycloak address as an argument because the
 * export reads the modules without starting them, and has no ConfigService.
 */
export function buildOpenApiDocument(app: INestApplication, iam: { uri: string; realm: string }): OpenAPIObject {
  const oidcUri = `${iam.uri}/realms/${iam.realm}/protocol/openid-connect`;
  const openApiConfig = new DocumentBuilder()
    .setTitle('RMU Media API')
    .setDescription(DESCRIPTION)
    .setOpenAPIVersion('3.1.0')
    // Version of the contract, not of the service: it changes when the published contract does.
    .setVersion('1.0.0')
    .setLicense('GPL-3.0', 'https://www.gnu.org/licenses/gpl-3.0.html')
    .addExtension('x-api-id', OPENAPI_ID, 'info')
    .addExtension('x-audience', 'internal', 'info')
    .addExtension('x-owner-team', 'rmu-engine', 'info')
    .addExtension('x-lifecycle', 'beta', 'info')
    .setExternalDoc('Project documentation', 'https://github.com/labcabrera/rmu-api-media/tree/master/docs')
    .addOAuth2(
      {
        type: 'oauth2',
        flows: {
          authorizationCode: {
            authorizationUrl: `${oidcUri}/auth`,
            tokenUrl: `${oidcUri}/token`,
            scopes: {
              read: 'Read',
              write: 'Write',
            },
          },
        },
      },
      'oauth2',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'access-token',
    )
    .build();
  // Every tag the controllers use, with what its resource is.
  openApiConfig.tags = Object.entries(TAGS).map(([name, description]) => ({ name, description }));
  // The tags are the ones each operation declares, not the name of its controller.
  const document = SwaggerModule.createDocument(app, openApiConfig, { autoTagControllers: false });
  // DocumentBuilder.setContact() always writes an email: the contact has none.
  document.info.contact = { name: 'RMU Engine (Luis Cabrera)', url: 'https://github.com/labcabrera/rmu-api-media/issues' };
  // Every operation needs a token. The health check, which is public, is not part of the contract.
  for (const methods of Object.values(document.paths)) {
    for (const operation of Object.values(methods as Record<string, unknown>)) {
      if (operation && typeof operation === 'object' && 'responses' in operation) {
        (operation as { security?: Record<string, string[]>[] }).security = [{ oauth2: [], 'access-token': [] }];
      }
    }
  }
  moveParameterExamples(document);
  return document;
}

/**
 * The examples of a query DTO belong to the schema of its parameter, as a list (OpenAPI 3.1, where `example` is
 * deprecated in a schema). @nestjs/swagger writes that list on the parameter itself, where only a map is valid, and
 * the `example` of @ApiQuery inside the schema.
 */
function moveParameterExamples(document: OpenAPIObject) {
  type Parameter = { examples?: unknown; schema?: { example?: unknown; examples?: unknown[] } };
  for (const methods of Object.values(document.paths)) {
    for (const operation of Object.values(methods as Record<string, { parameters?: Parameter[] }>)) {
      for (const parameter of operation?.parameters ?? []) {
        if (!parameter.schema) continue;
        if (Array.isArray(parameter.examples)) {
          parameter.schema.examples = parameter.examples;
          delete parameter.examples;
        }
        if (parameter.schema.example !== undefined) {
          parameter.schema.examples = [parameter.schema.example];
          delete parameter.schema.example;
        }
      }
    }
  }
}

export function configureOpenApi(app: INestApplication) {
  const config = app.get(ConfigService);
  const document = buildOpenApiDocument(app, {
    uri: config.get<string>('RMU_IAM_URI')!,
    realm: config.get<string>('RMU_IAM_REALM')!,
  });
  SwaggerModule.setup('api-docs', app, document, {
    swaggerOptions: {
      urls: [
        {
          url: '/api-spec',
          name: 'OpenAPI Specification',
        },
      ],
    },
  });
  app.use('/api-spec', (_req: Request, res: Response) => {
    res.json(document);
  });
}
