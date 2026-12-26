import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type MatchupDocument = HydratedDocument<Matchup>;

@Schema({ timestamps: true })
export class Matchup {
  @Prop({ required: true, unique: true, lowercase: true })
  slug: string;

  @Prop({ required: true })
  week: number;

  @Prop({ required: true })
  season: number;

  @Prop({ required: true, enum: ['LIVE', 'UPCOMING', 'FINAL'] })
  status: string;

  @Prop({ required: true })
  kickoffEt: string;

  @Prop({ default: '' })
  quarter: string;

  @Prop({ default: '' })
  clock: string;

  @Prop({ required: true, uppercase: true })
  homeTeamAbbr: string;

  @Prop({ required: true, uppercase: true })
  awayTeamAbbr: string;

  @Prop({ default: 0 })
  homeScore: number;

  @Prop({ default: 0 })
  awayScore: number;

  @Prop({
    type: {
      stadium: String,
      city: String,
      surface: String,
      roof: String,
    },
    required: true,
  })
  venue: {
    stadium: string;
    city: string;
    surface: string;
    roof: string;
  };

  @Prop({
    type: {
      tempF: Number,
      windMph: Number,
      condition: String,
    },
    required: true,
  })
  weather: {
    tempF: number;
    windMph: number;
    condition: string;
  };

  @Prop({
    type: {
      spread: String,
      total: Number,
      impliedHomeTotal: Number,
      impliedAwayTotal: Number,
    },
    required: true,
  })
  bettingContext: {
    spread: string;
    total: number;
    impliedHomeTotal: number;
    impliedAwayTotal: number;
  };

  @Prop({
    type: {
      homeOffVsAwayDefEpa: Number,
      awayOffVsHomeDefEpa: Number,
      paceEdge: String,
      keyMatchupNote: String,
    },
    required: true,
  })
  tacticalEdges: {
    homeOffVsAwayDefEpa: number;
    awayOffVsHomeDefEpa: number;
    paceEdge: string;
    keyMatchupNote: string;
  };
}

export const MatchupSchema = SchemaFactory.createForClass(Matchup);
