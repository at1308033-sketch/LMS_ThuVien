import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReaderCardStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateAcademicYearDto {
  @ApiProperty({ example: '2026-2027' })
  @IsString()
  @MinLength(4)
  code!: string;

  @ApiProperty({ example: 'Năm học 2026 - 2027' })
  @IsString()
  @MinLength(4)
  name!: string;

  @ApiProperty({ example: '2026-09-01' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ example: '2027-06-30' })
  @IsDateString()
  endDate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateSchoolClassDto {
  @ApiProperty()
  @IsUUID()
  academicYearId!: string;

  @ApiProperty({ example: '4A' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ minimum: 1, maximum: 9, example: 4 })
  @IsInt()
  @Min(1)
  @Max(9)
  gradeLevel!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  homeroomTeacherId?: string;
}

export class CreateStudentDto {
  @ApiProperty({ example: 'Nguyễn Minh Quân' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: 'quan.4a@schoollib.vn' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: 'hs_minhquan' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  username?: string;

  @ApiPropertyOptional({ example: '123456' })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @ApiProperty()
  @IsUUID()
  schoolClassId!: string;

  @ApiPropertyOptional({ example: 'HS-2026-010' })
  @IsOptional()
  @IsString()
  studentCode?: string;

  @ApiPropertyOptional({ example: 'LIB-HS-2026-0010' })
  @IsOptional()
  @IsString()
  libraryCardNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ example: 'Nam' })
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional({ example: 'Nguyễn Văn Sơn' })
  @IsOptional()
  @IsString()
  guardianName?: string;

  @ApiPropertyOptional({ example: '0909123456' })
  @IsOptional()
  @IsString()
  guardianPhone?: string;
}

export class UpdateStudentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  schoolClassId?: string;

  @ApiPropertyOptional({ enum: ReaderCardStatus })
  @IsOptional()
  @IsEnum(ReaderCardStatus)
  cardStatus?: ReaderCardStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  guardianName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  guardianPhone?: string;
}

export class BulkStudentItemDto {
  @ApiProperty({ example: 'Trần Ngọc Hân' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: 'ngochan.4a@schoollib.vn' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: 'HS-4A-001' })
  @IsOptional()
  @IsString()
  studentCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  guardianName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  guardianPhone?: string;
}

export class BulkImportStudentsDto {
  @ApiProperty()
  @IsUUID()
  schoolClassId!: string;

  @ApiPropertyOptional({ example: '123456' })
  @IsOptional()
  @IsString()
  @MinLength(6)
  defaultPassword?: string;

  @ApiProperty({ type: [BulkStudentItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => BulkStudentItemDto)
  students!: BulkStudentItemDto[];
}

export class CreateTeacherDto {
  @ApiProperty({ example: 'Phạm Thị Thu Hà' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: 'ha.pham@schoollib.vn' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  username?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @ApiPropertyOptional({ example: 'GV-015' })
  @IsOptional()
  @IsString()
  teacherCode?: string;

  @ApiPropertyOptional({ example: 'Tổ Ngữ văn' })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional({ example: '0908111222' })
  @IsOptional()
  @IsString()
  phone?: string;
}

export class UpdateTeacherDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ enum: ReaderCardStatus })
  @IsOptional()
  @IsEnum(ReaderCardStatus)
  cardStatus?: ReaderCardStatus;
}
