import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { DataCenterService, UploadedFilePayload } from './data-center.service';
import { AdminGuard, AuthenticatedRequest } from './guards/auth.guard';
import {
  CreateAdminDto,
  CreateProductDto,
  GrantEntitlementDto,
  UpdateProductDto,
} from './dto/data-center.dto';
import { UserDocument } from '../schemas/user.schema';

@ApiTags('Admin Data Center')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin/data-center')
export class AdminDataCenterController {
  constructor(private readonly dataCenterService: DataCenterService) {}

  @Get('products')
  @ApiOperation({
    summary: 'List all Data Center products (including draft/unpublished/archived)',
  })
  listProducts() {
    return this.dataCenterService.adminListProducts();
  }

  @Post('products')
  @ApiOperation({ summary: 'Create a new Data Center downloadable product' })
  createProduct(
    @Body() dto: CreateProductDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.dataCenterService.createProduct(dto, req.user as UserDocument);
  }

  @Patch('products/:id')
  @ApiOperation({
    summary: 'Update product metadata, pricing, access rules, or publish status',
  })
  updateProduct(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.dataCenterService.updateProduct(
      id,
      dto,
      req.user as UserDocument,
    );
  }

  @Post('products/:id/files')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        version: { type: 'string' },
      },
    },
  })
  @ApiOperation({
    summary: 'Upload or replace the private file for a product',
  })
  uploadFile(
    @Param('id') id: string,
    @UploadedFile() file: UploadedFilePayload,
    @Body('version') version: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.dataCenterService.uploadProductFile(
      id,
      file,
      version,
      req.user as UserDocument,
    );
  }

  @Get('reports')
  @ApiOperation({
    summary: 'Get downloads, purchases, revenue, and audit log reports',
  })
  getReports() {
    return this.dataCenterService.getReports();
  }

  @Get('users/:userId/entitlements')
  @ApiOperation({
    summary: "View a user's entitlements and purchase history",
  })
  getUserEntitlements(@Param('userId') userId: string) {
    return this.dataCenterService.getUserEntitlements(userId);
  }

  @Post('users/:userId/entitlements')
  @ApiOperation({
    summary: 'Grant or revoke manual product access for a user',
  })
  grantOrRevokeEntitlement(
    @Param('userId') userId: string,
    @Body() dto: GrantEntitlementDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.dataCenterService.grantOrRevokeEntitlement(
      userId,
      dto,
      req.user as UserDocument,
    );
  }

  @Post('admins')
  @ApiOperation({
    summary: 'Create a new admin account with email and password',
  })
  createAdmin(
    @Body() dto: CreateAdminDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.dataCenterService.createAdminUser(
      dto,
      req.user as UserDocument,
    );
  }
}
