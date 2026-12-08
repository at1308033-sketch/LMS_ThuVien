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
