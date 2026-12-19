import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { AbstractEntity } from '../../database/abstract.entity';
import { TransactionStatus, TransactionType } from '../transaction.types';

@Entity({ name: 'transaction' })
export class TransactionEntity extends AbstractEntity {
  @PrimaryGeneratedColumn('uuid', { comment: 'Идентификатор транзакции' })
  readonly id: string;

  @Column('varchar', { comment: 'Пользователь, совершающий транзакцию', nullable: false })
  userId: string;

  @Column('varchar', { comment: 'Сумма в копейках (при списании — со знаком "-")', nullable: false })
  amount: string;

  @Column('enum', { comment: 'Тип транзакции', enum: TransactionType, nullable: false })
  type: TransactionType;

  @Column('enum', {
    comment: 'Статус транзакции',
    enum: TransactionStatus,
    nullable: false,
    default: TransactionStatus.INPROGRESS,
  })
  status: TransactionStatus;
}
