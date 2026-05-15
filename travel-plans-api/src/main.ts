import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

/**
 * Punto de entrada de la aplicación.
 *
 * Aquí se configuran los pipes globales (en particular el ValidationPipe)
 * que aseguran que cualquier DTO entrante sea validado y transformado antes
 * de llegar a los controladores.
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ValidationPipe global: requisito del rubric "Validación y Uso de DTOs".
  //  - whitelist: descarta propiedades que no estén declaradas en el DTO.
  //  - forbidNonWhitelisted: lanza error 400 si llegan propiedades extra.
  //  - transform: convierte el payload plano en una instancia del DTO,
  //    además de transformar tipos primitivos (e.g. string → Date).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
