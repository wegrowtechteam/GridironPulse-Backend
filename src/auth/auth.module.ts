import {
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  Injectable,
  Module,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import {
  SubscriptionTier,
  User,
  UserDocument,
  UserSchema,
} from '../schemas/user.schema';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  @MinLength(6)
  password: string;
}

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;
}

export class UpgradeTierDto {
  @IsIn(['ROOKIE', 'VARSITY', 'PRO_BETTOR', 'SYNDICATE'])
  tier: SubscriptionTier;

  @IsOptional()
  @IsIn(['MONTHLY', 'ANNUAL'])
  billingCycle?: 'MONTHLY' | 'ANNUAL';
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
  ) {}

  private sanitizeUser(user: UserDocument) {
    return {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role || 'USER',
      tier: user.tier,
      billingCycle: user.billingCycle,
      apiKey: user.apiKey,
      addOns: user.addOns,
    };
  }

  async register(dto: RegisterDto) {
    const existing = await this.userModel.findOne({
      email: dto.email.toLowerCase(),
    });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({
      email: dto.email.toLowerCase(),
      name: dto.name,
      passwordHash,
      tier: 'ROOKIE',
      billingCycle: 'MONTHLY',
    });
    const accessToken = await this.jwtService.signAsync({
      sub: user._id.toString(),
      email: user.email,
      role: user.role || 'USER',
      tier: user.tier,
    });
    return { accessToken, user: this.sanitizeUser(user) };
  }

  async login(dto: LoginDto) {
    const user = await this.userModel.findOne({
      email: dto.email.toLowerCase(),
    });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const accessToken = await this.jwtService.signAsync({
      sub: user._id.toString(),
      email: user.email,
      role: user.role || 'USER',
      tier: user.tier,
    });
    return { accessToken, user: this.sanitizeUser(user) };
  }

  async getUserFromToken(authHeader?: string) {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token');
    }
    const token = authHeader.slice(7);
    const payload = await this.jwtService.verifyAsync<{ sub: string }>(token);
    const user = await this.userModel.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }

  async upgradeTier(authHeader: string | undefined, dto: UpgradeTierDto) {
    const user = await this.getUserFromToken(authHeader);
    user.tier = dto.tier;
    if (dto.billingCycle) {
      user.billingCycle = dto.billingCycle;
    }
    if (dto.tier === 'SYNDICATE' && !user.apiKey) {
      user.apiKey = `gp_live_${crypto.randomBytes(16).toString('hex')}`;
    }
    await user.save();
    return { user: this.sanitizeUser(user) };
  }

  async rotateApiKey(authHeader: string | undefined) {
    const user = await this.getUserFromToken(authHeader);
    user.apiKey = `gp_live_${crypto.randomBytes(16).toString('hex')}`;
    await user.save();
    return { apiKey: user.apiKey, user: this.sanitizeUser(user) };
  }

  getPlans() {
    return [
      {
        id: 'ROOKIE',
        name: 'Rookie',
        badge: 'Free',
        monthlyPrice: 0,
        annualPrice: 0,
        tagline: 'For die-hard NFL fans exploring beyond box scores.',
        features: [
          'Standard box scores & standings',
          'Top-20 leaderboards',
          '1 player comparison per day',
          'Ad-supported experience',
        ],
        exportSupport: 'No exports; community FAQ',
      },
      {
        id: 'VARSITY',
        name: 'Varsity',
        badge: 'Fan & Fantasy',
        monthlyPrice: 9.99,
        annualPrice: 79,
        tagline: 'For fantasy managers seeking volume and usage edges.',
        features: [
          'Ad-free experience',
          'Full advanced stats (EPA, success rate, target share, red-zone)',
          'Unlimited player comparisons',
          'Fantasy projections & weekly email digest',
        ],
        exportSupport: 'Basic CSV downloads (up to 500 rows); email support',
      },
      {
        id: 'PRO_BETTOR',
        name: 'Pro Bettor',
        badge: 'Edge',
        monthlyPrice: 29.99,
        annualPrice: 249,
        tagline: 'For handicappers identifying spread, total & prop edges.',
        features: [
          'Everything in Varsity',
          'Opponent-adjusted metrics & indoor/outdoor/turf splits',
          'Player prop hit-rate tracker (L5 / L10 / Season)',
          'Live Sunday stat alerts & custom query builder',
        ],
        exportSupport: 'Unlimited CSV/Excel exports; priority email support',
      },
      {
        id: 'SYNDICATE',
        name: 'Syndicate & API',
        badge: 'Builders & Media',
        monthlyPrice: 99,
        annualPrice: 899,
        tagline: 'Programmatic REST API, bulk datasets & commercial rights.',
        features: [
          'Everything in Pro Bettor',
          'Programmatic REST API access & key management',
          'Bulk play-by-play datasets (JSON/Parquet)',
          'Embeddable branded chart widgets & commercial rights',
        ],
        exportSupport: 'JSON/Parquet bulk dumps; dedicated Slack/ticket channel',
      },
    ];
  }
}

@ApiTags('Auth & Subscriptions')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new GridironPulse Rookie account' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Sign in with email and password' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  async me(@Headers('authorization') authHeader?: string) {
    const user = await this.authService.getUserFromToken(authHeader);
    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role || 'USER',
        tier: user.tier,
        billingCycle: user.billingCycle,
        apiKey: user.apiKey,
        addOns: user.addOns,
      },
    };
  }

  @Post('upgrade')
  @ApiOperation({ summary: 'Upgrade or switch subscription tier' })
  upgrade(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: UpgradeTierDto,
  ) {
    return this.authService.upgradeTier(authHeader, dto);
  }

  @Post('api-key/rotate')
  @ApiOperation({ summary: 'Generate or rotate Syndicate API key' })
  rotateKey(@Headers('authorization') authHeader?: string) {
    return this.authService.rotateApiKey(authHeader);
  }

  @Get('plans')
  @ApiOperation({ summary: 'List all four GridironPulse subscription tiers' })
  plans() {
    return this.authService.getPlans();
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret:
          config.get<string>('JWT_SECRET') ||
          'gridironpulse-dev-secret-change-in-prod',
        signOptions: { expiresIn: '7d' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, JwtModule, MongooseModule],
})
export class AuthModule {}
