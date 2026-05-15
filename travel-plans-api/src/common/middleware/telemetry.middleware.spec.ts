import { Request, Response } from 'express';
import { TelemetryMiddleware } from './telemetry.middleware';

// ═══════════════════════════════════════════════════════════════════════════════
// ARCHIVO: telemetry.middleware.spec.ts
// TIPO:    Tests UNITARIOS (sin servidor HTTP, sin BD)
//
// RÚBRICA CUBIERTA
// ────────────────────────────────────────────────────────────────────────────
// Parte 2B — Telemetría mediante Middleware  (15 pts)
// Nivel 4 (puntuación máxima):
//   "Captura x-user-id correctamente. Maneja ANONYMOUS y loguea ruta/método
//    sin errores en la consola."
//
// Por qué se prueban aquí y no sólo en e2e:
//   Los tests unitarios instancian el middleware directamente y lo invocan de
//   forma síncrona, lo que permite espiar console.log con jest.spyOn y
//   verificar el contenido exacto de cada llamada.  Los tests e2e no pueden
//   hacer esto debido al aislamiento de async-context de Jest 30.
// ═══════════════════════════════════════════════════════════════════════════════

describe('TelemetryMiddleware (unit)', () => {
  let middleware: TelemetryMiddleware;
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    middleware = new TelemetryMiddleware();
    // Capturamos console.log sin producir ruido en la salida del test runner.
    consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => consoleSpy.mockRestore());

  // ───────────────────────────────────────────────────────────────────────────
  // GRUPO 1: Formato exacto del log
  //
  // Rúbrica Parte 2B – Nivel 4:
  //   "Verificar formato exacto: [User: 123] accedió a /travel-plans - GET
  //    (respetar mayúsculas, espacios y guion)."
  // ───────────────────────────────────────────────────────────────────────────

  it(
    '[Parte 2B / Formato] ' +
    'imprime la cadena exacta "[User: X] accedió a RUTA - MÉTODO"',
    () => {
      // QUÉ HACE: Invoca el middleware con una petición que lleva x-user-id: "123",
      //   apuntando a GET /travel-plans.
      // QUÉ ESPERA: console.log recibe la cadena con el formato obligatorio del
      //   rubric, respetando mayúsculas, tildes y el guion entre RUTA y MÉTODO.
      const req = {
        headers: { 'x-user-id': '123' },
        originalUrl: '/travel-plans',
        method: 'GET',
      } as unknown as Request;

      middleware.use(req, {} as Response, jest.fn());

      expect(consoleSpy).toHaveBeenCalledWith(
        '[User: 123] accedió a /travel-plans - GET',
      );
    },
  );

  // ───────────────────────────────────────────────────────────────────────────
  // GRUPO 2: Captura del header x-user-id
  //
  // Rúbrica Parte 2B – Nivel 4:
  //   "Captura x-user-id correctamente."
  // ───────────────────────────────────────────────────────────────────────────

  it(
    '[Parte 2B / x-user-id] ' +
    'incluye el valor numérico del header en el log',
    () => {
      // QUÉ HACE: Envía una petición POST a /travel-plans con x-user-id: "42".
      // QUÉ ESPERA: El log muestra "[User: 42]" — el ID exacto del header,
      //   no un valor por defecto como ANONYMOUS.
      const req = {
        headers: { 'x-user-id': '42' },
        originalUrl: '/travel-plans',
        method: 'POST',
      } as unknown as Request;

      middleware.use(req, {} as Response, jest.fn());

      expect(consoleSpy).toHaveBeenCalledWith(
        '[User: 42] accedió a /travel-plans - POST',
      );
    },
  );

  it(
    '[Parte 2B / x-user-id] ' +
    'incluye un valor alfanumérico del header en el log',
    () => {
      // QUÉ HACE: Envía una petición con x-user-id: "abc-xyz" (string no numérico).
      // QUÉ ESPERA: El middleware no impone restricciones de tipo sobre el header;
      //   lo transcribe tal como llega: "[User: abc-xyz]".
      const req = {
        headers: { 'x-user-id': 'abc-xyz' },
        originalUrl: '/users/1',
        method: 'GET',
      } as unknown as Request;

      middleware.use(req, {} as Response, jest.fn());

      expect(consoleSpy).toHaveBeenCalledWith(
        '[User: abc-xyz] accedió a /users/1 - GET',
      );
    },
  );

  // ───────────────────────────────────────────────────────────────────────────
  // GRUPO 3: Manejo del caso ANONYMOUS
  //
  // Rúbrica Parte 2B – Nivel 4:
  //   "Casos Borde: si el header no está presente, el log debe mostrar
  //    [User: ANONYMOUS]."
  // Diferencia con Nivel 3:
  //   "El log funciona pero el servidor lanza excepciones o falla si el header
  //    no está presente." → aquí verificamos que NO falla.
  // ───────────────────────────────────────────────────────────────────────────

  it(
    '[Parte 2B / ANONYMOUS] ' +
    'usa ANONYMOUS cuando el header x-user-id está completamente ausente',
    () => {
      // QUÉ HACE: Invoca el middleware con una petición que NO contiene el
      //   header x-user-id (objeto headers vacío).
      // QUÉ ESPERA: El log muestra "[User: ANONYMOUS]" gracias al operador ||
      //   que actúa como fallback cuando el header es undefined.
      const req = {
        headers: {},
        originalUrl: '/travel-plans',
        method: 'GET',
      } as unknown as Request;

      middleware.use(req, {} as Response, jest.fn());

      expect(consoleSpy).toHaveBeenCalledWith(
        '[User: ANONYMOUS] accedió a /travel-plans - GET',
      );
    },
  );

  it(
    '[Parte 2B / ANONYMOUS] ' +
    'usa ANONYMOUS en rutas de /users cuando falta el header',
    () => {
      // QUÉ HACE: Comprueba que la lógica ANONYMOUS funciona también en rutas
      //   de usuarios (el middleware se registra para ambos módulos).
      // QUÉ ESPERA: El formato correcto con ANONYMOUS aparece para /users - POST.
      const req = {
        headers: {},
        originalUrl: '/users',
        method: 'POST',
      } as unknown as Request;

      middleware.use(req, {} as Response, jest.fn());

      expect(consoleSpy).toHaveBeenCalledWith(
        '[User: ANONYMOUS] accedió a /users - POST',
      );
    },
  );

  // ───────────────────────────────────────────────────────────────────────────
  // GRUPO 4: Robustez — el middleware nunca lanza excepciones
  //
  // Rúbrica Parte 2B – Nivel 4:
  //   "Manejo robusto: no lanzar excepciones si el header falta — el operador
  //    || ya cubre el caso undefined."
  // ───────────────────────────────────────────────────────────────────────────

  it(
    '[Parte 2B / Robustez] ' +
    'no lanza excepción cuando el header está ausente',
    () => {
      // QUÉ HACE: Envuelve la llamada al middleware en expect().not.toThrow()
      //   con una petición sin header.
      // QUÉ ESPERA: La función no lanza ningún error; el servidor puede
      //   seguir procesando la petición con normalidad.
      const req = {
        headers: {},
        originalUrl: '/travel-plans/1',
        method: 'DELETE',
      } as unknown as Request;

      expect(() => middleware.use(req, {} as Response, jest.fn())).not.toThrow();
    },
  );

  it(
    '[Parte 2B / Robustez] ' +
    'trata x-user-id vacío como falsy y usa ANONYMOUS sin lanzar error',
    () => {
      // QUÉ HACE: Envía x-user-id: "" (cadena vacía). Una cadena vacía es falsy
      //   en JavaScript, así que el operador || activa el fallback ANONYMOUS.
      // QUÉ ESPERA: No se lanza excepción y el log muestra ANONYMOUS.
      const req = {
        headers: { 'x-user-id': '' },
        originalUrl: '/travel-plans',
        method: 'GET',
      } as unknown as Request;

      expect(() => middleware.use(req, {} as Response, jest.fn())).not.toThrow();
      expect(consoleSpy).toHaveBeenCalledWith(
        '[User: ANONYMOUS] accedió a /travel-plans - GET',
      );
    },
  );

  // ───────────────────────────────────────────────────────────────────────────
  // GRUPO 5: next() siempre se invoca
  //
  // Rúbrica Parte 2B – Nivel 4 (implícito):
  //   El middleware es de auditoría; no debe cortar el pipeline de Express.
  //   Si next() no se llama, el servidor quedaría colgado en la petición.
  // ───────────────────────────────────────────────────────────────────────────

  it(
    '[Parte 2B / Pipeline] ' +
    'siempre llama a next() cuando el header x-user-id está presente',
    () => {
      // QUÉ HACE: Pasa una función mock como next y comprueba que se invoca.
      // QUÉ ESPERA: next() se llama exactamente una vez; el pipeline continúa.
      const req = {
        headers: { 'x-user-id': '1' },
        originalUrl: '/travel-plans',
        method: 'GET',
      } as unknown as Request;
      const next = jest.fn();

      middleware.use(req, {} as Response, next);

      expect(next).toHaveBeenCalledTimes(1);
    },
  );

  it(
    '[Parte 2B / Pipeline] ' +
    'siempre llama a next() incluso cuando el header está ausente (ANONYMOUS)',
    () => {
      // QUÉ HACE: Repite la comprobación de next() en el escenario ANONYMOUS.
      // QUÉ ESPERA: El middleware de auditoría nunca bloquea la petición,
      //   independientemente de si el header está o no.
      const req = {
        headers: {},
        originalUrl: '/travel-plans',
        method: 'GET',
      } as unknown as Request;
      const next = jest.fn();

      middleware.use(req, {} as Response, next);

      expect(next).toHaveBeenCalledTimes(1);
    },
  );
});
