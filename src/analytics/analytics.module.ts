import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Team, TeamSchema } from '../schemas/team.schema';
import { Player, PlayerSchema } from '../schemas/player.schema';
import { Matchup, MatchupSchema } from '../schemas/matchup.schema';
import {
  HistoricalSeason,
  HistoricalSeasonSchema,
} from '../schemas/historical-season.schema';
import { User, UserSchema } from '../schemas/user.schema';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { SeedService } from '../seed/seed.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Team.name, schema: TeamSchema },
      { name: Player.name, schema: PlayerSchema },
      { name: Matchup.name, schema: MatchupSchema },
      { name: HistoricalSeason.name, schema: HistoricalSeasonSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, SeedService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
