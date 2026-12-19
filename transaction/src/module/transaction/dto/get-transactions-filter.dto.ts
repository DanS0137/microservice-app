import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { TransactionStatus, TransactionType } from '../transaction.types';

const toArray = ({ value }) => (Array.isArray(value) ? value : value !== undefined ? [value] : undefined);

export class GetTransactionsFilterDto {
  @ApiProperty({ required: false, type: [String] })
  @IsOptional() @Transform(toArray) @IsArray() @IsString({ each: true })
  userIds?: string[];

  @ApiProperty({ required: false, type: [String] })
  @IsOptional() @Transform(toArray) @IsArray() @IsString({ each: true })
  ids?: string[];

  @ApiProperty({ required: false, enum: TransactionType })
  @IsOptional() @IsEnum(TransactionType)
  type?: TransactionType;

  @ApiProperty({ required: false, enum: TransactionStatus })
  @IsOptional() @IsEnum(TransactionStatus)
  status?: TransactionStatus;

  @ApiProperty({ required: false, example: 20 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  take?: number;

  @ApiProperty({ required: false, example: 0 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  skip?: number;
}
