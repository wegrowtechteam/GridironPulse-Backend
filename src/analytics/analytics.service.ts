import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Team, TeamDocument } from '../schemas/team.schema';
import { Player, PlayerDocument } from '../schemas/player.schema';
import { Matchup, MatchupDocument } from '../schemas/matchup.schema';
import {
  HistoricalSeason,
  HistoricalSeasonDocument,
} from '../schemas/historical-season.schema';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Team.name) private readonly teamModel: Model<TeamDocument>,
    @InjectModel(Player.name)
    private readonly playerModel: Model<PlayerDocument>,
    @InjectModel(Matchup.name)
    private readonly matchupModel: Model<MatchupDocument>,
    @InjectModel(HistoricalSeason.name)
    private readonly historyModel: Model<HistoricalSeasonDocument>,
  ) {}

  async getDashboard() {
    const [matchups, risers, fallers, topTeams] = await Promise.all([
      this.matchupModel.find().sort({ status: 1 }).lean(),
      this.playerModel.find().sort({ riserDelta: -1 }).limit(5).lean(),
      this.playerModel.find().sort({ riserDelta: 1 }).limit(3).lean(),
      this.teamModel.find().sort({ 'offense.epaPerPlay': -1 }).limit(6).lean(),
    ]);

    return {
      slate: matchups,
      risers,
      fallers,
      topTeams,
      trendingComparisons: [
        {
          label: 'AFC MVP Race',
          aSlug: 'josh-allen',
          bSlug: 'lamar-jackson',
          aName: 'Josh Allen',
          bName: 'Lamar Jackson',
        },
        {
          label: 'WR1 Efficiency',
          aSlug: 'jamarr-chase',
          bSlug: 'justin-jefferson',
          aName: "Ja'Marr Chase",
          bName: 'Justin Jefferson',
        },
        {
          label: 'Workhorse RBs',
          aSlug: 'saquon-barkley',
          bSlug: 'jahmyr-gibbs',
          aName: 'Saquon Barkley',
          bName: 'Jahmyr Gibbs',
        },
      ],
    };
  }

  async search(query: string) {
    const q = (query || '').trim();
    if (!q) {
      return { players: [], teams: [] };
    }
    const regex = new RegExp(q, 'i');
    const [players, teams] = await Promise.all([
      this.playerModel
        .find({ $or: [{ name: regex }, { teamAbbr: regex }, { position: regex }] })
        .limit(8)
        .lean(),
      this.teamModel
        .find({ $or: [{ name: regex }, { city: regex }, { abbr: regex }] })
        .limit(6)
        .lean(),
    ]);
    return { players, teams };
  }

  async getPlayers(filters: {
    position?: string;
    team?: string;
    q?: string;
    sortBy?: string;
  }) {
    const query: Record<string, unknown> = {};
    if (filters.position && filters.position !== 'ALL') {
      query.position = filters.position.toUpperCase();
    }
    if (filters.team && filters.team !== 'ALL') {
      query.teamAbbr = filters.team.toUpperCase();
    }
    if (filters.q) {
      query.name = new RegExp(filters.q.trim(), 'i');
    }

    const sortField =
      filters.sortBy === 'fantasy'
        ? 'metrics.fantasyPtsPerGame'
        : filters.sortBy === 'riser'
          ? 'riserDelta'
          : 'metrics.epaPerPlay';

    return this.playerModel
      .find(query)
      .sort({ [sortField]: -1 })
      .lean();
  }

  async getPlayerBySlug(slug: string) {
    const player = await this.playerModel
      .findOne({ slug: slug.toLowerCase() })
      .lean();
    if (!player) {
      throw new NotFoundException(`Player "${slug}" not found`);
    }
    const comparables = player.comparablePlayers?.length
      ? await this.playerModel
          .find({ slug: { $in: player.comparablePlayers } })
          .lean()
      : [];
    const team = await this.teamModel
      .findOne({ abbr: player.teamAbbr })
      .lean();
    return { player, comparables, team };
  }

  async comparePlayers(slugA: string, slugB: string) {
    const [playerA, playerB] = await Promise.all([
      this.playerModel.findOne({ slug: slugA.toLowerCase() }).lean(),
      this.playerModel.findOne({ slug: slugB.toLowerCase() }).lean(),
    ]);
    if (!playerA || !playerB) {
      throw new NotFoundException('One or both players not found for comparison');
    }
    return { playerA, playerB };
  }

  async getTeams(conference?: string) {
    const query: Record<string, unknown> = {};
    if (conference && conference !== 'ALL') {
      query.conference = conference.toUpperCase();
    }
    return this.teamModel
      .find(query)
      .sort({ 'offense.epaPerPlay': -1 })
      .lean();
  }

  async getTeamByAbbr(abbr: string) {
    const team = await this.teamModel
      .findOne({ abbr: abbr.toUpperCase() })
      .lean();
    if (!team) {
      throw new NotFoundException(`Team "${abbr}" not found`);
    }
    const players = await this.playerModel
      .find({ teamAbbr: team.abbr })
      .sort({ 'metrics.epaPerPlay': -1 })
      .lean();
    return { team, players };
  }

  async getMatchups(status?: string): Promise<Record<string, unknown>[]> {
    const query: Record<string, unknown> = {};
    if (status && status !== 'ALL') {
      query.status = status.toUpperCase();
    }
    const matchups = await this.matchupModel.find(query).lean();
    const teams = await this.teamModel.find().lean();
    const teamMap = new Map(teams.map((t) => [t.abbr, t]));
    return matchups.map((m) => ({
      ...m,
      homeTeam: teamMap.get(m.homeTeamAbbr) || null,
      awayTeam: teamMap.get(m.awayTeamAbbr) || null,
    }));
  }

  async getMatchupBySlug(slug: string) {
    const matchup = await this.matchupModel
      .findOne({ slug: slug.toLowerCase() })
      .lean();
    if (!matchup) {
      throw new NotFoundException(`Matchup "${slug}" not found`);
    }
    const [homeTeam, awayTeam, homePlayers, awayPlayers] = await Promise.all([
      this.teamModel.findOne({ abbr: matchup.homeTeamAbbr }).lean(),
      this.teamModel.findOne({ abbr: matchup.awayTeamAbbr }).lean(),
      this.playerModel.find({ teamAbbr: matchup.homeTeamAbbr }).lean(),
      this.playerModel.find({ teamAbbr: matchup.awayTeamAbbr }).lean(),
    ]);
    return { matchup, homeTeam, awayTeam, homePlayers, awayPlayers };
  }

  async getLabData(position?: string, minHitRate?: number) {
    const query: Record<string, unknown> = {};
    if (position && position !== 'ALL') {
      query.position = position.toUpperCase();
    }
    const players = await this.playerModel
      .find(query)
      .sort({ 'metrics.fantasyProjection': -1 })
      .lean();

    const threshold = Number(minHitRate || 0);
    const props = players.flatMap((p) =>
      (p.propLines || [])
        .filter((prop) => prop.hitRateLast5 >= threshold)
        .map((prop) => ({
          playerSlug: p.slug,
          playerName: p.name,
          position: p.position,
          teamAbbr: p.teamAbbr,
          ...prop,
        })),
    );

    return { projections: players, props };
  }

  async getHistory(filters: { season?: number; team?: string; q?: string }) {
    const query: Record<string, unknown> = {};
    if (filters.season) {
      query.season = Number(filters.season);
    }
    if (filters.team && filters.team !== 'ALL') {
      query.teamAbbr = filters.team.toUpperCase();
    }
    if (filters.q) {
      const regex = new RegExp(filters.q.trim(), 'i');
      query.$or = [
        { teamName: regex },
        { qbLeader: regex },
        { playoffResult: regex },
        { draftHighlight: regex },
      ];
    }
    return this.historyModel
      .find(query)
      .sort({ season: -1, wins: -1 })
      .lean();
  }

  async exportPlayersCsv(): Promise<string> {
    const players = await this.playerModel
      .find()
      .sort({ 'metrics.epaPerPlay': -1 })
      .lean();
    const header = [
      'Name',
      'Position',
      'Team',
      'EPA/Play',
      'SuccessRate%',
      'CPOE',
      'TargetShare%',
      'AirYardsShare%',
      'RedZoneUsage%',
      'FantasyPPG',
      'FantasyProj',
    ].join(',');

    const rows = players.map((p) =>
      [
        `"${p.name}"`,
        p.position,
        p.teamAbbr,
        p.metrics.epaPerPlay,
        p.metrics.successRate,
        p.metrics.cpoe,
        p.metrics.targetShare,
        p.metrics.airYardsShare,
        p.metrics.redZoneUsagePct,
        p.metrics.fantasyPtsPerGame,
        p.metrics.fantasyProjection,
      ].join(','),
    );
    return [header, ...rows].join('\n');
  }
}
