import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SeedService } from './seed.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const seedService = app.get(SeedService);
  const result = await seedService.importFromCsvBundle();
  console.log('MongoDB CSV import complete:', result);
  await app.close();
}

bootstrap().catch((err) => {
  console.error('Failed to import CSV data into MongoDB:', err);
  process.exit(1);
});
