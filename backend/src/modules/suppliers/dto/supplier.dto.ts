import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSupplierDto {
  @ApiPropertyOptional({ example: 'SUP-004' })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ example: 'NXB Trẻ' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'Nguyễn Minh' })
  @IsString()
  contact: string;

  @ApiProperty({ example: '028 3931 6289' })
  @IsString()
  phone: string;

  @ApiProperty({ example: 'sales@nxbtre.com.vn' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: 120 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  books?: number;

  @ApiPropertyOptional({ example: 'Đang hợp tác' })
  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateSupplierDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contact?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  books?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}
