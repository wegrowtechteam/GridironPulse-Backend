import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { User, UserSchema } from '../schemas/user.schema';
import {
  DataCategory,
  DataCategorySchema,
} from './schemas/data-category.schema';
import {
  DataProduct,
  DataProductSchema,
} from './schemas/data-product.schema';
import {
  ProductFile,
  ProductFileSchema,
} from './schemas/product-file.schema';
import {
  ProductPurchase,
  ProductPurchaseSchema,
} from './schemas/product-purchase.schema';
import {
  UserEntitlement,
  UserEntitlementSchema,
} from './schemas/user-entitlement.schema';
import {
  DownloadLog,
  DownloadLogSchema,
} from './schemas/download-log.schema';
import {
  AdminAuditLog,
  AdminAuditLogSchema,
} from './schemas/admin-audit-log.schema';
import { DataCenterService } from './data-center.service';
import { DataCenterSeedService } from './data-center.seed.service';
import { DataCenterController } from './data-center.controller';
import { AdminDataCenterController } from './admin-data-center.controller';
import {
  AdminGuard,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
} from './guards/auth.guard';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: DataCategory.name, schema: DataCategorySchema },
      { name: DataProduct.name, schema: DataProductSchema },
      { name: ProductFile.name, schema: ProductFileSchema },
      { name: ProductPurchase.name, schema: ProductPurchaseSchema },
      { name: UserEntitlement.name, schema: UserEntitlementSchema },
      { name: DownloadLog.name, schema: DownloadLogSchema },
      { name: AdminAuditLog.name, schema: AdminAuditLogSchema },
    ]),
  ],
  controllers: [DataCenterController, AdminDataCenterController],
  providers: [
    DataCenterService,
    DataCenterSeedService,
    JwtAuthGuard,
    OptionalJwtAuthGuard,
    AdminGuard,
  ],
  exports: [DataCenterService],
})
export class DataCenterModule {}
