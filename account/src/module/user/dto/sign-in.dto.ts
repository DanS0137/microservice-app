import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class SignInDto {
  @ApiProperty({ description: 'Логин' })
  @IsString() @IsNotEmpty()
  login: string;

  @ApiProperty({ description: 'Пароль' })
  @IsString() @IsNotEmpty()
  password: string;
}
