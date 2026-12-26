import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

export type SubscriptionTier = 'ROOKIE' | 'VARSITY' | 'PRO_BETTOR' | 'SYNDICATE';
export type UserRole = 'USER' | 'ADMIN';

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({
    required: true,
    enum: ['USER', 'ADMIN'],
    default: 'USER',
  })
  role: UserRole;

  @Prop({
    required: true,
    enum: ['ROOKIE', 'VARSITY', 'PRO_BETTOR', 'SYNDICATE'],
    default: 'ROOKIE',
  })
  tier: SubscriptionTier;

  @Prop({ enum: ['MONTHLY', 'ANNUAL'], default: 'MONTHLY' })
  billingCycle: 'MONTHLY' | 'ANNUAL';

  @Prop({ default: '' })
  apiKey: string;

  @Prop({ type: [String], default: [] })
  addOns: string[];
}

export const UserSchema = SchemaFactory.createForClass(User);
