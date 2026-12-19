import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InternalAccountService } from '../../internal/account/account.service';
import { KafkaService } from '../../config/kafka/kafka.service';
import { TransactionRepository } from './transaction.repository';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { GetTransactionsDto, TransactionDto } from './dto/transaction.dto';
import { GetTransactionsFilterDto } from './dto/get-transactions-filter.dto';
import {
  BalanceChangedStatus,
  EventBalanceChangedData,
  EventNameEnum,
  EventTransactionSavedData,
  TransactionStatus,
  TransactionType,
} from './transaction.types';

@Injectable()
export class TransactionService {
  constructor(
    private readonly transactionRepository: TransactionRepository,
    private readonly internalAccountService: InternalAccountService,
    private readonly kafkaService: KafkaService,
  ) {}

  private async assertUsersExist(ids: string[]): Promise<void> {
    const { items } = await this.internalAccountService.getUsersByFilter({ userIds: ids });
    const found = new Set(items.map((u) => u.userId));
    const missing = ids.filter((id) => !found.has(id));
    if (missing.length) throw new NotFoundException(`User not found: ${missing.join(', ')}`);
  }

  /**
   * Saga, шаг Transaction: сохраняем запись со статусом IN_PROGRESS
   * и публикуем TransactionSaved. Баланс изменит Account.
   */
  async create(params: CreateTransactionDto): Promise<TransactionDto[]> {
    const { userId, amount, transactionType, recipient } = params;

    if (transactionType === TransactionType.TRANSFER) {
      if (!recipient) throw new BadRequestException('recipient is required for TRANSFER');
      if (recipient === userId) throw new BadRequestException('Cannot transfer to yourself');
      await this.assertUsersExist([userId, recipient]);

      // перевод = списание у отправителя + пополнение у получателя
      const withdraw = await this.saveAndPublish(userId, amount, TransactionType.TRANSFER, TransactionType.WITHDRAWL);
      const deposit = await this.saveAndPublish(recipient, amount, TransactionType.TRANSFER, TransactionType.DEPOSIT);
      return [withdraw, deposit];
    }

    await this.assertUsersExist([userId]);
    return [await this.saveAndPublish(userId, amount, transactionType, transactionType)];
  }

  private async saveAndPublish(
    userId: string,
    amount: string,
    type: TransactionType,
    operation: TransactionType.WITHDRAWL | TransactionType.DEPOSIT,
  ): Promise<TransactionDto> {
    const saved = await this.transactionRepository.createTransaction({
      userId,
      amount: operation === TransactionType.WITHDRAWL ? `-${amount}` : amount,
      type,
    });

    const data: EventTransactionSavedData = {
      userId,
      amount,
      transactionId: saved.id,
      transactionType: operation,
    };
    await this.kafkaService.produce({ eventName: EventNameEnum.TransactionSaved, data });
    return saved;
  }

  // Saga, шаг Transaction: получили BalanceChanged -> финальный статус
  async updateStatus({ transactionId, status }: EventBalanceChangedData): Promise<void> {
    await this.transactionRepository.updateStatus(
      transactionId,
      status === BalanceChangedStatus.FAILED ? TransactionStatus.FAILED : TransactionStatus.COMPLETED,
    );
  }

  async getTransaction(id: string): Promise<TransactionDto> {
    const transaction = await this.transactionRepository.findById(id);
    if (!transaction) throw new NotFoundException('Transaction not found');
    return transaction;
  }

  getTransactions(params: GetTransactionsFilterDto): Promise<GetTransactionsDto> {
    return this.transactionRepository.findByParams(params);
  }
}
