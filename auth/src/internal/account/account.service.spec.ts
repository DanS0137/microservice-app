import { InternalAccountService } from './account.service';

describe('InternalAccountService', () => {
  const get = jest.fn();
  const config = { get: (k: string) => (k === 'ACCOUNT_URL' ? 'http://account:9000/api/account' : undefined) };
  const http = { axiosRef: { get } };
  let service: InternalAccountService;

  beforeEach(() => {
    get.mockReset();
    service = new InternalAccountService(config as any, http as any);
  });

  it('verification calls /v1/user/verification with login and password', async () => {
    get.mockResolvedValue({ data: true });

    const res = await service.verification({ login: 'petr', password: '1' });

    expect(res).toBe(true);
    expect(get).toHaveBeenCalledWith('http://account:9000/api/account/v1/user/verification', {
      params: { login: 'petr', password: '1' },
    });
  });

  it('getUsersByFilter calls /v1/user with the filters', async () => {
    get.mockResolvedValue({ data: { items: [], total: 0 } });

    const res = await service.getUsersByFilter({ userIds: ['u1'] });

    expect(res).toEqual({ items: [], total: 0 });
    expect(get).toHaveBeenCalledWith('http://account:9000/api/account/v1/user', { params: { userIds: ['u1'] } });
  });

  it('propagates HTTP errors', async () => {
    get.mockRejectedValue(new Error('404'));
    await expect(service.verification({ login: 'x', password: 'y' })).rejects.toThrow('404');
  });
});
