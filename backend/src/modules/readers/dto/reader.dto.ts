import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateReaderDto {
  @ApiPropertyOptional({ example: 'RD-9001' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  id?: string;

  @ApiProperty({ example: 'Nguyễn Văn An' })
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ example: 'LIB-2026-888' })
  @IsOptional()
  @IsString()
  card?: string;

  @ApiProperty({ example: '0901234567' })
  @IsString()
  @MaxLength(50)
  phone: string;

  @ApiProperty({ example: 'an.nguyen@hcmute.edu.vn' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Sinh viên' })
  @IsString()
  type: string;

  @ApiPropertyOptional({ example: 'Hoạt động' })
  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateReaderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  card?: string;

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
  @IsString()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}
