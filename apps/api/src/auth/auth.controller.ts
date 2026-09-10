import { Controller, Post, Get, Body, Res, Req, HttpCode } from '@nestjs/common'
import type { Response, Request } from 'express'
import { AuthService } from './auth.service.js'
import { Public, RequireRole, type AuthRequest } from './session.guard.js'
import type { SafeUser } from './auth.types.js'

const SESSION_COOKIE = 'fulala_session'
const SESSION_MAX_AGE = 1000 * 60 * 60 * 24 * 7

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: { email?: string; password?: string }, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(body.email ?? '', body.password ?? '')
    this.setSession(res, result.sessionToken)
    return { user: result.user }
  }

  @Public()
  @Post('register')
  @HttpCode(201)
  async register(
    @Body() body: { email?: string; name?: string; password?: string; role?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.register({
      email: body.email ?? '',
      name: body.name ?? '',
      password: body.password ?? '',
      role: body.role as SafeUser['role'],
    })
    this.setSession(res, result.sessionToken)
    return { user: result.user }
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request & AuthRequest, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[SESSION_COOKIE]
    if (token) await this.auth.logout(token)
    res.clearCookie(SESSION_COOKIE)
    return null
  }

  @Get('me')
  me(@Req() req: Request & AuthRequest) {
    return { user: req.user ?? null }
  }

  /** Example role-gated route: only owners can list staff. */
  @Get('staff')
  @RequireRole('staff:write')
  staff(@Req() req: Request & AuthRequest) {
    return { user: req.user, message: 'owner-only staff listing' }
  }

  private setSession(res: Response, token: string) {
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: SESSION_MAX_AGE,
      secure: process.env.NODE_ENV === 'production',
    })
  }
}
