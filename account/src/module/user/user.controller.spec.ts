import { Test } from '@nestjs/testing';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { TransactionType } from './user.types';

describe('UserController', () => {
  let controller: UserController;
  const service = {
    create: jest.fn(), findAll: jest.fn(), verification: jest.fn(),
    remove: jest.fn(), changeBalance: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [UserController],
      providers: [{ provide: UserService, useValue: service }],
    }).compile();
    controller = module.get(UserController);
  });

  it('create delegates to the service', async () => {
    service.create.mockResolvedValue({ userId: 'u1' });
    const dto: any = { login: 'petr' };
    expect(await controller.create(dto)).toEqual({ userId: 'u1' });
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('findAll passes the query filters', async () => {
    service.findAll.mockResolvedValue({ items: [], total: 0 });
    expect(await controller.findAll({ login: 'petr' })).toEqual({ items: [], total: 0 });
    expect(service.findAll).toHaveBeenCalledWith({ login: 'petr' });
  });

  it('verification delegates to the service', async () => {
    service.verification.mockResolvedValue(true);
    expect(await controller.verification({ login: 'a', password: 'b' })).toBe(true);
  });

  it('remove passes the userId', async () => {
    await controller.remove('u1');
    expect(service.remove).toHaveBeenCalledWith('u1');
  });

  it('TransactionSaved event triggers a balance change', async () => {
    const data = { userId: 'u1', amount: '10', transactionId: 't', transactionType: TransactionType.DEPOSIT };
    await controller.onTransactionSaved(data);
    expect(service.changeBalance).toHaveBeenCalledWith(data);
  });
});
