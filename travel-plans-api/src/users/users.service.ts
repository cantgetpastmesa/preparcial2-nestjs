import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CreateUserDto } from './dto/create-user.dto';
import { User } from './entities/user.entity';

/**
 * Servicio de usuarios.
 *
 * Expone `findOne(id)` para que `TravelPlansService` pueda verificar que el
 * propietario de un plan exista en la BD antes de persistirlo (Nivel 4).
 */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /** Crea y persiste un nuevo usuario. */
  async create(dto: CreateUserDto): Promise<User> {
    const user = this.userRepository.create(dto);
    return this.userRepository.save(user);
  }

  /** Devuelve todos los usuarios. */
  findAll(): Promise<User[]> {
    return this.userRepository.find();
  }

  /**
   * Busca un usuario por id.
   * Lanza `NotFoundException` si no existe — esto es lo que `TravelPlansService`
   * aprovecha para retornar 404 al intentar crear un plan con userId inválido.
   */
  async findOne(id: number): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`Usuario con id ${id} no encontrado.`);
    }
    return user;
  }
}
