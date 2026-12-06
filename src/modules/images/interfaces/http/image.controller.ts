import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../shared/infrastructure/security/jwt-auth.guard.js';
import { ApiErrors } from '../../../shared/interfaces/http/api-errors.decorator.js';
import { ApiCreated } from '../../../shared/interfaces/http/created-location.js';
import type { AuthenticatedUser } from '../../../shared/interfaces/http/authenticated-request.js';
import { CurrentUser } from '../../../shared/interfaces/http/current-user.decorator.js';
import { DeleteImageCommand } from '../../application/cqrs/commands/delete-image.command.js';
import { DeleteImagesByScopeCommand } from '../../application/cqrs/commands/delete-images-by-scope.command.js';
import type { DeleteImagesByScopeResult } from '../../application/cqrs/handlers/delete-images-by-scope.handler.js';
import { UpdateImageCommand } from '../../application/cqrs/commands/update-image.command.js';
import { UploadImageCommand } from '../../application/cqrs/commands/upload-image.command.js';
import { GetImageQuery } from '../../application/cqrs/queries/get-image.query.js';
import { ListImagesQuery } from '../../application/cqrs/queries/list-images.query.js';
import type { ImageView } from '../../application/image-view.js';
import { Image } from '../../domain/aggregates/image.js';
import { Page } from '../../../shared/application/pagination/page.js';
import { PagedQueryDto } from '../../../shared/interfaces/http/dto/paged-rsql-query.js';
import { DeletedImagesDto } from './dto/deleted-images.dto.js';
import { ImageDto, ImagePageDto } from './dto/image.dto.js';
import { UpdateImageDto } from './dto/update-image.dto.js';
import type { UploadedImageFile } from './dto/uploaded-image-file.js';
import { UploadImageDto } from './dto/upload-image.dto.js';

/** The id of an image in a path: a uuid, or the URL-encoded id of a base image. */
const IMAGE_ID_PARAM = {
  name: 'id',
  description:
    'Identifier of the image: the uuid of a user image, or `base:<path>` for a base image, URL-encoded (`base%3Aimages%2Fraces%2Fgeneric-elf-01.png`)',
  example: '0b6c2a4e-6f1d-4e8a-9c3e-2f5d7a1b9c00',
};

@UseGuards(JwtAuthGuard)
@Controller('v1/images')
export class ImageController {
  constructor(
    private commandBus: CommandBus,
    private queryBus: QueryBus,
  ) {}

  @Get('')
  @ApiTags('Images')
  @ApiOperation({
    operationId: 'findImages',
    summary: 'Find images',
    description:
      'Returns a page of the base images and the user images in one listing: the base images first, sorted by path, then ' +
      'the user images sorted by id. A page may span both and `totalElements` counts both. `q` filters on the fields of an ' +
      'image, for example `q=category==avatars` or `q=source==user;category==avatars`.',
  })
  @ApiOkResponse({ type: ImagePageDto, description: 'The page of images that match the search' })
  @ApiErrors({ 400: 'Invalid search expression (`invalid-search`), page or size' })
  async find(@Query() dto: PagedQueryDto, @CurrentUser() user: AuthenticatedUser) {
    const userId = user.id;
    const roles = user.roles;
    const query = new ListImagesQuery(dto.q || '', dto.page, dto.size, userId, roles);
    const page = await this.queryBus.execute<ListImagesQuery, Page<ImageView>>(query);
    const mapped = page.content.map(image => ImageDto.fromView(image));
    return new Page<ImageDto>(mapped, page.pagination.page, page.pagination.size, page.pagination.totalElements);
  }

