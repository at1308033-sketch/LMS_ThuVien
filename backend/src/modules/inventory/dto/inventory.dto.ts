import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BookCopyCondition, BookCopyStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreateBookCopiesDto {
  @ApiProperty()
  @IsUUID()
  bookId!: string;

  @ApiPropertyOptional({
    example: 'CP-DM-004',
    description: 'Bỏ trống hoặc nhập hàng loạt với quantity > 1 để tự động sinh mã bản sao',
  })
  @IsOptional()
  @IsString()
  copyCode?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  quantity?: number;

  @ApiPropertyOptional({ example: 'Kệ A1' })
  @IsOptional()
  @IsString()
  shelfLocation?: string;

  @ApiPropertyOptional({ enum: BookCopyCondition, default: BookCopyCondition.GOOD })
  @IsOptional()
  @IsEnum(BookCopyCondition)
  condition?: BookCopyCondition;

  @ApiPropertyOptional({ example: 'NXB Kim Đồng' })
  @IsOptional()
  @IsString()
  acquisitionSource?: string;

  @ApiPropertyOptional({ example: '2026-09-01' })
  @IsOptional()
  @IsDateString()
  acquiredAt?: string;

  @ApiPropertyOptional({ example: 65000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateBookCopyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  shelfLocation?: string;

  @ApiPropertyOptional({ enum: BookCopyCondition })
  @IsOptional()
  @IsEnum(BookCopyCondition)
  condition?: BookCopyCondition;

  @ApiPropertyOptional({ enum: BookCopyStatus })
  @IsOptional()
  @IsEnum(BookCopyStatus)
  status?: BookCopyStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  acquisitionSource?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
