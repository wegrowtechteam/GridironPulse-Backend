import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type DownloadLogDocument = HydratedDocument<DownloadLog>;

@Schema({ timestamps: true })
export class DownloadLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  userId?: Types.ObjectId;

  @Prop({ default: 'anonymous' })
  userEmail: string;

  @Prop({ type: Types.ObjectId, ref: 'DataProduct', required: true })
  productId: Types.ObjectId;

  @Prop({ required: true })
  productSlug: string;

  @Prop({ required: true })
  fileVersion: string;

  @Prop({ default: () => new Date() })
  downloadedAt: Date;

  @Prop({ default: '' })
  ipAddress: string;

  @Prop({ default: '' })
  userAgent: string;
}

export const DownloadLogSchema = SchemaFactory.createForClass(DownloadLog);
