import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { PhysicalCondition } from '../../../core/domain/enums/library.enums';

export class CreateBorrowRequestDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('4', { each: true })
  bookIds!: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReviewBorrowRequestDto {
  @ApiProperty({ enum: ['APPROVE', 'REJECT'] })
  @IsIn(['APPROVE', 'REJECT'])
  decision!: 'APPROVE' | 'REJECT';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

export class CheckoutBorrowDto {
  @ApiPropertyOptional({ description: 'Mã UUID của BorrowRequest đã duyệt (nếu giao theo phiếu đặt)' })
  @IsOptional()
  @IsUUID()
  borrowRequestId?: string;

  @ApiPropertyOptional({ description: 'Mã UUID của User người mượn (nếu giao trực tiếp tại quầy)' })
  @IsOptional()
  @IsUUID()
  borrowerUserId?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Danh sách mã định danh bản sao (copyCode) cần giao tại quầy',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  copyCodes?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReturnItemEntryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  bookCopyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  copyCode?: string;

  @ApiProperty({ enum: PhysicalCondition, default: PhysicalCondition.GOOD })
  @IsEnum(PhysicalCondition)
  condition!: PhysicalCondition;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  violationNote?: string;
}

export class ReturnBorrowItemsDto {
  @ApiProperty({ type: [ReturnItemEntryDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ReturnItemEntryDto)
  items!: ReturnItemEntryDto[];
}

export class ReviewRenewalDto {
  @ApiProperty()
  @IsBoolean()
  approve!: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}
