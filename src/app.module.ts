import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuthModule } from './auth/auth.module';
import { DataCenterModule } from './data-center/data-center.module';

let memoryServer: MongoMemoryServer | null = null;

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const logger = new Logger('Database');
        const useInMemory =
          config.get<string>('USE_IN_MEMORY_MONGO') === 'true';

        if (useInMemory) {
          if (!memoryServer) {
            memoryServer = await MongoMemoryServer.create();
          }
          const uri = memoryServer.getUri('gridironpulse');
          logger.log(`Using in-memory MongoDB at ${uri}`);
          return { uri };
        }

        const uri =
          config.get<string>('MONGODB_URI') ||
          'mongodb://localhost:27017/gridironpulse';
        logger.log(`Connecting to MongoDB at ${uri}`);
        return { uri };
      },
    }),
    AnalyticsModule,
    AuthModule,
    DataCenterModule,
  ],
})
export class AppModule {}
