import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Model } from 'mongoose';
import { getModelToken } from '@nestjs/mongoose';
import { DataCenterModule } from './data-center.module';
import { DataCenterService } from './data-center.service';
import { User, UserDocument } from '../schemas/user.schema';

describe('DataCenterService (MongoDB integration)', () => {
  let mongod: MongoMemoryServer;
  let moduleRef: TestingModule;
  let service: DataCenterService;
  let userModel: Model<UserDocument>;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri('gridironpulse-datacenter-test');

    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        MongooseModule.forRoot(uri),
        DataCenterModule,
      ],
    }).compile();

    await moduleRef.init();
    service = moduleRef.get<DataCenterService>(DataCenterService);
    userModel = moduleRef.get<Model<UserDocument>>(getModelToken(User.name));
  });

  afterAll(async () => {
    await moduleRef.close();
    await mongod.stop();
  });

  it('seeds 6 categories and published products with landing data', async () => {
    const categories = await service.getCategories();
    expect(categories).toHaveLength(6);
    expect(categories.map((c) => c.slug)).toContain('fantasy-redraft');
    expect(categories.map((c) => c.slug)).toContain('planners-api-creator');

    const landing = await service.getLandingData();
    expect(landing.featured.length).toBeGreaterThanOrEqual(3);
    expect(landing.newest.length).toBeGreaterThanOrEqual(5);
  });

  it('filters products and returns safe preview without storageKey', async () => {
    const csvProducts = await service.getProducts({ fileType: 'CSV' });
    expect(csvProducts.length).toBeGreaterThanOrEqual(4);
    expect(csvProducts.every((p) => p.fileType === 'CSV')).toBe(true);

    const searchRes = await service.getProducts({ search: 'Red-Zone' });
    expect(searchRes.length).toBeGreaterThanOrEqual(1);

    const preview = await service.getProductPreview(
      'preseason-top-300-ppr-big-board',
    );
    expect(preview.available).toBe(true);
    expect(JSON.stringify(preview)).not.toContain('storageKey');
  });

  it('allows free download via short-lived signed URL and enforces subscription tiers', async () => {
    const freeRes = await service.requestDownload(
      'preseason-top-300-ppr-big-board',
      null,
      '127.0.0.1',
      'jest',
    );
    expect(freeRes.signedUrl).toContain('/api/data-center/files/signed?token=');
    const token = freeRes.signedUrl.split('token=')[1];
    const resolved = await service.resolveSignedDownload(token);
    expect(resolved.originalName).toBe('preseason-top-300-ppr-big-board.csv');

    const rookie = await userModel.create({
      email: 'rookie@test.io',
      name: 'Rookie User',
      passwordHash: 'hash',
      role: 'USER',
      tier: 'ROOKIE',
    });

    await expect(
      service.requestDownload(
        'red-zone-target-carry-share-leaderboard',
        rookie,
      ),
    ).rejects.toThrow(ForbiddenException);

    rookie.tier = 'VARSITY';
    await rookie.save();

    const varsityRes = await service.requestDownload(
      'red-zone-target-carry-share-leaderboard',
      rookie,
    );
    expect(varsityRes.signedUrl).toContain('/api/data-center/files/signed?token=');
  });

  it('enforces one-time purchase and reflects it in my-downloads', async () => {
    const buyer = await userModel.create({
      email: 'buyer@test.io',
      name: 'Buyer User',
      passwordHash: 'hash',
      role: 'USER',
      tier: 'ROOKIE',
    });

    await expect(
      service.requestDownload('draft-combine-kit-historical-pack', buyer),
    ).rejects.toThrow(ForbiddenException);

    const order = await service.purchaseProduct(
      'draft-combine-kit-historical-pack',
      buyer,
      {},
    );
    expect(order.alreadyOwned).toBe(false);

    const dl = await service.requestDownload(
      'draft-combine-kit-historical-pack',
      buyer,
    );
    expect(dl.fileName).toBe('draft-combine-historical-kit.csv');

    const myDownloads = await service.getMyDownloads(buyer);
    expect(
      myDownloads.accessibleProducts.some(
        (p) => p.slug === 'draft-combine-kit-historical-pack',
      ),
    ).toBe(true);
    expect(myDownloads.downloadHistory.length).toBe(1);
  });

  it('supports admin CRUD, file validation/upload, manual entitlement, and reports', async () => {
    const admin = await userModel.findOne({ email: 'admin@gridironpulse.io' });
    expect(admin).toBeTruthy();

    const created = await service.createProduct(
      {
        title: 'Week 17 Weather Splits CSV',
        description: 'Wind, rain, and cold weather scoring splits dataset.',
        categorySlug: 'betting-props',
        fileType: 'CSV',
        accessType: 'SUBSCRIPTION',
        requiredTier: 'PRO_BETTOR',
        status: 'DRAFT',
      },
      admin!,
    );
    expect(created.status).toBe('DRAFT');

    await expect(
      service.uploadProductFile(
        created.id,
        {
          originalname: 'bad.exe',
          mimetype: 'application/x-msdownload',
          size: 128,
          buffer: Buffer.from('bad'),
        },
        '1.0.0',
        admin!,
      ),
    ).rejects.toThrow(BadRequestException);

    const uploaded = await service.uploadProductFile(
      created.id,
      {
        originalname: 'week17-weather.csv',
        mimetype: 'text/csv',
        size: 32,
        buffer: Buffer.from('Game,Wind\nBUF-NE,18mph\n'),
      },
      '1.0.0',
      admin!,
    );
    expect(uploaded.isCurrent).toBe(true);

    const published = await service.updateProduct(
      created.id,
      { status: 'PUBLISHED' },
      admin!,
    );
    expect(published.status).toBe('PUBLISHED');

    const reports = await service.getReports();
    expect(reports.summary.totalDownloads).toBeGreaterThanOrEqual(3);
    expect(reports.summary.totalPurchases).toBeGreaterThanOrEqual(1);
    expect(reports.recentAuditLogs.length).toBeGreaterThanOrEqual(3);

    const newAdmin = await service.createAdminUser(
      {
        email: 'second-admin@gridironpulse.io',
        name: 'Second Admin',
        password: 'StrongPassword123!',
      },
      admin!,
    );
    expect(newAdmin.role).toBe('ADMIN');
    expect(newAdmin.email).toBe('second-admin@gridironpulse.io');
  });
});
