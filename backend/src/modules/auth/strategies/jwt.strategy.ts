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
  roleEnum?: UserRole;
}

/**
 * Stateless JWT validation (0 DB roundtrips per request when claims are present),
 * falling back to DB lookup only for legacy tokens without embedded name/roleEnum.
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
    if (payload.sub && payload.email && payload.name && payload.roleEnum) {
      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        roleEnum: payload.roleEnum,
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ');
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: UserRoleMapper.toLabel(user.role),
      roleEnum: user.role,
    };
  }
}
