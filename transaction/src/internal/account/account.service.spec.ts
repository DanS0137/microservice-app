import { InternalAccountService } from './account.service';

describe('InternalAccountService', () => {
  const get = jest.fn();
  const config = { get: (k: string) => (k === 'ACCOUNT_URL' ? 'http://account:9000/api/account' : undefined) };
  let service: InternalAccountService;

  beforeEach(() => {
    get.mockReset();
    service = new InternalAccountService(config as any, { axiosRef: { get } } as any);
  });

  it('getUsersByFilter calls /v1/user with the filters', async () => {
    get.mockResolvedValue({ data: { items: [], total: 0 } });

    const res = await service.getUsersByFilter({ userIds: ['u1', 'u2'] });

    expect(res).toEqual({ items: [], total: 0 });
    expect(get).toHaveBeenCalledWith('http://account:9000/api/account/v1/user', { params: { userIds: ['u1', 'u2'] } });
  });

  it('propagates HTTP errors', async () => {
    get.mockRejectedValue(new Error('503'));
    await expect(service.getUsersByFilter({ userIds: ['u'] })).rejects.toThrow('503');
  });
});
