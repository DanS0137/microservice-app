import * as crypto from 'node:crypto';
import * as argon from 'argon2';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserService } from './user.service';
import { UserRepository } from './user.repository';
import { KafkaService } from '../../config/kafka/kafka.service';
import { REDIS_TOKEN } from '../redis/redis.constant';
import { UserEntity } from './entities/user.entity';
import { BalanceChangedStatus, EventNameEnum, TransactionType } from './user.types';

const makeUser = (o: Partial<UserEntity> = {}) =>
  ({
    userId: 'u1', login: 'petr', phone: '9001001234', email: 'p@mail.ru',
    firstName: 'Пётр', lastName: 'Сидоров', passwordHash: 'h', passwordSalt: 's',
    balance: '1000', isDeleted: false, ...o,
  }) as UserEntity;

describe('UserService', () => {
  let service: UserService;
  let repo: any;
  let redis: { del: jest.Mock };
  let kafka: { produce: jest.Mock };
  let tx: { findOne: jest.Mock; update: jest.Mock };

  beforeEach(async () => {
    tx = { findOne: jest.fn(), update: jest.fn() };
    repo = {
      checkExistUser: jest.fn(),
      save: jest.fn(async (e) => ({ userId: 'u1', ...e })),
      findByFilters: jest.fn(),
      findByLogin: jest.fn(),
      findById: jest.fn(),
      deleteUser: jest.fn(),
      manager: { transaction: jest.fn(async (cb) => cb(tx)) },
    };
    redis = { del: jest.fn() };
    kafka = { produce: jest.fn() };

    const module = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: UserRepository, useValue: repo },
        { provide: REDIS_TOKEN, useValue: redis },
        { provide: KafkaService, useValue: kafka },
      ],
    }).compile();
    service = module.get(UserService);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  describe('create', () => {
    const dto = {
      login: 'petr', password: '12345', phone: '9001001234',
      email: 'p@mail.ru', firstName: 'Пётр', lastName: 'Сидоров',
    };

    it('throws ConflictException if user already exists', async () => {
      repo.checkExistUser.mockResolvedValue(true);
      await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('stores hash and salt instead of the password and hides them in the response', async () => {
      repo.checkExistUser.mockResolvedValue(false);

      const res: any = await service.create(dto);

      const saved = repo.save.mock.calls[0][0];
      expect(saved.password).toBeUndefined();
      expect(saved.passwordHash).toEqual(expect.any(String));
      expect(saved.passwordSalt).toMatch(/^[0-9a-f]{64}$/);
      expect(res.login).toBe('petr');
      expect(res.passwordHash).toBeUndefined();
      expect(res.passwordSalt).toBeUndefined();
      expect(res.isDeleted).toBeUndefined();
    });
  });

  describe('findAll', () => {
    it('maps entities to DTOs without secret fields', async () => {
      repo.findByFilters.mockResolvedValue([[makeUser()], 1]);

      const res = await service.findAll({ login: 'petr' });

      expect(repo.findByFilters).toHaveBeenCalledWith({ login: 'petr' });
      expect(res.total).toBe(1);
      expect(res.items[0]).toMatchObject({ userId: 'u1', login: 'petr', balance: '1000' });
      expect(res.items[0]).not.toHaveProperty('passwordHash');
    });
  });

  describe('verification', () => {
    it('throws NotFoundException for unknown login', async () => {
      repo.findByLogin.mockResolvedValue(null);
      await expect(service.verification({ login: 'x', password: '1' })).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns true for a correct password and false for a wrong one', async () => {
      const salt = crypto.randomBytes(32);
      const passwordHash = await argon.hash('12345', { salt });
      repo.findByLogin.mockResolvedValue(makeUser({ passwordHash, passwordSalt: salt.toString('hex') }));

      expect(await service.verification({ login: 'petr', password: '12345' })).toBe(true);
      expect(await service.verification({ login: 'petr', password: 'wrong' })).toBe(false);
    });
  });

  describe('remove', () => {
    it('throws NotFoundException if user does not exist', async () => {
      repo.findById.mockResolvedValue(null);
      await expect(service.remove('u1')).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.deleteUser).not.toHaveBeenCalled();
    });

    it('clears Redis first and only then soft-deletes the user', async () => {
      const order: string[] = [];
      repo.findById.mockResolvedValue(makeUser());
      redis.del.mockImplementation(async (k) => void order.push(`redis:${k}`));
      repo.deleteUser.mockImplementation(async () => void order.push('db'));

      await service.remove('u1');

      expect(order).toEqual(['redis:petr', 'redis:u1', 'db']);
    });
  });

  describe('changeBalance (Saga step)', () => {
    const event = (type: TransactionType, amount: string) => ({
      userId: 'u1', amount, transactionId: 't1', transactionType: type,
    });

    it('DEPOSIT increases the balance and publishes COMPLETED', async () => {
      tx.findOne.mockResolvedValue(makeUser({ balance: '1000' }));

      await service.changeBalance(event(TransactionType.DEPOSIT, '500'));

      expect(tx.update).toHaveBeenCalledWith(UserEntity, { userId: 'u1' }, { balance: '1500' });
      expect(kafka.produce).toHaveBeenCalledWith({
        eventName: EventNameEnum.BalanceChanged,
        data: { transactionId: 't1', status: BalanceChangedStatus.COMPLETED },
      });
    });

    it('WITHDRAWL decreases the balance', async () => {
      tx.findOne.mockResolvedValue(makeUser({ balance: '1000' }));

      await service.changeBalance(event(TransactionType.WITHDRAWL, '400'));

      expect(tx.update).toHaveBeenCalledWith(UserEntity, { userId: 'u1' }, { balance: '600' });
      expect(kafka.produce.mock.calls[0][0].data.status).toBe(BalanceChangedStatus.COMPLETED);
    });

    it('allows withdrawing the whole balance', async () => {
      tx.findOne.mockResolvedValue(makeUser({ balance: '1000' }));
      await service.changeBalance(event(TransactionType.WITHDRAWL, '1000'));
      expect(tx.update).toHaveBeenCalledWith(UserEntity, { userId: 'u1' }, { balance: '0' });
    });

    it('publishes FAILED and does not touch the balance when funds are insufficient', async () => {
      tx.findOne.mockResolvedValue(makeUser({ balance: '100' }));

      await service.changeBalance(event(TransactionType.WITHDRAWL, '101'));

      expect(tx.update).not.toHaveBeenCalled();
      expect(kafka.produce.mock.calls[0][0].data).toEqual({
        transactionId: 't1', status: BalanceChangedStatus.FAILED,
      });
    });

    it('publishes FAILED when the user does not exist', async () => {
      tx.findOne.mockResolvedValue(null);
      await service.changeBalance(event(TransactionType.DEPOSIT, '10'));
      expect(kafka.produce.mock.calls[0][0].data.status).toBe(BalanceChangedStatus.FAILED);
    });

    it('locks the user row to avoid concurrent balance races', async () => {
      tx.findOne.mockResolvedValue(makeUser());
      await service.changeBalance(event(TransactionType.DEPOSIT, '1'));
      expect(tx.findOne).toHaveBeenCalledWith(
        UserEntity,
        expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
      );
    });
  });
});
