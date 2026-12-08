import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { UserRole } from '@prisma/client';
import { BooksService } from './books.service';
import { CreateBookDto, UpdateBookDto } from './dto/book.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';

/**
 * Serverless-safe cover upload config (Vercel has read-only filesystem):
 * stores validated image (<2MB) in memory and converts to Data URI for PostgreSQL storage.
 */
const coverUploadConfig = {
  storage: memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (
    _req: any,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (!file.mimetype.startsWith('image/')) {
      return callback(
        new BadRequestException('Chỉ chấp nhận tệp hình ảnh (jpg, png, webp)'),
        false,
      );
    }
    callback(null, true);
  },
};

function fileToDataUri(file?: Express.Multer.File): string | undefined {
  if (!file?.buffer) return undefined;
  return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
}

@ApiTags('Books')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Get()
  findAll(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('status') status?: string,
  ) {
    return this.booksService.findAll(q, category, status);
  }

  @Get(':code/related')
  findRelated(@Param('code') code: string) {
    return this.booksService.findRelated(code);
  }

  @Get(':code')
  findOne(@Param('code') code: string) {
    return this.booksService.findOne(code);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(FileInterceptor('cover', coverUploadConfig))
  create(
    @Body() dto: CreateBookDto,
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.booksService.create(dto, fileToDataUri(file), user);
  }

  @Put(':code')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(FileInterceptor('cover', coverUploadConfig))
  update(
    @Param('code') code: string,
    @Body() dto: UpdateBookDto,
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.booksService.update(code, dto, fileToDataUri(file), user);
  }

  @Delete(':code')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  remove(@Param('code') code: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.booksService.remove(code, user);
  }
}
