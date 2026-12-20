import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { DomainException } from '../domain/exceptions/domain.exception';

/**
 * Translates framework-agnostic DomainExceptions into clean Vietnamese HTTP responses.
 */
@Catch(DomainException)
export class DomainExceptionFilter implements ExceptionFilter {
  catch(exception: DomainException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.BAD_REQUEST;
    switch (exception.kind) {
      case 'FORBIDDEN':
        status = HttpStatus.FORBIDDEN;
        break;
      case 'NOT_FOUND':
        status = HttpStatus.NOT_FOUND;
        break;
      case 'CONFLICT':
        status = HttpStatus.CONFLICT;
        break;
      case 'VALIDATION':
      default:
        status = HttpStatus.BAD_REQUEST;
        break;
    }

    response.status(status).json({
      statusCode: status,
      code: exception.code,
      message: exception.message,
      error: HttpStatus[status],
    });
  }
}
