import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import {
  ProductAccessType,
  ProductFileType,
  ProductStatus,
} from '../schemas/data-product.schema';
import { SubscriptionTier } from '../../schemas/user.schema';

export class CreateProductDto {
  @IsOptional()
  @IsNumber()
  assetNumber?: number;

  @IsString()
  @MinLength(2)
  title: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @IsString()
  @MinLength(5)
  description: string;

  @IsString()
  categorySlug: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsIn(['PDF', 'CSV', 'XLSX', 'JSON', 'ZIP', 'TXT'])
  fileType: ProductFileType;

  @IsOptional()
  @IsString()
  thumbnail?: string;

  @IsOptional()
  previewData?: {
    type: 'TABLE' | 'TEXT' | 'WATERMARK_PDF';
    columns?: string[];
    rows?: string[][];
    excerpt?: string;
    note?: string;
  };

  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED'])
  status?: ProductStatus;

  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @IsOptional()
  @IsBoolean()
  popular?: boolean;

  @IsOptional()
  @IsNumber()
  displayOrder?: number;

  @IsIn(['FREE', 'SUBSCRIPTION', 'ONE_TIME'])
  accessType: ProductAccessType;

  @IsOptional()
  @IsIn(['ROOKIE', 'VARSITY', 'PRO_BETTOR', 'SYNDICATE'])
  requiredTier?: SubscriptionTier;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsBoolean()
  requiresSignIn?: boolean;

  @IsOptional()
  @IsString()
  currentVersion?: string;
}

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  description?: string;

  @IsOptional()
  @IsString()
  categorySlug?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsIn(['PDF', 'CSV', 'XLSX', 'JSON', 'ZIP', 'TXT'])
  fileType?: ProductFileType;

  @IsOptional()
  @IsString()
  thumbnail?: string;

  @IsOptional()
  previewData?: {
    type: 'TABLE' | 'TEXT' | 'WATERMARK_PDF';
    columns?: string[];
    rows?: string[][];
    excerpt?: string;
    note?: string;
  };

  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED'])
  status?: ProductStatus;

  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @IsOptional()
  @IsBoolean()
  popular?: boolean;

  @IsOptional()
  @IsNumber()
  displayOrder?: number;

  @IsOptional()
  @IsIn(['FREE', 'SUBSCRIPTION', 'ONE_TIME'])
  accessType?: ProductAccessType;

  @IsOptional()
  @IsIn(['ROOKIE', 'VARSITY', 'PRO_BETTOR', 'SYNDICATE'])
  requiredTier?: SubscriptionTier;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsBoolean()
  requiresSignIn?: boolean;

  @IsOptional()
  @IsString()
  currentVersion?: string;
}

export class GrantEntitlementDto {
  @IsString()
  productId: string;

  @IsBoolean()
  isActive: boolean;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class PurchaseProductDto {
  @IsOptional()
  @IsString()
  paymentReference?: string;
}

export class CreateAdminDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  @MinLength(6)
  password: string;
}
