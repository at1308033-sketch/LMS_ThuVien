import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateFineDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ example: 'LN-6473' })
  @IsOptional()
  @IsString()
  loanId?: string;

  @ApiProperty({ example: 'RD-6530' })
  @IsString()
  readerId: string;

  @ApiProperty({ example: 20000 })
  @IsInt()
  @Min(0)
  amount: number;

  @ApiProperty({ example: 'Trả sách quá hạn 4 ngày' })
  @IsString()
  reason: string;

  @ApiPropertyOptional({ example: 'Chưa thu' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ example: '2026-12-09' })
  @IsOptional()
  @IsDateString()
  date?: string;
}

export class CalculateFineDto {
  @ApiProperty({ example: 'Sinh viên' })
  @IsString()
  readerType: string;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(0)
  overdueDays: number;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  bookCount: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  damagedBooks?: number;
}
