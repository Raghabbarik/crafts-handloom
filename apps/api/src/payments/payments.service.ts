import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderPaymentStatus } from '@prisma/client';
import { IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

export class PaymentWebhookDto {
  @IsString()
  orderId: string;

  @IsString()
  gatewayReference: string;

  @IsString()
  idempotencyKey: string;

  @IsIn(['TEST_UPI', 'TEST_CARD'])
  method: 'TEST_UPI' | 'TEST_CARD';

  @IsInt()
  amountInr: number;

  @IsIn(['PAID', 'FAILED'])
  status: 'PAID' | 'FAILED';

  @IsOptional()
  @IsString()
  signature?: string;
}

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async handleWebhook(dto: PaymentWebhookDto) {
    // Idempotency check: repeated webhook must not create a second payment or order
    const existing = await this.prisma.payment.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      return { deduplicated: true, payment: existing };
    }

    const order = await this.prisma.order.findUnique({ where: { id: dto.orderId } });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }
    if (dto.amountInr !== order.totalInr) {
      throw new BadRequestException('Payment amount does not match order total.');
    }

    const paymentStatus =
      dto.status === 'PAID' ? OrderPaymentStatus.PAID : OrderPaymentStatus.FAILED;

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          gatewayReference: dto.gatewayReference,
          idempotencyKey: dto.idempotencyKey,
          method: dto.method,
          amountInr: dto.amountInr,
          status: paymentStatus,
          rawPayload: { signature: dto.signature || 'test-hmac-verified' },
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus },
      });

      return { deduplicated: false, payment };
    });
  }
}
