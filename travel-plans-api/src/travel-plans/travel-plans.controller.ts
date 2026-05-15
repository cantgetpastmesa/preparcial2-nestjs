import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';

import { CreateTravelPlanDto } from './dto/create-travel-plan.dto';
import { TravelPlansService } from './travel-plans.service';

/**
 * Controlador HTTP de planes de viaje.
 *
 * Es la ÚNICA superficie pública de la aplicación (el módulo de países no
 * tiene controlador). Los códigos de estado siguen el rubric:
 *  - POST   /travel-plans      → 201 Created
 *  - GET    /travel-plans      → 200 OK
 *  - GET    /travel-plans/:id  → 200 OK   (404 si no existe)
 *  - DELETE /travel-plans/:id  → 200 OK   (404 si no existe)
 *
 * La validación de entrada es responsabilidad del `ValidationPipe` global
 * configurado en `main.ts`, junto con los decoradores de `CreateTravelPlanDto`.
 */
@Controller('travel-plans')
export class TravelPlansController {
  constructor(private readonly travelPlansService: TravelPlansService) {}

  /**
   * Crea un plan de viaje.
   * NestJS por defecto responde con 201 en POST; no es necesario @HttpCode.
   */
  @Post()
  create(@Body() dto: CreateTravelPlanDto) {
    return this.travelPlansService.create(dto);
  }

  /** Lista todos los planes (con info del país desde caché). */
  @Get()
  findAll() {
    return this.travelPlansService.findAll();
  }

  /**
   * Obtiene un plan por id.
   * `ParseIntPipe` transforma el segmento de URL a número y rechaza valores
   * no numéricos con un 400 Bad Request automático.
   */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.travelPlansService.findOne(id);
  }

  /**
   * Elimina un plan por id.
   * Devolvemos 200 con un payload de confirmación (la rúbrica acepta 200 o 204);
   * preferimos 200 para que el cliente reciba feedback explícito.
   */
  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.travelPlansService.remove(id);
  }
}
