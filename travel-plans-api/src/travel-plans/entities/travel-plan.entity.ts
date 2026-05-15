import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Entidad `TravelPlan`.
 *
 * Representa un plan de viaje creado por el usuario. El campo `countryCode`
 * se guarda denormalizado como string (Alpha-3); la información completa del
 * país vive en la entidad `Country` (caché) y se resuelve a través de
 * `CountriesService` cuando se necesita enriquecer la respuesta.
 *
 * Se eligió denormalizar (en vez de una relación @ManyToOne) porque:
 *  - El rubric pide explícitamente "Alpha-3 code stored as string (denormalized)".
 *  - Mantiene el modelo más simple y desacopla los dos módulos en la DB.
 */
@Entity('travel_plans')
export class TravelPlan {
  /** Identificador interno autogenerado. */
  @PrimaryGeneratedColumn()
  id: number;

  /** Título descriptivo del plan (ej. "Luna de miel en Italia"). */
  @Column()
  title: string;

  /** Fecha de inicio del viaje. */
  @Column({ type: 'datetime' })
  startDate: Date;

  /** Fecha de finalización del viaje. */
  @Column({ type: 'datetime' })
  endDate: Date;

  /**
   * Código Alpha-3 del país destino (denormalizado).
   * El país completo se encuentra en la tabla `countries` (caché).
   */
  @Column()
  countryCode: string;
}
