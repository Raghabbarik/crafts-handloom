import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ProductStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterSellerDto, UpdateSellerProfileDto, VerifySellerDto } from './sellers.dto';

@Injectable()
export class SellersService {
  constructor(private readonly prisma: PrismaService) {}

  async register(userId: string, dto: RegisterSellerDto) {
    const existing = await this.prisma.seller.findUnique({ where: { userId } });
    if (existing) {
      throw new BadRequestException('Seller profile already exists for this user.');
    }

    const seller = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { role: UserRole.SELLER },
      });

      return tx.seller.create({
        data: {
          userId,
          shopName: dto.shopName,
          makerName: dto.makerName,
          bio: dto.bio,
          photoUrl: dto.photoUrl || '/sample-media/maker-weaver.svg',
          village: dto.village,
          district: dto.district,
          state: dto.state || 'Odisha',
          pincode: dto.pincode,
          gstinOrEnrolment: dto.gstinOrEnrolment,
          hasGstRegistration: dto.hasGstRegistration ?? false,
          bankAccountName: dto.bankAccountName,
          bankAccountNumber: dto.bankAccountNumber,
          bankIfsc: dto.bankIfsc,
          upiId: dto.upiId,
        },
      });
    });

    return seller;
  }

  async getMySellerProfile(userId: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { userId },
      include: {
        products: {
          include: { makingStory: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!seller) {
      throw new NotFoundException('Seller profile not found.');
    }
    return seller;
  }

  async updateMySellerProfile(userId: string, dto: UpdateSellerProfileDto) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) {
      throw new NotFoundException('Seller profile not found.');
    }
    return this.prisma.seller.update({
      where: { id: seller.id },
      data: dto,
    });
  }

  async getPublicMakerPage(id: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { id },
      select: {
        id: true,
        shopName: true,
        makerName: true,
        bio: true,
        photoUrl: true,
        village: true,
        district: true,
        state: true,
        status: true,
        verifiedAt: true,
        isSample: true,
        products: {
          where: { status: ProductStatus.APPROVED },
          include: { makingStory: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!seller) {
      throw new NotFoundException('Maker not found.');
    }
    return seller;
  }

  async listAllSellersForAdmin() {
    return this.prisma.seller.findMany({
      include: {
        user: { select: { id: true, name: true, mobile: true, email: true } },
        _count: { select: { products: true, sellerOrders: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async verifySeller(adminId: string, adminName: string, sellerId: string, dto: VerifySellerDto) {
    const seller = await this.prisma.seller.findUnique({ where: { id: sellerId } });
    if (!seller) {
      throw new NotFoundException('Seller not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.seller.update({
        where: { id: sellerId },
        data: {
          status: dto.status,
          verifiedBy: adminName,
          verifiedAt: new Date(),
          rejectionReason: dto.rejectionReason || null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: `SELLER_${dto.status}`,
          entityType: 'Seller',
          entityId: sellerId,
          details: { status: dto.status, rejectionReason: dto.rejectionReason || null },
        },
      });

      return updated;
    });
  }
}
