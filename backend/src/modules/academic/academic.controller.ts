import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EducationLevel } from '@prisma/client';
import { Permissions } from '../../core/domain/enums/library.enums';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { PermissionsRequired } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AcademicService } from './academic.service';
import {
  BulkImportStudentsDto,
  CreateAcademicYearDto,
  CreateSchoolClassDto,
  CreateStudentDto,
  CreateTeacherDto,
  UpdateStudentDto,
  UpdateTeacherDto,
} from './dto/academic.dto';

@ApiTags('Academic (Years, Classes, Students, Teachers)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('academic')
export class AcademicController {
  constructor(private readonly service: AcademicService) {}

  @Get('years')
  @PermissionsRequired(Permissions.ACADEMIC_READ)
  @ApiOperation({ summary: 'Danh sách năm học' })
  listYears() {
    return this.service.listAcademicYears();
  }

  @Post('years')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  @ApiOperation({ summary: 'Tạo năm học mới (Admin)' })
  createYear(
    @Body() dto: CreateAcademicYearDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.createAcademicYear(dto, actor);
  }

  @Patch('years/:id/activate')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  @ApiOperation({ summary: 'Kích hoạt năm học hiện hành (Admin)' })
  activateYear(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.activateAcademicYear(id, actor);
  }

  @Get('classes')
  @PermissionsRequired(Permissions.ACADEMIC_READ)
  @ApiOperation({ summary: 'Danh sách lớp học theo năm học / cấp học' })
  listClasses(
    @Query('academicYearId') academicYearId?: string,
    @Query('educationLevel') educationLevel?: EducationLevel,
  ) {
    return this.service.listClasses(academicYearId, educationLevel);
  }

  @Post('classes')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  @ApiOperation({ summary: 'Tạo lớp học mới (khối 1-5 Tiểu học / khối 6-9 THCS)' })
  createClass(
    @Body() dto: CreateSchoolClassDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.createClass(dto, actor);
  }

  @Get('students')
  @PermissionsRequired(Permissions.ACADEMIC_READ)
  @ApiOperation({ summary: 'Danh sách học sinh và thẻ thư viện' })
  listStudents(
    @Query('q') q?: string,
    @Query('schoolClassId') schoolClassId?: string,
    @Query('educationLevel') educationLevel?: EducationLevel,
  ) {
    return this.service.listStudents(q, schoolClassId, educationLevel);
  }

  @Post('students')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  @ApiOperation({ summary: 'Tạo hồ sơ học sinh và cấp tài khoản/thẻ thư viện (Admin)' })
  createStudent(
    @Body() dto: CreateStudentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.createStudent(dto, actor);
  }

  @Post('students/bulk-import')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  @ApiOperation({ summary: 'Import hàng loạt học sinh vào một lớp (Admin)' })
  bulkImportStudents(
    @Body() dto: BulkImportStudentsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.bulkImportStudents(dto, actor);
  }

  @Patch('students/:id')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  @ApiOperation({ summary: 'Cập nhật lớp, thông tin phụ huynh hoặc trạng thái thẻ học sinh' })
  updateStudent(
    @Param('id') id: string,
    @Body() dto: UpdateStudentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.updateStudent(id, dto, actor);
  }

  @Get('teachers')
  @PermissionsRequired(Permissions.ACADEMIC_READ)
  @ApiOperation({ summary: 'Danh sách giáo viên' })
  listTeachers(@Query('q') q?: string) {
    return this.service.listTeachers(q);
  }

  @Post('teachers')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  @ApiOperation({ summary: 'Tạo hồ sơ giáo viên và tài khoản (Admin)' })
  createTeacher(
    @Body() dto: CreateTeacherDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.createTeacher(dto, actor);
  }

  @Patch('teachers/:id')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  @ApiOperation({ summary: 'Cập nhật thông tin giáo viên / trạng thái thẻ' })
  updateTeacher(
    @Param('id') id: string,
    @Body() dto: UpdateTeacherDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.updateTeacher(id, dto, actor);
  }
}
