import { Inject, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { InternalAccountService } from '../../internal/account/account.service';
import { REDIS_TOKEN } from '../../config/redis/redis.constant';
import { SignInDto } from './dto/sign-in.dto';
import { JwtDto, RefreshJwtDto } from './dto/jwt.dto';

type Payload = { userId: string; login: string };

@Injectable()
export class AuthService {
  constructor(
    @Inject(REDIS_TOKEN) private readonly redis: Redis,
    private readonly accountServiceInternal: InternalAccountService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  private async issueTokens(payload: Payload): Promise<JwtDto> {
    const algorithm = this.config.getOrThrow('JWT_ALG');
    const access = this.jwtService.sign(payload, {
      secret: this.config.get('JWT_ACCESS_SECRET'),
      algorithm,
      expiresIn: this.config.get('JWT_ACCESS_EXP'),
    });
    const refresh = this.jwtService.sign(payload, {
      secret: this.config.get('JWT_REFRESH_SECRET'),
      algorithm,
      expiresIn: this.config.get('JWT_REFRESH_EXP'),
    });
    // userId -> refresh-токен
    await this.redis.set(payload.userId, refresh);
    return { access, refresh };
  }

  async login(params: SignInDto): Promise<JwtDto> {
    const isPasswordCorrect = await this.accountServiceInternal.verification(params);
    if (!isPasswordCorrect) throw new UnauthorizedException();

    // userId сначала ищем в Redis, чтобы не ходить в Account лишний раз
    let userId = await this.redis.get(params.login);
    if (!userId) {
      const { items } = await this.accountServiceInternal.getUsersByFilter({ login: params.login });
      if (!items.length) throw new NotFoundException('user not found');
      userId = items[0].userId;
      await this.redis.set(params.login, userId); // login -> userId
    }

    return this.issueTokens({ login: params.login, userId });
  }

  async refreshToken(params: RefreshJwtDto): Promise<JwtDto> {
    let payload: Payload;
    try {
      payload = this.jwtService.verify(params.refresh, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        algorithms: [this.config.getOrThrow('JWT_ALG')],
      });
    } catch {
      throw new UnauthorizedException();
    }

    const { items } = await this.accountServiceInternal.getUsersByFilter({ userIds: [payload.userId] });
    if (!items.length) throw new NotFoundException('user not found');

    return this.issueTokens({ login: items[0].login, userId: items[0].userId });
  }
}
