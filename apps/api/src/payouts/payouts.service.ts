import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PayoutStatus } from '@prisma/client';
import { IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

export class ReleasePayoutDto {
  @IsString()
  bankReference: string;
}

@Injectable()
export class PayoutsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSellerPayouts(userId: string) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) {
      throw new NotFoundException('Seller profile not found.');
    }
    return this.prisma.payout.findMany({
      where: { sellerId: seller.id },
      include: {
        sellerOrder: {
          select: { subOrderNumber: true, status: true, deliveredAt: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listAllForAdmin() {
    return this.prisma.payout.findMany({
      include: {
        seller: {
          select: {
            id: true,
            shopName: true,
            makerName: true,
            bankAccountName: true,
            bankIfsc: true,
            upiId: true,
          },
        },
        sellerOrder: {
          select: { subOrderNumber: true, status: true, deliveredAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async releasePayout(adminId: string, payoutId: string, dto: ReleasePayoutDto) {
    const payout = await this.prisma.payout.findUnique({ where: { id: payoutId } });
    if (!payout) {
      throw new NotFoundException('Payout record not found.');
    }
    if (payout.status === PayoutStatus.ON_HOLD_OPEN_RETURN) {
      throw new BadRequestException('Cannot pay out while a return is open on this order.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.payout.update({
        where: { id: payoutId },
        data: {
          status: PayoutStatus.PAID,
          paidOn: new Date(),
          bankReference: dto.bankReference,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'PAYOUT_RELEASED',
          entityType: 'Payout',
          entityId: payoutId,
          details: { bankReference: dto.bankReference, netPayableInr: updated.netPayableInr },
        },
      });

      return updated;
    });
  }
}
