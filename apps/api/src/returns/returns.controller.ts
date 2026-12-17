import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  AdminReturnUpdateDto,
  CreateReturnDto,
  ReturnsService,
  SellerReturnCommentDto,
} from './returns.service';

@Controller()
export class ReturnsController {
  constructor(private readonly returnsService: ReturnsService) {}

  @UseGuards(JwtAuthGuard)
  @Post('returns')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReturnDto) {
    return this.returnsService.createReturn(user.userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SELLER)
  @Patch('seller/returns/:id/comment')
  sellerComment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: SellerReturnCommentDto,
  ) {
    return this.returnsService.addSellerComment(user.userId, id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/returns')
  listForAdmin() {
    return this.returnsService.listAllForAdmin();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/returns/:id')
  updateByAdmin(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body() dto: AdminReturnUpdateDto,
  ) {
    return this.returnsService.updateByAdmin(admin.userId, admin.name, id, dto);
  }
}
