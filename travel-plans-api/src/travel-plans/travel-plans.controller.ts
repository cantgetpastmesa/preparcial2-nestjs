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

import { CreateExpenseDto } from './dto/create-expense.dto';
import { CreateTravelPlanDto } from './dto/create-travel-plan.dto';
import { TravelPlansService } from './travel-plans.service';

/**
 * Controlador HTTP de planes de viaje.
 *
 * Endpoints:
 *  - POST   /travel-plans              → crea plan (201)
 *  - GET    /travel-plans              → lista todos (200)
 *  - GET    /travel-plans/:id          → detalle con expenses (200 / 404)
 *  - POST   /travel-plans/:id/expenses → agrega gasto embebido (201)
 *  - DELETE /travel-plans/:id          → elimina plan (200 / 404)
 */
@Controller('travel-plans')
export class TravelPlansController {
  constructor(private readonly travelPlansService: TravelPlansService) {}

  @Post()
  create(@Body() dto: CreateTravelPlanDto) {
    return this.travelPlansService.create(dto);
  }

  @Get()
  findAll() {
    return this.travelPlansService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.travelPlansService.findOne(id);
  }

  /**
   * Agrega un rubro de gasto al plan indicado.
   * El cuerpo es validado por `CreateExpenseDto` (amount positivo, campos no vacíos).
   * NestJS responde con 201 en POST por defecto.
   */
  @Post(':id/expenses')
  addExpense(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateExpenseDto,
  ) {
    return this.travelPlansService.addExpense(id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.travelPlansService.remove(id);
  }
}
