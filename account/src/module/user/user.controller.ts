import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { SignInDto } from './dto/sign-in.dto';
import { GetUsersQueryDto } from './dto/get-users.dto';
import { GetUsersDto, UserDto } from './dto/user.dto';
import { EventNameEnum, EventTransactionSavedData } from './user.types';

@ApiTags('user')
@Controller('v1')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post('user')
  @ApiOkResponse({ type: UserDto })
  create(@Body() dto: CreateUserDto) {
    return this.userService.create(dto);
  }

  @Get('user')
  @ApiOkResponse({ type: GetUsersDto })
  findAll(@Query() query: GetUsersQueryDto) {
    return this.userService.findAll(query);
  }

  @Get('user/verification')
  @ApiOkResponse({ type: Boolean })
  verification(@Query() dto: SignInDto) {
    return this.userService.verification(dto);
  }

  @Delete('user/:userId')
  remove(@Param('userId') userId: string) {
    return this.userService.remove(userId);
  }

  // Событие из Kafka (не HTTP)
  @EventPattern(EventNameEnum.TransactionSaved)
  onTransactionSaved(@Payload() data: EventTransactionSavedData) {
    return this.userService.changeBalance(data);
  }
}
