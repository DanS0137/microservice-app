import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ description: 'Логин' })
  @IsString() @IsNotEmpty()
  login: string;

  @ApiProperty({ description: 'Пароль' })
  @IsString() @IsNotEmpty()
  password: string;

  @ApiProperty({ description: 'Телефон' })
  @IsString() @IsNotEmpty()
  phone: string;

  @ApiProperty({ description: 'E-mail' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Имя' })
  @IsString() @IsNotEmpty()
  firstName: string;

  @ApiProperty({ description: 'Фамилия' })
  @IsString() @IsNotEmpty()
  lastName: string;

  @ApiProperty({ description: 'Отчество', required: false })
  @IsOptional() @IsString()
  middleName?: string;
}

