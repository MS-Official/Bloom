import { ApiProperty } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import { IsArray, IsBoolean, IsEmail, IsNumber, IsOptional, IsString } from 'class-validator';

import { BaseDTO } from './base.dto';

/**
 * An User DTO object.
 */
export class UserDTO extends BaseDTO {
  @ApiProperty({ example: 1, description: 'User identifier', required: false })
  @IsOptional()
  @IsNumber()
  id?: number;

  @ApiProperty({ uniqueItems: true, example: 'myuser', description: 'User login' })
  @IsString()
  login: string;

  @ApiProperty({ example: 'MyUser', description: 'User first name', required: false })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiProperty({ example: 'MyUser', description: 'User last name', required: false })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiProperty({ example: 'myuser@localhost.it', description: 'User email' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'true', description: 'User activation', required: false })
  @IsOptional()
  @IsBoolean()
  activated?: boolean;

  @ApiProperty({ example: 'en', description: 'User language', required: false })
  @IsOptional()
  @IsString()
  langKey?: string;

  @ApiProperty({
    isArray: true,
    enum: ['ROLE_USER', 'ROLE_ADMIN', 'ROLE_ANONYMOUS'],
    description: 'Array of permissions',
    required: false,
  })
  @IsOptional()
  @IsArray()
  authorities?: any[];

  @Exclude()
  @ApiProperty({ example: 'myuser', description: 'User password', required: false })
  @IsOptional()
  @IsString()
  password: string;

  @ApiProperty({ example: 'http://my-image-url', description: 'Image url', required: false })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  activationKey?: string;

  @IsOptional()
  resetKey?: string;

  @IsOptional()
  resetDate?: Date;
}
