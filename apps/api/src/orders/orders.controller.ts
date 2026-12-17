import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateOrderDto, SellerOrderActionDto } from './orders.dto';
import { OrdersService } from './orders.service';

@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @UseGuards(JwtAuthGuard)
  @Post('orders')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.ordersService.createOrder(user.userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders')
  getMyOrders(@CurrentUser() user: AuthUser) {
    return this.ordersService.getBuyerOrders(user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders/:id')
  getMyOrder(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.getBuyerOrderById(user.userId, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SELLER)
  @Get('seller/orders')
  getSellerOrders(@CurrentUser() user: AuthUser) {
    return this.ordersService.getSellerOrders(user.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SELLER)
  @Patch('seller/orders/:id')
  updateSellerOrder(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: SellerOrderActionDto,
  ) {
    return this.ordersService.updateSellerOrder(user.userId, id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/orders')
  getAdminOrders(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('problemsOnly') problemsOnly?: string,
  ) {
    return this.ordersService.listAllForAdmin({
      search,
      status,
      problemsOnly: problemsOnly === 'true',
    });
  }
}
