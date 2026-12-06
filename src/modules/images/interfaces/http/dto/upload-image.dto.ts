import { BadRequestException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { UploadImageCommand } from '../../../application/cqrs/commands/upload-image.command.js';
import { IMAGE_CATEGORIES } from '../../../domain/entities/image-category.js';
import type { ImageCategory } from '../../../domain/entities/image-category.js';
import type { UploadedImageFile } from './uploaded-image-file.js';
import { IMAGE_VISIBILITIES, SUPPORTED_IMAGE_VISIBILITIES, type ImageVisibility } from '../../../domain/entities/image-visibility.js';

@ApiSchema({ description: 'The multipart form of an upload: the image file and its fields, each as a text part.' })
export class UploadImageDto {
  @ApiProperty({ type: 'string', format: 'binary', description: 'The image file: PNG, JPEG or WebP, up to the upload limit' })
  file: unknown;

  @ApiProperty({
    type: String,
    description: 'Category of the image, which is also the folder it is stored under',
    enum: IMAGE_CATEGORIES,
    example: 'generic',
  })
  @IsString()
  @IsIn(IMAGE_CATEGORIES)
  category: ImageCategory;

  @ApiPropertyOptional({ description: 'Alternative text', example: 'Human warrior portrait' })
  @IsString()
  @IsOptional()
  altText?: string;

  @ApiPropertyOptional({
    description: 'Extra data, as the text of a JSON object; its values are stored as text',
    example: '{"source":"manual"}',
  })
  @IsString()
  @IsOptional()
  metadata?: string;

  @ApiPropertyOptional({
    type: String,
    enum: IMAGE_VISIBILITIES,
    default: 'public',
    description: 'Who sees the image. Only `public` is accepted for now: `friends` and `private` are reserved',
  })
  @IsIn(SUPPORTED_IMAGE_VISIBILITIES, { message: 'visibility must be public: friends and private are not supported yet' })
  @IsOptional()
  visibility?: ImageVisibility;

  @ApiPropertyOptional({
    type: String,
    description:
      'What the image belongs to, `<kind>:<id>`; only `strategic-game:<uuid>` for now (the chronicle of a campaign sends ' +
      '`category=chronicle` and `scope=strategic-game:<id>`). Another value is a 400 `invalid-image-scope`; an empty one ' +
      'is ignored. It cannot be changed later',
    example: 'strategic-game:0b7c1f9e-0000-4000-8000-000000000000',
  })
  @IsString()
  @IsOptional()
  scope?: string;

  static toCommand(dto: UploadImageDto, file: UploadedImageFile, userId: string, userRoles: string[]) {
    return new UploadImageCommand(
      dto.category,
      file.buffer,
      file.mimetype,
      file.originalname,
      dto.altText,
      parseMetadata(dto.metadata),
      userId,
      userRoles,
      dto.visibility,
      dto.scope === '' ? undefined : dto.scope,
    );
  }
}

export function parseMetadata(metadata: string | undefined): Record<string, string> | undefined {
  if (!metadata) return undefined;
  try {
    const parsed = JSON.parse(metadata) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(parsed).map(([key, value]) => [key, String(value)]));
  } catch {
    throw new BadRequestException('metadata must be a valid JSON object');
  }
}
