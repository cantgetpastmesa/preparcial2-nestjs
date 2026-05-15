import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * Entidad `Country`.
 *
 * Representa un país cacheado localmente a partir de la respuesta de la API
 * pública RestCountries. Esta entidad NO se expone vía HTTP: se utiliza
 * únicamente como caché interno consumido por `TravelPlansService` a través
 * de `CountriesService`.
 *
 * El campo `alphaCode` es la clave funcional (código Alpha-3, ej. "COL") y
 * lleva un índice único para acelerar las búsquedas de caché.
 */
@Entity('countries')
export class Country {
  /** Identificador interno autogenerado por la base de datos. */
  @PrimaryGeneratedColumn()
  id: number;

  /**
   * Código Alpha-3 del país (siempre en mayúsculas).
   * Índice único: garantiza que no haya duplicados en el caché.
   */
  @Index({ unique: true })
  @Column()
  alphaCode: string;

  /** Nombre común del país (ej. "Colombia"). */
  @Column()
  name: string;

  /** Región geográfica (ej. "Americas"). */
  @Column()
  region: string;

  /** Capital del país. RestCountries devuelve un array; guardamos el primero. */
  @Column()
  capital: string;

  /** Población total. */
  @Column({ type: 'integer' })
  population: number;

  /** URL a la imagen de la bandera (formato PNG/SVG según provee la API). */
  @Column()
  flagUrl: string;
}
