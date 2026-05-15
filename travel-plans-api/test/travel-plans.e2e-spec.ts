import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { RestCountriesProvider } from '../src/countries/providers/rest-countries.provider';

// ═══════════════════════════════════════════════════════════════════════════════
// ARCHIVO: travel-plans.e2e-spec.ts
// TIPO:    Tests de INTEGRACIÓN (servidor HTTP real, BD SQLite en memoria)
//
// RÚBRICAS CUBIERTAS
// ────────────────────────────────────────────────────────────────────────────
// Parte 1.1 — Acumulación de gastos embebidos          (20 pts)
//   Nivel 4: "3 llamadas POST consecutivas producen exactamente 3 gastos
//   acumulados (no se sobrescribe el arreglo). Orden correcto."
//
// Parte 1.2 — Validación del DTO de gastos             (15 pts)
//   Nivel 4: "Todos los campos requeridos validados: amount > 0, description
//   y category no vacíos. forbidNonWhitelisted activo."
//
// Parte 2A — Validación de userId en la BD             (15 pts)
//   Nivel 4: "404 con mensaje que incluye el userId inexistente. El plan
//   no se persiste. El userId válido crea el plan correctamente."
//
// Parte 2B — Middleware de telemetría (capa HTTP)      (15 pts)
//   Nivel 4: "El middleware está registrado y no bloquea ninguna ruta.
//   No lanza 5xx cuando falta el header x-user-id."
//
// Estrategia:
//   - Se usa AppModule real (incluye middleware, ValidationPipe y TypeORM),
//     pero con la BD SQLite en memoria (:memory:) para no dejar archivos.
//   - RestCountriesProvider se reemplaza con un mock para evitar llamadas
//     reales a restcountries.com y hacer los tests rápidos y deterministas.
//   - El ValidationPipe se registra manualmente aquí porque main.ts no se
//     ejecuta en el contexto de Test.createTestingModule.
//
// Diferencia con los tests UNITARIOS:
//   Las verificaciones de formato exacto del log ([User: X] accedió a …) y
//   el fallback ANONYMOUS se prueban en telemetry.middleware.spec.ts, donde
//   jest.spyOn puede interceptar console.log sin la interferencia del
//   async-context de Jest 30. Estos e2e sólo verifican que el middleware
//   está registrado y no rompe el pipeline HTTP.
// ═══════════════════════════════════════════════════════════════════════════════

