import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { CollectionStatsDto } from './collection-stats.dto.js';

@ApiSchema({ description: 'Counts of the user images, with the bytes they take.' })
export class ImageStatsDto extends CollectionStatsDto {
  @ApiProperty({ description: 'Bytes of all the stored user images together', example: 1048576 })
  sizeBytes: number;
}

@ApiSchema({ description: 'Counts of the API for the administration.' })
export class MediaStatsDto {
  @ApiProperty({ description: 'User images: how many, their bytes and the uploads by month', type: ImageStatsDto })
  images: ImageStatsDto;
}
