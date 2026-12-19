import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { InternalAccountModule } from '../../internal/account/account.module';

@Module({
  imports: [JwtModule.register({}), InternalAccountModule],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
