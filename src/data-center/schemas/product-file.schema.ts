import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProductFileDocument = HydratedDocument<ProductFile>;

@Schema({ timestamps: true })
export class ProductFile {
  @Prop({ type: Types.ObjectId, ref: 'DataProduct', required: true })
  productId: Types.ObjectId;

  @Prop({ required: true })
  storageKey: string;

  @Prop({ required: true })
  originalName: string;

  @Prop({ required: true })
  mimeType: string;

  @Prop({ required: true })
  size: number;

  @Prop({ required: true, default: '1.0.0' })
  version: string;

  @Prop({ default: true })
  isCurrent: boolean;

  @Prop({ default: 'system' })
  uploadedBy: string;
}

export const ProductFileSchema = SchemaFactory.createForClass(ProductFile);
