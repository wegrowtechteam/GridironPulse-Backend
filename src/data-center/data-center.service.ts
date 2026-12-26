import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import {
  DataCategory,
  DataCategoryDocument,
} from './schemas/data-category.schema';
import {
  DataProduct,
  DataProductDocument,
  ProductFileType,
} from './schemas/data-product.schema';
import {
  ProductFile,
  ProductFileDocument,
} from './schemas/product-file.schema';
import {
  ProductPurchase,
  ProductPurchaseDocument,
} from './schemas/product-purchase.schema';
import {
  UserEntitlement,
  UserEntitlementDocument,
} from './schemas/user-entitlement.schema';
import {
  DownloadLog,
  DownloadLogDocument,
} from './schemas/download-log.schema';
import {
  AdminAuditLog,
  AdminAuditLogDocument,
} from './schemas/admin-audit-log.schema';
import {
  CreateAdminDto,
  CreateProductDto,
  GrantEntitlementDto,
  PurchaseProductDto,
  UpdateProductDto,
} from './dto/data-center.dto';
import {
  SubscriptionTier,
  User,
  UserDocument,
} from '../schemas/user.schema';

const TIER_RANK: Record<SubscriptionTier, number> = {
  ROOKIE: 0,
  VARSITY: 1,
  PRO_BETTOR: 2,
  SYNDICATE: 3,
};

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_EXT_MIMES: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.csv': ['text/csv', 'application/csv', 'text/plain', 'application/vnd.ms-excel'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
  '.json': ['application/json', 'text/plain'],
  '.zip': ['application/zip', 'application/x-zip-compressed'],
  '.txt': ['text/plain'],
};

export interface UploadedFilePayload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class DataCenterService {
  private readonly storageRoot = path.resolve(
    process.cwd(),
    'storage',
    'data-center',
  );

  constructor(
    @InjectModel(DataCategory.name)
    private readonly categoryModel: Model<DataCategoryDocument>,
    @InjectModel(DataProduct.name)
    private readonly productModel: Model<DataProductDocument>,
    @InjectModel(ProductFile.name)
    private readonly fileModel: Model<ProductFileDocument>,
    @InjectModel(ProductPurchase.name)
    private readonly purchaseModel: Model<ProductPurchaseDocument>,
    @InjectModel(UserEntitlement.name)
    private readonly entitlementModel: Model<UserEntitlementDocument>,
    @InjectModel(DownloadLog.name)
    private readonly downloadLogModel: Model<DownloadLogDocument>,
    @InjectModel(AdminAuditLog.name)
    private readonly auditLogModel: Model<AdminAuditLogDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
  ) {
    fs.mkdirSync(this.storageRoot, { recursive: true });
  }

  getStorageRoot(): string {
    return this.storageRoot;
  }

  private slugify(input: string): string {
    return input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  }

  private sanitizeProduct(product: DataProductDocument) {
    return {
      id: product._id.toString(),
      assetNumber: product.assetNumber,
      title: product.title,
      slug: product.slug,
      description: product.description,
      categoryId: product.categoryId?.toString(),
      categorySlug: product.categorySlug,
      tags: product.tags,
      fileType: product.fileType,
      fileSize: product.fileSize,
      thumbnail: product.thumbnail,
      hasPreview: Boolean(product.previewData),
      status: product.status,
      featured: product.featured,
      popular: product.popular,
      displayOrder: product.displayOrder,
      downloadCount: product.downloadCount,
      accessType: product.accessType,
      requiredTier: product.requiredTier,
      price: product.price,
      currency: product.currency,
      requiresSignIn: product.requiresSignIn,
      currentVersion: product.currentVersion,
      updatedAt: (product as unknown as { updatedAt?: Date }).updatedAt,
      createdAt: (product as unknown as { createdAt?: Date }).createdAt,
    };
  }

  private async findProductByIdOrSlug(
    idOrSlug: string,
    publishedOnly = false,
  ): Promise<DataProductDocument> {
    const filter: Record<string, unknown> = Types.ObjectId.isValid(idOrSlug)
      ? { _id: new Types.ObjectId(idOrSlug) }
      : { slug: idOrSlug.toLowerCase() };

    if (publishedOnly) {
      filter.status = 'PUBLISHED';
    }

    const product = await this.productModel.findOne(filter);
    if (!product) {
      throw new NotFoundException(`Product "${idOrSlug}" not found`);
    }
    return product;
  }

