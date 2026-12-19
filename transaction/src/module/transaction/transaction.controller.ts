import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { TransactionService } from './transaction.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { GetTransactionsDto, TransactionDto } from './dto/transaction.dto';
import { GetTransactionsFilterDto } from './dto/get-transactions-filter.dto';
import { EventBalanceChangedData, EventNameEnum } from './transaction.types';

@ApiTags('transaction')
@Controller('v1/transaction')
export class TransactionController {
  constructor(private readonly transactionService: TransactionService) {}

  @Post()
  @ApiOkResponse({ type: [TransactionDto] })
  create(@Body() dto: CreateTransactionDto) {
    return this.transactionService.create(dto);
  }

  @Get(':id')
  @ApiOkResponse({ type: TransactionDto })
  getOne(@Param('id') id: string) {
    return this.transactionService.getTransaction(id);
  }

  @Get()
  @ApiOkResponse({ type: GetTransactionsDto })
  getTransactions(@Query() query: GetTransactionsFilterDto) {
    return this.transactionService.getTransactions(query);
  }

  // Событие из Kafka от сервиса Account
  @EventPattern(EventNameEnum.BalanceChanged)
  onBalanceChanged(@Payload() data: EventBalanceChangedData) {
    return this.transactionService.updateStatus(data);
  }
}
