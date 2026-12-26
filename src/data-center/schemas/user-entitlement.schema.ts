import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserEntitlementDocument = HydratedDocument<UserEntitlement>;

@Schema({ timestamps: true })
export class UserEntitlement {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'DataProduct', required: true })
  productId: Types.ObjectId;

  @Prop({ required: true, enum: ['MANUAL', 'PURCHASE'], default: 'MANUAL' })
  grantType: 'MANUAL' | 'PURCHASE';

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: 'system' })
  grantedBy: string;

  @Prop({ default: '' })
  reason: string;

  @Prop({ type: Date, default: null })
  expiresAt: Date | null;
}

export const UserEntitlementSchema =
  SchemaFactory.createForClass(UserEntitlement);
