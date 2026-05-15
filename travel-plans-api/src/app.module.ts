import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { TelemetryMiddleware } from './common/middleware/telemetry.middleware';
import { CountriesModule } from './countries/countries.module';
import { Country } from './countries/entities/country.entity';
import { TravelPlan } from './travel-plans/entities/travel-plan.entity';
import { TravelPlansModule } from './travel-plans/travel-plans.module';
import { User } from './users/entities/user.entity';
import { UsersModule } from './users/users.module';

/**
 * Módulo raíz de la aplicación.
 *
 * Responsabilidades:
 *  - Cargar ConfigModule global (.env).
 *  - Conectar TypeORM + SQLite (synchronize: true en desarrollo).
 *  - Registrar los tres módulos de dominio.
 *  - Aplicar el middleware de telemetría a las rutas de viajes y usuarios.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'sqlite',
        database: config.get<string>('DB_DATABASE') ?? 'travel_plans.sqlite',
        // Entidades explícitas (Country, TravelPlan, User).
        entities: [Country, TravelPlan, User],
        synchronize: true,
      }),
    }),

    CountriesModule,
    TravelPlansModule,
    UsersModule,
  ],
})
export class AppModule implements NestModule {
  /**
   * Registra `TelemetryMiddleware` en las rutas de viajes y usuarios.
   * Se usa `path: 'travel-plans*'` y `path: 'users*'` para cubrir todos
   * los sub-endpoints (ej. /travel-plans/:id/expenses).
   */
  configure(consumer: MiddlewareConsumer) {
    // NestJS v11 / path-to-regexp v8 requiere wildcards nombrados (*path).
    consumer.apply(TelemetryMiddleware).forRoutes(
      { path: 'travel-plans*path', method: RequestMethod.ALL },
      { path: 'users*path', method: RequestMethod.ALL },
    );
  }
}
