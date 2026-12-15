import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@library.vn' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({ example: 'admin123' })
  @IsString()
  @MinLength(1, { message: 'Mật khẩu không được để trống' })
  password: string;
}

export class RegisterStudentDto {
  @ApiProperty({ example: 'Nguyễn Văn Minh' })
  @IsString()
  @MinLength(2, { message: 'Họ tên tối thiểu 2 ký tự' })
  name: string;

  @ApiProperty({ example: 'minh.sv@hcmute.edu.vn' })
  @IsEmail({}, { message: 'Email sinh viên không hợp lệ' })
  email: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự' })
  password: string;

  @ApiProperty({ example: '0909123456' })
  @IsString()
  @MinLength(8, { message: 'Số điện thoại không hợp lệ' })
  phone: string;

  @ApiPropertyOptional({ example: '22110447', description: 'Mã số sinh viên (MSSV)' })
  @IsOptional()
  @IsString()
  studentCode?: string;

  @ApiPropertyOptional({ example: 'Công nghệ Thông tin', description: 'Khoa / Ngành học' })
  @IsOptional()
  @IsString()
  faculty?: string;
}

export class ReaderLoginDto {
  @ApiProperty({ example: 'bac@gmail.com' })
  @IsEmail({}, { message: 'Email độc giả không hợp lệ' })
  email: string;

  @ApiProperty({ example: 'LIB-2026-346' })
  @IsString()
  @MinLength(3, { message: 'Số thẻ thư viện không hợp lệ' })
  card: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'admin@library.vn' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;
}

export class ResetPasswordDto {
  @ApiProperty({ example: 'admin@library.vn' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @MinLength(6, { message: 'Mã OTP gồm 6 chữ số' })
  otp: string;

  @ApiProperty({ example: 'newpass123' })
  @IsString()
  @MinLength(6, { message: 'Mật khẩu mới tối thiểu 6 ký tự' })
  newPass: string;

  @ApiPropertyOptional({ description: 'Signed stateless OTP challenge token' })
  @IsOptional()
  @IsString()
  challengeToken?: string;
}

export class ChangePasswordDto {
  @ApiPropertyOptional({ example: 'admin@library.vn' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty()
  @IsString()
  current: string;

  @ApiProperty()
  @IsString()
  @MinLength(6, { message: 'Mật khẩu mới tối thiểu 6 ký tự' })
  newPass: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'admin@library.vn' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ example: 'Quản trị viên' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiPropertyOptional({ example: 'admin' })
  @IsOptional()
  @IsString()
  role?: string;
}