  @Post('')
  @UseInterceptors(FileInterceptor('file'))
  @ApiTags('Images')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadImageDto, description: 'The form with the image file in the part `file` and its fields as text parts' })
  @ApiOperation({
    operationId: 'uploadImage',
    summary: 'Upload an image',
    description:
      'Stores the file sent as `multipart/form-data` as a new user image owned by the caller. The image is rotated as its ' +
      'orientation says, scaled down to the maximum width of its category and stored as PNG (a PNG upload) or JPEG (a ' +
      'JPEG or WebP upload). Needs the role `rmu-user` or `rmu-admin`.',
  })
  @ApiCreated(ImageDto, 'The image as it was stored, with its `url`')
  @ApiErrors({
    400: 'Invalid form, missing file, a file that is not a PNG, JPEG or WebP image, or an invalid scope (`invalid-image-scope`)',
    403: 'The user has neither the role `rmu-user` nor `rmu-admin`',
    413: 'The file is larger than the upload limit (`payload-too-large`)',
  })
  async upload(@Body() dto: UploadImageDto, @UploadedFile() file: UploadedImageFile, @CurrentUser() user: AuthenticatedUser) {
    this.assertImageFile(file, true);
    const command = UploadImageDto.toCommand(dto, file, user.id, user.roles);
    const image = await this.commandBus.execute<UploadImageCommand, Image>(command);
    return ImageDto.fromEntity(image);
  }

  @Get(':id')
  @ApiTags('Images')
  @ApiOperation({
    operationId: 'getImage',
    summary: 'Get an image',
    description:
      'Returns the metadata of a user image or of a base image. The id of a base image is `base:<path>` and goes ' +
      'URL-encoded in the path: `/v1/images/base%3Aimages%2Fraces%2Fgeneric-elf-01.png`.',
  })
  @ApiParam(IMAGE_ID_PARAM)
  @ApiOkResponse({ type: ImageDto, description: 'The image' })
  @ApiErrors({ 404: 'Image not found' })
  async findById(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const image = await this.queryBus.execute<GetImageQuery, ImageView>(new GetImageQuery(id, user.id, user.roles));
    return ImageDto.fromView(image);
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('file'))
  @ApiTags('Images')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    type: UpdateImageDto,
    description: 'The form with the fields to change as text parts and, to replace the file, the new one in the part `file`',
  })
  @ApiOperation({
    operationId: 'updateImage',
    summary: 'Update an image',
    description:
      'Changes the metadata of a user image and, when the form carries a file, replaces its content. Only the fields sent ' +
      'change. Only the owner or an administrator; a base image cannot be changed.',
  })
  @ApiParam(IMAGE_ID_PARAM)
  @ApiOkResponse({ type: ImageDto, description: 'The image after the change' })
  @ApiErrors({
    404: 'Image not found',
    400: 'Invalid form, or a file that is not a PNG, JPEG or WebP image',
    403: 'Neither the owner nor an administrator (`forbidden`), or a base image, which is read-only (`base-image-read-only`)',
    409: 'The image changed since the version sent (`version-conflict`)',
    413: 'The file is larger than the upload limit (`payload-too-large`)',
  })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateImageDto,
    @UploadedFile() file: UploadedImageFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.assertImageFile(file, false);
    const command = UpdateImageDto.toCommand(id, dto, file, user.id, user.roles);
    const image = await this.commandBus.execute<UpdateImageCommand, Image>(command);
    return ImageDto.fromEntity(image);
  }

  // `DELETE /v1/images` and `DELETE /v1/images/:id` are different paths: the id route never takes this one.
  @Delete('')
  @ApiTags('Images')
  @ApiOperation({
    operationId: 'deleteImagesByScope',
    summary: 'Delete the images of a scope',
    description:
      'Deletes the metadata and the stored file of every user image whose scope is the one given, for example the images ' +
      'of a campaign when the campaign is deleted (`scope=strategic-game:<id>`). Only administrators, which includes the ' +
      'service account the other RMU APIs call with.',
  })
  @ApiQuery({
    name: 'scope',
    type: String,
    required: true,
    description: 'The scope whose images are deleted: `strategic-game:<uuid>`',
    example: 'strategic-game:0b7c1f9e-0000-4000-8000-000000000000',
  })
  @ApiOkResponse({ type: DeletedImagesDto, description: 'How many images were deleted (0 when the scope has none)' })
  @ApiErrors({
    400: 'The scope is missing or invalid (`invalid-image-scope`)',
    403: 'Not an administrator (`forbidden`)',
  })
  async deleteByScope(@Query('scope') scope: string | undefined, @CurrentUser() user: AuthenticatedUser): Promise<DeletedImagesDto> {
    const command = new DeleteImagesByScopeCommand(typeof scope === 'string' ? scope : undefined, user.id, user.roles);
    const result = await this.commandBus.execute<DeleteImagesByScopeCommand, DeleteImagesByScopeResult>(command);
    return DeletedImagesDto.of(result.deleted);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiTags('Images')
  @ApiOperation({
    operationId: 'deleteImage',
    summary: 'Delete an image',
    description:
      'Deletes the metadata of a user image and its stored file. Only the owner or an administrator; a base image cannot ' + 'be deleted.',
  })
  @ApiParam(IMAGE_ID_PARAM)
  @ApiNoContentResponse({ description: 'The image was deleted' })
  @ApiErrors({
    404: 'Image not found',
    403: 'Neither the owner nor an administrator (`forbidden`), or a base image, which is read-only (`base-image-read-only`)',
  })
  async delete(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const command = new DeleteImageCommand(id, user.id, user.roles);
    await this.commandBus.execute(command);
  }

  private assertImageFile(file: UploadedImageFile | undefined, required: boolean) {
    if (!file && required) throw new BadRequestException('Image file is required');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) throw new BadRequestException('Unsupported image content type');
  }
}
