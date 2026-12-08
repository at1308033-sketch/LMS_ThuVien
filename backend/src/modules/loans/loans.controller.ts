import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { LoansService } from './loans.service';
import { CreateLoanDto, ReturnLoanItemsDto, UpdateLoanDto } from './dto/loan.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';

@ApiTags('Loans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
@Controller('loans')
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Get()
  findAll() {
    return this.loansService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.loansService.findOne(id);
  }

  @Get(':id/fine-preview')
  previewFine(
    @Param('id') id: string,
    @Query('damagedBooks') damagedBooks?: string,
  ) {
    return this.loansService.previewReturnFine(
      id,
      damagedBooks ? Number(damagedBooks) : 0,
    );
  }

  @Post()
  create(@Body() dto: CreateLoanDto, @CurrentUser() user?: AuthenticatedUser) {
    return this.loansService.create(dto, user);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateLoanDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.loansService.update(id, dto, user);
  }

  @Post(':id/return-items')
  returnItems(
    @Param('id') id: string,
    @Body() dto: ReturnLoanItemsDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.loansService.returnItems(id, dto, user);
  }

  @Delete(':id')
  cancel(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.loansService.cancelWithinGraceWindow(id, user);
  }
}
