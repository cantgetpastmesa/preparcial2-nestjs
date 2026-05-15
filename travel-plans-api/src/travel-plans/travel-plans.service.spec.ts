import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { CountriesService } from '../countries/countries.service';
import { UsersService } from '../users/users.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { CreateTravelPlanDto } from './dto/create-travel-plan.dto';
import { Expense, TravelPlan } from './entities/travel-plan.entity';
import { TravelPlansService } from './travel-plans.service';

// ═══════════════════════════════════════════════════════════════════════════════
// ARCHIVO: travel-plans.service.spec.ts
// TIPO:    Tests UNITARIOS (repositorios y servicios mockeados, sin BD real)
//
// RÚBRICA CUBIERTA
// ────────────────────────────────────────────────────────────────────────────
// Parte 2A — Módulo de Usuarios y Vinculación  (15 pts)
//   Nivel 4: "El servicio confirma existencia en DB antes de crear el viaje.
//             Retorna un error 404 adecuado si el ID no existe."
//   Diferencia Nivel 3 → 4: En Nivel 3 se recibe el userId pero NO se consulta
//   la BD; en Nivel 4 se llama a usersService.findOne() con una query real.
//
// Parte 1.1 — Lógica de Gastos  (20 pts)
//   Nivel 4: "Inserción individual perfecta; el arreglo embebido crece
//             dinámicamente vía $push (o equivalente) y los datos persisten."
//   Diferencia Nivel 3 → 4: En Nivel 3 el endpoint funciona pero sobrescribe
//   gastos previos; en Nivel 4 cada llamada ACUMULA sobre el arreglo existente.
//
// ESTRATEGIA DE MOCKING
// ────────────────────────────────────────────────────────────────────────────
// Se usa Test.createTestingModule() con proveedores mockeados para:
//  - Aislar TravelPlansService de TypeORM, UsersService y CountriesService.
//  - Controlar los valores de retorno gasto a gasto.
//  - Verificar el orden exacto en que el servicio llama a sus dependencias.
// ═══════════════════════════════════════════════════════════════════════════════

// ── Datos de prueba ──────────────────────────────────────────────────────────

const MOCK_USER = { id: 1, name: 'Tester', email: 'tester@test.com' };

const MOCK_COUNTRY = {
  id: 1, alphaCode: 'COL', name: 'Colombia',
  region: 'Americas', capital: 'Bogotá',
  population: 51_000_000, flagUrl: 'https://mock.com/col.png',
};

/** Fábrica de entidades TravelPlan con valores por defecto sobreponibles. */
const makePlan = (overrides: Partial<TravelPlan> = {}): TravelPlan => ({
  id: 1,
  title: 'Viaje test',
  startDate: new Date('2026-07-01'),
  endDate: new Date('2026-07-15'),
  countryCode: 'COL',
  userId: 1,
  expenses: [],
  ...overrides,
});

const VALID_PLAN_DTO: CreateTravelPlanDto = {
  title: 'Viaje a Colombia',
  startDate: '2026-07-01',
  endDate: '2026-07-15',
  countryCode: 'COL',
  userId: 1,
};

const EXPENSE_DTO: CreateExpenseDto = {
  description: 'Vuelo ida',
  amount: 850,
  category: 'Transporte',
};

// ── Suite principal ──────────────────────────────────────────────────────────