  async checkUserAccess(
    product: DataProductDocument,
    user: UserDocument | null,
  ): Promise<{ allowed: boolean; reason: string }> {
    if (product.accessType === 'FREE') {
      if (product.requiresSignIn && !user) {
        return {
          allowed: false,
          reason: 'Sign in required to download this free asset.',
        };
      }
      return { allowed: true, reason: 'Free asset' };
    }

    if (!user) {
      return {
        allowed: false,
        reason: 'Authentication required to access this asset.',
      };
    }

    // Check explicit manual or purchase entitlement first
    const entitlement = await this.entitlementModel.findOne({
      userId: user._id,
      productId: product._id,
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    });
    if (entitlement) {
      return { allowed: true, reason: `Entitlement (${entitlement.grantType})` };
    }

    if (product.accessType === 'SUBSCRIPTION') {
      const userRank = TIER_RANK[user.tier] ?? 0;
      const requiredRank = TIER_RANK[product.requiredTier] ?? 0;
      if (userRank >= requiredRank) {
        return {
          allowed: true,
          reason: `Subscription tier ${user.tier} satisfies ${product.requiredTier}`,
        };
      }
      return {
        allowed: false,
        reason: `Requires ${product.requiredTier} subscription tier or higher.`,
      };
    }

    if (product.accessType === 'ONE_TIME') {
      const purchase = await this.purchaseModel.findOne({
        userId: user._id,
        productId: product._id,
        paymentStatus: 'COMPLETED',
      });
      if (purchase) {
        return { allowed: true, reason: 'Completed one-time purchase' };
      }
      return {
        allowed: false,
        reason: `Requires one-time purchase ($${product.price.toFixed(2)} ${product.currency}).`,
      };
    }

    return { allowed: false, reason: 'Access denied' };
  }

  // -------------------- Customer Endpoints --------------------

