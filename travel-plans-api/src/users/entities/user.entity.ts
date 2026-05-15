import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Entidad `User`.
 *
 * Representa al propietario de uno o más planes de viaje.
 * El `email` lleva un índice único para evitar duplicados.
 */
@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Index({ unique: true })
  @Column()
  email: string;
}
