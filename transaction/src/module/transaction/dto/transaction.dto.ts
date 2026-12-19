import { ApiProperty } from '@nestjs/swagger';
import { TransactionStatus, TransactionType } from '../transaction.types';

export class TransactionDto {
  @ApiProperty() id: string;
  @ApiProperty() userId: string;
  @ApiProperty() amount: string;
  @ApiProperty({ enum: TransactionType }) type: TransactionType;
  @ApiProperty({ enum: TransactionStatus }) status: TransactionStatus;
  @ApiProperty() createdAt: Date;
}

export class GetTransactionsDto {
  @ApiProperty({ type: [TransactionDto] }) items: TransactionDto[];
  @ApiProperty() total: number;
}
