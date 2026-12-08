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
import { ReservationsService } from './reservations.service';
import {
  CreateReservationDto,
  UpdateReservationStatusDto,
} from './dto/reservation.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';

@ApiTags('Reservations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Get()
  findAll() {
    return this.reservationsService.findAll();
  }

  @Post()
  create(
    @Body() dto: CreateReservationDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.reservationsService.create(dto, user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateReservationStatusDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.reservationsService.updateStatus(id, dto, user);
  }

  @Post(':id/fulfill')
  fulfill(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.reservationsService.fulfillToLoan(id, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.reservationsService.remove(id, user);
  }
}
