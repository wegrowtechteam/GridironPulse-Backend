import { Prop, raw, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SubscriptionTier } from '../../schemas/user.schema';

export type DataProductDocument = HydratedDocument<DataProduct>;

export type ProductFileType = 'PDF' | 'CSV' | 'XLSX' | 'JSON' | 'ZIP' | 'TXT';
export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'ARCHIVED';
export type ProductAccessType = 'FREE' | 'SUBSCRIPTION' | 'ONE_TIME';

@Schema({ timestamps: true })
export class DataProduct {
  @Prop()
  assetNumber?: number;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ required: true })
  description: string;

  @Prop({ type: Types.ObjectId, ref: 'DataCategory', required: true })
  categoryId: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true })
  categorySlug: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({
    required: true,
    enum: ['PDF', 'CSV', 'XLSX', 'JSON', 'ZIP', 'TXT'],
  })
  fileType: ProductFileType;

  @Prop({ default: 0 })
  fileSize: number;

  @Prop({ default: '' })
  thumbnail: string;

  @Prop(
    raw({
      type: { type: String, enum: ['TABLE', 'TEXT', 'WATERMARK_PDF'] },
      columns: { type: [String] },
      rows: { type: [[String]] },
      excerpt: { type: String },
      note: { type: String },
    }),
  )
  previewData?: {
    type: 'TABLE' | 'TEXT' | 'WATERMARK_PDF';
    columns?: string[];
    rows?: string[][];
    excerpt?: string;
    note?: string;
  };

  @Prop({
    required: true,
    enum: ['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED'],
    default: 'DRAFT',
  })
  status: ProductStatus;

  @Prop({ default: false })
  featured: boolean;

  @Prop({ default: false })
  popular: boolean;

  @Prop({ default: 0 })
  displayOrder: number;

  @Prop({ default: 0 })
  downloadCount: number;

  @Prop({
    required: true,
    enum: ['FREE', 'SUBSCRIPTION', 'ONE_TIME'],
    default: 'FREE',
  })
  accessType: ProductAccessType;

  @Prop({
    required: true,
    enum: ['ROOKIE', 'VARSITY', 'PRO_BETTOR', 'SYNDICATE'],
    default: 'ROOKIE',
  })
  requiredTier: SubscriptionTier;

  @Prop({ default: 0 })
  price: number;

  @Prop({ default: 'USD' })
  currency: string;

  @Prop({ default: true })
  requiresSignIn: boolean;

  @Prop({ default: '1.0.0' })
  currentVersion: string;

  @Prop({ default: 'system' })
  createdBy: string;
}

export const DataProductSchema = SchemaFactory.createForClass(DataProduct);
