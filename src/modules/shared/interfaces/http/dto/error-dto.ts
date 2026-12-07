import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ description: 'An error of the API.' })
export class ErrorDto {
  @ApiProperty({ description: 'HTTP status code', example: 404 })
  statusCode: number;

  @ApiProperty({ description: 'Error class', example: 'NotFoundError' })
  error: string;

  @ApiProperty({
    description:
      'Stable error code for clients: not-found, forbidden, validation, bad-request, conflict, version-conflict, payload-too-large, invalid-search, invalid-image-scope, base-image-read-only...',
    example: 'not-found',
  })
  code: string;

  @ApiProperty({
    description: 'Error message; a list of messages for request validation errors',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'Image 0b6c2a4e-6f1d-4e8a-9c3e-2f5d7a1b9c00 not found',
  })
  message: string | string[];

  @ApiProperty({ description: 'When the error happened, ISO 8601 in UTC', example: '2026-01-01T00:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ description: 'Request path, without the query string', example: '/v1/images/0b6c2a4e-6f1d-4e8a-9c3e-2f5d7a1b9c00' })
  path: string;
}
