import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Country } from './entities/country.entity';
import { RestCountriesProvider } from './providers/rest-countries.provider';

/**
 * Servicio interno de países.
 *
 * Implementa la estrategia de caché read-through descrita en el rubric:
 *  1. Se consulta primero la base de datos local.
 *  2. Si el país no existe localmente, se llama a RestCountries vía el provider.
 *  3. La respuesta se persiste para que las próximas consultas sean cache hits.
 *
 * Este servicio se exporta desde `CountriesModule` y es la ÚNICA forma de
 * acceder a la información de países desde otros módulos (no hay controllers).
 */
@Injectable()
export class CountriesService {
  constructor(
    @InjectRepository(Country)
    private readonly countryRepository: Repository<Country>,
    private readonly restCountriesProvider: RestCountriesProvider,
  ) {}

  /**
   * Resuelve un país a partir de su código Alpha-3, usando caché local.
   *
   * Flujo:
   *  1. Normaliza el código a mayúsculas (la API y el caché usan Alpha-3 en mayúsculas).
   *  2. Busca el país en la DB → si existe, devuelve sin llamar a la API externa.
   *  3. Si no existe, consulta RestCountries vía el provider.
   *  4. Persiste el resultado en la DB y lo devuelve.
   *  5. Si RestCountries no encuentra el país, lanza `NotFoundException`
   *     (que el provider ya levanta; aquí simplemente se propaga).
   */
  async resolveCountry(alphaCode: string): Promise<Country> {
    // 1. Normalización: garantizamos consistencia en el caché.
    const normalizedCode = alphaCode.toUpperCase();

    // 2. Cache lookup: una sola query por el código único.
    const cached = await this.countryRepository.findOne({
      where: { alphaCode: normalizedCode },
    });
    if (cached) {
      // Cache HIT: cero tráfico hacia RestCountries.
      return cached;
    }

    // 3. Cache MISS: delegamos al provider la llamada HTTP.
    //    Si el código no existe, el provider lanza NotFoundException
    //    y se propaga hacia el controlador (resultando en HTTP 404).
    const data = await this.restCountriesProvider.fetchByAlphaCode(normalizedCode);

    // 4. Persistencia: creamos la entidad y la guardamos. La próxima vez
    //    que se pida el mismo código, el paso 2 lo encontrará.
    const country = this.countryRepository.create(data);
    return this.countryRepository.save(country);
  }

  /**
   * Helper opcional para `TravelPlansService.findAll/findOne`.
   * Devuelve el país cacheado por código o null (sin llamada externa).
   * Útil para enriquecer la respuesta de los planes sin disparar HTTP.
   */
  async findCached(alphaCode: string): Promise<Country | null> {
    return this.countryRepository.findOne({
      where: { alphaCode: alphaCode.toUpperCase() },
    });
  }

  /**
   * Helper que combina `findCached` + error 404.
   * Reservado por si se quiere garantizar que un país está en caché en algún
   * punto del flujo (no usado actualmente, pero útil para futuras features).
   */
  async getCachedOrFail(alphaCode: string): Promise<Country> {
    const country = await this.findCached(alphaCode);
    if (!country) {
      throw new NotFoundException(
        `País con código "${alphaCode}" no está en el caché local.`,
      );
    }
    return country;
  }
}
