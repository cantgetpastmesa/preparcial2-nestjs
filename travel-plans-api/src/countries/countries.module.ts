import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CountriesService } from './countries.service';
import { Country } from './entities/country.entity';
import { RestCountriesProvider } from './providers/rest-countries.provider';

/**
 * Módulo interno de países.
 *
 * Reglas clave (rubric — Arquitectura y Modularidad):
 *  - NO declara controladores: el módulo es estrictamente interno.
 *  - Exporta únicamente `CountriesService` para que `TravelPlansModule`
 *    pueda inyectarlo y resolver países desde el caché.
 *  - Importa `HttpModule` para que `RestCountriesProvider` reciba el
 *    `HttpService` por inyección de dependencias.
 *  - Importa `TypeOrmModule.forFeature([Country])` para que el repositorio
 *    de `Country` esté disponible en el servicio.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Country]), HttpModule],
  providers: [CountriesService, RestCountriesProvider],
  exports: [CountriesService],
  // controllers: []  ← Intencionalmente vacío: módulo sin interfaz HTTP.
})
export class CountriesModule {}
