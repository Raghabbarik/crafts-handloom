import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequestOtpDto, UpdateProfileDto, VerifyOtpDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async requestOtp(dto: RequestOtpDto) {
    const normalized = dto.identifier.trim().toLowerCase();
    const demoEnabled = process.env.ENABLE_DEMO_OTP !== 'false';
    const otpCode = demoEnabled
      ? process.env.DEMO_OTP_CODE || '123456'
      : String(Math.floor(100000 + Math.random() * 900000));

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await this.prisma.otpSession.create({
      data: {
        identifier: normalized,
        channel: dto.channel,
        otpCode,
        roleHint: dto.roleHint || UserRole.BUYER,
        expiresAt,
      },
    });

    // In production, dispatch via SMS (MSG91/Twilio) or Email (SES/Resend) here.
    return {
      sent: true,
      channel: dto.channel,
      identifier: normalized,
      demoMode: demoEnabled,
      demoOtp: demoEnabled ? otpCode : undefined,
      message: `Demo OTP (${otpCode}) ready for ${dto.channel.toUpperCase()} verification.`,
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const normalized = dto.identifier.trim().toLowerCase();
    const demoOtp = process.env.DEMO_OTP_CODE || '123456';
    const demoEnabled = process.env.ENABLE_DEMO_OTP !== 'false';

    const session = await this.prisma.otpSession.findFirst({
      where: {
        identifier: normalized,
        verified: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    const isValid =
      (session && session.otpCode === dto.otpCode) ||
      (demoEnabled && dto.otpCode === demoOtp);

    if (!isValid) {
      throw new UnauthorizedException('Invalid or expired OTP code.');
    }

    if (session) {
      await this.prisma.otpSession.update({
        where: { id: session.id },
        data: { verified: true },
      });
    }

    const isEmail = normalized.includes('@');
    let user = await this.prisma.user.findFirst({
      where: isEmail ? { email: normalized } : { mobile: normalized },
      include: { seller: true },
    });

    const requestedRole = dto.role || session?.roleHint || user?.role || UserRole.BUYER;

    if (requestedRole === UserRole.ADMIN) {
      const expectedPin = process.env.ADMIN_PASSCODE || '751001';
      if (dto.adminPasscode !== expectedPin) {
        throw new UnauthorizedException('Admin login requires the second-step admin passcode.');
      }
    }

    if (!user) {
      if (requestedRole === UserRole.ADMIN) {
        throw new BadRequestException('Admin accounts cannot be self-created.');
      }
      user = await this.prisma.user.create({
        data: {
          name: dto.name?.trim() || (requestedRole === UserRole.SELLER ? 'New Artisan' : 'KalaSetu Buyer'),
          mobile: isEmail ? null : normalized,
          email: isEmail ? normalized : null,
          role: requestedRole,
        },
        include: { seller: true },
      });
    }

    const token = await this.jwtService.signAsync({
      sub: user.id,
      role: user.role,
      name: user.name,
    });

    return {
      accessToken: token,
      user: {
        id: user.id,
        name: user.name,
        mobile: user.mobile,
        email: user.email,
        role: user.role,
        language: user.language,
        addressLine: user.addressLine,
        city: user.city,
        district: user.district,
        state: user.state,
        pincode: user.pincode,
        seller: user.seller,
      },
    };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { seller: true },
    });
    if (!user) {
      throw new UnauthorizedException('User not found.');
    }
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: dto,
      include: { seller: true },
    });
  }
}
