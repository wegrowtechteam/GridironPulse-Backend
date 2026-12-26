import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProductPurchaseDocument = HydratedDocument<ProductPurchase>;

@Schema({ timestamps: true })
export class ProductPurchase {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'DataProduct', required: true })
  productId: Types.ObjectId;

  @Prop({ required: true })
  amount: number;

  @Prop({ default: 'USD' })
  currency: string;

  @Prop({
    required: true,
    enum: ['PENDING', 'COMPLETED', 'REFUNDED', 'FAILED'],
    default: 'COMPLETED',
  })
  paymentStatus: 'PENDING' | 'COMPLETED' | 'REFUNDED' | 'FAILED';

  @Prop({ required: true })
  paymentReference: string;

  @Prop({ default: () => new Date() })
  purchasedAt: Date;
}

export const ProductPurchaseSchema =
  SchemaFactory.createForClass(ProductPurchase);
