import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserStatus } from '@prisma/client';
import {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'thuthu_phu' })
  @IsString()
  @MinLength(3)
  username!: string;

  @ApiProperty({ example: 'thuthu2@schoollib.vn' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Lê Thị Hoa' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @MinLength(6)
  password!: string;

  @ApiProperty({ example: ['LIBRARIAN'] })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  roleCodes!: string[];
}

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roleCodes?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(6)
  resetPassword?: string;
}

export class UpdateRolePermissionsDto {
  @ApiProperty({ example: ['catalog:read', 'borrow-request:create'] })
  @IsArray()
  @IsString({ each: true })
  permissionCodes!: string[];
}
