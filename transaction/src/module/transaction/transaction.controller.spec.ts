import { Test } from '@nestjs/testing';
import { TransactionController } from './transaction.controller';
import { TransactionService } from './transaction.service';
import { BalanceChangedStatus, TransactionType } from './transaction.types';

describe('TransactionController', () => {
  let controller: TransactionController;
  const service = { create: jest.fn(), getTransaction: jest.fn(), getTransactions: jest.fn(), updateStatus: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [TransactionController],
      providers: [{ provide: TransactionService, useValue: service }],
    }).compile();
    controller = module.get(TransactionController);
  });

  it('create delegates to the service', async () => {
    service.create.mockResolvedValue([{ id: 't1' }]);
    const dto = { userId: 'u', amount: '1', transactionType: TransactionType.DEPOSIT };
    expect(await controller.create(dto)).toEqual([{ id: 't1' }]);
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('getOne passes the id', async () => {
    service.getTransaction.mockResolvedValue({ id: 't1' });
    expect(await controller.getOne('t1')).toEqual({ id: 't1' });
    expect(service.getTransaction).toHaveBeenCalledWith('t1');
  });

  it('getTransactions passes the query', async () => {
    service.getTransactions.mockResolvedValue({ items: [], total: 0 });
    await controller.getTransactions({ take: 5 });
    expect(service.getTransactions).toHaveBeenCalledWith({ take: 5 });
  });

  it('BalanceChanged event updates the status', async () => {
    const data = { transactionId: 't1', status: BalanceChangedStatus.COMPLETED };
    await controller.onBalanceChanged(data);
    expect(service.updateStatus).toHaveBeenCalledWith(data);
  });
});
