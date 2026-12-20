import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../core/domain/enums/library.enums';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { PermissionsRequired } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CatalogService } from './catalog.service';
import {
  CreateAuthorDto,
  CreateBookDto,
  CreateCategoryDto,
  CreatePublisherDto,
  UpdateBookDto,
} from './dto/catalog.dto';

@ApiTags('Library Catalog (Books, Authors, Publishers, Categories)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('catalog')
export class CatalogController {
  constructor(private readonly service: CatalogService) {}

  @Get('books')
  @PermissionsRequired(Permissions.CATALOG_READ)
  @ApiOperation({ summary: 'Tìm kiếm & lọc danh mục đầu sách kèm số bản sao Available' })
  searchBooks(
    @Query('q') q?: string,
    @Query('categoryId') categoryId?: string,
    @Query('authorId') authorId?: string,
    @Query('gradeLevel', new ParseIntPipe({ optional: true })) gradeLevel?: number,
    @Query('availableOnly', new ParseBoolPipe({ optional: true })) availableOnly?: boolean,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.service.searchBooks({
      q,
      categoryId,
      authorId,
      gradeLevel,
      availableOnly,
      page,
      limit,
    });
  }

  @Get('books/:id')
  @PermissionsRequired(Permissions.CATALOG_READ)
  @ApiOperation({ summary: 'Chi tiết đầu sách và tổng quan bản sao khả dụng' })
  getBookDetail(@Param('id') id: string) {
    return this.service.getBookDetail(id);
  }

  @Post('books')
  @PermissionsRequired(Permissions.CATALOG_MANAGE)
  @ApiOperation({ summary: 'Thêm đầu sách mới (Thủ thư)' })
  createBook(@Body() dto: CreateBookDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.createBook(dto, actor);
  }

  @Patch('books/:id')
  @PermissionsRequired(Permissions.CATALOG_MANAGE)
  @ApiOperation({ summary: 'Cập nhật thông tin đầu sách (Thủ thư)' })
  updateBook(
    @Param('id') id: string,
    @Body() dto: UpdateBookDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.updateBook(id, dto, actor);
  }

  @Delete('books/:id')
  @PermissionsRequired(Permissions.CATALOG_MANAGE)
  @ApiOperation({ summary: 'Ẩn/ngừng lưu hành đầu sách (Thủ thư)' })
  softDeleteBook(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.softDeleteBook(id, actor);
  }

  @Get('categories')
  @PermissionsRequired(Permissions.CATALOG_READ)
  listCategories() {
    return this.service.listCategories();
  }

  @Post('categories')
  @PermissionsRequired(Permissions.CATALOG_MANAGE)
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.service.createCategory(dto);
  }

  @Get('authors')
  @PermissionsRequired(Permissions.CATALOG_READ)
  listAuthors() {
    return this.service.listAuthors();
  }

  @Post('authors')
  @PermissionsRequired(Permissions.CATALOG_MANAGE)
  createAuthor(@Body() dto: CreateAuthorDto) {
    return this.service.createAuthor(dto);
  }

  @Get('publishers')
  @PermissionsRequired(Permissions.CATALOG_READ)
  listPublishers() {
    return this.service.listPublishers();
  }

  @Post('publishers')
  @PermissionsRequired(Permissions.CATALOG_MANAGE)
  createPublisher(@Body() dto: CreatePublisherDto) {
    return this.service.createPublisher(dto);
  }
}
