import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TransactionService } from './transaction.service';
import { TransactionRepository } from './transaction.repository';
import { InternalAccountService } from '../../internal/account/account.service';
import { KafkaService } from '../../config/kafka/kafka.service';
import { TransactionEntity } from './entities/transaction.entity';
import {
  BalanceChangedStatus, EventNameEnum, TransactionStatus, TransactionType,
} from './transaction.types';

const users = (...ids: string[]) => ({ items: ids.map((userId) => ({ userId, login: userId })), total: ids.length });

describe('TransactionService', () => {
  let service: TransactionService;
  let repository: { createTransaction: jest.Mock; updateStatus: jest.Mock; findById: jest.Mock; findByParams: jest.Mock };
  let kafka: { produce: jest.Mock };
  let account: { getUsersByFilter: jest.Mock };
  let seq: number;

  beforeEach(async () => {
    seq = 0;
    repository = {
      createTransaction: jest.fn(async (e) => ({ id: `t${++seq}`, status: TransactionStatus.INPROGRESS, ...e })),
      updateStatus: jest.fn(),
      findById: jest.fn(),
      findByParams: jest.fn(),
    };
    kafka = { produce: jest.fn() };
    account = { getUsersByFilter: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionService,
        { provide: TransactionRepository, useValue: repository },
        { provide: InternalAccountService, useValue: account },
        { provide: KafkaService, useValue: kafka },
      ],
    }).compile();
    service = module.get(TransactionService);
  });

  describe('create: DEPOSIT / WITHDRAWL', () => {
    it('saves DEPOSIT and publishes TransactionSaved', async () => {
      account.getUsersByFilter.mockResolvedValue(users('userId'));

      const res = await service.create({ userId: 'userId', amount: '100', transactionType: TransactionType.DEPOSIT });

      expect(repository.createTransaction).toHaveBeenCalledWith({
        userId: 'userId', amount: '100', type: TransactionType.DEPOSIT,
      });
      expect(kafka.produce).toHaveBeenCalledWith({
        eventName: EventNameEnum.TransactionSaved,
        data: { userId: 'userId', amount: '100', transactionId: 't1', transactionType: TransactionType.DEPOSIT },
      });
      expect(res).toHaveLength(1);
    });

    it('stores WITHDRAWL with a minus sign but publishes a positive amount', async () => {
      account.getUsersByFilter.mockResolvedValue(users('u'));

      await service.create({ userId: 'u', amount: '50', transactionType: TransactionType.WITHDRAWL });

      expect(repository.createTransaction).toHaveBeenCalledWith({ userId: 'u', amount: '-50', type: TransactionType.WITHDRAWL });
      expect(kafka.produce.mock.calls[0][0].data.amount).toBe('50');
    });

    it('fails and publishes nothing when the user does not exist', async () => {
      account.getUsersByFilter.mockResolvedValue(users());

      await expect(
        service.create({ userId: 'x', amount: '1', transactionType: TransactionType.DEPOSIT }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.createTransaction).not.toHaveBeenCalled();
      expect(kafka.produce).not.toHaveBeenCalled();
    });
  });

  describe('create: TRANSFER', () => {
    it('creates a withdrawal for the sender and a deposit for the recipient', async () => {
      account.getUsersByFilter.mockResolvedValue(users('a', 'b'));

      const res = await service.create({
        userId: 'a', amount: '300', transactionType: TransactionType.TRANSFER, recipient: 'b',
      });

      expect(account.getUsersByFilter).toHaveBeenCalledWith({ userIds: ['a', 'b'] });
      expect(repository.createTransaction).toHaveBeenNthCalledWith(1, { userId: 'a', amount: '-300', type: TransactionType.TRANSFER });
      expect(repository.createTransaction).toHaveBeenNthCalledWith(2, { userId: 'b', amount: '300', type: TransactionType.TRANSFER });
      expect(kafka.produce).toHaveBeenCalledTimes(2);
      expect(kafka.produce.mock.calls[0][0].data).toMatchObject({ userId: 'a', transactionType: TransactionType.WITHDRAWL });
      expect(kafka.produce.mock.calls[1][0].data).toMatchObject({ userId: 'b', transactionType: TransactionType.DEPOSIT });
      expect(res).toHaveLength(2);
    });

    it('requires a recipient', async () => {
      await expect(
        service.create({ userId: 'a', amount: '1', transactionType: TransactionType.TRANSFER }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('forbids transfer to yourself', async () => {
      await expect(
        service.create({ userId: 'a', amount: '1', transactionType: TransactionType.TRANSFER, recipient: 'a' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(kafka.produce).not.toHaveBeenCalled();
    });

    it('fails if the recipient does not exist', async () => {
      account.getUsersByFilter.mockResolvedValue(users('a'));

      await expect(
        service.create({ userId: 'a', amount: '1', transactionType: TransactionType.TRANSFER, recipient: 'b' }),
      ).rejects.toThrow('b');
      expect(repository.createTransaction).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus (Saga step)', () => {
    it('COMPLETED event -> COMPLETED status', async () => {
      await service.updateStatus({ transactionId: 't1', status: BalanceChangedStatus.COMPLETED });
      expect(repository.updateStatus).toHaveBeenCalledWith('t1', TransactionStatus.COMPLETED);
    });

    it('FAILED event -> FAILED status', async () => {
      await service.updateStatus({ transactionId: 't1', status: BalanceChangedStatus.FAILED });
      expect(repository.updateStatus).toHaveBeenCalledWith('t1', TransactionStatus.FAILED);
    });
  });

  describe('queries', () => {
    it('getTransaction returns the transaction', async () => {
      repository.findById.mockResolvedValue({ id: 't1' } as TransactionEntity);
      expect(await service.getTransaction('t1')).toEqual({ id: 't1' });
    });

    it('getTransaction throws NotFoundException for an unknown id', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.getTransaction('nope')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('getTransactions passes filters to the repository', async () => {
      repository.findByParams.mockResolvedValue({ items: [], total: 0 });
      const filter = { userIds: ['a'], take: 10 };
      expect(await service.getTransactions(filter)).toEqual({ items: [], total: 0 });
      expect(repository.findByParams).toHaveBeenCalledWith(filter);
    });
  });
});
