import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';

import { LoggingInterceptor } from '../../../client/interceptors/logging.interceptor';
import { ErrorResponseDto } from '../../../common/dto/error-response.dto';
import { PaginatedResponseDto } from '../../../common/dto/pagination.dto';
import { AuthGuard, AuthUser, RolesGuard } from '../../../security';
import { UserDTO } from '../../../service/dto/user.dto';
import { CreateLifeAreaDto } from '../dto/create-life-area.dto';
import { LifeAreaQueryDto } from '../dto/life-area-query.dto';
import { LifeAreaResponseDto, PaginatedLifeAreaResponseDto } from '../dto/life-area-response.dto';
import { ArchiveLifeAreaDto, DeleteLifeAreaQueryDto, ReplaceLifeAreaDto, UpdateLifeAreaDto } from '../dto/update-life-area.dto';
import { LifeAreaService } from '../services/life-area.service';

/**
 * Access policy: Every authenticated user (ROLE_USER or ROLE_ADMIN) may manage ONLY their own
 * LifeArea records. Ownership is derived strictly from the JWT principal (`@AuthUser()`) and
 * enforced atomically in every database query and mutation.
 */
@Controller('api/life-areas')
@UseGuards(AuthGuard, RolesGuard)
@UseInterceptors(LoggingInterceptor, ClassSerializerInterceptor)
@ApiBearerAuth()
@ApiTags('life-areas')
export class LifeAreaController {
  constructor(private readonly lifeAreaService: LifeAreaService) {}

  @Get()
  @ApiOperation({ operationId: 'lifeAreas_findAll', summary: 'List authenticated user life areas (paginated JSON envelope)' })
  @ApiResponse({ status: 200, description: 'Paginated life areas', type: PaginatedLifeAreaResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid query or sort parameter', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  async findAll(@Query() query: LifeAreaQueryDto, @AuthUser() user: UserDTO): Promise<PaginatedResponseDto<LifeAreaResponseDto>> {
    return this.lifeAreaService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ operationId: 'lifeAreas_findOne', summary: 'Get a single owned life area by numeric ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiResponse({ status: 200, description: 'Life area found', type: LifeAreaResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Life area not found', type: ErrorResponseDto })
  async findOne(@Param('id', ParseIntPipe) id: number, @AuthUser() user: UserDTO): Promise<LifeAreaResponseDto> {
    return this.lifeAreaService.findOne(id, user);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ operationId: 'lifeAreas_create', summary: 'Create a new life area owned by the authenticated user' })
  @ApiResponse({ status: 201, description: 'Life area created', type: LifeAreaResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Duplicate active life area name', type: ErrorResponseDto })
  async create(@Body() dto: CreateLifeAreaDto, @AuthUser() user: UserDTO): Promise<LifeAreaResponseDto> {
    return this.lifeAreaService.create(dto, user);
  }

  @Put(':id')
  @ApiOperation({ operationId: 'lifeAreas_replace', summary: 'Replace an owned life area (CRUDForge PUT compatible)' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiResponse({ status: 200, description: 'Life area replaced', type: LifeAreaResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Life area not found', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Duplicate name or version conflict', type: ErrorResponseDto })
  async replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplaceLifeAreaDto,
    @AuthUser() user: UserDTO,
  ): Promise<LifeAreaResponseDto> {
    return this.lifeAreaService.replace(id, dto, user);
  }

  @Patch(':id')
  @ApiOperation({ operationId: 'lifeAreas_update', summary: 'Partially update an owned life area' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiResponse({ status: 200, description: 'Life area updated', type: LifeAreaResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Life area not found', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Duplicate name or version conflict', type: ErrorResponseDto })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLifeAreaDto,
    @AuthUser() user: UserDTO,
  ): Promise<LifeAreaResponseDto> {
    return this.lifeAreaService.update(id, dto, user);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: 'lifeAreas_archive', summary: 'Archive an owned life area without deleting linked records' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiResponse({ status: 200, description: 'Life area archived', type: LifeAreaResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Life area not found', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Version conflict', type: ErrorResponseDto })
  async archive(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ArchiveLifeAreaDto,
    @AuthUser() user: UserDTO,
  ): Promise<LifeAreaResponseDto> {
    return this.lifeAreaService.archive(id, true, dto.version, user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'lifeAreas_delete', summary: 'Soft-delete an owned life area (requires expected version)' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiResponse({ status: 204, description: 'Life area soft-deleted' })
  @ApiResponse({ status: 400, description: 'Validation error', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Life area not found', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Version conflict', type: ErrorResponseDto })
  async remove(@Param('id', ParseIntPipe) id: number, @Query() query: DeleteLifeAreaQueryDto, @AuthUser() user: UserDTO): Promise<void> {
    await this.lifeAreaService.softDelete(id, query.version, user);
  }
}
