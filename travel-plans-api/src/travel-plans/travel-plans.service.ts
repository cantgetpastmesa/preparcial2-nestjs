import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CountriesService } from '../countries/countries.service';
import { Country } from '../countries/entities/country.entity';
import { UsersService } from '../users/users.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { CreateTravelPlanDto } from './dto/create-travel-plan.dto';
import { Expense, TravelPlan } from './entities/travel-plan.entity';

/** Plan enriquecido: incluye datos del país resueltos desde el caché. */
export interface TravelPlanWithCountry extends TravelPlan {
  country: Country | null;
}

/**
 * Servicio de planes de viaje.
 *
 * Novedades respecto a la versión base:
 *  - `create()` valida que el `userId` exista en BD (via UsersService) antes
 *    de persistir el plan. Retorna 404 si no existe.
 *  - `addExpense()` inserta un gasto al arreglo embebido de forma incremental
 *    (spread + save), garantizando que llamadas sucesivas acumulen gastos.
 */
@Injectable()
export class TravelPlansService {
  constructor(
    @InjectRepository(TravelPlan)
    private readonly travelPlanRepository: Repository<TravelPlan>,
    private readonly countriesService: CountriesService,
    private readonly usersService: UsersService,
  ) {}

  /**
   * Crea un nuevo plan de viaje.
   *
   * Orden de validaciones (crítico para Nivel 4):
   *  1. Verifica que el usuario exista en BD → 404 si no existe.
   *  2. Verifica/cachea el país → 404 si el código es inválido.
   *  3. Persiste el plan con userId, countryCode y expenses: [].
   */
  async create(dto: CreateTravelPlanDto): Promise<TravelPlanWithCountry> {
    // 1. Validación de existencia del usuario (consulta real a la BD).
    //    UsersService.findOne() lanza NotFoundException si no existe.
    await this.usersService.findOne(dto.userId);

    // 2. Validación/caché del país.
    const country = await this.countriesService.resolveCountry(dto.countryCode);

    // 3. Persistencia del plan.
    const plan = this.travelPlanRepository.create({
      title: dto.title,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
      countryCode: dto.countryCode.toUpperCase(),
      userId: dto.userId,
      expenses: [],
    });
    const saved = await this.travelPlanRepository.save(plan);
    return { ...saved, country };
  }

  /** Devuelve todos los planes enriquecidos con info del país (caché, sin HTTP). */
  async findAll(): Promise<TravelPlanWithCountry[]> {
    const plans = await this.travelPlanRepository.find();
    return Promise.all(
      plans.map(async (plan) => ({
        ...plan,
        country: await this.countriesService.findCached(plan.countryCode),
      })),
    );
  }

  /**
   * Devuelve un plan por id incluyendo los gastos embebidos.
   * Lanza 404 si el plan no existe.
   */
  async findOne(id: number): Promise<TravelPlanWithCountry> {
    const plan = await this.travelPlanRepository.findOne({ where: { id } });
    if (!plan) {
      throw new NotFoundException(`Plan de viaje con id ${id} no encontrado.`);
    }
    const country = await this.countriesService.findCached(plan.countryCode);
    return { ...plan, country };
  }

  /**
   * Agrega un gasto al arreglo embebido `expenses` de forma **incremental**.
   *
   * Estrategia (TypeORM + SQLite JSON):
   *  1. Carga el plan completo.
   *  2. Usa spread para crear un nuevo arreglo (no muta el original).
   *  3. Persiste con `save()` para que TypeORM serialize la columna JSON.
   *
   * Llamadas sucesivas acumulan gastos: el arreglo crece con cada petición.
   */
  async addExpense(id: number, dto: CreateExpenseDto): Promise<TravelPlanWithCountry> {
    const plan = await this.travelPlanRepository.findOne({ where: { id } });
    if (!plan) {
      throw new NotFoundException(`Plan de viaje con id ${id} no encontrado.`);
    }

    // Inserción incremental: spread garantiza que no se sobrescriban gastos previos.
    const newExpense: Expense = {
      description: dto.description,
      amount: dto.amount,
      category: dto.category,
    };
    plan.expenses = [...(plan.expenses ?? []), newExpense];
    const saved = await this.travelPlanRepository.save(plan);

    const country = await this.countriesService.findCached(plan.countryCode);
    return { ...saved, country };
  }

  /**
   * Elimina un plan por id.
   * Valida existencia antes de borrar (404 si no existe).
   */
  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const plan = await this.travelPlanRepository.findOne({ where: { id } });
    if (!plan) {
      throw new NotFoundException(`Plan de viaje con id ${id} no encontrado.`);
    }
    await this.travelPlanRepository.remove(plan);
    return { deleted: true, id };
  }
}
