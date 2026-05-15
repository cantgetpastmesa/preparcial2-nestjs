import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  IsUppercase,
  Length,
} from 'class-validator';

/**
 * DTO para crear un plan de viaje.
 *
 * Novedad respecto a la versión base del preparcial:
 *  - `userId`: entero positivo; el servicio verifica que el usuario exista en
 *    la BD antes de persistir el plan (retorna 404 si no existe).
 */
export class CreateTravelPlanDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  /** Código Alpha-3 del país destino (exactamente 3 chars en mayúsculas). */
  @IsString()
  @Length(3, 3)
  @IsUppercase()
  countryCode: string;

  /** ID del usuario propietario. Debe existir en la tabla `users`. */
  @IsInt()
  @IsPositive()
  userId: number;
}
