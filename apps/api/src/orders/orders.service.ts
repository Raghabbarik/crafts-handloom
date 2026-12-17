import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OrderPaymentStatus,
  PayoutStatus,
  ProductStatus,
  SellerOrderStatus,
  SellerStatus,
  ShipmentStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto, SellerOrderActionDto } from './orders.dto';

const DELIVERY_FEE_PER_SELLER_INR = 80;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrder(buyerId: string, dto: CreateOrderDto) {
    const productIds = dto.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
        status: ProductStatus.APPROVED,
        seller: { status: SellerStatus.VERIFIED },
      },
      include: { seller: true },
    });

    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more products are unavailable.');
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const sellerGroups = new Map<
      string,
      { seller: typeof products[0]['seller']; items: Array<{ product: typeof products[0]; quantity: number }> }
    >();

    for (const item of dto.items) {
      const product = productMap.get(item.productId)!;
      if (product.stock < item.quantity) {
        throw new BadRequestException(`Insufficient stock for ${product.name}.`);
      }
      if (!product.seller.hasGstRegistration && dto.state.trim().toLowerCase() !== 'odisha') {
        throw new BadRequestException(
          `${product.seller.shopName} does not have GST registration and can currently ship within Odisha only.`,
        );
      }
      const existing = sellerGroups.get(product.sellerId) || {
        seller: product.seller,
        items: [],
      };
      existing.items.push({ product, quantity: item.quantity });
      sellerGroups.set(product.sellerId, existing);
    }

    let subtotalInr = 0;
    const deliveryInr = sellerGroups.size * DELIVERY_FEE_PER_SELLER_INR;

    for (const group of sellerGroups.values()) {
      for (const entry of group.items) {
        subtotalInr += entry.product.priceInr * entry.quantity;
      }
    }

    const totalInr = subtotalInr + deliveryInr;
    const orderCount = await this.prisma.order.count();
    const orderNumber = `KS${101 + orderCount}`;
    const acceptBy = new Date(Date.now() + 24 * 60 * 60 * 1000);

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId,
          recipientName: dto.recipientName,
          recipientMobile: dto.recipientMobile,
          addressLine: dto.addressLine,
          city: dto.city,
          state: dto.state,
          pincode: dto.pincode,
          subtotalInr,
          deliveryInr,
          totalInr,
          paymentStatus: OrderPaymentStatus.PENDING,
        },
      });

      let suffixIndex = 0;
      for (const [sellerId, group] of sellerGroups.entries()) {
        const suffix = String.fromCharCode(65 + suffixIndex); // A, B, C...
        suffixIndex++;
        const subOrderNumber = `${orderNumber}-${suffix}`;

        const sellerSubtotal = group.items.reduce(
          (sum, entry) => sum + entry.product.priceInr * entry.quantity,
          0,
        );
        const commissionInr = Math.round(sellerSubtotal * 0.15);
        const tcsInr = Math.round(sellerSubtotal * 0.005);
        const amountInr = sellerSubtotal + DELIVERY_FEE_PER_SELLER_INR;

        const sellerOrder = await tx.sellerOrder.create({
          data: {
            orderId: order.id,
            sellerId,
            subOrderNumber,
            subtotalInr: sellerSubtotal,
            deliveryInr: DELIVERY_FEE_PER_SELLER_INR,
            commissionInr,
            tcsInr,
            amountInr,
            status: SellerOrderStatus.PLACED_AND_PAID,
            acceptBy,
            items: {
              create: group.items.map((entry) => ({
                productId: entry.product.id,
                productName: entry.product.name,
                quantity: entry.quantity,
                priceInr: entry.product.priceInr,
              })),
            },
          },
        });

        const trackingNumber = `KSTC-${subOrderNumber}-${Math.floor(1000 + Math.random() * 9000)}`;
        await tx.shipment.create({
          data: {
            sellerOrderId: sellerOrder.id,
            courierName: 'KalaSetu Test Courier',
            trackingNumber,
            shippingLabel: `LBL-${subOrderNumber}`,
            status: ShipmentStatus.LABEL_CREATED,
            timeline: [
              {
                status: 'LABEL_CREATED',
                note: 'Order split for seller parcel. Awaiting seller acceptance.',
                timestamp: new Date().toISOString(),
              },
            ],
          },
        });

        await tx.payout.create({
          data: {
            sellerOrderId: sellerOrder.id,
            sellerId,
            grossInr: sellerSubtotal,
            commissionInr,
            taxCollectedInr: tcsInr,
            netPayableInr: sellerSubtotal - commissionInr - tcsInr,
            status: PayoutStatus.ON_HOLD_RETURN_WINDOW,
            eligibleAfter: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });

        for (const entry of group.items) {
          await tx.product.update({
            where: { id: entry.product.id },
            data: { stock: { decrement: entry.quantity } },
          });
        }
      }

      return tx.order.findUnique({
        where: { id: order.id },
        include: {
          sellerOrders: {
            include: {
              seller: {
                select: { id: true, shopName: true, makerName: true, village: true, district: true },
              },
              items: {
                include: {
                  product: {
                    select: { id: true, name: true, images: true, makingStory: true },
                  },
                },
              },
              shipment: true,
            },
          },
        },
      });
    });
  }

  async getBuyerOrders(buyerId: string) {
    return this.prisma.order.findMany({
      where: { buyerId },
      include: {
        payments: true,
        sellerOrders: {
          include: {
            seller: {
              select: { id: true, shopName: true, makerName: true, village: true, district: true },
            },
            items: {
              include: {
                product: { select: { id: true, name: true, images: true, makingStory: true } },
                returns: true,
              },
            },
            shipment: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getBuyerOrderById(buyerId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, buyerId },
      include: {
        payments: true,
        sellerOrders: {
          include: {
            seller: {
              select: { id: true, shopName: true, makerName: true, village: true, district: true },
            },
            items: {
              include: {
                product: { select: { id: true, name: true, images: true, makingStory: true } },
                returns: true,
              },
            },
            shipment: true,
          },
        },
      },
    });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }
    return order;
  }

  async getSellerOrders(userId: string) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) {
      throw new NotFoundException('Seller profile not found.');
    }
    return this.prisma.sellerOrder.findMany({
      where: { sellerId: seller.id },
      include: {
        order: {
          select: {
            orderNumber: true,
            recipientName: true,
            city: true,
            state: true,
            pincode: true,
            paymentStatus: true,
            createdAt: true,
          },
        },
        items: {
          include: {
            product: {
              select: { id: true, name: true, images: true, makingStory: true },
            },
            returns: true,
          },
        },
        shipment: true,
        payout: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateSellerOrder(userId: string, sellerOrderId: string, dto: SellerOrderActionDto) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) {
      throw new NotFoundException('Seller profile not found.');
    }
    const sellerOrder = await this.prisma.sellerOrder.findFirst({
      where: { id: sellerOrderId, sellerId: seller.id },
      include: { shipment: true },
    });
    if (!sellerOrder) {
      throw new NotFoundException('Seller order not found.');
    }

    if (dto.action === 'ACCEPT') {
      return this.prisma.sellerOrder.update({
        where: { id: sellerOrderId },
        data: { status: SellerOrderStatus.ACCEPTED, acceptedAt: new Date() },
        include: { shipment: true, items: true },
      });
    }

    if (dto.action === 'PACK') {
      return this.prisma.sellerOrder.update({
        where: { id: sellerOrderId },
        data: {
          status: SellerOrderStatus.PACKED,
          packedAt: new Date(),
          packingPhoto: dto.packingPhoto || '/sample-media/parcel-packed.svg',
        },
        include: { shipment: true, items: true },
      });
    }

    return this.prisma.sellerOrder.update({
      where: { id: sellerOrderId },
      data: { status: SellerOrderStatus.CANCELLED },
      include: { shipment: true, items: true },
    });
  }

  async listAllForAdmin(query: { search?: string; status?: string; problemsOnly?: boolean }) {
    const sellerOrders = await this.prisma.sellerOrder.findMany({
      include: {
        order: {
          include: { buyer: { select: { id: true, name: true, mobile: true } } },
        },
        seller: { select: { id: true, shopName: true, makerName: true, district: true } },
        items: { include: { returns: true } },
        shipment: true,
        payout: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    return sellerOrders.filter((so) => {
      if (query.status && query.status !== 'all' && so.status !== query.status) {
        return false;
      }
      if (query.problemsOnly) {
        const isLateAccept =
          so.status === SellerOrderStatus.PLACED_AND_PAID && so.acceptBy < now;
        const isFailedOrReturned =
          so.status === SellerOrderStatus.ATTEMPT_FAILED ||
          so.status === SellerOrderStatus.RETURNED_TO_SELLER;
        const hasReturn = so.items.some((i) => i.returns.length > 0);
        if (!isLateAccept && !isFailedOrReturned && !hasReturn) {
          return false;
        }
      }
      if (query.search && query.search.trim()) {
        const s = query.search.trim().toLowerCase();
        const matches =
          so.subOrderNumber.toLowerCase().includes(s) ||
          so.order.orderNumber.toLowerCase().includes(s) ||
          so.seller.shopName.toLowerCase().includes(s) ||
          (so.order.buyer.mobile || '').toLowerCase().includes(s);
        if (!matches) return false;
      }
      return true;
    });
  }
}
