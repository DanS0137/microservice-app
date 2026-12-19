import { Inject, Injectable } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { lastValueFrom } from 'rxjs';
import { KafkaEvent } from './kafka.interface';

export const KAFKA_TOKEN = 'KAFKA_CLIENT';

@Injectable()
export class KafkaService {
  constructor(@Inject(KAFKA_TOKEN) private readonly client: ClientKafka) {}

  // публикация события в топик eventName
  async produce<T>(event: KafkaEvent<T>): Promise<void> {
    await lastValueFrom(this.client.emit(event.eventName, event.data));
  }
}
