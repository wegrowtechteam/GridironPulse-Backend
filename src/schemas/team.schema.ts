import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type TeamDocument = HydratedDocument<Team>;

@Schema({ timestamps: true })
export class Team {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  abbr: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true, enum: ['AFC', 'NFC'] })
  conference: string;

  @Prop({ required: true, enum: ['North', 'South', 'East', 'West'] })
  division: string;

  @Prop({ required: true })
  accentColor: string;

  @Prop({ required: true })
  secondaryColor: string;

  @Prop({
    type: {
      wins: Number,
      losses: Number,
      ties: Number,
    },
    required: true,
  })
  record: { wins: number; losses: number; ties: number };

  @Prop({
    type: {
      epaPerPlay: Number,
      successRate: Number,
      proe: Number,
      passEpa: Number,
      rushEpa: Number,
      redZoneTdPct: Number,
      thirdDownPct: Number,
      earlyDownEpa: Number,
      twoMinuteEpa: Number,
      garbageFilteredEpa: Number,
      pointsPerGame: Number,
    },
    required: true,
  })
  offense: {
    epaPerPlay: number;
    successRate: number;
    proe: number;
    passEpa: number;
    rushEpa: number;
    redZoneTdPct: number;
    thirdDownPct: number;
    earlyDownEpa: number;
    twoMinuteEpa: number;
    garbageFilteredEpa: number;
    pointsPerGame: number;
  };

  @Prop({
    type: {
      epaPerPlayAllowed: Number,
      successRateAllowed: Number,
      pressureRate: Number,
      blitzRate: Number,
      manRate: Number,
      twoHighRate: Number,
      redZoneTdAllowedPct: Number,
      pointsAllowedPerGame: Number,
    },
    required: true,
  })
  defense: {
    epaPerPlayAllowed: number;
    successRateAllowed: number;
    pressureRate: number;
    blitzRate: number;
    manRate: number;
    twoHighRate: number;
    redZoneTdAllowedPct: number;
    pointsAllowedPerGame: number;
  };

  @Prop({
    type: {
      stEpa: Number,
      fieldPositionNetYards: Number,
    },
    required: true,
  })
  specialTeams: {
    stEpa: number;
    fieldPositionNetYards: number;
  };
}

export const TeamSchema = SchemaFactory.createForClass(Team);
