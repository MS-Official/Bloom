import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

import { CreateLifeAreaDto } from './create-life-area.dto';

export class UpdateLifeAreaDto extends PartialType(CreateLifeAreaDto) {
  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Expected entity version for optimistic concurrency control' })
  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;
}

export class ReplaceLifeAreaDto extends CreateLifeAreaDto {
  @ApiPropertyOptional({ example: 1, description: 'Optional identifier echoed by CRUDForge PUT payloads; must match path :id if provided' })
  @IsOptional()
  @IsInt()
  @Min(1)
  id?: number;

  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Expected entity version for optimistic concurrency control' })
  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;
}
