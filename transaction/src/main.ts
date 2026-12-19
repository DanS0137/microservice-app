import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './module/app.module';
import { kafkaOptionsFactory } from './config/kafka/kafka.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix(config.getOrThrow<string>('HTTP_PREFIX'));
  app.useGlobalPipes(new ValidationPipe({ transform: true }));

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Transaction service').setVersion('1').build(),
  );
  SwaggerModule.setup('docs', app, doc);

  // подключение к Kafka: подписка на события
  app.connectMicroservice(kafkaOptionsFactory(config));
  await app.startAllMicroservices();

  await app.listen(config.getOrThrow<string>('HTTP_PORT'));
}
bootstrap();
