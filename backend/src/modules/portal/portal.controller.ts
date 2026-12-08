import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { PortalService } from './portal.service';

class PortalRenewDto {
  @IsOptional()
  @IsInt()
  extraDays?: number;
}

class PortalReserveDto {
  @IsString()
  bookCode: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

@ApiTags('Reader Portal (Self-Service)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('portal')
export class PortalController {
  constructor(private readonly portalService: PortalService) {}

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.portalService.getMyOverview(user?.readerId);
  }

  @Get('recommendations')
  recommendations(@CurrentUser() user: AuthenticatedUser) {
    return this.portalService.getRecommendations(user?.readerId);
  }

  @Post('loans/:id/renew')
  renew(
    @Param('id') id: string,
    @Body() dto: PortalRenewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.portalService.renewMyLoan(user?.readerId, id, dto.extraDays);
  }

  @Post('reservations')
  reserve(
    @Body() dto: PortalReserveDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.portalService.createMyReservation(
      user?.readerId,
      dto.bookCode,
      dto.notes,
    );
  }

  @Delete('reservations/:id')
  cancelReservation(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.portalService.cancelMyReservation(user?.readerId, id);
  }
}
