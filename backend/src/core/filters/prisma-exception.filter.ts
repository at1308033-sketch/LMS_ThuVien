import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

/**
 * Global Exception Filter translating Prisma DB errors into clean Vietnamese HTTP responses.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Lỗi thao tác cơ sở dữ liệu.';

    switch (exception.code) {
      case 'P2002': {
        status = HttpStatus.CONFLICT;
        const fields = (exception.meta?.target as string[]) || [];
        message = fields.length
          ? `Dữ liệu bị trùng lặp ở trường: ${fields.join(', ')}.`
          : 'Dữ liệu đã tồn tại trong hệ thống.';
        break;
      }
      case 'P2003': {
        status = HttpStatus.BAD_REQUEST;
        message =
          'Không thể thực hiện thao tác do dữ liệu đang được liên kết bởi bản ghi khác.';
        break;
      }
      case 'P2025': {
        status = HttpStatus.NOT_FOUND;
        message = 'Không tìm thấy bản ghi yêu cầu.';
        break;
      }
      default: {
        this.logger.error(
          `Unhandled Prisma error ${exception.code}: ${exception.message}`,
        );
      }
    }

    response.status(status).json({
      statusCode: status,
      message,
      error: HttpStatus[status],
    });
  }
}
