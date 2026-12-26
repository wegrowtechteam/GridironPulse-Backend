import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';

@ApiTags('NFL Analytics')
@Controller()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('health')
  @ApiOperation({ summary: 'Health check' })
  health() {
    return { status: 'ok', service: 'gridironpulse-api' };
  }

  @Get('dashboard')
  @ApiOperation({ summary: 'Home dashboard slate, risers, fallers, and top teams' })
  getDashboard() {
    return this.analyticsService.getDashboard();
  }

  @Get('search')
  @ApiOperation({ summary: 'Quick search across players and teams' })
  @ApiQuery({ name: 'q', required: true })
  search(@Query('q') q: string) {
    return this.analyticsService.search(q);
  }

  @Get('players')
  @ApiOperation({ summary: 'List NFL players with optional filters' })
  getPlayers(
    @Query('position') position?: string,
    @Query('team') team?: string,
    @Query('q') q?: string,
    @Query('sortBy') sortBy?: string,
  ) {
    return this.analyticsService.getPlayers({ position, team, q, sortBy });
  }

  @Get('players/compare')
  @ApiOperation({ summary: 'Compare two players head-to-head' })
  comparePlayers(@Query('a') a: string, @Query('b') b: string) {
    return this.analyticsService.comparePlayers(a, b);
  }

  @Get('players/:slug')
  @ApiOperation({ summary: 'Get individual player profile and splits' })
  getPlayer(@Param('slug') slug: string) {
    return this.analyticsService.getPlayerBySlug(slug);
  }

  @Get('teams')
  @ApiOperation({ summary: 'List NFL teams with situational efficiency metrics' })
  getTeams(@Query('conference') conference?: string) {
    return this.analyticsService.getTeams(conference);
  }

  @Get('teams/:abbr')
  @ApiOperation({ summary: 'Get team analytics and key roster players' })
  getTeam(@Param('abbr') abbr: string) {
    return this.analyticsService.getTeamByAbbr(abbr);
  }

  @Get('matchups')
  @ApiOperation({ summary: 'List weekly matchups with venue, weather, and tactical edges' })
  getMatchups(@Query('status') status?: string): Promise<Record<string, unknown>[]> {
    return this.analyticsService.getMatchups(status);
  }

  @Get('matchups/:slug')
  @ApiOperation({ summary: 'Get detailed weekly matchup preview' })
  getMatchup(@Param('slug') slug: string) {
    return this.analyticsService.getMatchupBySlug(slug);
  }

  @Get('lab/projections')
  @ApiOperation({ summary: 'Fantasy projections and prop hit-rate lab' })
  getLab(
    @Query('position') position?: string,
    @Query('minHitRate') minHitRate?: string,
  ) {
    return this.analyticsService.getLabData(
      position,
      minHitRate ? Number(minHitRate) : 0,
    );
  }

  @Get('history')
  @ApiOperation({ summary: 'Query historical NFL seasons, playoff runs, and draft highlights' })
  getHistory(
    @Query('season') season?: string,
    @Query('team') team?: string,
    @Query('q') q?: string,
  ) {
    return this.analyticsService.getHistory({
      season: season ? Number(season) : undefined,
      team,
      q,
    });
  }

  @Get('exports/players.csv')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="gridironpulse-players.csv"')
  @ApiOperation({ summary: 'Export player efficiency metrics as CSV' })
  exportPlayersCsv() {
    return this.analyticsService.exportPlayersCsv();
  }
}
