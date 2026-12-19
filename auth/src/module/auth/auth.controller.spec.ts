import { Test } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  const service = { login: jest.fn(), refreshToken: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    }).compile();
    controller = module.get(AuthController);
  });

  it('login returns the token pair from the service', async () => {
    service.login.mockResolvedValue({ access: 'a', refresh: 'r' });
    const dto = { login: 'petr', password: '1' };

    expect(await controller.login(dto)).toEqual({ access: 'a', refresh: 'r' });
    expect(service.login).toHaveBeenCalledWith(dto);
  });

  it('refresh delegates to refreshToken', async () => {
    service.refreshToken.mockResolvedValue({ access: 'a2', refresh: 'r2' });

    expect(await controller.refresh({ refresh: 'r' })).toEqual({ access: 'a2', refresh: 'r2' });
    expect(service.refreshToken).toHaveBeenCalledWith({ refresh: 'r' });
  });
});
