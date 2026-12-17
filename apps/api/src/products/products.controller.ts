import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ApproveProductDto, CreateProductDto, CreateReviewDto, UpdateStockDto } from './products.dto';
import { ProductsService } from './products.service';

@Controller()
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('products')
  search(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('district') district?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('sort') sort?: string,
  ) {
    return this.productsService.searchPublicProducts({
      q,
      category,
      district,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      sort,
    });
  }

  @Get('products/:id')
  getOne(@Param('id') id: string) {
    return this.productsService.getPublicProductById(id);
  }

  @Get('stories/:storyCode')
  getStory(@Param('storyCode') storyCode: string) {
    return this.productsService.getMakingStoryByCode(storyCode);
  }

  @UseGuards(JwtAuthGuard)
  @Post('products/:id/reviews')
  addReview(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.productsService.addReview(user.userId, id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SELLER)
  @Post('seller/products')
  addBySeller(@CurrentUser() user: AuthUser, @Body() dto: CreateProductDto) {
    return this.productsService.addProductBySeller(user.userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SELLER)
  @Patch('seller/products/:id/stock')
  updateStock(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateStockDto,
  ) {
    return this.productsService.updateStock(user.userId, id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/products')
  listForAdmin() {
    return this.productsService.listAllForAdmin();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/products/:id')
  approveOrReject(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body() dto: ApproveProductDto,
  ) {
    return this.productsService.approveOrReject(admin.userId, admin.name, id, dto);
  }
}
