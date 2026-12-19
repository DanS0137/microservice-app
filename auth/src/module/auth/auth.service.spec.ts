import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { InternalAccountService } from '../../internal/account/account.service';
import { REDIS_TOKEN } from '../../config/redis/redis.constant';

const CFG: Record<string, string> = {
  JWT_ALG: 'HS256',
  JWT_ACCESS_SECRET: 'accessSecret',
  JWT_REFRESH_SECRET: 'refreshSecret',
  JWT_ACCESS_EXP: '1h',
  JWT_REFRESH_EXP: '24h',
};
const config = { get: (k: string) => CFG[k], getOrThrow: (k: string) => CFG[k] };
const user = { userId: 'u1', login: 'petr', phone: '9', firstName: 'П', lastName: 'С' };

describe('AuthService', () => {
  let service: AuthService;
  let jwt: JwtService;
  let account: { verification: jest.Mock; getUsersByFilter: jest.Mock };
  let redis: { get: jest.Mock; set: jest.Mock };

  beforeEach(async () => {
    account = { verification: jest.fn(), getUsersByFilter: jest.fn() };
    redis = { get: jest.fn(), set: jest.fn() };

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        JwtService, // настоящий JwtService: проверяем реальные токены
        { provide: InternalAccountService, useValue: account },
        { provide: ConfigService, useValue: config },
        { provide: REDIS_TOKEN, useValue: redis },
      ],
    }).compile();
    service = module.get(AuthService);
    jwt = module.get(JwtService);
  });

  describe('login', () => {
    it('throws UnauthorizedException for a wrong password', async () => {
      account.verification.mockResolvedValue(false);

      await expect(service.login({ login: 'petr', password: 'bad' })).rejects.toBeInstanceOf(UnauthorizedException);
      expect(account.getUsersByFilter).not.toHaveBeenCalled();
    });

    it('on cache miss asks Account for userId, caches login -> userId and issues tokens', async () => {
      account.verification.mockResolvedValue(true);
      redis.get.mockResolvedValue(null);
      account.getUsersByFilter.mockResolvedValue({ items: [user], total: 1 });

      const { access, refresh } = await service.login({ login: 'petr', password: '12345' });

      expect(account.getUsersByFilter).toHaveBeenCalledWith({ login: 'petr' });
      expect(redis.set).toHaveBeenCalledWith('petr', 'u1');
      expect(redis.set).toHaveBeenCalledWith('u1', refresh);
      expect(jwt.verify(access, { secret: 'accessSecret' })).toMatchObject({ userId: 'u1', login: 'petr' });
      expect(jwt.verify(refresh, { secret: 'refreshSecret' })).toMatchObject({ userId: 'u1', login: 'petr' });
    });

    it('on cache hit does not call Account for the user', async () => {
      account.verification.mockResolvedValue(true);
      redis.get.mockResolvedValue('u1');

      const res = await service.login({ login: 'petr', password: '12345' });

      expect(account.getUsersByFilter).not.toHaveBeenCalled();
      expect(jwt.decode(res.access)).toMatchObject({ userId: 'u1', login: 'petr' });
    });

    it('throws NotFoundException if Account does not know the user', async () => {
      account.verification.mockResolvedValue(true);
      redis.get.mockResolvedValue(null);
      account.getUsersByFilter.mockResolvedValue({ items: [], total: 0 });

      await expect(service.login({ login: 'petr', password: '1' })).rejects.toBeInstanceOf(NotFoundException);
    });

    it('signs access and refresh tokens with different secrets', async () => {
      account.verification.mockResolvedValue(true);
      redis.get.mockResolvedValue('u1');

      const { access, refresh } = await service.login({ login: 'petr', password: '1' });

      expect(() => jwt.verify(access, { secret: 'refreshSecret' })).toThrow();
      expect(() => jwt.verify(refresh, { secret: 'accessSecret' })).toThrow();
    });
  });

  describe('refreshToken', () => {
    const issueRefresh = (payload: object, secret = 'refreshSecret', opts = {}) =>
      jwt.sign(payload, { secret, ...opts });

    it('issues a new token pair for a valid refresh token', async () => {
      account.getUsersByFilter.mockResolvedValue({ items: [user], total: 1 });
      const refresh = issueRefresh({ userId: 'u1', login: 'petr' });

      const res = await service.refreshToken({ refresh });

      expect(account.getUsersByFilter).toHaveBeenCalledWith({ userIds: ['u1'] });
      expect(jwt.verify(res.access, { secret: 'accessSecret' })).toMatchObject({ userId: 'u1' });
      expect(redis.set).toHaveBeenCalledWith('u1', res.refresh);
    });

    it('rejects garbage tokens', async () => {
      await expect(service.refreshToken({ refresh: 'garbage' })).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a token signed with a wrong secret', async () => {
      const refresh = issueRefresh({ userId: 'u1', login: 'petr' }, 'otherSecret');
      await expect(service.refreshToken({ refresh })).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an expired token', async () => {
      const refresh = issueRefresh({ userId: 'u1', login: 'petr' }, 'refreshSecret', { expiresIn: '-10s' });
      await expect(service.refreshToken({ refresh })).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('throws NotFoundException if the user was deleted', async () => {
      account.getUsersByFilter.mockResolvedValue({ items: [], total: 0 });
      const refresh = issueRefresh({ userId: 'u1', login: 'petr' });
      await expect(service.refreshToken({ refresh })).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
