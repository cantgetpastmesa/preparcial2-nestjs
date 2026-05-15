import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CountriesModule } from '../countries/countries.module';
import { UsersModule } from '../users/users.module';
import { TravelPlan } from './entities/travel-plan.entity';
import { TravelPlansController } from './travel-plans.controller';
import { TravelPlansService } from './travel-plans.service';

/**
 * Módulo público de planes de viaje.
 *
 * Importa `UsersModule` para poder inyectar `UsersService` en el servicio
 * y verificar la existencia del propietario antes de crear un plan.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([TravelPlan]),
    CountriesModule,
    UsersModule,
  ],
  controllers: [TravelPlansController],
  providers: [TravelPlansService],
})
export class TravelPlansModule {}
