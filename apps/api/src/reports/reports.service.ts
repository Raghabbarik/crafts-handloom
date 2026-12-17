import { Injectable } from '@nestjs/common';
import { OrderPaymentStatus, ProductStatus, SellerOrderStatus, SellerStatus } from '@prisma/client';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

export class CreateCategoryDto {
  @IsString()
  slug: string;

  @IsString()
  nameEn: string;

  @IsString()
  nameHi: string;

  @IsString()
  nameOr: string;

  @IsOptional()
  @IsString()
  description?: string;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories() {
    return this.prisma.category.findMany({ orderBy: { nameEn: 'asc' } });
  }

  async createCategory(adminId: string, dto: CreateCategoryDto) {
    return this.prisma.$transaction(async (tx) => {
      const cat = await tx.category.create({ data: dto });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'CATEGORY_CREATED',
          entityType: 'Category',
          entityId: cat.id,
          details: { slug: cat.slug, nameEn: cat.nameEn },
        },
      });
      return cat;
    });
  }

  async getAdminReports() {
    const [
      totalSellers,
      verifiedSellers,
      pendingSellers,
      totalProducts,
      pendingProducts,
      paidOrders,
      sellerOrders,
      openReturns,
      payouts,
      auditLogs,
    ] = await Promise.all([
      this.prisma.seller.count(),
      this.prisma.seller.count({ where: { status: SellerStatus.VERIFIED } }),
      this.prisma.seller.count({ where: { status: SellerStatus.PENDING } }),
      this.prisma.product.count({ where: { status: ProductStatus.APPROVED } }),
      this.prisma.product.count({ where: { status: ProductStatus.PENDING_APPROVAL } }),
      this.prisma.order.findMany({ where: { paymentStatus: OrderPaymentStatus.PAID } }),
      this.prisma.sellerOrder.findMany(),
      this.prisma.returnRequest.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PICKED_UP', 'IN_TRANSIT', 'RECEIVED'] } } }),
      this.prisma.payout.findMany(),
      this.prisma.auditLog.findMany({
        take: 25,
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { name: true, role: true } } },
      }),
    ]);

    const gmvInr = paidOrders.reduce((s, o) => s + o.totalInr, 0);
    const totalCommissionInr = sellerOrders.reduce((s, so) => s + so.commissionInr, 0);
    const totalTcsInr = sellerOrders.reduce((s, so) => s + so.tcsInr, 0);
    const problemOrdersCount = sellerOrders.filter(
      (so) =>
        so.status === SellerOrderStatus.ATTEMPT_FAILED ||
        so.status === SellerOrderStatus.RETURNED_TO_SELLER ||
        (so.status === SellerOrderStatus.PLACED_AND_PAID && so.acceptBy < new Date()),
    ).length;

    const totalPaidOutInr = payouts
      .filter((p) => p.status === 'PAID')
      .reduce((s, p) => s + p.netPayableInr, 0);

    return {
      summary: {
        totalSellers,
        verifiedSellers,
        pendingSellers,
        approvedProducts: totalProducts,
        pendingProducts,
        totalOrders: paidOrders.length,
        totalSellerParcels: sellerOrders.length,
        gmvInr,
        totalCommissionInr,
        totalTcsInr,
        openReturns,
        problemOrdersCount,
        totalPaidOutInr,
      },
      auditLogs,
    };
  }
}
