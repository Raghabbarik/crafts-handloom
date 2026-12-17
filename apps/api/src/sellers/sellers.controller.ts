import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { RegisterSellerDto, UpdateSellerProfileDto, VerifySellerDto } from './sellers.dto';
import { SellersService } from './sellers.service';

@Controller()
export class SellersController {
  constructor(private readonly sellersService: SellersService) {}

  @UseGuards(JwtAuthGuard)
  @Post('sellers/register')
  register(@CurrentUser() user: AuthUser, @Body() dto: RegisterSellerDto) {
    return this.sellersService.register(user.userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SELLER)
  @Get('sellers/me')
  getMine(@CurrentUser() user: AuthUser) {
    return this.sellersService.getMySellerProfile(user.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SELLER)
  @Patch('sellers/me')
  updateMine(@CurrentUser() user: AuthUser, @Body() dto: UpdateSellerProfileDto) {
    return this.sellersService.updateMySellerProfile(user.userId, dto);
  }

  @Get('makers/:id')
  getPublicMaker(@Param('id') id: string) {
    return this.sellersService.getPublicMakerPage(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/sellers')
  listForAdmin() {
    return this.sellersService.listAllSellersForAdmin();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/sellers/:id/verify')
  verify(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body() dto: VerifySellerDto,
  ) {
    return this.sellersService.verifySeller(admin.userId, admin.name, id, dto);
  }
}
