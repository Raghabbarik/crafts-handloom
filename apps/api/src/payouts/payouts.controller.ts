import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PayoutsService, ReleasePayoutDto } from './payouts.service';

@Controller()
export class PayoutsController {
  constructor(private readonly payoutsService: PayoutsService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SELLER)
  @Get('seller/payouts')
  getSellerPayouts(@CurrentUser() user: AuthUser) {
    return this.payoutsService.getSellerPayouts(user.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/payouts')
  listForAdmin() {
    return this.payoutsService.listAllForAdmin();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/payouts/:id/pay')
  release(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body() dto: ReleasePayoutDto,
  ) {
    return this.payoutsService.releasePayout(admin.userId, id, dto);
  }
}
