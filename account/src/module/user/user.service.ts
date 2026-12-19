import * as crypto from 'node:crypto';
import * as argon from 'argon2';
import { ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_TOKEN } from '../redis/redis.constant';
import { KafkaService } from '../../config/kafka/kafka.service';
import { UserRepository } from './user.repository';
import { CreateUserDto } from './dto/create-user.dto';
import { SignInDto } from './dto/sign-in.dto';
import { GetUsersQueryDto } from './dto/get-users.dto';
import { GetUsersDto, UserDto } from './dto/user.dto';
import { UserEntity } from './entities/user.entity';
import {
  BalanceChangedStatus,
  EventNameEnum,
  EventTransactionSavedData,
  TransactionType,
} from './user.types';

const toDto = ({ passwordHash, passwordSalt, isDeleted, ...rest }: UserEntity): UserDto => rest;

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @Inject(REDIS_TOKEN) private readonly redis: Redis,
    private readonly userRepository: UserRepository,
    private readonly kafkaService: KafkaService,
  ) {}

  async create({ password, ...user }: CreateUserDto): Promise<UserDto> {
    const exist = await this.userRepository.checkExistUser({ login: user.login, phone: user.phone });
    if (exist) throw new ConflictException('User already exist');

    const salt = crypto.randomBytes(32);
    const hash = await argon.hash(password, { salt });
    const saved = await this.userRepository.save({
      ...user,
      passwordHash: hash,
      passwordSalt: salt.toString('hex'),
    });
    return toDto(saved as UserEntity);
  }

  async findAll(filters: GetUsersQueryDto): Promise<GetUsersDto> {
    const [items, total] = await this.userRepository.findByFilters(filters);
    return { items: items.map(toDto), total };
  }

  async verification({ login, password }: SignInDto): Promise<boolean> {
    const user = await this.userRepository.findByLogin(login);
    if (!user) throw new NotFoundException('User not found');
    return argon.verify(user.passwordHash, password, {
      salt: Buffer.from(user.passwordSalt, 'hex'),
    });
  }

  // Сначала Redis, потом БД
  async remove(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    await this.redis.del(user.login);
    await this.redis.del(userId);
    await this.userRepository.deleteUser(userId);
  }

  /**
   * Saga, шаг Account: получили TransactionSaved -> меняем баланс ->
   * публикуем BalanceChanged со статусом COMPLETED / FAILED.
   */
  async changeBalance(params: EventTransactionSavedData): Promise<void> {
    const { userId, amount, transactionId, transactionType } = params;
    let status = BalanceChangedStatus.COMPLETED;

    try {
      // транзакция БД + блокировка строки: два одновременных списания не «обгонят» друг друга
      await this.userRepository.manager.transaction(async (m) => {
        const user = await m.findOne(UserEntity, {
          where: { userId, isDeleted: false },
          lock: { mode: 'pessimistic_write' },
        });
        if (!user) throw new NotFoundException('User not found');

        const current = BigInt(user.balance);
        const delta = BigInt(amount);
        const next = transactionType === TransactionType.DEPOSIT ? current + delta : current - delta;
        if (next < 0n) throw new ConflictException('Insufficient funds');

        await m.update(UserEntity, { userId }, { balance: next.toString() });
      });
    } catch (e) {
      this.logger.warn(`Balance change failed for ${transactionId}: ${(e as Error).message}`);
      status = BalanceChangedStatus.FAILED;
    }

    await this.kafkaService.produce({
      eventName: EventNameEnum.BalanceChanged,
      data: { transactionId, status },
    });
  }
}
