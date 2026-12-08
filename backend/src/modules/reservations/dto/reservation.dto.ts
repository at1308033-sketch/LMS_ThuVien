import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class CreateReservationDto {
  @ApiProperty({ example: 'BK-2531' })
  @IsString()
  bookCode: string;

  @ApiPropertyOptional({ example: 'RD-5431' })
  @IsOptional()
  @IsString()
  readerId?: string;

  @ApiProperty({ example: 'Tạ Xuân Bắc' })
  @IsString()
  readerName: string;

  @ApiProperty({ example: 'bac@gmail.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: '0902882781' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'email' })
  @IsOptional()
  @IsString()
  notifyMethod?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateReservationStatusDto {
  @ApiProperty({ example: 'Đã nhận sách' })
  @IsString()
  status: string;
}
