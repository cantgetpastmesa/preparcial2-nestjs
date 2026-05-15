import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

/** DTO para registrar un nuevo usuario. */
export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  /** Debe ser un email válido (ej. "usuario@ejemplo.com"). */
  @IsEmail()
  @IsNotEmpty()
  email: string;
}
