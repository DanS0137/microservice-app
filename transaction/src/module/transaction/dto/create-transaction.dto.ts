import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Matches } from 'class-validator';
import { TransactionType } from '../transaction.types';

export class CreateTransactionDto {
  @ApiProperty({ description: 'Идентификатор пользователя' })
  @IsString()
  userId: string;

  @ApiProperty({ description: 'Сумма в копейках (целое положительное число)', example: '10000' })
  @Matches(/^[1-9]\d*$/, { message: 'amount должен быть целым положительным числом' })
  amount: string;

  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType)
  transactionType: TransactionType;

  @ApiProperty({ description: 'Получатель (только для TRANSFER)', required: false })
  @IsOptional()
  @IsString()
  recipient?: string;
}
