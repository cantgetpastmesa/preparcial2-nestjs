import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';

import { CreateUserDto } from './dto/create-user.dto';
import { UsersService } from './users.service';

/**
 * Controlador de usuarios.
 *
 * Endpoints:
 *  - POST /users       → crea un usuario (201)
 *  - GET  /users       → lista todos los usuarios (200)
 *  - GET  /users/:id   → devuelve un usuario (200 / 404)
 */
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }
}
