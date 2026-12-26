import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { AnalyticsModule } from './analytics.module';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService (MongoDB integration)', () => {
  let mongod: MongoMemoryServer;
  let moduleRef: TestingModule;
  let service: AnalyticsService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri('gridironpulse-test');

    moduleRef = await Test.createTestingModule({
      imports: [MongooseModule.forRoot(uri), AnalyticsModule],
    }).compile();

    await moduleRef.init();
    service = moduleRef.get<AnalyticsService>(AnalyticsService);
  });

  afterAll(async () => {
    await moduleRef.close();
    await mongod.stop();
  });

  it('seeds teams, players, matchups, and returns dashboard data', async () => {
    const dashboard = await service.getDashboard();
    expect(dashboard.slate.length).toBeGreaterThanOrEqual(5);
    expect(dashboard.risers.length).toBeGreaterThanOrEqual(5);
    expect(dashboard.topTeams.length).toBeGreaterThanOrEqual(6);
  });

  it('filters players by position and compares two players', async () => {
    const qbs = await service.getPlayers({ position: 'QB' });
    expect(qbs.length).toBeGreaterThanOrEqual(4);
    expect(qbs.every((p) => p.position === 'QB')).toBe(true);

    const comparison = await service.comparePlayers(
      'josh-allen',
      'lamar-jackson',
    );
    expect(comparison.playerA.name).toBe('Josh Allen');
    expect(comparison.playerB.name).toBe('Lamar Jackson');
  });

  it('filters historical seasons and exports CSV', async () => {
    const history2024 = await service.getHistory({ season: 2024 });
    expect(history2024.length).toBeGreaterThanOrEqual(3);

    const csv = await service.exportPlayersCsv();
    expect(csv).toContain('Name,Position,Team,EPA/Play');
    expect(csv).toContain('Josh Allen');
  });
});
