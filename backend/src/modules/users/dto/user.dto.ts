import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'Thủ thư Nguyễn Lan' })
  @IsString()
  @MinLength(2, { message: 'Họ tên tối thiểu 2 ký tự' })
  name: string;

  @ApiProperty({ example: 'lan.librarian@library.vn' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự' })
  password: string;

  @ApiPropertyOptional({ example: 'librarian', description: 'admin | librarian | student' })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ example: '0909123456', description: 'Số điện thoại (dành cho Sinh viên)' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: '22110447', description: 'Mã số sinh viên (MSSV)' })
  @IsOptional()
  @IsString()
  studentCode?: string;

  @ApiPropertyOptional({ example: 'Công nghệ Thông tin', description: 'Khoa / Ngành học' })
  @IsOptional()
  @IsString()
  faculty?: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ example: 'admin', description: 'admin | librarian | student' })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ description: 'Trạng thái hoạt động của tài khoản' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Đặt lại mật khẩu mới (tuỳ chọn)' })
  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Mật khẩu mới tối thiểu 6 ký tự' })
  password?: string;

  @ApiPropertyOptional({ example: '0909123456' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: '22110447' })
  @IsOptional()
  @IsString()
  studentCode?: string;

  @ApiPropertyOptional({ example: 'Công nghệ Thông tin' })
  @IsOptional()
  @IsString()
  faculty?: string;
}
