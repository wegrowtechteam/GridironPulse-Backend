import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AdminAuditLogDocument = HydratedDocument<AdminAuditLog>;

@Schema({ timestamps: true })
export class AdminAuditLog {
  @Prop({ required: true })
  adminId: string;

  @Prop({ required: true })
  adminEmail: string;

  @Prop({ required: true })
  action: string;

  @Prop({ required: true })
  targetType: string;

  @Prop({ required: true })
  targetId: string;

  @Prop({ type: Object, default: {} })
  details: Record<string, unknown>;
}

export const AdminAuditLogSchema = SchemaFactory.createForClass(AdminAuditLog);
