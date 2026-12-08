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
import { CreateLoanDto, UpdateLoanDto } from './dto/loan.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';

@ApiTags('Loans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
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

  @Delete(':id')
  cancel(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.loansService.cancelWithinGraceWindow(id, user);
  }
}