  async getCategories() {
    const categories = await this.categoryModel
      .find({ status: 'ACTIVE' })
      .sort({ displayOrder: 1 })
      .lean();

    const counts = await this.productModel.aggregate<{
      _id: string;
      count: number;
    }>([
      { $match: { status: 'PUBLISHED' } },
      { $group: { _id: '$categorySlug', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(counts.map((c) => [c._id, c.count]));
    return categories.map((cat) => ({
      id: cat._id.toString(),
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      assetRange: cat.assetRange,
      displayOrder: cat.displayOrder,
      productCount: countMap.get(cat.slug) ?? 0,
    }));
  }

  async getLandingData() {
    const [categories, featured, newest, popular] = await Promise.all([
      this.getCategories(),
      this.productModel
        .find({ status: 'PUBLISHED', featured: true })
        .sort({ displayOrder: 1 })
        .limit(6),
      this.productModel
        .find({ status: 'PUBLISHED' })
        .sort({ createdAt: -1 })
        .limit(6),
      this.productModel
        .find({ status: 'PUBLISHED' })
        .sort({ downloadCount: -1 })
        .limit(6),
    ]);

    return {
      categories,
      featured: featured.map((p) => this.sanitizeProduct(p)),
      newest: newest.map((p) => this.sanitizeProduct(p)),
      popular: popular.map((p) => this.sanitizeProduct(p)),
    };
  }

  async getProducts(query: {
    category?: string;
    search?: string;
    fileType?: string;
    access?: string;
    featured?: string;
    sort?: string;
  }) {
    const filter: Record<string, unknown> = { status: 'PUBLISHED' };

    if (query.category) {
      filter.categorySlug = query.category.toLowerCase();
    }
    if (query.fileType) {
      filter.fileType = query.fileType.toUpperCase();
    }
    if (query.access) {
      const upper = query.access.toUpperCase();
      if (['FREE', 'SUBSCRIPTION', 'ONE_TIME'].includes(upper)) {
        filter.accessType = upper;
      } else if (['ROOKIE', 'VARSITY', 'PRO_BETTOR', 'SYNDICATE'].includes(upper)) {
        filter.requiredTier = upper;
      }
    }
    if (query.featured === 'true') {
      filter.featured = true;
    }
    if (query.search) {
      const regex = new RegExp(query.search.trim(), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { tags: regex }];
    }

    let sortObj: Record<string, 1 | -1> = { displayOrder: 1, assetNumber: 1 };
    if (query.sort === 'newest') {
      sortObj = { createdAt: -1 };
    } else if (query.sort === 'popular') {
      sortObj = { downloadCount: -1 };
    }

    const products = await this.productModel.find(filter).sort(sortObj);
    return products.map((p) => this.sanitizeProduct(p));
  }

  async getProductBySlug(slug: string, user: UserDocument | null) {
    const product = await this.findProductByIdOrSlug(slug, true);
    const access = await this.checkUserAccess(product, user);
    return {
      ...this.sanitizeProduct(product),
      previewData: product.previewData ?? null,
      userAccess: access,
    };
  }

  async getProductPreview(idOrSlug: string) {
    const product = await this.findProductByIdOrSlug(idOrSlug, true);
    if (!product.previewData) {
      return {
        productId: product._id.toString(),
        title: product.title,
        fileType: product.fileType,
        available: false,
        message: 'No sample preview available for this asset.',
      };
    }

    return {
      productId: product._id.toString(),
      title: product.title,
      fileType: product.fileType,
      available: true,
      preview: product.previewData,
    };
  }

  async requestDownload(
    idOrSlug: string,
    user: UserDocument | null,
    ipAddress = '',
    userAgent = '',
  ) {
    const product = await this.findProductByIdOrSlug(idOrSlug, true);
    const access = await this.checkUserAccess(product, user);
    if (!access.allowed) {
      if (!user) {
        throw new UnauthorizedException(access.reason);
      }
      throw new ForbiddenException(access.reason);
    }

    const file = await this.fileModel.findOne({
      productId: product._id,
      isCurrent: true,
    });
    if (!file) {
      throw new NotFoundException(
        'No downloadable file has been uploaded for this product yet.',
      );
    }

    const absolutePath = path.resolve(this.storageRoot, file.storageKey);
    if (!fs.existsSync(absolutePath)) {
      throw new NotFoundException('Stored file is missing on server.');
    }

    await this.downloadLogModel.create({
      userId: user?._id,
      userEmail: user?.email ?? 'anonymous',
      productId: product._id,
      productSlug: product.slug,
      fileVersion: file.version,
      downloadedAt: new Date(),
      ipAddress,
      userAgent,
    });

    await this.productModel.updateOne(
      { _id: product._id },
      { $inc: { downloadCount: 1 } },
    );

    const token = await this.jwtService.signAsync(
      {
        type: 'signed-download',
        productId: product._id.toString(),
        fileId: file._id.toString(),
        userId: user?._id.toString() ?? 'anonymous',
      },
      { expiresIn: '60s' },
    );

    return {
      signedUrl: `/api/data-center/files/signed?token=${token}`,
      expiresInSeconds: 60,
      fileName: file.originalName,
      fileType: product.fileType,
      version: file.version,
      fileSize: file.size,
    };
  }

  async resolveSignedDownload(token: string) {
    if (!token) {
      throw new UnauthorizedException('Missing download token');
    }

    let payload: {
      type: string;
      productId: string;
      fileId: string;
    };
    try {
      payload = await this.jwtService.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Download link expired or invalid');
    }

    if (payload.type !== 'signed-download') {
      throw new UnauthorizedException('Invalid token type');
    }

    const file = await this.fileModel.findById(payload.fileId);
    if (!file || file.productId.toString() !== payload.productId) {
      throw new NotFoundException('File not found');
    }

    const absolutePath = path.resolve(this.storageRoot, file.storageKey);
    if (!absolutePath.startsWith(this.storageRoot) || !fs.existsSync(absolutePath)) {
      throw new NotFoundException('File not found in storage');
    }

    return {
      absolutePath,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
    };
  }

  async purchaseProduct(
    idOrSlug: string,
    user: UserDocument,
    dto: PurchaseProductDto,
  ) {
    const product = await this.findProductByIdOrSlug(idOrSlug, true);
    if (product.accessType !== 'ONE_TIME') {
      throw new BadRequestException(
        'Only ONE_TIME products can be purchased individually.',
      );
    }

    const existing = await this.purchaseModel.findOne({
      userId: user._id,
      productId: product._id,
      paymentStatus: 'COMPLETED',
    });
    if (existing) {
      return {
        alreadyOwned: true,
        purchase: existing,
      };
    }

    const purchase = await this.purchaseModel.create({
      userId: user._id,
      productId: product._id,
      amount: product.price,
      currency: product.currency,
      paymentStatus: 'COMPLETED',
      paymentReference:
        dto.paymentReference ||
        `gp_ord_${crypto.randomBytes(8).toString('hex')}`,
      purchasedAt: new Date(),
    });

    await this.entitlementModel.findOneAndUpdate(
      { userId: user._id, productId: product._id },
      {
        userId: user._id,
        productId: product._id,
        grantType: 'PURCHASE',
        isActive: true,
        grantedBy: 'checkout',
        reason: `Order ${purchase.paymentReference}`,
        expiresAt: null,
      },
      { upsert: true, new: true },
    );

    return {
      alreadyOwned: false,
      purchase,
    };
  }

  async getMyDownloads(user: UserDocument) {
    const [publishedProducts, logs, purchases, entitlements] = await Promise.all([
      this.productModel.find({ status: 'PUBLISHED' }).sort({ displayOrder: 1 }),
      this.downloadLogModel
        .find({ userId: user._id })
        .sort({ downloadedAt: -1 })
        .limit(50),
      this.purchaseModel.find({ userId: user._id, paymentStatus: 'COMPLETED' }),
      this.entitlementModel.find({ userId: user._id, isActive: true }),
    ]);

    const purchasedIds = new Set(purchases.map((p) => p.productId.toString()));
    const entitledIds = new Set(
      entitlements.map((e) => e.productId.toString()),
    );
    const userRank = TIER_RANK[user.tier] ?? 0;

    const accessibleProducts = publishedProducts
      .filter((product) => {
        const pid = product._id.toString();
        if (purchasedIds.has(pid) || entitledIds.has(pid)) return true;
        if (product.accessType === 'FREE') return true;
        if (product.accessType === 'SUBSCRIPTION') {
          return userRank >= (TIER_RANK[product.requiredTier] ?? 0);
        }
        return false;
      })
      .map((p) => this.sanitizeProduct(p));

    return {
      tier: user.tier,
      accessibleProducts,
      downloadHistory: logs.map((log) => ({
        id: log._id.toString(),
        productId: log.productId.toString(),
        productSlug: log.productSlug,
        fileVersion: log.fileVersion,
        downloadedAt: log.downloadedAt,
      })),
    };
  }

  // -------------------- Admin Endpoints --------------------

  private async logAdminAction(
    admin: UserDocument,
    action: string,
    targetType: string,
    targetId: string,
    details: Record<string, unknown> = {},
  ) {
    await this.auditLogModel.create({
      adminId: admin._id.toString(),
      adminEmail: admin.email,
      action,
      targetType,
      targetId,
      details,
    });
  }

  async adminListProducts() {
    const products = await this.productModel
      .find()
      .sort({ displayOrder: 1, createdAt: -1 });
    return products.map((p) => this.sanitizeProduct(p));
  }

  async createProduct(dto: CreateProductDto, admin: UserDocument) {
    const category = await this.categoryModel.findOne({
      slug: dto.categorySlug.toLowerCase(),
    });
    if (!category) {
      throw new BadRequestException(
        `Category "${dto.categorySlug}" does not exist`,
      );
    }

    const slug = (dto.slug ? this.slugify(dto.slug) : this.slugify(dto.title));
    const existing = await this.productModel.findOne({ slug });
    if (existing) {
      throw new ConflictException(`Product with slug "${slug}" already exists`);
    }

    const product = await this.productModel.create({
      assetNumber: dto.assetNumber,
      title: dto.title,
      slug,
      description: dto.description,
      categoryId: category._id,
      categorySlug: category.slug,
      tags: dto.tags ?? [],
      fileType: dto.fileType,
      thumbnail: dto.thumbnail ?? '',
      previewData: dto.previewData,
      status: dto.status ?? 'DRAFT',
      featured: dto.featured ?? false,
      popular: dto.popular ?? false,
      displayOrder: dto.displayOrder ?? 0,
      accessType: dto.accessType,
      requiredTier: dto.requiredTier ?? 'ROOKIE',
      price: dto.price ?? 0,
      requiresSignIn: dto.requiresSignIn ?? true,
      currentVersion: dto.currentVersion ?? '1.0.0',
      createdBy: admin.email,
    });

    await this.logAdminAction(
      admin,
      'CREATE_PRODUCT',
      'DataProduct',
      product._id.toString(),
      { title: product.title, slug: product.slug },
    );

    return this.sanitizeProduct(product);
  }

  async updateProduct(id: string, dto: UpdateProductDto, admin: UserDocument) {
    const product = await this.findProductByIdOrSlug(id, false);

    if (dto.categorySlug) {
      const category = await this.categoryModel.findOne({
        slug: dto.categorySlug.toLowerCase(),
      });
      if (!category) {
        throw new BadRequestException(
          `Category "${dto.categorySlug}" does not exist`,
        );
      }
      product.categoryId = category._id;
      product.categorySlug = category.slug;
    }

    if (dto.title !== undefined) product.title = dto.title;
    if (dto.description !== undefined) product.description = dto.description;
    if (dto.tags !== undefined) product.tags = dto.tags;
    if (dto.fileType !== undefined) product.fileType = dto.fileType;
    if (dto.thumbnail !== undefined) product.thumbnail = dto.thumbnail;
    if (dto.previewData !== undefined) product.previewData = dto.previewData;
    if (dto.status !== undefined) product.status = dto.status;
    if (dto.featured !== undefined) product.featured = dto.featured;
    if (dto.popular !== undefined) product.popular = dto.popular;
    if (dto.displayOrder !== undefined) product.displayOrder = dto.displayOrder;
    if (dto.accessType !== undefined) product.accessType = dto.accessType;
    if (dto.requiredTier !== undefined) product.requiredTier = dto.requiredTier;
    if (dto.price !== undefined) product.price = dto.price;
    if (dto.requiresSignIn !== undefined) {
      product.requiresSignIn = dto.requiresSignIn;
    }
    if (dto.currentVersion !== undefined) {
      product.currentVersion = dto.currentVersion;
    }

    await product.save();

    await this.logAdminAction(
      admin,
      'UPDATE_PRODUCT',
      'DataProduct',
      product._id.toString(),
      { status: product.status, accessType: product.accessType },
    );

    return this.sanitizeProduct(product);
  }

  async uploadProductFile(
    id: string,
    file: UploadedFilePayload,
    version: string | undefined,
    admin: UserDocument,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('File exceeds 50 MB limit');
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const allowedMimes = ALLOWED_EXT_MIMES[ext];
    if (!allowedMimes) {
      throw new BadRequestException(
        `Unsupported file extension "${ext}". Allowed: PDF, CSV, XLS, XLSX, JSON, ZIP, TXT.`,
      );
    }

    if (!allowedMimes.includes(file.mimetype)) {
      throw new BadRequestException(
        `Invalid MIME type "${file.mimetype}" for extension "${ext}".`,
      );
    }

    const product = await this.findProductByIdOrSlug(id, false);
    const nextVersion = version || product.currentVersion || '1.0.0';
    const safeFilename = `${product.slug}-v${nextVersion}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const absolutePath = path.resolve(this.storageRoot, safeFilename);

    fs.writeFileSync(absolutePath, file.buffer);

    await this.fileModel.updateMany(
      { productId: product._id, isCurrent: true },
      { $set: { isCurrent: false } },
    );

    const fileRecord = await this.fileModel.create({
      productId: product._id,
      storageKey: safeFilename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      version: nextVersion,
      isCurrent: true,
      uploadedBy: admin.email,
    });

    const mappedType = ext.replace('.', '').toUpperCase();
    product.fileSize = file.size;
    product.currentVersion = nextVersion;
    if (['PDF', 'CSV', 'XLSX', 'JSON', 'ZIP', 'TXT'].includes(mappedType)) {
      product.fileType = mappedType as ProductFileType;
    }
    await product.save();

    await this.logAdminAction(
      admin,
      'UPLOAD_PRODUCT_FILE',
      'ProductFile',
      fileRecord._id.toString(),
      {
        productId: product._id.toString(),
        originalName: file.originalname,
        version: nextVersion,
        size: file.size,
      },
    );

    return {
      fileId: fileRecord._id.toString(),
      productId: product._id.toString(),
      originalName: fileRecord.originalName,
      mimeType: fileRecord.mimeType,
      size: fileRecord.size,
      version: fileRecord.version,
      isCurrent: fileRecord.isCurrent,
    };
  }

  async getReports() {
    const [
      totalProducts,
      publishedProducts,
      totalDownloads,
      purchases,
      topProducts,
      recentDownloads,
      recentAuditLogs,
    ] = await Promise.all([
      this.productModel.countDocuments(),
      this.productModel.countDocuments({ status: 'PUBLISHED' }),
      this.downloadLogModel.countDocuments(),
      this.purchaseModel.find({ paymentStatus: 'COMPLETED' }),
      this.productModel
        .find()
        .sort({ downloadCount: -1 })
        .limit(10),
      this.downloadLogModel
        .find()
        .sort({ downloadedAt: -1 })
        .limit(20),
      this.auditLogModel
        .find()
        .sort({ createdAt: -1 })
        .limit(20),
    ]);

    const totalRevenue = purchases.reduce((sum, p) => sum + p.amount, 0);

    return {
      summary: {
        totalProducts,
        publishedProducts,
        totalDownloads,
        totalPurchases: purchases.length,
        totalRevenue: Number(totalRevenue.toFixed(2)),
      },
      topProducts: topProducts.map((p) => ({
        id: p._id.toString(),
        title: p.title,
        slug: p.slug,
        downloadCount: p.downloadCount,
        accessType: p.accessType,
        price: p.price,
      })),
      recentDownloads,
      recentAuditLogs,
    };
  }

  async getUserEntitlements(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid userId');
    }
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [entitlements, purchases] = await Promise.all([
      this.entitlementModel.find({ userId: user._id }),
      this.purchaseModel.find({ userId: user._id }),
    ]);

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        tier: user.tier,
        role: user.role,
      },
      entitlements,
      purchases,
    };
  }

  async grantOrRevokeEntitlement(
    userId: string,
    dto: GrantEntitlementDto,
    admin: UserDocument,
  ) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid userId');
    }
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const product = await this.findProductByIdOrSlug(dto.productId, false);

    const entitlement = await this.entitlementModel.findOneAndUpdate(
      { userId: user._id, productId: product._id },
      {
        userId: user._id,
        productId: product._id,
        grantType: 'MANUAL',
        isActive: dto.isActive,
        grantedBy: admin.email,
        reason: dto.reason ?? (dto.isActive ? 'Manual grant' : 'Manual revoke'),
        expiresAt: null,
      },
      { upsert: true, new: true },
    );

    await this.logAdminAction(
      admin,
      dto.isActive ? 'GRANT_ENTITLEMENT' : 'REVOKE_ENTITLEMENT',
      'UserEntitlement',
      entitlement._id.toString(),
      {
        targetUserId: user._id.toString(),
        productId: product._id.toString(),
        reason: dto.reason,
      },
    );

    return entitlement;
  }

  async createAdminUser(dto: CreateAdminDto, admin: UserDocument) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.userModel.findOne({ email });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.userModel.create({
      email,
      name: dto.name,
      passwordHash,
      role: 'ADMIN',
      tier: 'SYNDICATE',
      billingCycle: 'ANNUAL',
    });

    await this.logAdminAction(
      admin,
      'CREATE_ADMIN',
      'User',
      created._id.toString(),
      { email: created.email, name: created.name },
    );

    return {
      id: created._id.toString(),
      email: created.email,
      name: created.name,
      role: created.role,
      tier: created.tier,
    };
  }
}
