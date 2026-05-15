import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Country } from './countries/entities/country.entity';
import { TravelPlan } from './travel-plans/entities/travel-plan.entity';
import { CountriesModule } from './countries/countries.module';
import { TravelPlansModule } from './travel-plans/travel-plans.module';

/**
 * Módulo raíz de la aplicación.
 *
 * Responsabilidades:
 *  - Cargar la configuración de entorno (.env) de forma global.
 *  - Conectar TypeORM contra una base de datos SQLite local.
 *  - Registrar los dos módulos de dominio: CountriesModule y TravelPlansModule.
 *
 * Nota: CountriesModule queda registrado aquí pero no expone controladores;
 * su servicio se inyecta dentro de TravelPlansModule mediante `exports`.
 */
@Module({
  imports: [
    // ConfigModule global: hace que `ConfigService` esté disponible en toda la
    // aplicación sin necesidad de re-importar el módulo en cada feature.
    ConfigModule.forRoot({ isGlobal: true }),

    // Configuración asíncrona de TypeORM: usamos ConfigService para leer la
    // ruta del archivo SQLite desde las variables de entorno.
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'sqlite',
        // Ruta al archivo .sqlite. Si no existe, TypeORM lo crea al arrancar.
        database: config.get<string>('DB_DATABASE') ?? 'travel_plans.sqlite',
        // Registramos las entidades del dominio explícitamente para mayor
        // claridad (en lugar de usar autoLoadEntities + globs).
        entities: [Country, TravelPlan],
        // synchronize: true crea/actualiza el esquema automáticamente a partir
        // de las entidades. Útil en desarrollo; NO debe usarse en producción.
        synchronize: true,
      }),
    }),

    CountriesModule,
    TravelPlansModule,
  ],
})
export class AppModule {}
