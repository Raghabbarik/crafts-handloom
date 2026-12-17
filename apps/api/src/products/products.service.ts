import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProductStatus, SellerStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ApproveProductDto, CreateProductDto, CreateReviewDto, UpdateStockDto } from './products.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async searchPublicProducts(query: {
    q?: string;
    category?: string;
    district?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: string;
  }) {
    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.APPROVED,
      seller: { status: SellerStatus.VERIFIED },
    };

    if (query.category && query.category !== 'all') {
      where.category = { equals: query.category, mode: 'insensitive' };
    }
    if (query.district && query.district !== 'all') {
      where.district = { equals: query.district, mode: 'insensitive' };
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.priceInr = {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      };
    }
    if (query.q && query.q.trim()) {
      const term = query.q.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { district: { contains: term, mode: 'insensitive' } },
        { category: { contains: term, mode: 'insensitive' } },
        { makingStory: { makerName: { contains: term, mode: 'insensitive' } } },
        { makingStory: { village: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput =
      query.sort === 'price_asc'
        ? { priceInr: 'asc' }
        : query.sort === 'price_desc'
          ? { priceInr: 'desc' }
          : { createdAt: 'desc' };

    return this.prisma.product.findMany({
      where,
      include: {
        seller: {
          select: {
            id: true,
            shopName: true,
            makerName: true,
            village: true,
            district: true,
            photoUrl: true,
          },
        },
        makingStory: true,
      },
      orderBy,
    });
  }

  async getPublicProductById(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        seller: {
          select: {
            id: true,
            shopName: true,
            makerName: true,
            village: true,
            district: true,
            state: true,
            photoUrl: true,
            bio: true,
            status: true,
          },
        },
        makingStory: true,
        reviews: {
          include: {
            buyer: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return product;
  }

  async getMakingStoryByCode(storyCode: string) {
    const story = await this.prisma.makingStory.findUnique({
      where: { storyCode },
      include: {
        product: {
          include: {
            seller: {
              select: {
                id: true,
                shopName: true,
                makerName: true,
                village: true,
                district: true,
                state: true,
              },
            },
          },
        },
      },
    });
    if (!story) {
      throw new NotFoundException('Making Story not found.');
    }
    return story;
  }

  async addProductBySeller(userId: string, dto: CreateProductDto) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) {
      throw new NotFoundException('Complete seller registration first.');
    }
    if (seller.status !== SellerStatus.VERIFIED) {
      throw new BadRequestException('Your seller account must be verified by KalaSetu Admin before adding products.');
    }
    if (!dto.makerConsent) {
      throw new BadRequestException('Maker written consent is required before creating a Making Story.');
    }

    const storyCode = `KS-MS-${Date.now().toString(36).toUpperCase()}`;

    return this.prisma.product.create({
      data: {
        sellerId: seller.id,
        name: dto.name,
        category: dto.category,
        district: dto.district,
        priceInr: dto.priceInr,
        stock: dto.stock,
        weightGrams: dto.weightGrams || 450,
        dimensions: dto.dimensions || '30x25x5 cm',
        description: dto.description,
        images: dto.images,
        status: ProductStatus.PENDING_APPROVAL,
        makingStory: {
          create: {
            storyCode,
            makerName: dto.makerName,
            makerPhotoUrl: dto.makerPhotoUrl || seller.photoUrl || '/sample-media/maker-weaver.svg',
            village: dto.village,
            district: dto.district,
            processSummary: dto.processSummary,
            daysTaken: dto.daysTaken,
            material: dto.material,
            meaning: dto.meaning,
            processPhotos: dto.processPhotos && dto.processPhotos.length > 0 ? dto.processPhotos : dto.images,
            videoUrl: dto.videoUrl || null,
            makerConsent: dto.makerConsent,
          },
        },
      },
      include: { makingStory: true },
    });
  }

  async updateStock(userId: string, productId: string, dto: UpdateStockDto) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) {
      throw new NotFoundException('Seller profile not found.');
    }
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: seller.id },
    });
    if (!product) {
      throw new NotFoundException('Product not found in your shop.');
    }
    return this.prisma.product.update({
      where: { id: productId },
      data: { stock: dto.stock },
    });
  }

  async addReview(buyerId: string, productId: string, dto: CreateReviewDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return this.prisma.review.create({
      data: {
        productId,
        buyerId,
        rating: dto.rating,
        comment: dto.comment,
      },
      include: {
        buyer: { select: { id: true, name: true } },
      },
    });
  }

  async listAllForAdmin() {
    return this.prisma.product.findMany({
      include: {
        seller: {
          select: { id: true, shopName: true, makerName: true, village: true, district: true },
        },
        makingStory: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approveOrReject(adminId: string, adminName: string, productId: string, dto: ApproveProductDto) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { makingStory: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    if (dto.status === ProductStatus.APPROVED && !product.makingStory?.makerConsent) {
      throw new BadRequestException('Cannot approve a Making Story without maker written consent.');
    }

    const checker = dto.checkedBy?.trim() || adminName;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id: productId },
        data: {
          status: dto.status,
          rejectionNote: dto.rejectionNote || null,
        },
        include: { makingStory: true },
      });

      if (dto.status === ProductStatus.APPROVED && product.makingStory) {
        await tx.makingStory.update({
          where: { id: product.makingStory.id },
          data: {
            checkedBy: checker,
            checkedOn: new Date(),
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: `PRODUCT_${dto.status}`,
          entityType: 'Product',
          entityId: productId,
          details: {
            checkedBy: checker,
            rejectionNote: dto.rejectionNote || null,
          },
        },
      });

      return tx.product.findUnique({
        where: { id: productId },
        include: { makingStory: true, seller: true },
      });
    });
  }
}
