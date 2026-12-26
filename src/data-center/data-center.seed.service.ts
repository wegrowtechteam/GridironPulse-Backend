import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import {
  DataCategory,
  DataCategoryDocument,
} from './schemas/data-category.schema';
import {
  DataProduct,
  DataProductDocument,
  ProductAccessType,
  ProductFileType,
} from './schemas/data-product.schema';
import {
  ProductFile,
  ProductFileDocument,
} from './schemas/product-file.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { SubscriptionTier } from '../schemas/user.schema';

const SEED_CATEGORIES = [
  {
    name: 'Fantasy Football & Redraft',
    slug: 'fantasy-redraft',
    description:
      'Draft rankings, scoring cheat sheets, auction values, weekly start/sit, waiver guides, bye-week planners, usage trackers, and trade values.',
    assetRange: '1-20',
    displayOrder: 1,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Dynasty & Keeper League',
    slug: 'dynasty-keeper',
    description:
      'Dynasty rankings, rookie mock drafts, age curves, contract/free-agency trackers, salary-cap references, trade calculators, and roster audits.',
    assetRange: '21-35',
    displayOrder: 2,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Sports Betting & Prop Analytics',
    slug: 'betting-props',
    description:
      'Line movement, ATS and totals trends, player prop trackers, weather splits, survivor/pick-em tools, and bankroll/unit-sizing workbooks.',
    assetRange: '36-55',
    displayOrder: 3,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Advanced Team & Player Efficiency',
    slug: 'team-player-efficiency',
    description:
      'Play-by-play archives, EPA/play, success rate, CPOE, PROE, pace, red-zone efficiency, blocking, coverage, and situational performance datasets.',
    assetRange: '56-75',
    displayOrder: 4,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Historical Vault, Draft & Combine',
    slug: 'historical-vault',
    description:
      'Franchise records, playoff box scores, draft history, combine measurements, player comparisons, coaching records, and stadium information.',
    assetRange: '76-90',
    displayOrder: 5,
    status: 'ACTIVE' as const,
  },
  {
    name: 'Printable Planners, API & Creator Assets',
    slug: 'planners-api-creator',
    description:
      'Season schedules, team schedule cards, game-day journals, playoff brackets, API starter notebooks, SQL examples, Sheets templates, and creator assets.',
    assetRange: '91-100',
    displayOrder: 6,
    status: 'ACTIVE' as const,
  },
];

interface SeedProductDef {
  assetNumber: number;
  title: string;
  slug: string;
  description: string;
  categorySlug: string;
  tags: string[];
  fileType: ProductFileType;
  accessType: ProductAccessType;
  requiredTier: SubscriptionTier;
  price: number;
  requiresSignIn: boolean;
  featured: boolean;
  popular: boolean;
  displayOrder: number;
  sampleContent: string;
  sampleFileName: string;
  sampleMimeType: string;
  previewData: {
    type: 'TABLE' | 'TEXT' | 'WATERMARK_PDF';
    columns?: string[];
    rows?: string[][];
    excerpt?: string;
    note?: string;
  };
}

