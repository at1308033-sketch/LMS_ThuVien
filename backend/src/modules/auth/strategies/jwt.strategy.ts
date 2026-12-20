import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthenticatedUser } from '../decorators/current-user.decorator';

export interface JwtPayload {
  sub: string;
  username: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  educationLevel?: 'PRIMARY' | 'SECONDARY' | null;
  className?: string | null;
  gradeLevel?: number | null;
  cardNumber?: string | null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_SECRET ||
        'lms-thuvien-super-secret-jwt-key-change-in-production',
    });
  }

  validate(payload: JwtPayload): AuthenticatedUser {
    if (!payload?.sub || !payload?.email) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ.');
    }
    return {
      id: payload.sub,
      username: payload.username,
      email: payload.email,
      fullName: payload.fullName,
      roles: payload.roles ?? [],
      permissions: payload.permissions ?? [],
      educationLevel: payload.educationLevel ?? null,
      className: payload.className ?? null,
      gradeLevel: payload.gradeLevel ?? null,
      cardNumber: payload.cardNumber ?? null,
    };
  }
}
