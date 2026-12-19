import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsArray, IsOptional, IsString } from 'class-validator';

const toArray = ({ value }) => (Array.isArray(value) ? value : value !== undefined ? [value] : undefined);

export class GetUsersQueryDto {
  @ApiProperty({ required: false, type: [String] })
  @IsOptional() @Transform(toArray) @IsArray() @IsString({ each: true })
  userIds?: string[];

  @ApiProperty({ required: false, type: [String] })
  @IsOptional() @Transform(toArray) @IsArray() @IsString({ each: true })
  phones?: string[];

  @ApiProperty({ required: false })
  @IsOptional() @IsString()
  login?: string;
}
