import { ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { UpdateImageCommand } from '../../../application/cqrs/commands/update-image.command.js';
import { IMAGE_CATEGORIES } from '../../../domain/entities/image-category.js';
import type { ImageCategory } from '../../../domain/entities/image-category.js';
import { parseMetadata } from './upload-image.dto.js';
import type { UploadedImageFile } from './uploaded-image-file.js';
import { IMAGE_VISIBILITIES, SUPPORTED_IMAGE_VISIBILITIES, type ImageVisibility } from '../../../domain/entities/image-visibility.js';

@ApiSchema({ description: 'The multipart form of a change: the fields to change as text parts, and optionally a new file.' })
export class UpdateImageDto {
  @ApiPropertyOptional({
    type: 'string',
    format: 'binary',
    description: 'A new image file that replaces the stored one: PNG, JPEG or WebP, up to the upload limit',
  })
  file?: unknown;

  @ApiPropertyOptional({
    type: String,
    description: 'New category. The stored file stays where it is unless a new file is sent',
    enum: IMAGE_CATEGORIES,
    example: 'avatars',
  })
  @IsString()
  @IsIn(IMAGE_CATEGORIES)
  @IsOptional()
  category?: ImageCategory;

  @ApiPropertyOptional({ description: 'Alternative text', example: 'Updated portrait' })
  @IsString()
  @IsOptional()
  altText?: string;

  @ApiPropertyOptional({
    description: 'Extra data, as the text of a JSON object, which replaces the stored one; its values are stored as text',
    example: '{"source":"manual"}',
  })
  @IsString()
  @IsOptional()
  metadata?: string;

  @ApiPropertyOptional({
    description: 'Version of the image the client read; when the stored one is different the answer is 409 `version-conflict`',
    example: 3,
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  version?: number;

  @ApiPropertyOptional({
    type: String,
    enum: IMAGE_VISIBILITIES,
    default: 'public',
    description: 'Who sees the image. Only `public` is accepted for now: `friends` and `private` are reserved',
  })
  @IsIn(SUPPORTED_IMAGE_VISIBILITIES, { message: 'visibility must be public: friends and private are not supported yet' })
  @IsOptional()
  visibility?: ImageVisibility;

  static toCommand(id: string, dto: UpdateImageDto, file: UploadedImageFile | undefined, userId: string, userRoles: string[]) {
    return new UpdateImageCommand(
      id,
      dto.category,
      file?.buffer,
      file?.mimetype,
      file?.originalname,
      dto.altText,
      parseMetadata(dto.metadata),
      userId,
      userRoles,
      dto.version,
      dto.visibility,
    );
  }
}
