import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PlayerDocument = HydratedDocument<Player>;

@Schema({ timestamps: true })
export class Player {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true, enum: ['QB', 'RB', 'WR', 'TE'] })
  position: string;

  @Prop({ required: true, uppercase: true })
  teamAbbr: string;

  @Prop({ required: true })
  jerseyNumber: number;

  @Prop({ required: true })
  age: number;

  @Prop({ required: true })
  experience: number;

  @Prop({
    type: {
      epaPerPlay: Number,
      cpoe: Number,
      successRate: Number,
      targetShare: Number,
      airYardsShare: Number,
      wopr: Number,
      redZoneUsagePct: Number,
      routeParticipationPct: Number,
      yardsPerRouteRun: Number,
      snapSharePct: Number,
      fantasyPtsPerGame: Number,
      fantasyProjection: Number,
    },
    required: true,
  })
  metrics: {
    epaPerPlay: number;
    cpoe: number;
    successRate: number;
    targetShare: number;
    airYardsShare: number;
    wopr: number;
    redZoneUsagePct: number;
    routeParticipationPct: number;
    yardsPerRouteRun: number;
    snapSharePct: number;
    fantasyPtsPerGame: number;
    fantasyProjection: number;
  };

  @Prop({
    type: {
      overall: Number,
      efficiency: Number,
      volume: Number,
      explosiveness: Number,
    },
    required: true,
  })
  percentiles: {
    overall: number;
    efficiency: number;
    volume: number;
    explosiveness: number;
  };

  @Prop({ default: 0 })
  riserDelta: number;

  @Prop({
    type: [
      {
        week: Number,
        opponent: String,
        fantasyPts: Number,
        epa: Number,
        usage: Number,
        yards: Number,
        touchdowns: Number,
      },
    ],
    default: [],
  })
  weeklyTrends: Array<{
    week: number;
    opponent: string;
    fantasyPts: number;
    epa: number;
    usage: number;
    yards: number;
    touchdowns: number;
  }>;

  @Prop({
    type: {
      homeEpa: Number,
      awayEpa: Number,
      domeEpa: Number,
      outdoorEpa: Number,
      vsManEpa: Number,
      vsZoneEpa: Number,
    },
    required: true,
  })
  splits: {
    homeEpa: number;
    awayEpa: number;
    domeEpa: number;
    outdoorEpa: number;
    vsManEpa: number;
    vsZoneEpa: number;
  };

  @Prop({
    type: [
      {
        market: String,
        line: Number,
        hitRateLast5: Number,
        hitRateLast10: Number,
        hitRateSeason: Number,
        projectedValue: Number,
      },
    ],
    default: [],
  })
  propLines: Array<{
    market: string;
    line: number;
    hitRateLast5: number;
    hitRateLast10: number;
    hitRateSeason: number;
    projectedValue: number;
  }>;

  @Prop({ type: [String], default: [] })
  comparablePlayers: string[];
}

export const PlayerSchema = SchemaFactory.createForClass(Player);
