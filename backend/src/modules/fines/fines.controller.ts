import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { FinesService } from './fines.service';
import { CalculateFineDto, CreateFineDto } from './dto/fine.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';

@ApiTags('Fines')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
@Controller('fines')
export class FinesController {
  constructor(private readonly finesService: FinesService) {}

  @Get()
  findAll() {
    return this.finesService.findAll();
  }

  @Post('calculate')
  calculate(@Body() dto: CalculateFineDto) {
    return this.finesService.calculatePreview(dto);
  }

  @Post()
  create(@Body() dto: CreateFineDto, @CurrentUser() user?: AuthenticatedUser) {
    return this.finesService.create(dto, user);
  }

  @Patch(':id/paid')
  markPaid(@Param('id') id: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.finesService.markPaid(id, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.finesService.remove(id, user);
  }
}
