import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type DataCategoryDocument = HydratedDocument<DataCategory>;

@Schema({ timestamps: true })
export class DataCategory {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ required: true })
  description: string;

  @Prop({ default: '' })
  assetRange: string;

  @Prop({ default: 0 })
  displayOrder: number;

  @Prop({ enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' })
  status: 'ACTIVE' | 'INACTIVE';
}

export const DataCategorySchema = SchemaFactory.createForClass(DataCategory);