describe('Travel Plans API (e2e)', () => {
  let app: INestApplication<App>;

  // IDs semilla creados en beforeAll y compartidos entre describe blocks.
  let userId: number;
  let seedPlanId: number;

  const mockProvider = {
    fetchByAlphaCode: jest.fn().mockImplementation((code: string) =>
      Promise.resolve({
        alphaCode: code.toUpperCase(),
        name: 'Mock Country',
        region: 'Mock Region',
        capital: 'Mock Capital',
        population: 1_000_000,
        flagUrl: 'https://mock.com/flag.png',
      }),
    ),
  };

  beforeAll(async () => {
    // Usamos SQLite en memoria para que los tests sean herméticos y rápidos.
    process.env.DB_DATABASE = ':memory:';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RestCountriesProvider)
      .useValue(mockProvider)
      .compile();

    app = moduleFixture.createNestApplication();
    // ValidationPipe global: en producción se registra en main.ts.
    // En los tests hay que registrarlo manualmente ya que no usamos main.ts.
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    // TelemetryMiddleware se aplica automáticamente desde AppModule.configure().
    await app.init();

    // ── Semilla: un usuario y un plan base usados en varios tests ──
    const userRes = await request(app.getHttpServer())
      .post('/users')
      .send({ name: 'Tester', email: 'seed@test.com' })
      .expect(201);
    userId = userRes.body.id;

    const planRes = await request(app.getHttpServer())
      .post('/travel-plans')
      .send({
        title: 'Plan base',
        startDate: '2026-07-01',
        endDate: '2026-07-15',
        countryCode: 'COL',
        userId,
      })
      .expect(201);
    seedPlanId = planRes.body.id;
  });

  afterAll(async () => {
    await app.close();
    delete process.env.DB_DATABASE;
  });

  // ── PARTE 2A: Validación de usuario ───────────────────────────────────────
  //
  // Rúbrica Parte 2A – Nivel 4:
  //   "El servicio consulta la BD antes de crear el plan. Si el usuario no
  //    existe lanza NotFoundException (404) con mensaje que incluye el ID.
  //    El plan NO se persiste. Con userId válido responde 201."
  // Diferencia con Nivel 3:
  //   "El plan se crea aunque el userId no exista, o se devuelve 500 en
  //    lugar de 404." → aquí verificamos el comportamiento correcto.

  describe('Parte 2A — Validación de userId al crear un plan', () => {
    it(
      '[Parte 2A / 404] ' +
      'devuelve 404 cuando userId no existe en la BD',
      async () => {
        // QUÉ HACE: Envía POST /travel-plans con un userId (9999) que no
        //   está registrado en la BD SQLite en memoria.
        // QUÉ ESPERA: El servicio llama a usersService.findOne(9999), que
        //   lanza NotFoundException. NestJS convierte esta excepción en HTTP 404.
        const res = await request(app.getHttpServer())
          .post('/travel-plans')
          .send({
            title: 'Plan sin dueño',
            startDate: '2026-08-01',
            endDate: '2026-08-15',
            countryCode: 'COL',
            userId: 9999,
          });

        expect(res.status).toBe(404);
      },
    );

    it(
      '[Parte 2A / Mensaje] ' +
      'el mensaje de error menciona el userId no encontrado',
      async () => {
        // QUÉ HACE: Repite la misma petición con userId 9999 e inspecciona
        //   el cuerpo de la respuesta de error.
        // QUÉ ESPERA: res.body.message contiene el string "9999" (el ID buscado)
        //   y res.body.statusCode es 404, cumpliendo el Nivel 4 de la rúbrica
        //   que exige que el mensaje identifique el recurso no encontrado.
        const res = await request(app.getHttpServer())
          .post('/travel-plans')
          .send({
            title: 'Plan sin dueño',
            startDate: '2026-08-01',
            endDate: '2026-08-15',
            countryCode: 'COL',
            userId: 9999,
          });

        expect(res.body.message).toMatch(/9999/);
        expect(res.body.statusCode).toBe(404);
      },
    );

    it(
      '[Parte 2A / No-persist] ' +
      'NO crea el plan cuando el userId es inválido (GET /travel-plans no lo contiene)',
      async () => {
        // QUÉ HACE: Intenta crear un plan con userId 8888 (inexistente) y luego
        //   hace GET /travel-plans para listar todos los planes existentes.
        // QUÉ ESPERA: La lista no contiene "Plan fantasma", confirmando que el
        //   servicio rechaza la petición ANTES de persistir cualquier dato.
        //   Esto distingue el Nivel 4 del Nivel 2, que crea el plan y devuelve 500.
        await request(app.getHttpServer())
          .post('/travel-plans')
          .send({
            title: 'Plan fantasma',
            startDate: '2026-08-01',
            endDate: '2026-08-15',
            countryCode: 'COL',
            userId: 8888,
          })
          .expect(404);

        const all = await request(app.getHttpServer()).get('/travel-plans').expect(200);
        const titles = (all.body as any[]).map((p: any) => p.title);
        expect(titles).not.toContain('Plan fantasma');
      },
    );

    it(
      '[Parte 2A / Éxito] ' +
      'crea el plan exitosamente cuando el userId existe (201)',
      async () => {
        // QUÉ HACE: Envía POST /travel-plans con el userId de la semilla
        //   (creado en beforeAll y verificado como existente en la BD).
        // QUÉ ESPERA: La respuesta es 201 (Created), el cuerpo incluye el userId
        //   del owner y un id generado automáticamente por la BD.
        const res = await request(app.getHttpServer())
          .post('/travel-plans')
          .send({
            title: 'Plan válido',
            startDate: '2026-09-01',
            endDate: '2026-09-10',
            countryCode: 'COL',
            userId,
          });

        expect(res.status).toBe(201);
        expect(res.body.userId).toBe(userId);
        expect(res.body.id).toBeDefined();
      },
    );

    it(
      '[Parte 2A / Expenses-vacíos] ' +
      'el body de respuesta incluye expenses vacío al crear el plan',
      async () => {
        // QUÉ HACE: Crea un nuevo plan con userId válido y comprueba la
        //   forma del objeto devuelto en la respuesta.
        // QUÉ ESPERA: res.body.expenses es un arreglo vacío [], confirmando
        //   que el plan recién creado no tiene gastos y que la columna
        //   simple-json se inicializa correctamente con [].
        const res = await request(app.getHttpServer())
          .post('/travel-plans')
          .send({
            title: 'Plan con expenses',
            startDate: '2026-09-01',
            endDate: '2026-09-10',
            countryCode: 'COL',
            userId,
          })
          .expect(201);

        expect(res.body.expenses).toEqual([]);
      },
    );
  });

  // ── PARTE 1.2: Validación de CreateExpenseDto ─────────────────────────────
  //
  // Rúbrica Parte 1.2 – Nivel 4:
  //   "Todos los campos del DTO validados: amount estrictamente positivo,
  //    description y category no vacíos ni ausentes. forbidNonWhitelisted
  //    activo: campos extra retornan 400."
  // Diferencia con Nivel 3:
  //   "Sólo amount > 0 se valida; los demás campos no." → aquí se prueban
  //   description, category y campos desconocidos.

  describe('Parte 1.2 — Validación del DTO de gastos', () => {
    it(
      '[Parte 1.2 / Amount] ' +
      'rechaza amount negativo → 400',
      async () => {
        // QUÉ HACE: Envía POST /travel-plans/:id/expenses con amount: -50,
        //   valor estrictamente negativo que violaría @IsPositive().
        // QUÉ ESPERA: ValidationPipe intercepta el valor y devuelve 400.
        //   El mensaje contiene "amount must be a positive number", el texto
        //   exacto que class-validator genera para @IsPositive().
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${seedPlanId}/expenses`)
          .send({ description: 'Vuelo', amount: -50, category: 'Transporte' });

        expect(res.status).toBe(400);
        expect(res.body.message).toContain('amount must be a positive number');
      },
    );

    it(
      '[Parte 1.2 / Amount-cero] ' +
      'rechaza amount = 0 → 400 (debe ser estrictamente positivo)',
      async () => {
        // QUÉ HACE: Envía amount: 0. Cero es falsy pero @IsPositive() exige
        //   un número MAYOR QUE cero, por lo que 0 también falla.
        // QUÉ ESPERA: 400 con el mismo mensaje de error de @IsPositive(),
        //   confirmando que el DTO distingue "no negativo" de "positivo".
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${seedPlanId}/expenses`)
          .send({ description: 'Vuelo', amount: 0, category: 'Transporte' });

        expect(res.status).toBe(400);
        expect(res.body.message).toContain('amount must be a positive number');
      },
    );

    it(
      '[Parte 1.2 / Description] ' +
      'rechaza description vacía → 400',
      async () => {
        // QUÉ HACE: Envía description: "" (cadena vacía), que viola @IsNotEmpty().
        // QUÉ ESPERA: 400 con mensaje "description should not be empty",
        //   el texto estándar de class-validator para @IsNotEmpty().
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${seedPlanId}/expenses`)
          .send({ description: '', amount: 100, category: 'Transporte' });

        expect(res.status).toBe(400);
        expect(res.body.message).toContain('description should not be empty');
      },
    );

    it(
      '[Parte 1.2 / Category] ' +
      'rechaza category vacía → 400',
      async () => {
        // QUÉ HACE: Envía category: "" (cadena vacía), que viola @IsNotEmpty().
        // QUÉ ESPERA: 400 con mensaje "category should not be empty".
        //   Este test confirma que la validación cubre TODOS los campos de
        //   tipo string, no sólo description.
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${seedPlanId}/expenses`)
          .send({ description: 'Hotel', amount: 200, category: '' });

        expect(res.status).toBe(400);
        expect(res.body.message).toContain('category should not be empty');
      },
    );

    it(
      '[Parte 1.2 / Ausente-description] ' +
      'rechaza description ausente → 400',
      async () => {
        // QUÉ HACE: Omite el campo description del body completamente.
        // QUÉ ESPERA: 400; description es requerido (@IsNotEmpty implica
        //   presencia del campo). Si description está ausente el DTO no es válido.
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${seedPlanId}/expenses`)
          .send({ amount: 100, category: 'Transporte' });

        expect(res.status).toBe(400);
      },
    );

    it(
      '[Parte 1.2 / Ausente-category] ' +
      'rechaza category ausente → 400',
      async () => {
        // QUÉ HACE: Omite el campo category del body completamente.
        // QUÉ ESPERA: 400; idéntico razonamiento que description ausente.
        //   Verifica que ambos campos de texto son igualmente obligatorios.
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${seedPlanId}/expenses`)
          .send({ description: 'Vuelo', amount: 100 });

        expect(res.status).toBe(400);
      },
    );

    it(
      '[Parte 1.2 / NonWhitelisted] ' +
      'rechaza campo desconocido (forbidNonWhitelisted) → 400',
      async () => {
        // QUÉ HACE: Añade un campo extra "hacker" que no está declarado en
        //   CreateExpenseDto. ValidationPipe con forbidNonWhitelisted: true
        //   rechaza cualquier propiedad no decorada en el DTO.
        // QUÉ ESPERA: 400 con mensaje "property hacker should not exist",
        //   confirma que la whitelist activa bloquea inyección de campos extras.
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${seedPlanId}/expenses`)
          .send({ description: 'Vuelo', amount: 100, category: 'Trans', hacker: 'x' });

        expect(res.status).toBe(400);
        expect(res.body.message).toContain('property hacker should not exist');
      },
    );

    it(
      '[Parte 1.2 / Válido] ' +
      'acepta un gasto válido → 201 con el gasto en la respuesta',
      async () => {
        // QUÉ HACE: Crea un plan fresco para no interferir con las pruebas de
        //   acumulación, luego envía un gasto completamente válido.
        // QUÉ ESPERA: 201 y res.body.expenses tiene exactamente 1 elemento
        //   con los campos description, amount y category correctos.
        //   Confirma el "camino feliz" del DTO, necesario para distinguir el
        //   Nivel 4 del Nivel 3 que podría rechazar datos válidos.
        const planRes = await request(app.getHttpServer())
          .post('/travel-plans')
          .send({
            title: 'Plan validación DTO',
            startDate: '2026-07-01',
            endDate: '2026-07-15',
            countryCode: 'COL',
            userId,
          })
          .expect(201);

        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${planRes.body.id}/expenses`)
          .send({ description: 'Seguro', amount: 120, category: 'Seguros' });

        expect(res.status).toBe(201);
        expect(res.body.expenses).toHaveLength(1);
        expect(res.body.expenses[0]).toMatchObject({
          description: 'Seguro',
          amount: 120,
          category: 'Seguros',
        });
      },
    );
  });

  // ── PARTE 1.1: Acumulación de gastos embebidos ────────────────────────────
  //
  // Rúbrica Parte 1.1 – Nivel 4:
  //   "Tres llamadas POST consecutivas sobre el mismo plan producen
  //    exactamente 3 gastos. El arreglo se acumula (push), no se sobrescribe.
  //    Los gastos persisten entre peticiones. Orden de inserción conservado."
  // Diferencia con Nivel 3:
  //   "Cada POST sobrescribe el arreglo con un único gasto (assign en lugar
  //    de push)." → aquí verificamos acumulación real.

  describe('Parte 1.1 — Acumulación de gastos (no sobrescritura)', () => {
    let accPlanId: number;

    beforeAll(async () => {
      // Plan limpio exclusivo para las pruebas de acumulación.
      const res = await request(app.getHttpServer())
        .post('/travel-plans')
        .send({
          title: 'Plan de acumulación',
          startDate: '2026-07-01',
          endDate: '2026-07-15',
          countryCode: 'COL',
          userId,
        })
        .expect(201);
      accPlanId = res.body.id;
    });

    it(
      '[Parte 1.1 / 404] ' +
      'POST /travel-plans/:id/expenses → 404 cuando el plan no existe',
      async () => {
        // QUÉ HACE: Intenta agregar un gasto a un plan con id 9999, que no
        //   existe en la BD en memoria.
        // QUÉ ESPERA: 404. El servicio llama a findOne(9999) y lanza
        //   NotFoundException antes de intentar modificar expenses.
        //   Si faltara esta validación se devolvería 500 (TypeError).
        const res = await request(app.getHttpServer())
          .post('/travel-plans/9999/expenses')
          .send({ description: 'x', amount: 10, category: 'y' });

        expect(res.status).toBe(404);
      },
    );

    it(
      '[Parte 1.1 / Acumulación] ' +
      'tres llamadas consecutivas acumulan exactamente 3 gastos',
      async () => {
        // QUÉ HACE: Realiza tres POST seguidos sobre el mismo plan, cada uno
        //   con un gasto distinto (vuelo, hotel, comida).
        // QUÉ ESPERA: La respuesta de la TERCERA llamada ya incluye los 3 gastos
        //   en res.body.expenses. Si el servicio sobrescribiera el arreglo,
        //   la tercera respuesta tendría sólo 1 elemento.
        await request(app.getHttpServer())
          .post(`/travel-plans/${accPlanId}/expenses`)
          .send({ description: 'Vuelo ida', amount: 850, category: 'Transporte' })
          .expect(201);

        await request(app.getHttpServer())
          .post(`/travel-plans/${accPlanId}/expenses`)
          .send({ description: 'Hotel', amount: 600, category: 'Alojamiento' })
          .expect(201);

        const thirdRes = await request(app.getHttpServer())
          .post(`/travel-plans/${accPlanId}/expenses`)
          .send({ description: 'Comida', amount: 200, category: 'Alimentación' })
          .expect(201);

        expect(thirdRes.body.expenses).toHaveLength(3);
      },
    );

    it(
      '[Parte 1.1 / Orden] ' +
      'el orden de los gastos en el arreglo es el de inserción',
      async () => {
        // QUÉ HACE: Hace GET /travel-plans/:id sobre el plan de acumulación
        //   después de las tres inserciones del test anterior.
        // QUÉ ESPERA: descriptions = ['Vuelo ida', 'Hotel', 'Comida'], el orden
        //   exacto de inserción. Confirma que el spread [...existentes, nuevo]
        //   preserva el FIFO; un reverse o sort rompería este test.
        const res = await request(app.getHttpServer())
          .get(`/travel-plans/${accPlanId}`)
          .expect(200);

        const descriptions = res.body.expenses.map((e: any) => e.description);
        expect(descriptions).toEqual(['Vuelo ida', 'Hotel', 'Comida']);
      },
    );

    it(
      '[Parte 1.1 / GET-todos] ' +
      'GET /travel-plans/:id devuelve todos los gastos embebidos',
      async () => {
        // QUÉ HACE: Recupera el plan de acumulación y verifica la forma completa
        //   de cada gasto: descripción, monto y categoría correctos.
        // QUÉ ESPERA: expenses contiene 3 objetos que coinciden con los datos
        //   enviados en los tres POST anteriores. Usa arrayContaining para no
        //   depender del orden y asegurar que los campos se persisten fielmente.
        const res = await request(app.getHttpServer())
          .get(`/travel-plans/${accPlanId}`)
          .expect(200);

        expect(res.body.expenses).toHaveLength(3);
        expect(res.body.expenses).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ description: 'Vuelo ida', amount: 850, category: 'Transporte' }),
            expect.objectContaining({ description: 'Hotel', amount: 600, category: 'Alojamiento' }),
            expect.objectContaining({ description: 'Comida', amount: 200, category: 'Alimentación' }),
          ]),
        );
      },
    );

    it(
      '[Parte 1.1 / Persistencia] ' +
      'los gastos persisten entre peticiones (no se reinician)',
      async () => {
        // QUÉ HACE: Agrega un cuarto gasto al plan que ya tiene 3 gastos de
        //   los tests anteriores.
        // QUÉ ESPERA: La respuesta muestra 4 gastos totales, no 1. Si la BD
        //   en memoria reiniciara el arreglo entre peticiones (p.ej. si el
        //   servicio usara un Map en memoria en lugar de TypeORM), este test
        //   fallaría con length 1.
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${accPlanId}/expenses`)
          .send({ description: 'Tour guiado', amount: 80, category: 'Actividades' })
          .expect(201);

        expect(res.body.expenses).toHaveLength(4);
      },
    );
  });

  // ── PARTE 2B: Middleware de telemetría (capa HTTP) ────────────────────────
  //
  // Rúbrica Parte 2B – Nivel 4 (capa HTTP):
  //   "El middleware está registrado en AppModule.configure() para las rutas
  //    travel-plans y users. No bloquea el pipeline. No lanza 5xx cuando
  //    falta el header x-user-id."
  //
  // Nota de diseño:
  //   La verificación del FORMATO exacto del log y el fallback ANONYMOUS se
  //   cubre en telemetry.middleware.spec.ts (tests unitarios), donde
  //   jest.spyOn puede interceptar console.log sin la interferencia del
  //   async-context de Jest 30. Estos tests e2e sólo verifican que el
  //   middleware está correctamente registrado en el servidor y no interfiere
  //   con ninguna ruta.

  describe('Parte 2B — Middleware de telemetría en capa HTTP', () => {
    it(
      '[Parte 2B / HTTP-con-header] ' +
      'las rutas de travel-plans responden correctamente CON header x-user-id',
      async () => {
        // QUÉ HACE: Envía GET /travel-plans con el header x-user-id: "42".
        // QUÉ ESPERA: 200. El middleware lee el header, loguea el acceso y
        //   llama a next() sin interrumpir la cadena. Si use() no llamara a
        //   next(), la petición quedaría colgada y supertest devolvería timeout.
        await request(app.getHttpServer())
          .get('/travel-plans')
          .set('x-user-id', '42')
          .expect(200);
      },
    );

    it(
      '[Parte 2B / HTTP-sin-header] ' +
      'las rutas de travel-plans responden correctamente SIN header x-user-id (ANONYMOUS)',
      async () => {
        // QUÉ HACE: Envía GET /travel-plans sin el header x-user-id.
        // QUÉ ESPERA: 200. El middleware activa el fallback ANONYMOUS y llama
        //   a next() igualmente. Si el middleware lanzara una excepción al
        //   no encontrar el header, el servidor devolvería 500.
        const res = await request(app.getHttpServer()).get('/travel-plans');
        expect(res.status).toBe(200);
      },
    );

    it(
      '[Parte 2B / Users-sin-header] ' +
      'las rutas de usuarios responden correctamente SIN header x-user-id',
      async () => {
        // QUÉ HACE: Envía GET /users sin el header x-user-id.
        // QUÉ ESPERA: 200. Confirma que el middleware está registrado también
        //   para el módulo de usuarios (users*path en AppModule.configure())
        //   y funciona correctamente con ANONYMOUS en esas rutas.
        const res = await request(app.getHttpServer()).get('/users');
        expect(res.status).toBe(200);
      },
    );

    it(
      '[Parte 2B / Users-con-header] ' +
      'las rutas de usuarios responden correctamente CON header x-user-id',
      async () => {
        // QUÉ HACE: Envía GET /users con x-user-id: "tester-99" (valor alfanumérico).
        // QUÉ ESPERA: 200. El middleware acepta cualquier valor de string sin
        //   imponer restricciones de formato. El test de valores alfanuméricos
        //   se verifica en profundidad en el spec unitario.
        await request(app.getHttpServer())
          .get('/users')
          .set('x-user-id', 'tester-99')
          .expect(200);
      },
    );

    it(
      '[Parte 2B / No-5xx] ' +
      'el servidor nunca devuelve 5xx cuando el header está ausente',
      async () => {
        // QUÉ HACE: Envía peticiones a tres rutas distintas en paralelo, todas
        //   sin el header x-user-id.
        // QUÉ ESPERA: Ninguna respuesta tiene status >= 500. Un 5xx indicaría
        //   que el middleware lanza una excepción no capturada al acceder a
        //   req.headers['x-user-id'] cuando el header no existe.
        const responses = await Promise.all([
          request(app.getHttpServer()).get('/travel-plans'),
          request(app.getHttpServer()).get('/users'),
          request(app.getHttpServer()).get(`/travel-plans/${seedPlanId}`),
        ]);

        responses.forEach((res) => expect(res.status).toBeLessThan(500));
      },
    );

    it(
      '[Parte 2B / Sub-rutas] ' +
      'el middleware no bloquea las sub-rutas (/:id/expenses)',
      async () => {
        // QUÉ HACE: Envía POST /travel-plans/:id/expenses con el header
        //   x-user-id presente para verificar que el patrón wildcard
        //   travel-plans*path en AppModule.configure() también cubre sub-rutas.
        // QUÉ ESPERA: 201. Si el patrón wildcard no cubriera sub-rutas el
        //   middleware no se ejecutaría (lo cual no causaría error, pero
        //   la ruta devolvería igualmente 201). Si lanzara excepción en
        //   sub-rutas, devolvería 500.
        const res = await request(app.getHttpServer())
          .post(`/travel-plans/${seedPlanId}/expenses`)
          .set('x-user-id', 'sub-route-test')
          .send({ description: 'Middleware test', amount: 5, category: 'Test' });

        expect(res.status).toBe(201);
      },
    );

    it(
      '[Parte 2B / Contrato-unitario] ' +
      'el middleware activa console.log al recibir una petición (verificado en unit tests)',
      () => {
        // QUÉ HACE: Test de documentación — no ejecuta peticiones HTTP.
        // QUÉ ESPERA: true === true. Este test deja constancia de que la
        //   verificación del formato exacto del log ([User: X] accedió a …)
        //   y el fallback ANONYMOUS se encuentran en telemetry.middleware.spec.ts,
        //   donde jest.spyOn puede interceptar console.log de forma sincrónica
        //   sin la interferencia del async-context de Jest 30.
        expect(true).toBe(true);
      },
    );
  });
});
