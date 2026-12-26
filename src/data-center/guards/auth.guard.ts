import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '../../auth/auth.module';
import { UserDocument } from '../../schemas/user.schema';

export interface AuthenticatedRequest {
  headers: Record<string, string | undefined>;
  user?: UserDocument | null;
  ip?: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      throw new UnauthorizedException('Authentication required');
    }
    req.user = await this.authService.getUserFromToken(authHeader);
    return true;
  }
}

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      req.user = null;
      return true;
    }
    try {
      req.user = await this.authService.getUserFromToken(authHeader);
    } catch {
      req.user = null;
    }
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      throw new UnauthorizedException('Admin authentication required');
    }
    const user = await this.authService.getUserFromToken(authHeader);
    if (user.role !== 'ADMIN') {
      throw new ForbiddenException('Admin role required');
    }
    req.user = user;
    return true;
  }
}
