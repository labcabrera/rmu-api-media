import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import { Image } from '../../../domain/aggregates/image.js';
import type { ImageView } from '../../../application/image-view.js';
import { BaseImage } from '../../../domain/entities/base-image.js';
import { IMAGE_SOURCES, type ImageSource } from '../../../domain/entities/image-source.js';
import { IMAGE_VISIBILITIES, type ImageVisibility } from '../../../domain/entities/image-visibility.js';
import { PaginationDto } from '../../../../shared/interfaces/http/dto/page.dto.js';

@ApiSchema({ description: 'An image: a base image of the frontend assets, or a user image uploaded to this API.' })
export class ImageDto {
  @ApiProperty({
    description: 'Identifier of the image: a uuid for a user image, `base:<path>` for a base image (URL-encode it in a path)',
    example: 'base:images/races/generic-elf-01.png',
  })
  id: string;

  @ApiProperty({ type: String, enum: IMAGE_SOURCES, description: '`base`: an image of the frontend assets, read-only; `user`: an upload' })
  source: ImageSource;

  @ApiProperty({ type: String, enum: IMAGE_VISIBILITIES, description: 'Who sees the image; every image is public for now' })
  visibility: ImageVisibility;

  @ApiPropertyOptional({
    type: String,
    description: 'What the image belongs to, `strategic-game:<id>`: set at upload, filterable with `q=scope==…`. Base images have none',
    example: 'strategic-game:0b7c1f9e-0000-4000-8000-000000000000',
  })
  scope?: string;

  @ApiProperty({ type: String, description: 'Image category (the folder of a base image)', example: 'avatars' })
  category: string;

  @ApiProperty({
    description:
      'Relative URL of the file: `images/...` for a base image, resolved against the address of the frontend assets, and `uploads/...` for a user image, resolved against the address the uploads are served from',
    example: 'uploads/avatars/0b7c1f9e-0000-4000-8000-000000000000.png',
  })
  url: string;

  @ApiProperty({
    description: 'Key of the stored object, the same as `url` for an upload; the path of a base image',
    example: 'uploads/avatars/0b7c1f9e-0000-4000-8000-000000000000.png',
  })
  storageKey: string;

  @ApiProperty({ description: 'Content type of the stored file', example: 'image/png' })
  contentType: string;

  @ApiProperty({ description: 'Size of the stored file in bytes', example: 482113 })
  sizeBytes: number;

  @ApiPropertyOptional({ description: 'Width of the stored image in pixels', example: 1024 })
  width?: number;

  @ApiPropertyOptional({ description: 'Height of the stored image in pixels', example: 1024 })
  height?: number;

  @ApiPropertyOptional({ description: 'Name of the uploaded file. Base images have none', example: 'portrait.png' })
  originalFilename?: string;

  @ApiPropertyOptional({ description: 'Alternative text. Base images have none', example: 'Human warrior portrait' })
  altText?: string;

  @ApiPropertyOptional({
    description: 'Extra data of the upload, as text values by key. Base images have none',
    type: 'object',
    additionalProperties: { type: 'string' },
    example: { source: 'manual' },
  })
  metadata?: Record<string, string>;

  @ApiProperty({ description: 'Whether the image has been verified: true for a base image; an upload starts as false', example: false })
  verified: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Id of the user that uploaded the image; null for a base image',
    example: '5f0c7c1e-3b0a-4f43-9d55-6a1c2b3d4e5f',
  })
  owner: string | null;

  @ApiProperty({
    description:
      'Version of the image, one more on each change: send it back in the PATCH to detect a concurrent change. 0 for a base image',
    example: 0,
  })
  version: number;

  static fromView(view: ImageView): ImageDto {
    return view instanceof BaseImage ? ImageDto.fromBase(view) : ImageDto.fromEntity(view);
  }

  static fromBase(image: BaseImage): ImageDto {
    const dto = new ImageDto();
    dto.id = image.id;
    dto.source = image.source;
    dto.visibility = image.visibility;
    dto.version = image.version;
    dto.category = image.category;
    dto.url = image.url;
    dto.storageKey = image.path;
    dto.contentType = image.contentType;
    dto.sizeBytes = image.sizeBytes;
    dto.width = image.width ?? undefined;
    dto.height = image.height ?? undefined;
    dto.verified = image.verified;
    dto.owner = image.owner;
    return dto;
  }

  static fromEntity(entity: Image): ImageDto {
    const dto = new ImageDto();
    dto.id = entity.id;
    dto.source = entity.source;
    dto.visibility = entity.visibility;
    dto.scope = entity.scope;
    dto.version = entity.version;
    dto.category = entity.category;
    dto.url = entity.url;
    dto.storageKey = entity.storageKey;
    dto.contentType = entity.contentType;
    dto.sizeBytes = entity.sizeBytes;
    dto.width = entity.width;
    dto.height = entity.height;
    dto.originalFilename = entity.originalFilename;
    dto.altText = entity.altText;
    dto.metadata = entity.metadata;
    dto.verified = entity.verified;
    dto.owner = entity.owner;
    return dto;
  }
}

@ApiSchema({ description: 'A page of images.' })
export class ImagePageDto {
  @ApiProperty({ type: [ImageDto], description: 'Images of the page: base images first, then user images' })
  content: ImageDto[];

  @ApiProperty({ type: PaginationDto, description: 'Position of the page and totals of the search' })
  pagination: PaginationDto;
}
