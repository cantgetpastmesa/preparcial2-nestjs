import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Interfaz que describe la forma de un gasto embebido.
 * No es una entidad de TypeORM: se serializa como JSON dentro de la columna
 * `expenses` usando el tipo `simple-json` (almacena texto en SQLite).
 */
export interface Expense {
  description: string;
  amount: number;
  category: string;
}

/**
 * Entidad `TravelPlan`.
 *
 * Cambios respecto a la versión base del preparcial:
 *  - `expenses`: arreglo embebido de gastos (columna JSON, sin tabla separada).
 *  - `userId`: referencia al propietario del plan; se valida en servicio antes
 *    de persistir (no es FK de BD para mantener independencia entre módulos).
 */
@Entity('travel_plans')
export class TravelPlan {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column({ type: 'datetime' })
  startDate: Date;

  @Column({ type: 'datetime' })
  endDate: Date;

  /** Código Alpha-3 del país destino (denormalizado). */
  @Column()
  countryCode: string;

  /**
   * ID del usuario propietario del plan.
   * Se verifica contra la tabla `users` en el servicio antes de crear el plan.
   */
  @Column()
  userId: number;

  /**
   * Lista de gastos embebidos (estrategia SQL: columna JSON).
   *
   * TypeORM `simple-json` serializa/deserializa el arreglo automáticamente.
   * Se inicializa como `[]` para que las insercciones incrementales con spread
   * nunca fallen por valor nulo.
   *
   * Inserción incremental (no sobrescritura):
   *   plan.expenses = [...plan.expenses, newExpense];
   *   await repository.save(plan);
   */
  @Column({ type: 'simple-json', default: '[]' })
  expenses: Expense[];
}
