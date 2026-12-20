import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserStatus } from '@prisma/client';
import { Permissions } from '../../core/domain/enums/library.enums';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { PermissionsRequired } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  CreateUserDto,
  UpdateRolePermissionsDto,
  UpdateUserDto,
} from './dto/user.dto';
import { UsersRbacService } from './users-rbac.service';

@ApiTags('Users & RBAC')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@PermissionsRequired(Permissions.USER_MANAGE)
@Controller('users')
export class UsersRbacController {
  constructor(private readonly service: UsersRbacService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách tài khoản và vai trò (Admin)' })
  findAll(
    @Query('q') q?: string,
    @Query('role') role?: string,
    @Query('status') status?: UserStatus,
  ) {
    return this.service.findAll(q, role, status);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo tài khoản nhân sự/hệ thống mới (Admin)' })
  create(@Body() dto: CreateUserDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.create(dto, actor);
  }

  @Get('rbac/matrix')
  @ApiOperation({ summary: 'Xem danh sách vai trò và ma trận quyền RBAC' })
  listRolesAndPermissions() {
    return this.service.listRolesAndPermissions();
  }

  @Put('rbac/roles/:roleCode/permissions')
  @ApiOperation({ summary: 'Cập nhật danh sách quyền cho vai trò' })
  updateRolePermissions(
    @Param('roleCode') roleCode: string,
    @Body() dto: UpdateRolePermissionsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.updateRolePermissions(roleCode, dto, actor);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật trạng thái, vai trò hoặc đặt lại mật khẩu tài khoản' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.update(id, dto, actor);
  }
}
