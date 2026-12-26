import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type HistoricalSeasonDocument = HydratedDocument<HistoricalSeason>;

@Schema({ timestamps: true })
export class HistoricalSeason {
  @Prop({ required: true })
  season: number;

  @Prop({ required: true, uppercase: true })
  teamAbbr: string;

  @Prop({ required: true })
  teamName: string;

  @Prop({ required: true })
  wins: number;

  @Prop({ required: true })
  losses: number;

  @Prop({ required: true })
  playoffResult: string;

  @Prop({ required: true })
  offEpaPerPlay: number;

  @Prop({ required: true })
  defEpaPerPlay: number;

  @Prop({ required: true })
  pointDiff: number;

  @Prop({ required: true })
  qbLeader: string;

  @Prop({ required: true })
  draftHighlight: string;

  @Prop({ required: true })
  firstRoundPick: string;
}

export const HistoricalSeasonSchema =
  SchemaFactory.createForClass(HistoricalSeason);
