import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';

type UsersResponse = { items: { userId: string; login: string }[]; total: number };

// Клиент к микросервису Account
@Injectable()
export class InternalAccountService {
  constructor(
    private readonly config: ConfigService,
    private readonly httpService: HttpService,
  ) {}

  async getUsersByFilter(params: { userIds?: string[] }): Promise<UsersResponse> {
    const url = `${this.config.get('ACCOUNT_URL')}/v1/user`;
    const res = await this.httpService.axiosRef.get(url, { params });
    return res.data;
  }
}
