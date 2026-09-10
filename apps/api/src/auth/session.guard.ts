import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, SetMetadata } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { AuthService } from './auth.service.js'
import type { SafeUser } from './auth.types.js'
import type { Role } from '@fulala/domain'
import { can, MIN_ROLE_FOR } from '@fulala/domain'

export const REQUEST_USER = 'user'

export interface AuthRequest {
  user?: SafeUser
}

/** Mark a route as public (no session required). */
export const Public = () => SetMetadata('isPublic', true)

/** Require a minimum role for a route. */
export const RequireRole = (action: keyof typeof MIN_ROLE_FOR) => SetMetadata('requiredRole', action)

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ])
    const req = context.switchToHttp().getRequest<AuthRequest & { cookies?: Record<string, string> }>()
    const token = this.extractToken(req)
    const user = token ? await this.auth.resolveUser(token) : null

    const requiredAction = this.reflector.getAllAndOverride<keyof typeof MIN_ROLE_FOR>('requiredRole', [
      context.getHandler(),
      context.getClass(),
    ])

    // Public routes (e.g. guest QR order creation) allow anonymous access but are
    // still session-aware: if a valid session is present, attach the user so the
    // handler can attribute the action. This mirrors the original Fulala platform,
    // where POST /api/order is public yet reads the Bearer token when present.
    if (isPublic) {
      if (user) req.user = user
      return true
    }

    if (!user) throw new UnauthorizedException('authentication required')
    if (requiredAction && !can(user.role, requiredAction)) {
      throw new UnauthorizedException(`requires ${MIN_ROLE_FOR[requiredAction]} role`)
    }

    req.user = user
    return true
  }

  private extractToken(req: { cookies?: Record<string, string>; headers?: Record<string, unknown> }): string | null {
    // Prefer the parsed cookie (cookie-parser middleware, if present).
    const cookies = req.cookies
    if (cookies?.['fulala_session']) return cookies['fulala_session']
    // Fall back to parsing the Cookie header ourselves — no extra dependency.
    const cookieHeader = (req.headers as { cookie?: string } | undefined)?.cookie
    if (cookieHeader) {
      const match = cookieHeader.match(/(?:^|;\s*)fulala_session=([^;]+)/)
      if (match) return decodeURIComponent(match[1]!)
    }
    const auth = (req.headers as { authorization?: string } | undefined)?.authorization
    if (auth?.startsWith('Bearer ')) return auth.slice(7)
    return null
  }
}
