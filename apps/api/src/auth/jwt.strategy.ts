import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'kalasetu-dev-jwt-secret-change-in-prod',
    });
  }

  async validate(payload: { sub: string; role: 'BUYER' | 'SELLER' | 'ADMIN'; name: string }) {
    return { userId: payload.sub, role: payload.role, name: payload.name };
  }
}
