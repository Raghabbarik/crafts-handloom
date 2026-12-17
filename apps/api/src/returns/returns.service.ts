import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PayoutStatus, ReturnReason, ReturnStatus, SellerOrderStatus } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

export class CreateReturnDto {
  @IsString()
  orderItemId: string;

  @IsEnum(ReturnReason)
  reason: ReturnReason;

  @IsString()
  buyerNote: string;

  @IsOptional()
  @IsString()
  photoUrl?: string;
}

export class SellerReturnCommentDto {
  @IsString()
  comment: string;
}

export class AdminReturnUpdateDto {
  @IsEnum(ReturnStatus)
  status: ReturnStatus;

  @IsOptional()
  @IsInt()
  @Min(0)
  refundAmountInr?: number;
}

@Injectable()
export class ReturnsService {
  constructor(private readonly prisma: PrismaService) {}

  async createReturn(buyerId: string, dto: CreateReturnDto) {
    const item = await this.prisma.orderItem.findUnique({
      where: { id: dto.orderItemId },
      include: {
        sellerOrder: {
          include: { order: true },
        },
      },
    });

    if (!item || item.sellerOrder.order.buyerId !== buyerId) {
      throw new NotFoundException('Order item not found.');
    }

    if (item.sellerOrder.status !== SellerOrderStatus.DELIVERED) {
      throw new BadRequestException('Returns can only be requested after delivery.');
    }

    if (item.sellerOrder.deliveredAt) {
      const daysSinceDelivery =
        (Date.now() - item.sellerOrder.deliveredAt.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceDelivery > 7) {
        throw new BadRequestException('The 7-day return window has closed for this item.');
      }
    }

    const deliveryPaidBy = dto.reason === ReturnReason.CHANGED_MIND ? 'BUYER' : 'SELLER';

    return this.prisma.$transaction(async (tx) => {
      const ret = await tx.returnRequest.create({
        data: {
          orderItemId: item.id,
          reason: dto.reason,
          buyerNote: dto.buyerNote,
          photoUrl: dto.photoUrl || '/sample-media/return-proof.svg',
          deliveryPaidBy,
          status: ReturnStatus.REQUESTED,
          refundAmountInr: item.priceInr * item.quantity,
        },
      });

      await tx.payout.updateMany({
        where: { sellerOrderId: item.sellerOrderId },
        data: { status: PayoutStatus.ON_HOLD_OPEN_RETURN },
      });

      return ret;
    });
  }

  async addSellerComment(userId: string, returnId: string, dto: SellerReturnCommentDto) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) {
      throw new NotFoundException('Seller profile not found.');
    }

    const ret = await this.prisma.returnRequest.findUnique({
      where: { id: returnId },
      include: { orderItem: { include: { sellerOrder: true } } },
    });
    if (!ret || ret.orderItem.sellerOrder.sellerId !== seller.id) {
      throw new NotFoundException('Return request not found.');
    }

    return this.prisma.returnRequest.update({
      where: { id: returnId },
      data: { sellerComment: dto.comment },
    });
  }

  async listAllForAdmin() {
    return this.prisma.returnRequest.findMany({
      include: {
        orderItem: {
          include: {
            product: { select: { id: true, name: true, images: true } },
            sellerOrder: {
              include: {
                order: { include: { buyer: { select: { id: true, name: true, mobile: true } } } },
                seller: { select: { id: true, shopName: true, makerName: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateByAdmin(adminId: string, adminName: string, returnId: string, dto: AdminReturnUpdateDto) {
    const ret = await this.prisma.returnRequest.findUnique({
      where: { id: returnId },
      include: { orderItem: true },
    });
    if (!ret) {
      throw new NotFoundException('Return request not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.returnRequest.update({
        where: { id: returnId },
        data: {
          status: dto.status,
          refundAmountInr: dto.refundAmountInr ?? ret.refundAmountInr,
          reviewedBy: adminName,
          reviewedAt: new Date(),
          ...(dto.status === ReturnStatus.REFUNDED ? { refundedAt: new Date() } : {}),
        },
      });

      if (dto.status === ReturnStatus.REJECTED) {
        await tx.payout.updateMany({
          where: { sellerOrderId: ret.orderItem.sellerOrderId },
          data: { status: PayoutStatus.READY_FOR_PAYOUT },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: `RETURN_${dto.status}`,
          entityType: 'ReturnRequest',
          entityId: returnId,
          details: { status: dto.status, refundAmountInr: updated.refundAmountInr },
        },
      });

      return updated;
    });
  }
}
