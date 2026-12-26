import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import * as fs from 'fs';
import { DataCenterService } from './data-center.service';
import {
  AuthenticatedRequest,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
} from './guards/auth.guard';
import { PurchaseProductDto } from './dto/data-center.dto';
import { UserDocument } from '../schemas/user.schema';

@ApiTags('Data Center')
@Controller('data-center')
export class DataCenterController {
  constructor(private readonly dataCenterService: DataCenterService) {}

  @Get('landing')
  @ApiOperation({
    summary: 'Data Center landing data: categories, featured, newest, popular',
  })
  getLanding() {
    return this.dataCenterService.getLandingData();
  }

  @Get('categories')
  @ApiOperation({ summary: 'List the six Data Center product categories' })
  getCategories() {
    return this.dataCenterService.getCategories();
  }

  @Get('products')
  @ApiOperation({ summary: 'Browse, search, and filter downloadable products' })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'fileType', required: false })
  @ApiQuery({ name: 'access', required: false })
  @ApiQuery({ name: 'featured', required: false })
  @ApiQuery({ name: 'sort', required: false })
  getProducts(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('fileType') fileType?: string,
    @Query('access') access?: string,
    @Query('featured') featured?: string,
    @Query('sort') sort?: string,
  ) {
    return this.dataCenterService.getProducts({
      category,
      search,
      fileType,
      access,
      featured,
      sort,
    });
  }

  @Get('my-downloads')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'List accessible/purchased assets and download history for user',
  })
  getMyDownloads(@Req() req: AuthenticatedRequest) {
    return this.dataCenterService.getMyDownloads(req.user as UserDocument);
  }

  @Get('files/signed')
  @ApiOperation({
    summary: 'Download a file using a short-lived signed download token',
  })
  async downloadSignedFile(
    @Query('token') token: string,
    @Res({ passthrough: true })
    res: { set: (headers: Record<string, string>) => void },
  ) {
    const file = await this.dataCenterService.resolveSignedDownload(token);
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': `attachment; filename="${file.originalName}"`,
      'Cache-Control': 'no-store',
    });
    const stream = fs.createReadStream(file.absolutePath);
    return new StreamableFile(stream);
  }

  @Get('products/:slug')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Get product details and user access status' })
  getProduct(
    @Param('slug') slug: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.dataCenterService.getProductBySlug(slug, req.user ?? null);
  }

  @Get('products/:id/preview')
  @ApiOperation({
    summary: 'Get safe sample preview without exposing full paid file',
  })
  getPreview(@Param('id') id: string) {
    return this.dataCenterService.getProductPreview(id);
  }

  @Post('products/:id/download')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Verify user access & entitlement and issue a short-lived signed download URL',
  })
  requestDownload(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const userAgent = req.headers['user-agent'] ?? '';
    return this.dataCenterService.requestDownload(
      id,
      req.user ?? null,
      req.ip ?? '',
      userAgent,
    );
  }

  @Post('products/:id/purchase')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Complete a one-time purchase for an asset' })
  purchaseProduct(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: PurchaseProductDto,
  ) {
    return this.dataCenterService.purchaseProduct(
      id,
      req.user as UserDocument,
      dto,
    );
  }
}
