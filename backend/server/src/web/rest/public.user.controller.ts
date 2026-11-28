import { ClassSerializerInterceptor, Controller, Get, Logger, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';

import { HeaderUtil } from '../../client/header-util';
import { LoggingInterceptor } from '../../client/interceptors/logging.interceptor';
import { Request } from '../../client/request';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { Page, PageRequest } from '../../domain/base/pagination.entity';
import { AuthGuard } from '../../security';
import { AuthService } from '../../service/auth.service';
import { PublicUserSummaryDto } from '../../service/dto/public-user-summary.dto';

@Controller('api')
@UseInterceptors(LoggingInterceptor, ClassSerializerInterceptor)
@ApiTags('public-user-controller')
export class PublicUserController {
  logger = new Logger('PublicUserController');

  constructor(private readonly authService: AuthService) {}

  @Get('/users')
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Get the list of user summaries (authenticated)' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 0 })
  @ApiQuery({ name: 'size', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'sort', required: false, type: String, example: 'id,ASC' })
  @ApiResponse({
    status: 200,
    description: 'List restricted user summary records',
    type: PublicUserSummaryDto,
    isArray: true,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized', type: ErrorResponseDto })
  async getAllPublicUsers(@Req() req: Request): Promise<PublicUserSummaryDto[]> {
    const pageRequest: PageRequest = new PageRequest(req.query.page, req.query.size, req.query.sort ?? 'id,ASC');
    const [results, count] = await this.authService.getAllUsers({
      skip: +pageRequest.page * pageRequest.size,
      take: +pageRequest.size,
      order: pageRequest.sort.asOrder(),
    });
    HeaderUtil.addPaginationHeaders(req.res, new Page(results, count, pageRequest));
    return results.map(user => ({
      id: user.id!,
      login: user.login,
    }));
  }

  @Get('/authorities')
  @ApiOperation({ summary: 'Get the list of user roles' })
  @ApiResponse({
    status: 200,
    description: 'List all user roles',
    type: 'string',
    isArray: true,
  })
  getAuthorities(@Req() req: any): any {
    const { user } = req;
    if (!user) {
      return [];
    }
    return user.authorities;
  }
}
