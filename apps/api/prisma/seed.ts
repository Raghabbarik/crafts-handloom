import {
  OrderPaymentStatus,
  PayoutStatus,
  PrismaClient,
  ProductStatus,
  SellerOrderStatus,
  SellerStatus,
  ShipmentStatus,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding KalaSetu sample data...');

  const categories = [
    {
      slug: 'handloom-sarees',
      nameEn: 'Handloom Sarees',
      nameHi: 'हैंडलूम साड़ियाँ',
      nameOr: 'ହସ୍ତତନ୍ତ ଶାଢ଼ୀ',
      description: 'Sambalpuri, Bomkai, and Kotpad pit-loom weaves from Odisha',
      isSample: true,
    },
    {
      slug: 'pattachitra-art',
      nameEn: 'Pattachitra Art',
      nameHi: 'पट्टचित्र कला',
      nameOr: 'ପଟ୍ଟଚିତ୍ର କଳା',
      description: 'Traditional cloth-based scroll paintings from Raghurajpur',
      isSample: true,
    },
    {
      slug: 'dokra-metalcraft',
      nameEn: 'Dokra Metalcraft',
      nameHi: 'डोकरा धातु शिल्प',
      nameOr: 'ଡୋକରା ଧାତୁ ଶିଳ୍ପ',
      description: 'Lost-wax brass casting by tribal & village artisans',
      isSample: true,
    },
    {
      slug: 'applique-chandua',
      nameEn: 'Applique (Chandua)',
      nameHi: 'एप्लिक (चंदुआ)',
      nameOr: 'ଚାନ୍ଦୁଆ କଳା',
      description: 'Vibrant stitched fabric craft from Pipili',
      isSample: true,
    },
    {
      slug: 'natural-dyed-stoles',
      nameEn: 'Natural-Dyed Stoles',
      nameHi: 'प्राकृतिक रंगे स्टोल',
      nameOr: 'ପ୍ରାକୃତିକ ରଙ୍ଗ ଷ୍ଟୋଲ୍',
      description: 'Aal-root and indigo dyed cotton & tussar stoles',
      isSample: true,
    },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
  }

  const buyer = await prisma.user.upsert({
    where: { mobile: '9861000001' },
    update: {},
    create: {
      name: '[SAMPLE] Ananya Mohanty',
      mobile: '9861000001',
      email: 'buyer@kalasetu.example',
      role: UserRole.BUYER,
      language: 'en',
      addressLine: 'Plot 42, Saheed Nagar',
      city: 'Bhubaneswar',
      district: 'Khordha',
      state: 'Odisha',
      pincode: '751007',
      isSample: true,
    },
  });

  const admin = await prisma.user.upsert({
    where: { mobile: '9861000099' },
    update: {},
    create: {
      name: '[SAMPLE] Satyajit Patnaik (Field Verifier)',
      mobile: '9861000099',
      email: 'admin@kalasetu.example',
      role: UserRole.ADMIN,
      language: 'en',
      city: 'Bhubaneswar',
      district: 'Khordha',
      state: 'Odisha',
      pincode: '751001',
      isSample: true,
    },
  });

  const sellerUser1 = await prisma.user.upsert({
    where: { mobile: '9861000011' },
    update: {},
    create: {
      name: '[SAMPLE] Prakash Meher',
      mobile: '9861000011',
      email: 'prakash@kalasetu.example',
      role: UserRole.SELLER,
      language: 'or',
      city: 'Barpali',
      district: 'Bargarh',
      state: 'Odisha',
      pincode: '768029',
      isSample: true,
    },
  });

  const sellerUser2 = await prisma.user.upsert({
    where: { mobile: '9861000012' },
    update: {},
    create: {
      name: '[SAMPLE] Subhadra Maharana',
      mobile: '9861000012',
      email: 'subhadra@kalasetu.example',
      role: UserRole.SELLER,
      language: 'or',
      city: 'Raghurajpur',
      district: 'Puri',
      state: 'Odisha',
      pincode: '752012',
      isSample: true,
    },
  });

  const sellerUser3 = await prisma.user.upsert({
    where: { mobile: '9861000013' },
    update: {},
    create: {
      name: '[SAMPLE] Raghunath Rana',
      mobile: '9861000013',
      email: 'raghunath@kalasetu.example',
      role: UserRole.SELLER,
      language: 'or',
      city: 'Sadeibareni',
      district: 'Dhenkanal',
      state: 'Odisha',
      pincode: '759013',
      isSample: true,
    },
  });

  const sellerUser4 = await prisma.user.upsert({
    where: { mobile: '9861000014' },
    update: {},
    create: {
      name: '[SAMPLE] Kalyani Das',
      mobile: '9861000014',
      email: 'kalyani@kalasetu.example',
      role: UserRole.SELLER,
      language: 'or',
      city: 'Pipili',
      district: 'Puri',
      state: 'Odisha',
      pincode: '752104',
      isSample: true,
    },
  });

  const seller1 = await prisma.seller.upsert({
    where: { userId: sellerUser1.id },
    update: {},
    create: {
      userId: sellerUser1.id,
      shopName: '[SAMPLE] Barpali Bandha Looms',
      makerName: 'Prakash Meher',
      bio: 'Third-generation Sambalpuri tie-dye weaver working on a traditional throw-shuttle pit loom in Barpali.',
      photoUrl: '/sample-media/maker-weaver.svg',
      village: 'Barpali',
      district: 'Bargarh',
      state: 'Odisha',
      pincode: '768029',
      gstinOrEnrolment: '21AABCS1429B1Z5 (SAMPLE)',
      hasGstRegistration: true,
      bankAccountName: 'Prakash Meher',
      bankAccountNumber: 'XXXX-XXXX-4821',
      bankIfsc: 'SBIN0001234',
      upiId: 'prakash.sample@okaxis',
      status: SellerStatus.VERIFIED,
      verifiedBy: admin.name,
      verifiedAt: new Date('2026-11-20T10:00:00Z'),
      isSample: true,
    },
  });

  const seller2 = await prisma.seller.upsert({
    where: { userId: sellerUser2.id },
    update: {},
    create: {
      userId: sellerUser2.id,
      shopName: '[SAMPLE] Raghurajpur Chitrakar Studio',
      makerName: 'Subhadra Maharana',
      bio: 'Pattachitra artist crafting natural mineral-pigment scrolls on hand-primed tamarind-gum cotton canvas.',
      photoUrl: '/sample-media/maker-painter.svg',
      village: 'Raghurajpur',
      district: 'Puri',
      state: 'Odisha',
      pincode: '752012',
      gstinOrEnrolment: 'ENR-OD-2026-0042 (Odisha Only)',
      hasGstRegistration: false,
      bankAccountName: 'Subhadra Maharana',
      bankAccountNumber: 'XXXX-XXXX-7719',
      bankIfsc: 'UCBA0000456',
      upiId: 'subhadra.sample@ybl',
      status: SellerStatus.VERIFIED,
      verifiedBy: admin.name,
      verifiedAt: new Date('2026-11-25T11:30:00Z'),
      isSample: true,
    },
  });

  const seller3 = await prisma.seller.upsert({
    where: { userId: sellerUser3.id },
    update: {},
    create: {
      userId: sellerUser3.id,
      shopName: '[SAMPLE] Sadeibareni Dokra Guild',
      makerName: 'Raghunath Rana',
      bio: 'Lost-wax brass casting collective creating heirloom tribal figurines and lamps in Dhenkanal.',
      photoUrl: '/sample-media/maker-dokra.svg',
      village: 'Sadeibareni',
      district: 'Dhenkanal',
      state: 'Odisha',
      pincode: '759013',
      gstinOrEnrolment: '21AACFD9012M1Z2 (SAMPLE)',
      hasGstRegistration: true,
      bankAccountName: 'Sadeibareni Dokra SHG',
      bankAccountNumber: 'XXXX-XXXX-9902',
      bankIfsc: 'SBIN0003344',
      status: SellerStatus.VERIFIED,
      verifiedBy: admin.name,
      verifiedAt: new Date('2026-11-28T09:15:00Z'),
      isSample: true,
    },
  });

  await prisma.seller.upsert({
    where: { userId: sellerUser4.id },
    update: {},
    create: {
      userId: sellerUser4.id,
      shopName: '[SAMPLE] Pipili Chandua Heritage',
      makerName: 'Kalyani Das',
      bio: 'Women-led applique workshop stitching festive canopies, wall hangings, and lanterns.',
      photoUrl: '/sample-media/maker-applique.svg',
      village: 'Pipili',
      district: 'Puri',
      state: 'Odisha',
      pincode: '752104',
      gstinOrEnrolment: 'ENR-OD-2026-0118 (Pending)',
      hasGstRegistration: false,
      bankAccountName: 'Kalyani Das',
      bankAccountNumber: 'XXXX-XXXX-1105',
      bankIfsc: 'BARB0PIPILI',
      status: SellerStatus.PENDING,
      isSample: true,
    },
  });

  const existingProducts = await prisma.product.count();
  if (existingProducts === 0) {
    const p1 = await prisma.product.create({
      data: {
        sellerId: seller1.id,
        name: '[SAMPLE] Sambalpuri Pasapalli Cotton Saree (Terracotta & Indigo)',
        category: 'handloom-sarees',
        district: 'Bargarh',
        priceInr: 4200,
        stock: 5,
        weightGrams: 580,
        dimensions: '5.5m x 1.15m + Blouse piece',
        description:
          'Handwoven 80s count mercerized cotton saree featuring classic Pasapalli checkerboard borders and temple motifs.',
        images: ['/sample-media/saree-pasapalli.svg', '/sample-media/process-loom.svg'],
        status: ProductStatus.APPROVED,
        isSample: true,
        makingStory: {
          create: {
            storyCode: 'KS-MS-PASAPALLI-01',
            makerName: 'Prakash Meher',
            makerPhotoUrl: '/sample-media/maker-weaver.svg',
            village: 'Barpali',
            district: 'Bargarh',
            processSummary:
              'Warp and weft threads were resist-tied by hand in bundles, dyed in terracotta and indigo vats, and woven on a pit loom.',
            daysTaken: 14,
            material: '80s count unbleached cotton yarn from Bargarh cooperative',
            meaning:
              'Pasapalli represents the traditional dice-board pattern symbolizing harmony and precision.',
            processPhotos: [
              '/sample-media/process-tie.svg',
              '/sample-media/process-dye.svg',
              '/sample-media/process-loom.svg',
            ],
            videoUrl: '/sample-media/sample-weaving.mp4',
            makerConsent: true,
            checkedBy: 'Satyajit Patnaik (KalaSetu Field Team)',
            checkedOn: new Date('2026-12-01T10:30:00Z'),
            isSample: true,
          },
        },
      },
    });

    const p2 = await prisma.product.create({
      data: {
        sellerId: seller2.id,
        name: '[SAMPLE] Tree of Life Pattachitra Scroll',
        category: 'pattachitra-art',
        district: 'Puri',
        priceInr: 1850,
        stock: 4,
        weightGrams: 320,
        dimensions: '45cm x 30cm',
        description:
          'Hand-painted Pattachitra on double-layered cotton patti primed with tamarind seed paste and chalk.',
        images: ['/sample-media/pattachitra-tree.svg', '/sample-media/process-pattachitra.svg'],
        status: ProductStatus.APPROVED,
        isSample: true,
        makingStory: {
          create: {
            storyCode: 'KS-MS-PATTACHITRA-02',
            makerName: 'Subhadra Maharana',
            makerPhotoUrl: '/sample-media/maker-painter.svg',
            village: 'Raghurajpur',
            district: 'Puri',
            processSummary:
              'Cotton cloth glued with tamarind paste, stone-burnished, sketched in fine linework, and painted with conch-shell white and lampblack.',
            daysTaken: 9,
            material: 'Hand-primed cotton canvas, conch shell white, geru red, lampblack',
            meaning:
              'The Kalpavriksha (Tree of Life) celebrates ecological abundance and coastal Odisha folklore.',
            processPhotos: [
              '/sample-media/process-pattachitra.svg',
              '/sample-media/pattachitra-tree.svg',
            ],
            videoUrl: '/sample-media/sample-weaving.mp4',
            makerConsent: true,
            checkedBy: 'Satyajit Patnaik (KalaSetu Field Team)',
            checkedOn: new Date('2026-12-02T14:00:00Z'),
            isSample: true,
          },
        },
      },
    });

    await prisma.product.create({
      data: {
        sellerId: seller3.id,
        name: '[SAMPLE] Dokra Brass Tribal Musician Pair',
        category: 'dokra-metalcraft',
        district: 'Dhenkanal',
        priceInr: 1450,
        stock: 8,
        weightGrams: 650,
        dimensions: '18cm x 12cm x 8cm',
        description:
          'One-of-a-kind lost-wax cast brass figurines sculpted from beeswax coils over a clay core.',
        images: ['/sample-media/dokra-musician.svg', '/sample-media/process-dokra.svg'],
        status: ProductStatus.APPROVED,
        isSample: true,
        makingStory: {
          create: {
            storyCode: 'KS-MS-DOKRA-03',
            makerName: 'Raghunath Rana',
            makerPhotoUrl: '/sample-media/maker-dokra.svg',
            village: 'Sadeibareni',
            district: 'Dhenkanal',
            processSummary:
              'Clay core sun-dried, wrapped in hand-rolled beeswax threads, encased in river clay, and fired to pour molten brass.',
            daysTaken: 7,
            material: 'Reclaimed brass, natural beeswax, Brahmani river-bed clay',
            meaning:
              'Depicts village folk musicians celebrating harvest festivals in central Odisha.',
            processPhotos: ['/sample-media/process-dokra.svg', '/sample-media/dokra-musician.svg'],
            videoUrl: '/sample-media/sample-weaving.mp4',
            makerConsent: true,
            checkedBy: 'Satyajit Patnaik (KalaSetu Field Team)',
            checkedOn: new Date('2026-12-04T16:15:00Z'),
            isSample: true,
          },
        },
      },
    });

    await prisma.product.create({
      data: {
        sellerId: seller1.id,
        name: '[SAMPLE] Kotpad Aal-Dyed Organic Cotton Stole',
        category: 'natural-dyed-stoles',
        district: 'Koraput',
        priceInr: 1250,
        stock: 10,
        weightGrams: 240,
        dimensions: '2.0m x 0.70m',
        description:
          'Earthy madder-root (Aal) dyed handspun cotton stole with traditional tribal temple motifs.',
        images: ['/sample-media/stole-kotpad.svg', '/sample-media/process-dye.svg'],
        status: ProductStatus.APPROVED,
        isSample: true,
        makingStory: {
          create: {
            storyCode: 'KS-MS-KOTPAD-04',
            makerName: 'Prakash Meher (with Koraput Partner)',
            makerPhotoUrl: '/sample-media/maker-weaver.svg',
            village: 'Barpali',
            district: 'Koraput',
            processSummary:
              'Yarn treated with castor oil and wood-ash, soaked in fermented Aal root bark for 10 days, then handwoven.',
            daysTaken: 12,
            material: 'Handspun cotton, Aal (Morinda citrifolia) root bark dye',
            meaning:
              'Aal-red is considered auspicious and protective across southern Odisha.',
            processPhotos: ['/sample-media/process-dye.svg', '/sample-media/stole-kotpad.svg'],
            makerConsent: true,
            checkedBy: 'Satyajit Patnaik (KalaSetu Field Team)',
            checkedOn: new Date('2026-12-05T11:00:00Z'),
            isSample: true,
          },
        },
      },
    });

    // Pending approval product for Admin queue demonstration
    await prisma.product.create({
      data: {
        sellerId: seller3.id,
        name: '[SAMPLE] Dokra Peacock Diya Stand (Pending Check)',
        category: 'dokra-metalcraft',
        district: 'Dhenkanal',
        priceInr: 980,
        stock: 6,
        weightGrams: 410,
        dimensions: '15cm x 10cm x 10cm',
        description: 'Hand-cast brass oil lamp stand with spiral Dokra peacock crest.',
        images: ['/sample-media/dokra-musician.svg'],
        status: ProductStatus.PENDING_APPROVAL,
        isSample: true,
        makingStory: {
          create: {
            storyCode: 'KS-MS-PENDING-05',
            makerName: 'Raghunath Rana',
            makerPhotoUrl: '/sample-media/maker-dokra.svg',
            village: 'Sadeibareni',
            district: 'Dhenkanal',
            processSummary: 'Lost-wax brass casting using hand-extruded wax coils.',
            daysTaken: 5,
            material: 'Recycled brass and beeswax',
            meaning: 'Peacock symbolizes auspicious beginnings in Odia households.',
            processPhotos: ['/sample-media/process-dokra.svg'],
            makerConsent: true,
            isSample: true,
          },
        },
      },
    });

    // Sample split order KS101 (2 sellers -> KS101-A & KS101-B)
    const order = await prisma.order.create({
      data: {
        orderNumber: 'KS101',
        buyerId: buyer.id,
        recipientName: '[SAMPLE] Ananya Mohanty',
        recipientMobile: '9861000001',
        addressLine: 'Plot 42, Saheed Nagar',
        city: 'Bhubaneswar',
        state: 'Odisha',
        pincode: '751007',
        subtotalInr: 6050,
        deliveryInr: 160,
        totalInr: 6210,
        paymentStatus: OrderPaymentStatus.PAID,
        isSample: true,
      },
    });

    await prisma.payment.create({
      data: {
        orderId: order.id,
        gatewayReference: 'TEST_PAY_KS101',
        idempotencyKey: 'idem-sample-ks101',
        method: 'TEST_UPI',
        amountInr: 6210,
        status: OrderPaymentStatus.PAID,
        isSample: true,
      },
    });

    const soA = await prisma.sellerOrder.create({
      data: {
        orderId: order.id,
        sellerId: seller1.id,
        subOrderNumber: 'KS101-A',
        subtotalInr: 4200,
        deliveryInr: 80,
        commissionInr: 630,
        tcsInr: 21,
        amountInr: 4280,
        status: SellerOrderStatus.DELIVERED,
        acceptBy: new Date('2026-12-07T10:00:00Z'),
        acceptedAt: new Date('2026-12-06T12:00:00Z'),
        packedAt: new Date('2026-12-06T16:00:00Z'),
        deliveredAt: new Date('2026-12-10T15:00:00Z'),
        isSample: true,
        items: {
          create: [
            {
              productId: p1.id,
              productName: p1.name,
              quantity: 1,
              priceInr: 4200,
            },
          ],
        },
      },
    });

    await prisma.shipment.create({
      data: {
        sellerOrderId: soA.id,
        courierName: 'KalaSetu Test Courier',
        trackingNumber: 'KSTC-KS101-A-4410',
        shippingLabel: 'LBL-KS101-A',
        status: ShipmentStatus.DELIVERED,
        isSample: true,
        timeline: [
          { status: 'LABEL_CREATED', note: 'Parcel split for Barpali Bandha Looms', timestamp: '2026-12-06T11:00:00Z' },
          { status: 'PICKED_UP', note: 'Picked up from Barpali (768029)', timestamp: '2026-12-07T09:30:00Z' },
          { status: 'IN_TRANSIT', note: 'Arrived at Bhubaneswar Hub', timestamp: '2026-12-09T08:15:00Z' },
          { status: 'DELIVERED', note: 'Delivered to buyer', timestamp: '2026-12-10T15:00:00Z' },
        ],
      },
    });

    await prisma.payout.create({
      data: {
        sellerOrderId: soA.id,
        sellerId: seller1.id,
        grossInr: 4200,
        commissionInr: 630,
        taxCollectedInr: 21,
        netPayableInr: 3549,
        status: PayoutStatus.READY_FOR_PAYOUT,
        eligibleAfter: new Date('2026-12-17T15:00:00Z'),
        isSample: true,
      },
    });

    const soB = await prisma.sellerOrder.create({
      data: {
        orderId: order.id,
        sellerId: seller2.id,
        subOrderNumber: 'KS101-B',
        subtotalInr: 1850,
        deliveryInr: 80,
        commissionInr: 278,
        tcsInr: 9,
        amountInr: 1930,
        status: SellerOrderStatus.PLACED_AND_PAID,
        acceptBy: new Date(Date.now() + 18 * 60 * 60 * 1000),
        isSample: true,
        items: {
          create: [
            {
              productId: p2.id,
              productName: p2.name,
              quantity: 1,
              priceInr: 1850,
            },
          ],
        },
      },
    });

    await prisma.shipment.create({
      data: {
        sellerOrderId: soB.id,
        courierName: 'KalaSetu Test Courier',
        trackingNumber: 'KSTC-KS101-B-8821',
        shippingLabel: 'LBL-KS101-B',
        status: ShipmentStatus.LABEL_CREATED,
        isSample: true,
        timeline: [
          { status: 'LABEL_CREATED', note: 'Parcel split for Raghurajpur Chitrakar Studio', timestamp: '2026-12-13T10:00:00Z' },
        ],
      },
    });

    await prisma.payout.create({
      data: {
        sellerOrderId: soB.id,
        sellerId: seller2.id,
        grossInr: 1850,
        commissionInr: 278,
        taxCollectedInr: 9,
        netPayableInr: 1563,
        status: PayoutStatus.ON_HOLD_RETURN_WINDOW,
        eligibleAfter: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        isSample: true,
      },
    });

    await prisma.review.create({
      data: {
        productId: p1.id,
        buyerId: buyer.id,
        rating: 5,
        comment: '[SAMPLE] Gorgeous weave and the QR Making Story card inside the parcel made it a memorable gift.',
        isSample: true,
      },
    });
  }

  console.log('Seed completed.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
