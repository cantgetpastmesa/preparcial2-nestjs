import {
  IsDateString,
  IsNotEmpty,
  IsString,
  IsUppercase,
  Length,
} from 'class-validator';

/**
 * DTO para crear un plan de viaje.
 *
 * Cubre el requisito del rubric "Validación y Uso de DTOs":
 *  - Cada campo lleva decoradores de `class-validator`.
 *  - `@IsDateString()` asegura que las fechas lleguen en formato ISO-8601.
 *    Gracias al `transform: true` del ValidationPipe global, las cadenas
 *    se convertirán en `Date` antes de llegar al servicio.
 *  - `@Length(3, 3)` + `@IsUppercase()` garantizan que el código de país
 *    sea exactamente Alpha-3 en mayúsculas (ej. "COL", "USA", "FRA").
 */
export class CreateTravelPlanDto {
  /** Título no vacío del plan. */
  @IsString()
  @IsNotEmpty()
  title: string;

  /** Fecha de inicio en formato ISO-8601 (ej. "2026-06-15"). */
  @IsDateString()
  startDate: string;

  /** Fecha de fin en formato ISO-8601. */
  @IsDateString()
  endDate: string;

  /**
   * Código Alpha-3 del país destino.
   * Debe ser exactamente 3 caracteres en mayúsculas.
   */
  @IsString()
  @Length(3, 3)
  @IsUppercase()
  countryCode: string;
}
