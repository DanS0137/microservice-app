import { ApiProperty } from '@nestjs/swagger';

// DTO для ответа: без passwordHash / passwordSalt
export class UserDto {
  @ApiProperty() userId: string;
  @ApiProperty() login: string;
  @ApiProperty() phone: string;
  @ApiProperty() email: string;
  @ApiProperty() firstName: string;
  @ApiProperty() lastName: string;
  @ApiProperty({ required: false }) middleName?: string;
  @ApiProperty({ description: 'Баланс в копейках' }) balance: string;
}

export class GetUsersDto {
  @ApiProperty({ type: [UserDto] }) items: UserDto[];
  @ApiProperty() total: number;
}