const SEED_PRODUCTS: SeedProductDef[] = [
  {
    assetNumber: 1,
    title: 'Preseason Top 300 PPR Big Board',
    slug: 'preseason-top-300-ppr-big-board',
    description:
      'Complete PPR draft rankings with positional tiers, ADP deltas, and GridironPulse projections.',
    categorySlug: 'fantasy-redraft',
    tags: ['ppr', 'draft', 'rankings', 'redraft'],
    fileType: 'CSV',
    accessType: 'FREE',
    requiredTier: 'ROOKIE',
    price: 0,
    requiresSignIn: false,
    featured: true,
    popular: true,
    displayOrder: 1,
    sampleFileName: 'preseason-top-300-ppr-big-board.csv',
    sampleMimeType: 'text/csv',
    sampleContent:
      'Rank,Player,Position,Team,Tier,PPR_Projection\n1,JaMarr Chase,WR,CIN,1,332.4\n2,Bijan Robinson,RB,ATL,1,318.0\n3,Justin Jefferson,WR,MIN,1,315.2\n',
    previewData: {
      type: 'TABLE',
      columns: ['Rank', 'Player', 'Pos', 'Team', 'Tier', 'PPR Proj'],
      rows: [
        ['1', "Ja'Marr Chase", 'WR', 'CIN', '1', '332.4'],
        ['2', 'Bijan Robinson', 'RB', 'ATL', '1', '318.0'],
        ['3', 'Justin Jefferson', 'WR', 'MIN', '1', '315.2'],
      ],
      note: 'Sample preview (top 3 of 300 rows).',
    },
  },
  {
    assetNumber: 13,
    title: 'Red-Zone Target & Carry Share Leaderboard',
    slug: 'red-zone-target-carry-share-leaderboard',
    description:
      'Inside-the-20 and goal-to-go opportunity shares for RBs, WRs, and TEs.',
    categorySlug: 'fantasy-redraft',
    tags: ['red-zone', 'usage', 'fantasy', 'targets'],
    fileType: 'CSV',
    accessType: 'SUBSCRIPTION',
    requiredTier: 'VARSITY',
    price: 0,
    requiresSignIn: true,
    featured: true,
    popular: false,
    displayOrder: 2,
    sampleFileName: 'red-zone-target-carry-share.csv',
    sampleMimeType: 'text/csv',
    sampleContent:
      'Player,Pos,Team,RZ_Carry_Share,RZ_Target_Share,TDs\nSaquon Barkley,RB,PHI,62.4%,11.2%,13\nAmon-Ra St. Brown,WR,DET,0.0%,31.8%,11\n',
    previewData: {
      type: 'TABLE',
      columns: ['Player', 'Pos', 'Team', 'RZ Carry %', 'RZ Target %', 'TDs'],
      rows: [
        ['Saquon Barkley', 'RB', 'PHI', '62.4%', '11.2%', '13'],
        ['Amon-Ra St. Brown', 'WR', 'DET', '0.0%', '31.8%', '11'],
      ],
      note: 'Varsity tier required for full dataset download.',
    },
  },
  {
    assetNumber: 21,
    title: 'Dynasty Top 250 Overall Startup Rankings',
    slug: 'dynasty-top-250-startup-rankings',
    description:
      '1QB and Superflex startup valuations adjusted for age curve and contract security.',
    categorySlug: 'dynasty-keeper',
    tags: ['dynasty', 'startup', 'rankings'],
    fileType: 'CSV',
    accessType: 'SUBSCRIPTION',
    requiredTier: 'VARSITY',
    price: 0,
    requiresSignIn: true,
    featured: false,
    popular: true,
    displayOrder: 3,
    sampleFileName: 'dynasty-top-250-startup.csv',
    sampleMimeType: 'text/csv',
    sampleContent:
      'Rank,Player,Pos,Age,Value_SF,Value_1QB\n1,Josh Allen,QB,28,9950,7400\n2,Jayden Daniels,QB,24,9650,7150\n',
    previewData: {
      type: 'TABLE',
      columns: ['Rank', 'Player', 'Pos', 'Age', 'SF Value', '1QB Value'],
      rows: [
        ['1', 'Josh Allen', 'QB', '28', '9950', '7400'],
        ['2', 'Jayden Daniels', 'QB', '24', '9650', '7150'],
      ],
    },
  },
  {
    assetNumber: 39,
    title: 'Player Prop Hit-Rate Tracker (L5 / L10 / Season)',
    slug: 'player-prop-hit-rate-tracker',
    description:
      'Informational and entertainment prop hit-rate matrix across passing, rushing, and receiving lines.',
    categorySlug: 'betting-props',
    tags: ['props', 'betting', 'hit-rate'],
    fileType: 'CSV',
    accessType: 'SUBSCRIPTION',
    requiredTier: 'PRO_BETTOR',
    price: 0,
    requiresSignIn: true,
    featured: true,
    popular: true,
    displayOrder: 4,
    sampleFileName: 'player-prop-hit-rate-tracker.csv',
    sampleMimeType: 'text/csv',
    sampleContent:
      'Player,Market,Line,L5_HitRate,L10_HitRate,Season_HitRate\nJosh Allen,Pass Yards,249.5,80%,70%,68%\nLamar Jackson,Rush Yards,49.5,60%,70%,65%\n',
    previewData: {
      type: 'TABLE',
      columns: ['Player', 'Market', 'Line', 'L5', 'L10', 'Season'],
      rows: [
        ['Josh Allen', 'Pass Yards', '249.5', '80%', '70%', '68%'],
        ['Lamar Jackson', 'Rush Yards', '49.5', '60%', '70%', '65%'],
      ],
      note: 'For informational and entertainment purposes only.',
    },
  },
  {
    assetNumber: 57,
    title: 'Team Offensive & Defensive EPA/Play Weekly Log',
    slug: 'team-off-def-epa-weekly-log',
    description:
      'Week-by-week team offensive and defensive EPA/play, success rate, and early-down PROE.',
    categorySlug: 'team-player-efficiency',
    tags: ['epa', 'team-efficiency', 'proe'],
    fileType: 'CSV',
    accessType: 'SUBSCRIPTION',
    requiredTier: 'PRO_BETTOR',
    price: 0,
    requiresSignIn: true,
    featured: true,
    popular: false,
    displayOrder: 5,
    sampleFileName: 'team-epa-weekly-log.csv',
    sampleMimeType: 'text/csv',
    sampleContent:
      'Team,Week,Off_EPA_Play,Def_EPA_Play,PROE\nDET,16,0.19,-0.06,1.8\nBUF,16,0.21,-0.03,3.4\n',
    previewData: {
      type: 'TABLE',
      columns: ['Team', 'Week', 'Off EPA/Play', 'Def EPA/Play', 'PROE'],
      rows: [
        ['DET', '16', '0.19', '-0.06', '1.8'],
        ['BUF', '16', '0.21', '-0.03', '3.4'],
      ],
    },
  },
  {
    assetNumber: 78,
    title: 'Draft & Combine Kit — Historical Picks & AV Pack',
    slug: 'draft-combine-kit-historical-pack',
    description:
      'One-time seasonal bundle with historical NFL draft picks, career Approximate Value, and Combine measurables.',
    categorySlug: 'historical-vault',
    tags: ['draft', 'combine', 'historical', 'bundle'],
    fileType: 'CSV',
    accessType: 'ONE_TIME',
    requiredTier: 'ROOKIE',
    price: 19,
    requiresSignIn: true,
    featured: true,
    popular: true,
    displayOrder: 6,
    sampleFileName: 'draft-combine-historical-kit.csv',
    sampleMimeType: 'text/csv',
    sampleContent:
      'Year,Round,Pick,Player,Pos,Team,Forty_Yd,Career_AV\n2024,1,1,Caleb Williams,QB,CHI,4.59,14\n2024,1,2,Jayden Daniels,QB,WAS,4.47,19\n',
    previewData: {
      type: 'TABLE',
      columns: ['Year', 'Rd', 'Pick', 'Player', 'Pos', '40-Yd', 'AV'],
      rows: [
        ['2024', '1', '1', 'Caleb Williams', 'QB', '4.59', '14'],
        ['2024', '1', '2', 'Jayden Daniels', 'QB', '4.47', '19'],
      ],
      note: 'One-time purchase ($19.00 USD) unlocks lifetime download.',
    },
  },
  {
    assetNumber: 97,
    title: 'SQL Schema & Sample Queries for Play-by-Play DB',
    slug: 'sql-schema-sample-queries-pbp',
    description:
      'Ready-to-run SQL table definitions and analytical queries for EPA, CPOE, and situational splits.',
    categorySlug: 'planners-api-creator',
    tags: ['sql', 'api', 'developer', 'syndicate'],
    fileType: 'TXT',
    accessType: 'SUBSCRIPTION',
    requiredTier: 'SYNDICATE',
    price: 0,
    requiresSignIn: true,
    featured: false,
    popular: false,
    displayOrder: 7,
    sampleFileName: 'pbp-sql-schema-queries.txt',
    sampleMimeType: 'text/plain',
    sampleContent:
      '-- GridironPulse Play-by-Play Sample Query\nSELECT posteam, AVG(epa) AS epa_per_play\nFROM pbp_plays\nWHERE season = 2025 AND play_type IN (\'pass\', \'run\')\nGROUP BY posteam\nORDER BY epa_per_play DESC;\n',
    previewData: {
      type: 'TEXT',
      excerpt:
        'SELECT posteam, AVG(epa) AS epa_per_play FROM pbp_plays WHERE season = 2025 GROUP BY posteam ORDER BY epa_per_play DESC;',
      note: 'Syndicate & API tier required for full SQL starter pack.',
    },
  },
];

