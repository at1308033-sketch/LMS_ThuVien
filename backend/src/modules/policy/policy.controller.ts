import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PolicyTargetGroup } from '@prisma/client';
import { Permissions } from '../../core/domain/enums/library.enums';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { PermissionsRequired } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UpdateLibraryPolicyDto } from './dto/policy.dto';
import { PolicyService } from './policy.service';

@ApiTags('Library Policies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('policies')
export class PolicyController {
  constructor(private readonly policyService: PolicyService) {}

  @Get()
  @PermissionsRequired(Permissions.POLICY_READ)
  @ApiOperation({ summary: 'Danh sách cấu hình chính sách mượn theo cấp (Tiểu học / THCS / Giáo viên)' })
  findAll() {
    return this.policyService.findAll();
  }

  @Put(':targetGroup')
  @PermissionsRequired(Permissions.POLICY_MANAGE)
  @ApiOperation({ summary: 'Cập nhật hạn mức mượn, số ngày mượn, gia hạn & bồi thường (Admin)' })
  update(
    @Param('targetGroup', new ParseEnumPipe(PolicyTargetGroup))
    targetGroup: PolicyTargetGroup,
    @Body() dto: UpdateLibraryPolicyDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.policyService.updateByGroup(targetGroup, dto, actor);
  }
}
