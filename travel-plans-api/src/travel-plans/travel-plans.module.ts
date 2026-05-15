import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CountriesModule } from '../countries/countries.module';
import { TravelPlan } from './entities/travel-plan.entity';
import { TravelPlansController } from './travel-plans.controller';
import { TravelPlansService } from './travel-plans.service';

/**
 * Módulo público de planes de viaje.
 *
 * Importa:
 *  - `TypeOrmModule.forFeature([TravelPlan])` para el repositorio de planes.
 *  - `CountriesModule` para poder inyectar `CountriesService` en el servicio
 *    de planes. NO hace llamadas HTTP directas a RestCountries: toda la
 *    integración pasa por el caché de países (rubric: "no direct HTTP calls
 *    from travel plans").
 */
@Module({
  imports: [TypeOrmModule.forFeature([TravelPlan]), CountriesModule],
  controllers: [TravelPlansController],
  providers: [TravelPlansService],
})
export class TravelPlansModule {}
