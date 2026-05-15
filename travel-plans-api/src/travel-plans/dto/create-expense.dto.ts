import { IsNotEmpty, IsNumber, IsPositive, IsString } from 'class-validator';

/**
 * DTO para agregar un rubro de gasto a un plan de viaje.
 *
 * Validaciones (Nivel 4):
 *  - `description`: string no vacío.
 *  - `amount`: número positivo estricto (rechaza 0 y negativos).
 *  - `category`: string no vacío.
 *
 * Aplicado en el controlador vía `@Body() dto: CreateExpenseDto`.
 * El `ValidationPipe` global (whitelist + forbidNonWhitelisted) descarta
 * cualquier propiedad extra no declarada aquí.
 */
export class CreateExpenseDto {
  @IsString()
  @IsNotEmpty()
  description: string;

  /** Monto del gasto. Debe ser un número positivo (> 0). */
  @IsNumber()
  @IsPositive()
  amount: number;

  @IsString()
  @IsNotEmpty()
  category: string;
}
