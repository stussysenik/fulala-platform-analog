import { Injectable, Inject, Logger, UnauthorizedException, ConflictException } from '@nestjs/common'
import { Effect } from 'effect'
import { Database, DATA_TOKEN } from '../db/database.js'
import { DbError } from '../db/errors.js'
import type { NewUser, NewSession } from '../db/schema.ts'
import type { Role } from '@fulala/domain'
import { hashPassword, verifyPassword, generateToken } from './password.js'
import type { SafeUser } from './auth.types.js'
import { toSafe } from './auth.types.js'

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7 // 7 days

export interface AuthResult {
  user: SafeUser
  sessionToken: string
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(@Inject(DATA_TOKEN) private readonly database: Database) {}

  /** Register a staff account. Email must be unique. */
  async register(input: { email: string; name: string; password: string; role?: Role }): Promise<AuthResult> {
    const program = Effect.gen(this, function* () {
      const existing = yield* this.database.getUserByEmail(input.email)
      if (existing) return yield* Effect.fail(new ConflictException('email already registered'))

      const now = Date.now()
      const user: NewUser = {
        id: crypto.randomUUID(),
        email: input.email,
        name: input.name,
        passwordHash: hashPassword(input.password),
        role: input.role ? input.role : 'waiter',
        isActive: true,
        storeId: null,
        createdAt: now,
        updatedAt: now,
      }
      yield* this.database.createUser(user)
      return yield* this.createSessionForUser(toSafe(user))
    })

    return Effect.runPromise(program).catch((err: unknown) => {
      if (err instanceof ConflictException) throw err
      this.logger.error(`register failed: ${String(err)}`)
      throw new ConflictException('registration failed')
    })
  }

  /** Log in with email + password. Constant-time failure path. */
  async login(email: string, password: string): Promise<AuthResult> {
    const program = Effect.gen(this, function* () {
      const user = yield* this.database.getUserByEmail(email)
      // Constant-time failure: still hash to reduce timing leaks.
      if (!user?.isActive) {
        hashPassword(password)
        return yield* Effect.fail(new UnauthorizedException('invalid credentials'))
      }
      if (!verifyPassword(password, user.passwordHash)) {
        return yield* Effect.fail(new UnauthorizedException('invalid credentials'))
      }
      return yield* this.createSessionForUser(toSafe(user))
    })

    return Effect.runPromise(program).catch((err: unknown) => {
      if (err instanceof UnauthorizedException) throw err
      this.logger.error(`login failed: ${String(err)}`)
      throw new UnauthorizedException('invalid credentials')
    })
  }

  /** Resolve the user behind a session token, or null. */
  async resolveUser(token: string): Promise<SafeUser | null> {
    if (!token) return null
    const program = Effect.gen(this, function* () {
      yield* this.database.purgeExpiredSessions()
      const session = yield* this.database.getSessionByToken(token)
      if (!session || session.expiresAt < Date.now()) return null
      const user = yield* this.database.getUserById(session.userId)
      if (!user?.isActive) return null
      return toSafe(user)
    })

    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`resolveUser failed: ${String(err)}`)
      return null
    })
  }

  /** Destroy a session (logout). */
  async logout(token: string): Promise<void> {
    const program = Effect.gen(this, function* () {
      yield* this.database.purgeExpiredSessions()
      yield* this.database.deleteSession(token)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`logout failed: ${String(err)}`)
    })
  }

  private createSessionForUser(user: SafeUser): Effect.Effect<AuthResult, DbError> {
    const raw = generateToken()
    const session: NewSession = {
      id: crypto.randomUUID(),
      userId: user.id,
      token: raw,
      expiresAt: Date.now() + SESSION_TTL_MS,
      createdAt: Date.now(),
    }
    return Effect.gen(this, function* () {
      yield* this.database.createSession(session)
      return { user, sessionToken: raw }
    })
  }
}
