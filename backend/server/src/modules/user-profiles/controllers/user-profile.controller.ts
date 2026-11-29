import { Body, ClassSerializerInterceptor, Controller, Get, Header, Patch, Put, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { LoggingInterceptor } from '../../../client/interceptors/logging.interceptor';
import { ErrorResponseDto } from '../../../common/dto/error-response.dto';
import { AuthGuard, AuthUser, RolesGuard } from '../../../security';
import { UserDTO } from '../../../service/dto/user.dto';
import { ReplaceUserProfileDto, UpdateUserProfileDto, UserProfileResponseDto } from '../dto/user-profile.dto';
import { UserProfileService } from '../services/user-profile.service';

/**
 * Singleton user profile API (D-1, D-3):
 * Exposes strictly GET/PUT/PATCH /api/profile scoped to the authenticated JWT principal.
 * No public collection, arbitrary ID lookup, public create, or public delete endpoints exist.
 */
@Controller('api/profile')
@UseGuards(AuthGuard, RolesGuard)
@UseInterceptors(LoggingInterceptor, ClassSerializerInterceptor)
@ApiBearerAuth()
@ApiTags('profile')
export class UserProfileController {
  constructor(private readonly userProfileService: UserProfileService) {}

  @Get()
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  @ApiOperation({
    operationId: 'profile_get',
    summary: 'Get the authenticated user profile (lazily provisions defaults on first access)',
  })
  @ApiResponse({ status: 200, description: 'Authenticated user profile', type: UserProfileResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  async getProfile(@AuthUser() user: UserDTO): Promise<UserProfileResponseDto> {
    return this.userProfileService.getOrProvision(user);
  }

  @Put()
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  @ApiOperation({
    operationId: 'profile_replace',
    summary: 'Replace writable settings on the authenticated user profile (requires expected version)',
  })
  @ApiResponse({ status: 200, description: 'Profile replaced', type: UserProfileResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error or invalid defaultLifeAreaId', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Profile not yet initialized', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Version conflict or version exhaustion', type: ErrorResponseDto })
  async replaceProfile(@Body() dto: ReplaceUserProfileDto, @AuthUser() user: UserDTO): Promise<UserProfileResponseDto> {
    return this.userProfileService.replace(dto, user);
  }

  @Patch()
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  @ApiOperation({
    operationId: 'profile_update',
    summary: 'Partially update the authenticated user profile (requires expected version)',
  })
  @ApiResponse({ status: 200, description: 'Profile updated', type: UserProfileResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error or invalid defaultLifeAreaId', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Profile not yet initialized', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Version conflict or version exhaustion', type: ErrorResponseDto })
  async updateProfile(@Body() dto: UpdateUserProfileDto, @AuthUser() user: UserDTO): Promise<UserProfileResponseDto> {
    return this.userProfileService.update(dto, user);
  }
}
