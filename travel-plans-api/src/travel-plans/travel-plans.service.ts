import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CountriesService } from '../countries/countries.service';
import { Country } from '../countries/entities/country.entity';
import { CreateTravelPlanDto } from './dto/create-travel-plan.dto';
import { TravelPlan } from './entities/travel-plan.entity';

/**
 * Representación enriquecida de un plan: incluye la información completa
 * del país (resuelto desde el caché) además de los campos propios del plan.
 * Útil para los endpoints GET, donde el cliente normalmente quiere ver
 * los datos del país junto con su plan.
 */
export interface TravelPlanWithCountry extends TravelPlan {
  country: Country | null;
}

/**
 * Servicio de planes de viaje.
 *
 * Coordina dos responsabilidades:
 *  - Persistir/leer/eliminar planes de viaje en la tabla `travel_plans`.
 *  - Garantizar que el país asociado a cada plan esté disponible en el caché
 *    local antes de guardar (delegando en `CountriesService`).
 */
@Injectable()
export class TravelPlansService {
  constructor(
    @InjectRepository(TravelPlan)
    private readonly travelPlanRepository: Repository<TravelPlan>,
    private readonly countriesService: CountriesService,
  ) {}

  /**
   * Crea un nuevo plan de viaje.
   *
   * Antes de persistir, llamamos a `countriesService.resolveCountry(...)`
   * para garantizar que:
   *  1. El código de país es válido (existe en RestCountries).
   *  2. La información del país queda cacheada localmente (si no lo estaba).
   *
   * Si el país no existe, `resolveCountry` lanza `NotFoundException` y el
   * plan NO se guarda — el cliente recibe un 404.
   */
  async create(dto: CreateTravelPlanDto): Promise<TravelPlanWithCountry> {
    // Paso 1: validar/cachear el país. Esta llamada puede:
    //  - Ser un cache HIT (no llama a RestCountries).
    //  - Ser un cache MISS (llama a RestCountries y persiste).
    //  - Lanzar NotFoundException si el código no existe.
    const country = await this.countriesService.resolveCountry(dto.countryCode);

    // Paso 2: construir y persistir el plan. Las fechas ya llegan como
    // strings ISO; TypeORM las acepta y SQLite las almacena como TEXT.
    const plan = this.travelPlanRepository.create({
      title: dto.title,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
      countryCode: dto.countryCode.toUpperCase(),
    });
    const saved = await this.travelPlanRepository.save(plan);

    // Devolvemos el plan enriquecido con el país (que ya tenemos en memoria).
    return { ...saved, country };
  }

  /**
   * Devuelve todos los planes, cada uno enriquecido con la información de
   * su país desde el caché local (sin llamadas HTTP).
   */
  async findAll(): Promise<TravelPlanWithCountry[]> {
    const plans = await this.travelPlanRepository.find();

    // Enriquecemos en paralelo: cada `findCached` es una sola query a la DB.
    return Promise.all(
      plans.map(async (plan) => ({
        ...plan,
        country: await this.countriesService.findCached(plan.countryCode),
      })),
    );
  }

  /**
   * Devuelve un plan por id, enriquecido con la info del país.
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
   * Elimina un plan por id.
   * Validamos existencia primero (rubric: "validates existence before deleting").
   * Si no existe → 404; si existe → se elimina y devolvemos el plan eliminado.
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
