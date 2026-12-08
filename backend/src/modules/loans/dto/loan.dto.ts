import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateLoanDto {
  @ApiPropertyOptional({ example: 'LN-9001' })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ example: 'RD-5431' })
  @IsString()
  readerId: string;

  @ApiProperty({ example: '2026-12-09' })
  @IsDateString()
  date: string;

  @ApiProperty({ example: '2026-12-23' })
  @IsDateString()
  due: string;

  @ApiProperty({ example: ['BK-3460', 'BK-3726'] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Phiếu mượn cần ít nhất 1 cuốn sách' })
  @IsString({ each: true })
  books: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateLoanDto {
  @ApiPropertyOptional({ example: '2026-12-30' })
  @IsOptional()
  @IsDateString()
  due?: string;

  @ApiPropertyOptional({ example: 'Đã trả' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Số sách bị hư hỏng khi trả (tính phạt qua Strategy Pattern)',
    default: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  damagedBooks?: number;

  @ApiPropertyOptional({
    description: 'Tự động tạo khoản phạt nếu trễ hạn hoặc hư hỏng',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  autoCreateFine?: boolean;
}

export class ReturnLoanItemsDto {
  @ApiProperty({ example: ['BK-3460'] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Vui lòng chọn ít nhất 1 cuốn sách cần trả' })
  @IsString({ each: true })
  bookCodes: string[];

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  damagedBooks?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  autoCreateFine?: boolean;
}
