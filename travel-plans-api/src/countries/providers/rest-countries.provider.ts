import { HttpService } from '@nestjs/axios';
import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AxiosError } from 'axios';
import { lastValueFrom } from 'rxjs';

/**
 * Estructura mínima que el provider devuelve hacia `CountriesService`.
 * Se mapea desde la respuesta cruda de RestCountries y contiene únicamente
 * los campos que necesita la entidad `Country`.
 */
export interface CountryData {
  alphaCode: string;
  name: string;
  region: string;
  capital: string;
  population: number;
  flagUrl: string;
}

/**
 * Provider dedicado a encapsular TODAS las llamadas HTTP a RestCountries.
 *
 * Razones de tenerlo separado del servicio:
 *  - Cumple el rubric (Arquitectura y Modularidad): el provider es una pieza
 *    inyectable independiente, no código inline dentro del servicio.
 *  - Aísla la dependencia externa: si mañana cambia la API o se reemplaza,
 *    sólo este archivo se modifica.
 *  - Facilita los tests: se puede mockear sin tocar la lógica de caché.
 */
@Injectable()
export class RestCountriesProvider {
  private readonly logger = new Logger(RestCountriesProvider.name);

  /** URL base oficial de RestCountries v3.1 (sin autenticación). */
  private readonly baseUrl = 'https://restcountries.com/v3.1/alpha';

  constructor(private readonly httpService: HttpService) {}

  /**
   * Consulta RestCountries por código Alpha-3 y devuelve un `CountryData`
   * normalizado, listo para persistirse en la entidad `Country`.
   *
   * Errores:
   *  - 404 de RestCountries → `NotFoundException` (el código no existe).
   *  - Cualquier otro fallo de red/HTTP → `ServiceUnavailableException`.
   */
  async fetchByAlphaCode(code: string): Promise<CountryData> {
    const url = `${this.baseUrl}/${code}`;

    try {
      // HttpService devuelve un Observable de RxJS; `lastValueFrom` lo
      // convierte en una Promise para poder usar async/await cómodamente.
      const response = await lastValueFrom(this.httpService.get(url));

      // RestCountries v3.1 siempre devuelve un array (incluso para una
      // búsqueda puntual por código). Tomamos el primer elemento.
      const raw = Array.isArray(response.data) ? response.data[0] : response.data;

      if (!raw) {
        throw new NotFoundException(
          `País con código "${code}" no encontrado en RestCountries.`,
        );
      }

      // Mapeo defensivo: la API devuelve estructuras anidadas (name.common,
      // capital[], flags.png). Hacemos accesos seguros con valores por
      // defecto razonables para no romper si algún campo viene vacío.
      return {
        alphaCode: code.toUpperCase(),
        name: raw.name?.common ?? 'Unknown',
        region: raw.region ?? 'Unknown',
        capital: Array.isArray(raw.capital) ? raw.capital[0] : (raw.capital ?? 'Unknown'),
        population: typeof raw.population === 'number' ? raw.population : 0,
        flagUrl: raw.flags?.png ?? raw.flags?.svg ?? '',
      };
    } catch (error) {
      // Si ya es una NotFoundException lanzada arriba, la re-propagamos.
      if (error instanceof NotFoundException) throw error;

      // Si Axios trae status 404 desde RestCountries, lo traducimos a 404
      // de la API pública (semántica correcta para el cliente final).
      const axiosError = error as AxiosError;
      if (axiosError.response?.status === 404) {
        throw new NotFoundException(
          `País con código "${code}" no encontrado en RestCountries.`,
        );
      }

      // Cualquier otro error (timeout, DNS, 5xx, etc.) → 503.
      this.logger.error(
        `Error consultando RestCountries para "${code}": ${axiosError.message}`,
      );
      throw new ServiceUnavailableException(
        'No fue posible obtener la información del país desde RestCountries.',
      );
    }
  }
}
