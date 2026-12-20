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
import { BookCopyCondition, BookCopyStatus } from '@prisma/client';
import { Permissions } from '../../core/domain/enums/library.enums';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { PermissionsRequired } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateBookCopiesDto, UpdateBookCopyDto } from './dto/inventory.dto';
import { InventoryService } from './inventory.service';

@ApiTags('Inventory (Physical Book Copies)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@PermissionsRequired(Permissions.INVENTORY_MANAGE)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly service: InventoryService) {}

  @Get('copies')
  @ApiOperation({ summary: 'Danh sách bản sao vật lý và tình trạng từng cuốn' })
  listCopies(
    @Query('bookId') bookId?: string,
    @Query('status') status?: BookCopyStatus,
    @Query('condition') condition?: BookCopyCondition,
    @Query('q') q?: string,
  ) {
    return this.service.listCopies({ bookId, status, condition, q });
  }

  @Get('copies/by-code/:copyCode')
  @ApiOperation({ summary: 'Tra cứu nhanh bản sao theo mã định danh (copyCode)' })
  findByCode(@Param('copyCode') copyCode: string) {
    return this.service.findByCopyCode(copyCode);
  }

  @Post('copies')
  @ApiOperation({ summary: 'Nhập thêm 1 hoặc nhiều bản sao cho đầu sách' })
  addCopies(
    @Body() dto: CreateBookCopiesDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.addCopies(dto, actor);
  }

  @Patch('copies/:id')
  @ApiOperation({ summary: 'Cập nhật kệ, tình trạng vật lý hoặc trạng thái bản sao' })
  updateCopy(
    @Param('id') id: string,
    @Body() dto: UpdateBookCopyDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.updateCopy(id, dto, actor);
  }

  @Patch('copies/:id/restore')
  @ApiOperation({ summary: 'Phục hồi bản sao từ DAMAGED về AVAILABLE sau sửa chữa' })
  restoreDamaged(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.restoreDamagedCopy(id, actor);
  }
}
