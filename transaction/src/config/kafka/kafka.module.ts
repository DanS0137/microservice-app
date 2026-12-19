import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule } from '@nestjs/microservices';
import { kafkaOptionsFactory } from './kafka.config';
import { KAFKA_TOKEN, KafkaService } from './kafka.service';

@Global()
@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: KAFKA_TOKEN,
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => {
          const o = kafkaOptionsFactory(config);
          // у клиента-отправителя своя consumer-группа
          return { ...o, options: { ...o.options, consumer: { groupId: `${o.options?.consumer?.groupId}-client` } } };
        },
      },
    ]),
  ],
  providers: [KafkaService],
  exports: [KafkaService],
})
export class KafkaModule {}
