import {
  Body,
  Controller,
  Get,
  Param,
  ParseBoolPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  BorrowRequestStatus,
  BorrowTransactionStatus,
} from '@prisma/client';
import { Permissions } from '../../core/domain/enums/library.enums';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { PermissionsRequired } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BorrowingService } from './borrowing.service';
import {
  CheckoutBorrowDto,
  CreateBorrowRequestDto,
  ReturnBorrowItemsDto,
  ReviewBorrowRequestDto,
  ReviewRenewalDto,
} from './dto/borrowing.dto';

@ApiTags('Borrowing & Circulation')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('borrowing')
export class BorrowingController {
  constructor(private readonly service: BorrowingService) {}

  @Post('requests')
  @PermissionsRequired(Permissions.BORROW_REQUEST_CREATE)
  @ApiOperation({ summary: 'Học sinh / Giáo viên gửi yêu cầu mượn sách' })
  createRequest(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateBorrowRequestDto,
  ) {
    return this.service.createBorrowRequest(actor, dto);
  }

  @Get('requests/mine')
  @PermissionsRequired(Permissions.BORROW_REQUEST_CREATE)
  @ApiOperation({ summary: 'Xem danh sách yêu cầu mượn của bản thân' })
  listOwnRequests(@CurrentUser() actor: AuthenticatedUser) {
    return this.service.listRequests({ requesterUserId: actor.id });
  }

  @Patch('requests/:id/cancel')
  @PermissionsRequired(Permissions.BORROW_REQUEST_CREATE)
  @ApiOperation({ summary: 'Bạn đọc tự hủy yêu cầu khi còn Pending' })
  cancelRequest(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.cancelBorrowRequest(id, actor);
  }

  @Get('requests')
  @PermissionsRequired(Permissions.CIRCULATION_READ_ALL)
  @ApiOperation({ summary: 'Danh sách toàn bộ yêu cầu mượn sách (Thủ thư / Admin)' })
  listAllRequests(@Query('status') status?: BorrowRequestStatus) {
    return this.service.listRequests({ status });
  }

  @Patch('requests/:id/review')
  @PermissionsRequired(Permissions.BORROW_REQUEST_REVIEW)
  @ApiOperation({ summary: 'Thủ thư duyệt (giữ bản sao) hoặc từ chối yêu cầu mượn' })
  reviewRequest(
    @Param('id') id: string,
    @CurrentUser() librarian: AuthenticatedUser,
    @Body() dto: ReviewBorrowRequestDto,
  ) {
    return this.service.reviewBorrowRequest(id, librarian, dto);
  }

  @Post('transactions/checkout')
  @PermissionsRequired(Permissions.CIRCULATION_CHECKOUT)
  @ApiOperation({ summary: 'Thủ thư giao sách tại quầy (tạo BorrowTransaction)' })
  checkout(
    @CurrentUser() librarian: AuthenticatedUser,
    @Body() dto: CheckoutBorrowDto,
  ) {
    return this.service.checkout(librarian, dto);
  }

  @Get('transactions/mine')
  @PermissionsRequired(Permissions.CIRCULATION_READ_OWN)
  @ApiOperation({ summary: 'Xem giao dịch và lịch sử mượn trả của bản thân' })
  listOwnTransactions(@CurrentUser() actor: AuthenticatedUser) {
    return this.service.listTransactions({ borrowerUserId: actor.id });
  }

  @Get('transactions')
  @PermissionsRequired(Permissions.CIRCULATION_READ_ALL)
  @ApiOperation({ summary: 'Danh sách toàn bộ giao dịch mượn trả và chờ gia hạn' })
  listAllTransactions(
    @Query('status') status?: BorrowTransactionStatus,
    @Query('pendingRenewalOnly', new ParseBoolPipe({ optional: true }))
    pendingRenewalOnly?: boolean,
  ) {
    return this.service.listTransactions({ status, pendingRenewalOnly });
  }

  @Post('transactions/:id/return')
  @PermissionsRequired(Permissions.CIRCULATION_RETURN)
  @ApiOperation({ summary: 'Xác nhận trả sách (tốt, hư hỏng hoặc báo mất)' })
  returnItems(
    @Param('id') id: string,
    @CurrentUser() librarian: AuthenticatedUser,
    @Body() dto: ReturnBorrowItemsDto,
  ) {
    return this.service.returnItems(id, librarian, dto);
  }

  @Post('transactions/:id/renewal-request')
  @PermissionsRequired(Permissions.CIRCULATION_RENEW_REQUEST)
  @ApiOperation({ summary: 'Học sinh / Giáo viên gửi đề nghị gia hạn sách (chờ thủ thư duyệt)' })
  requestRenewal(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.requestRenewal(id, actor);
  }

  @Patch('transactions/:id/renewal-review')
  @PermissionsRequired(Permissions.CIRCULATION_RENEW_REVIEW)
  @ApiOperation({ summary: 'Thủ thư duyệt hoặc từ chối đề nghị gia hạn' })
  reviewRenewal(
    @Param('id') id: string,
    @CurrentUser() librarian: AuthenticatedUser,
    @Body() dto: ReviewRenewalDto,
  ) {
    return this.service.reviewRenewal(id, librarian, dto);
  }

  @Post('transactions/sweep-overdue')
  @PermissionsRequired(Permissions.CIRCULATION_RETURN)
  @ApiOperation({ summary: 'Quét và đánh dấu các phiếu mượn quá hạn trả + phát thông báo nhắc' })
  sweepOverdue(@CurrentUser() actor: AuthenticatedUser) {
    return this.service.sweepOverdueTransactions(actor);
  }
}
