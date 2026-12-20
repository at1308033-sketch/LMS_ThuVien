import {
  Controller,
  Get,
  INestApplication,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Permissions } from '../../../core/domain/enums/library.enums';
import { PermissionsRequired, Roles } from '../decorators/roles.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

@Controller('rbac-test')
@UseGuards(JwtAuthGuard, RolesGuard)
class DummyRbacController {
  @Get('catalog')
  @PermissionsRequired(Permissions.CATALOG_READ)
  readCatalog() {
    return { ok: true };
  }

  @Post('academic')
  @PermissionsRequired(Permissions.ACADEMIC_MANAGE)
  manageAcademic() {
    return { ok: true };
  }

  @Post('checkout')
  @PermissionsRequired(Permissions.CIRCULATION_CHECKOUT)
  checkout() {
    return { ok: true };
  }

  @Get('admin-only')
  @Roles('ADMIN')
  adminOnly() {
    return { ok: true };
  }
}

describe('RBAC Guard Authorization Integration (BR-09)', () => {
  let app: INestApplication;
  let mockUser: any = null;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [DummyRbacController],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: any) => {
          ctx.switchToHttp().getRequest().user = mockUser;
          return true;
        },
      })
      .compile();

    app = mod.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('blocks Student/Teacher from Admin Academic & Librarian Checkout APIs (403 Forbidden)', async () => {
    mockUser = {
      id: 'st-1',
      roles: ['STUDENT'],
      permissions: [Permissions.CATALOG_READ, Permissions.BORROW_REQUEST_CREATE],
    };

    await request(app.getHttpServer()).get('/rbac-test/catalog').expect(200);
    await request(app.getHttpServer()).post('/rbac-test/academic').expect(403);
    await request(app.getHttpServer()).post('/rbac-test/checkout').expect(403);
    await request(app.getHttpServer()).get('/rbac-test/admin-only').expect(403);
  });

  it('allows Librarian checkout but blocks Librarian from Admin-only user management', async () => {
    mockUser = {
      id: 'lib-1',
      roles: ['LIBRARIAN'],
      permissions: [Permissions.CATALOG_READ, Permissions.CIRCULATION_CHECKOUT],
    };

    await request(app.getHttpServer()).post('/rbac-test/checkout').expect(201);
    await request(app.getHttpServer()).get('/rbac-test/admin-only').expect(403);
  });
});
