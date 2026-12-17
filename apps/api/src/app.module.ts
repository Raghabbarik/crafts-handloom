import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { PayoutsModule } from './payouts/payouts.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { ReportsModule } from './reports/reports.module';
import { ReturnsModule } from './returns/returns.module';
import { SellersModule } from './sellers/sellers.module';
import { ShipmentsModule } from './shipments/shipments.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    SellersModule,
    ProductsModule,
    OrdersModule,
    PaymentsModule,
    ShipmentsModule,
    ReturnsModule,
    PayoutsModule,
    ReportsModule,
  ],
})
export class AppModule {}
