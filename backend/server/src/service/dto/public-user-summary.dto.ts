import { ApiProperty } from '@nestjs/swagger';

export class PublicUserSummaryDto {
  @ApiProperty({ example: 1, description: 'User identifier' })
  id: number;

  @ApiProperty({ example: 'admin', description: 'User login name' })
  login: string;
}

export class JwtTokenResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'Signed JWT bearer token' })
  id_token: string;
}