describe('TravelPlansService (unit)', () => {
  let service: TravelPlansService;
  let repo: {
    findOne: jest.Mock; create: jest.Mock;
    save: jest.Mock; find: jest.Mock; remove: jest.Mock;
  };
  let usersService: { findOne: jest.Mock };
  let countriesService: { resolveCountry: jest.Mock; findCached: jest.Mock };

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(), create: jest.fn(),
      save: jest.fn(), find: jest.fn(), remove: jest.fn(),
    };
    usersService = { findOne: jest.fn() };
    countriesService = {
      resolveCountry: jest.fn(),
      findCached: jest.fn().mockResolvedValue(MOCK_COUNTRY),
    };

    const module = await Test.createTestingModule({
      providers: [
        TravelPlansService,
        { provide: getRepositoryToken(TravelPlan), useValue: repo },
        { provide: UsersService, useValue: usersService },
        { provide: CountriesService, useValue: countriesService },
      ],
    }).compile();

    service = module.get<TravelPlansService>(TravelPlansService);
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PARTE 2A — Validación de userId al crear un plan
  //
  // Criterio Nivel 4: el servicio DEBE consultar la BD (via UsersService) antes
  // de persistir el plan.  Si el userId no existe → NotFoundException (HTTP 404).
  // ═══════════════════════════════════════════════════════════════════════════

  describe('create() — Parte 2A: validación de userId (Nivel 4)', () => {

    it(
      '[2A / 404] lanza NotFoundException cuando el userId no existe en BD',
      async () => {
        // QUÉ HACE: Configura usersService.findOne para lanzar NotFoundException,
        //   simulando que el usuario con id 999 no existe en la tabla users.
        //   Llama a service.create() con ese userId.
        // QUÉ ESPERA: El servicio propaga el error como NotFoundException
        //   (que NestJS convierte en HTTP 404 al llegar al controlador).
        usersService.findOne.mockRejectedValue(
          new NotFoundException('Usuario con id 999 no encontrado.'),
        );

        await expect(service.create({ ...VALID_PLAN_DTO, userId: 999 }))
          .rejects.toThrow(NotFoundException);
      },
    );

    it(
      '[2A / 404-mensaje] el mensaje de error incluye el userId rechazado',
      async () => {
        // QUÉ HACE: Igual al test anterior, pero verifica el contenido del mensaje.
        // QUÉ ESPERA: El mensaje de error contiene "999" para que el cliente
        //   sepa exactamente qué ID fue el problema (respuesta informativa).
        usersService.findOne.mockRejectedValue(
          new NotFoundException('Usuario con id 999 no encontrado.'),
        );

        await expect(service.create({ ...VALID_PLAN_DTO, userId: 999 }))
          .rejects.toThrow(/999/);
      },
    );

    it(
      '[2A / no-persist] NO escribe en la BD cuando el userId no existe',
      async () => {
        // QUÉ HACE: Provoca el fallo de usersService.findOne y luego comprueba
        //   que repo.save() nunca fue llamado.
        // QUÉ ESPERA: El repositorio de planes no recibe ninguna escritura;
        //   garantía de que no se crea un plan "huérfano" sin usuario válido.
        usersService.findOne.mockRejectedValue(new NotFoundException('No encontrado'));

        await expect(service.create({ ...VALID_PLAN_DTO, userId: 999 })).rejects.toThrow();

        expect(repo.save).not.toHaveBeenCalled();
      },
    );

    it(
      '[2A / real-query] consulta realmente la BD de usuarios (no omite la validación)',
      async () => {
        // QUÉ HACE: Hace fallar usersService.findOne con userId 42, luego verifica
        //   que findOne fue invocado con ese argumento exacto.
        // QUÉ ESPERA: usersService.findOne se llamó una vez con el valor 42,
        //   demostrando que hay una consulta REAL a la BD (Nivel 4 vs Nivel 3).
        usersService.findOne.mockRejectedValue(new NotFoundException('No encontrado'));

        await expect(service.create({ ...VALID_PLAN_DTO, userId: 42 })).rejects.toThrow();

        expect(usersService.findOne).toHaveBeenCalledWith(42);
      },
    );

    it(
      '[2A / 201] crea y devuelve el plan con id y userId cuando el usuario existe',
      async () => {
        // QUÉ HACE: Configura todos los mocks para el camino feliz (userId válido,
        //   país válido) y llama a service.create().
        // QUÉ ESPERA: El resultado contiene id y userId correctos, y repo.save
        //   fue invocado exactamente una vez (se persistió el plan).
        usersService.findOne.mockResolvedValue(MOCK_USER);
        countriesService.resolveCountry.mockResolvedValue(MOCK_COUNTRY);
        const plan = makePlan();
        repo.create.mockReturnValue(plan);
        repo.save.mockResolvedValue(plan);

        const result = await service.create(VALID_PLAN_DTO);

        expect(result.id).toBe(1);
        expect(result.userId).toBe(1);
        expect(repo.save).toHaveBeenCalledTimes(1);
      },
    );

    it(
      '[2A / orden] la validación de userId ocurre ANTES de llamar a CountriesService y repo.save',
      async () => {
        // QUÉ HACE: Falla la validación de usuario y verifica que las dos
        //   operaciones siguientes (caché de país y guardado) NO se ejecutaron.
        // QUÉ ESPERA: En un flujo correcto de Nivel 4 el orden es:
        //   1) validar usuario  2) cachear país  3) guardar plan.
        //   Si falla el paso 1, los pasos 2 y 3 nunca deben ocurrir.
        usersService.findOne.mockRejectedValue(new NotFoundException('No encontrado'));

        await expect(service.create(VALID_PLAN_DTO)).rejects.toThrow();

        expect(countriesService.resolveCountry).not.toHaveBeenCalled();
        expect(repo.save).not.toHaveBeenCalled();
      },
    );
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PARTE 1.1 — Lógica de gastos embebidos
  //
  // Criterio Nivel 4: cada llamada a addExpense() ACUMULA un nuevo objeto
  // en el arreglo JSON existente.  Llamadas sucesivas no reemplazan el arreglo.
  // ═══════════════════════════════════════════════════════════════════════════

  describe('addExpense() — Parte 1.1: acumulación incremental (Nivel 4)', () => {

    it(
      '[1.1 / 404] lanza NotFoundException si el plan a modificar no existe',
      async () => {
        // QUÉ HACE: Configura repo.findOne para devolver null (plan inexistente)
        //   y llama a addExpense con id 99.
        // QUÉ ESPERA: El servicio lanza NotFoundException antes de intentar
        //   modificar algo, lo que se traduce en HTTP 404 para el cliente.
        repo.findOne.mockResolvedValue(null);

        await expect(service.addExpense(99, EXPENSE_DTO)).rejects.toThrow(NotFoundException);
      },
    );

    it(
      '[1.1 / primer-gasto] agrega el primer gasto a un arreglo vacío',
      async () => {
        // QUÉ HACE: Carga un plan sin gastos (expenses: []) y añade uno.
        // QUÉ ESPERA: La respuesta contiene expenses con 1 elemento cuyos campos
        //   (description, amount, category) coinciden exactamente con el DTO enviado.
        const plan = makePlan({ expenses: [] });
        repo.findOne.mockResolvedValue(plan);
        repo.save.mockImplementation(async (p: TravelPlan) => p);

        const result = await service.addExpense(1, EXPENSE_DTO);

        expect(result.expenses).toHaveLength(1);
        expect(result.expenses[0]).toMatchObject({
          description: 'Vuelo ida',
          amount: 850,
          category: 'Transporte',
        });
      },
    );

    it(
      '[1.1 / acumulación-3] tres llamadas sucesivas producen exactamente 3 gastos',
      async () => {
        // QUÉ HACE: Simula tres invocaciones de addExpense(), cada una cargando
        //   el estado persistido de la llamada anterior (mockResolvedValueOnce).
        //   Esto reproduce el comportamiento real de una BD que retiene el JSON
        //   entre peticiones HTTP.
        // QUÉ ESPERA: Después de 3 llamadas, expenses tiene longitud 3 y los
        //   descriptores aparecen en el orden de inserción.
        //   → Prueba directa del criterio "el arreglo crece dinámicamente" (Nivel 4).

        // Llamada 1: plan vacío → 1 gasto.
        const planWith0 = makePlan({ expenses: [] });
        repo.findOne.mockResolvedValueOnce(planWith0);
        repo.save.mockImplementationOnce(async (p: TravelPlan) => ({ ...p }));

        const after1 = await service.addExpense(1, EXPENSE_DTO);
        expect(after1.expenses).toHaveLength(1);

        // Llamada 2: plan con 1 gasto → 2 gastos.
        const planWith1 = makePlan({ expenses: [...after1.expenses] });
        repo.findOne.mockResolvedValueOnce(planWith1);
        repo.save.mockImplementationOnce(async (p: TravelPlan) => ({ ...p }));

        const after2 = await service.addExpense(1, {
          description: 'Hotel',
          amount: 600,
          category: 'Alojamiento',
        });
        expect(after2.expenses).toHaveLength(2);

        // Llamada 3: plan con 2 gastos → 3 gastos.
        const planWith2 = makePlan({ expenses: [...after2.expenses] });
        repo.findOne.mockResolvedValueOnce(planWith2);
        repo.save.mockImplementationOnce(async (p: TravelPlan) => ({ ...p }));

        const after3 = await service.addExpense(1, {
          description: 'Comida',
          amount: 200,
          category: 'Alimentación',
        });

        expect(after3.expenses).toHaveLength(3);
        expect(after3.expenses.map((e) => e.description)).toEqual([
          'Vuelo ida',
          'Hotel',
          'Comida',
        ]);
      },
    );

    it(
      '[1.1 / no-mutación] preserva los gastos existentes al añadir uno nuevo',
      async () => {
        // QUÉ HACE: Carga un plan que ya tiene 1 gasto ("Taxi") y añade otro.
        // QUÉ ESPERA: El resultado tiene 2 gastos; el primero sigue siendo "Taxi"
        //   (no fue sobrescrito) y el segundo es el recién añadido.
        //   → Verifica la lógica de spread [...plan.expenses, newExpense].
        const existingExpenses: Expense[] = [
          { description: 'Taxi', amount: 30, category: 'Transporte' },
        ];
        const plan = makePlan({ expenses: existingExpenses });
        repo.findOne.mockResolvedValue(plan);
        repo.save.mockImplementation(async (p: TravelPlan) => ({ ...p }));

        const result = await service.addExpense(1, EXPENSE_DTO);

        expect(result.expenses).toHaveLength(2);
        expect(result.expenses[0].description).toBe('Taxi');
        expect(result.expenses[1].description).toBe('Vuelo ida');
      },
    );

    it(
      '[1.1 / campos] el gasto insertado contiene los tres campos del DTO: description, amount, category',
      async () => {
        // QUÉ HACE: Inserta un gasto con valores específicos (incluyendo amount decimal).
        // QUÉ ESPERA: El objeto en expenses[0] es exactamente igual al DTO original,
        //   con todos los campos presentes y sin valores extra o faltantes.
        const plan = makePlan({ expenses: [] });
        repo.findOne.mockResolvedValue(plan);
        repo.save.mockImplementation(async (p: TravelPlan) => ({ ...p }));

        const result = await service.addExpense(1, {
          description: 'Seguro de viaje',
          amount: 120.5,
          category: 'Seguros',
        });

        expect(result.expenses[0]).toEqual({
          description: 'Seguro de viaje',
          amount: 120.5,
          category: 'Seguros',
        });
      },
    );

    it(
      '[1.1 / persist] llama a repo.save() con el arreglo que ya incluye el nuevo gasto',
      async () => {
        // QUÉ HACE: Verifica el argumento que se pasa a repo.save().
        // QUÉ ESPERA: El plan enviado a guardar contiene el nuevo gasto dentro de
        //   su propiedad expenses.  Esto garantiza que la persistencia ocurre DESPUÉS
        //   de construir el arreglo completo (no se guarda y luego se modifica).
        const plan = makePlan({ expenses: [] });
        repo.findOne.mockResolvedValue(plan);
        repo.save.mockImplementation(async (p: TravelPlan) => ({ ...p }));

        await service.addExpense(1, EXPENSE_DTO);

        expect(repo.save).toHaveBeenCalledWith(
          expect.objectContaining({
            expenses: expect.arrayContaining([
              expect.objectContaining({ description: 'Vuelo ida' }),
            ]),
          }),
        );
      },
    );
  });
});
