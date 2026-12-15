import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { UserRole } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../prisma/prisma.service';
import { UserRoleMapper } from '../../../core/mappers/enum-label.mapper';

export interface JwtPayload {
  sub: number;
  email: string;
  name?: string;
  role: string;
  roleEnum?: UserRole | 'READER';
  readerId?: string;
  readerCard?: string;
}

/**
 * Stateless JWT validation (0 DB roundtrips per request) supporting both Staff (ADMIN/LIBRARIAN)
 * and Reader Self-Service Portal (READER) sessions.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_SECRET ||
        'lms-thuvien-super-secret-jwt-key-change-in-production',
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.role === 'reader' && payload.readerId) {
      return {
        id: 0,
        email: payload.email,
        name: payload.name || payload.email,
        role: 'reader',
        roleEnum: 'READER',
        readerId: payload.readerId,
        readerCard: payload.readerCard,
      };
    }

    if (payload.sub && payload.email && payload.name && payload.roleEnum) {
      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        roleEnum: payload.roleEnum,
        ...(payload.readerId ? { readerId: payload.readerId } : {}),
        ...(payload.readerCard ? { readerCard: payload.readerCard } : {}),
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { reader: true },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ hoặc tài khoản đã bị khóa');
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: UserRoleMapper.toLabel(user.role),
      roleEnum: user.role,
      ...(user.reader ? { readerId: user.reader.id, readerCard: user.reader.card } : {}),
    };
  }
}
