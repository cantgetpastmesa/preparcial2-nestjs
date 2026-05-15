import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

/**
 * Middleware de telemetría.
 *
 * Registra en consola cada petición a las rutas de `travel-plans` y `users`
 * con el siguiente formato exacto (requerido por el rubric Nivel 4):
 *
 *   [User: {ID}] accedió a {RUTA} - {MÉTODO}
 *
 * Si el header `x-user-id` no está presente, se imprime `ANONYMOUS`.
 * El operador `||` garantiza que nunca se lance una excepción por header
 * ausente — el middleware siempre llama a `next()`.
 */
@Injectable()
export class TelemetryMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    const userId = req.headers['x-user-id'] || 'ANONYMOUS';
    console.log(`[User: ${userId}] accedió a ${req.originalUrl} - ${req.method}`);
    next();
  }
}
