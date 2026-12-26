import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { Team, TeamDocument } from '../schemas/team.schema';
import { Player, PlayerDocument } from '../schemas/player.schema';
import { Matchup, MatchupDocument } from '../schemas/matchup.schema';
import {
  HistoricalSeason,
  HistoricalSeasonDocument,
} from '../schemas/historical-season.schema';
import { User, UserDocument } from '../schemas/user.schema';
import {
  SEED_HISTORICAL_SEASONS,
  SEED_MATCHUPS,
  SEED_PLAYERS,
  SEED_TEAMS,
} from './seed-data';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectModel(Team.name) private readonly teamModel: Model<TeamDocument>,
    @InjectModel(Player.name)
    private readonly playerModel: Model<PlayerDocument>,
    @InjectModel(Matchup.name)
    private readonly matchupModel: Model<MatchupDocument>,
    @InjectModel(HistoricalSeason.name)
    private readonly historyModel: Model<HistoricalSeasonDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedIfEmpty();
  }

  async seedIfEmpty(): Promise<void> {
    const teamCount = await this.teamModel.countDocuments();
    if (teamCount === 0) {
      await this.teamModel.insertMany(SEED_TEAMS);
      this.logger.log(`Seeded ${SEED_TEAMS.length} NFL teams`);
    }

    const playerCount = await this.playerModel.countDocuments();
    if (playerCount === 0) {
      await this.playerModel.insertMany(SEED_PLAYERS);
      this.logger.log(`Seeded ${SEED_PLAYERS.length} NFL players`);
    }

    const matchupCount = await this.matchupModel.countDocuments();
    if (matchupCount === 0) {
      await this.matchupModel.insertMany(SEED_MATCHUPS);
      this.logger.log(`Seeded ${SEED_MATCHUPS.length} weekly matchups`);
    }

    const historyCount = await this.historyModel.countDocuments();
    if (historyCount === 0) {
      await this.historyModel.insertMany(SEED_HISTORICAL_SEASONS);
      this.logger.log(
        `Seeded ${SEED_HISTORICAL_SEASONS.length} historical season records`,
      );
    }

    const userCount = await this.userModel.countDocuments();
    if (userCount === 0) {
      const passwordHash = await bcrypt.hash('Gridiron2025!', 10);
      await this.userModel.create({
        email: 'demo@gridironpulse.io',
        name: 'Alex Mercer (Syndicate Demo)',
        passwordHash,
        tier: 'SYNDICATE',
        billingCycle: 'ANNUAL',
        apiKey: 'gp_live_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c',
        addOns: ['Draft & Combine Kit', 'Playoffs & Super Bowl Pack'],
      });
      this.logger.log('Seeded demo Syndicate user (demo@gridironpulse.io)');
    }
  }
}