@Injectable()
export class DataCenterSeedService implements OnModuleInit {
  private readonly logger = new Logger(DataCenterSeedService.name);
  private readonly storageRoot = path.resolve(
    process.cwd(),
    'storage',
    'data-center',
  );

  constructor(
    @InjectModel(DataCategory.name)
    private readonly categoryModel: Model<DataCategoryDocument>,
    @InjectModel(DataProduct.name)
    private readonly productModel: Model<DataProductDocument>,
    @InjectModel(ProductFile.name)
    private readonly fileModel: Model<ProductFileDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {
    fs.mkdirSync(this.storageRoot, { recursive: true });
  }

  async onModuleInit(): Promise<void> {
    await this.seedIfEmpty();
  }

  async seedIfEmpty(): Promise<void> {
    const adminExists = await this.userModel.findOne({
      email: 'admin@gridironpulse.io',
    });
    if (!adminExists) {
      const passwordHash = await bcrypt.hash('AdminPulse2025!', 10);
      await this.userModel.create({
        email: 'admin@gridironpulse.io',
        name: 'GridironPulse Admin',
        passwordHash,
        role: 'ADMIN',
        tier: 'SYNDICATE',
        billingCycle: 'ANNUAL',
      });
      this.logger.log('Seeded Data Center admin (admin@gridironpulse.io)');
    }

    const catCount = await this.categoryModel.countDocuments();
    if (catCount === 0) {
      await this.categoryModel.insertMany(SEED_CATEGORIES);
      this.logger.log(`Seeded ${SEED_CATEGORIES.length} Data Center categories`);
    }

    const prodCount = await this.productModel.countDocuments();
    if (prodCount === 0) {
      const categories = await this.categoryModel.find();
      const catBySlug = new Map(categories.map((c) => [c.slug, c]));

      for (const item of SEED_PRODUCTS) {
        const category = catBySlug.get(item.categorySlug);
        if (!category) continue;

        const buffer = Buffer.from(item.sampleContent, 'utf-8');
        const storageKey = `seed-${item.sampleFileName}`;
        fs.writeFileSync(path.resolve(this.storageRoot, storageKey), buffer);

        const product = await this.productModel.create({
          assetNumber: item.assetNumber,
          title: item.title,
          slug: item.slug,
          description: item.description,
          categoryId: category._id,
          categorySlug: category.slug,
          tags: item.tags,
          fileType: item.fileType,
          fileSize: buffer.length,
          previewData: item.previewData,
          status: 'PUBLISHED',
          featured: item.featured,
          popular: item.popular,
          displayOrder: item.displayOrder,
          accessType: item.accessType,
          requiredTier: item.requiredTier,
          price: item.price,
          requiresSignIn: item.requiresSignIn,
          currentVersion: '1.0.0',
          createdBy: 'system',
        });

        await this.fileModel.create({
          productId: product._id,
          storageKey,
          originalName: item.sampleFileName,
          mimeType: item.sampleMimeType,
          size: buffer.length,
          version: '1.0.0',
          isCurrent: true,
          uploadedBy: 'system',
        });
      }

      this.logger.log(`Seeded ${SEED_PRODUCTS.length} Data Center products`);
    }
  }
}
