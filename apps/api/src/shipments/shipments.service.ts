import { Injectable, NotFoundException } from '@nestjs/common';
import { SellerOrderStatus, ShipmentStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

export class SimulateCourierDto {
  @IsEnum(ShipmentStatus)
  status: ShipmentStatus;

  @IsOptional()
  @IsString()
  note?: string;
}

const SHIPMENT_TO_ORDER_STATUS: Record<ShipmentStatus, SellerOrderStatus> = {
  LABEL_CREATED: SellerOrderStatus.PACKED,
  PICKED_UP: SellerOrderStatus.PICKED_UP,
  IN_TRANSIT: SellerOrderStatus.IN_TRANSIT,
  OUT_FOR_DELIVERY: SellerOrderStatus.OUT_FOR_DELIVERY,
  DELIVERED: SellerOrderStatus.DELIVERED,
  ATTEMPT_FAILED: SellerOrderStatus.ATTEMPT_FAILED,
  RETURNED_TO_SELLER: SellerOrderStatus.RETURNED_TO_SELLER,
};

@Injectable()
export class ShipmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async simulateCourierUpdate(shipmentId: string, dto: SimulateCourierDto) {
    const shipment = await this.prisma.shipment.findUnique({ where: { id: shipmentId } });
    if (!shipment) {
      throw new NotFoundException('Shipment not found.');
    }

    const existingTimeline = Array.isArray(shipment.timeline)
      ? (shipment.timeline as Array<Record<string, unknown>>)
      : [];

    const nextTimeline = [
      ...existingTimeline,
      {
        status: dto.status,
        note: dto.note || `Test Courier updated status to ${dto.status.replaceAll('_', ' ')}`,
        timestamp: new Date().toISOString(),
      },
    ];

    const mappedOrderStatus = SHIPMENT_TO_ORDER_STATUS[dto.status];

    return this.prisma.$transaction(async (tx) => {
      const updatedShipment = await tx.shipment.update({
        where: { id: shipmentId },
        data: {
          status: dto.status,
          timeline: nextTimeline as any,
        },
      });

      await tx.sellerOrder.update({
        where: { id: shipment.sellerOrderId },
        data: {
          status: mappedOrderStatus,
          ...(dto.status === ShipmentStatus.DELIVERED ? { deliveredAt: new Date() } : {}),
        },
      });

      if (dto.status === ShipmentStatus.DELIVERED) {
        await tx.payout.updateMany({
          where: { sellerOrderId: shipment.sellerOrderId },
          data: { eligibleAfter: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
        });
      }

      return updatedShipment;
    });
  }
}
