# Travel Plans API

API REST modular construida con NestJS para gestionar planes de viaje con integración de países, propietarios y gastos embebidos. (USA SQLITE EMBEBIDO)

---

## Instalación

```bash
cd travel-plans-api
npm install
```

---

## Configuración de variables de entorno

Crea un archivo `.env` en `travel-plans-api/` con el siguiente contenido:

```env
PORT=3000
DB_TYPE=sqlite
DB_DATABASE=travel_plans.sqlite
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=travel_plans
```

---

## Inicialización de la base de datos

La base de datos SQLite se crea con el inicio de la aplicación, descrito en ejecución.

Para volver a probar el proyecto, se debe eliminar el archivo `travel_plans.sqlite` desde el explorador de archivos, o ejecutando el siguiente comando por terminal.

```bash
rm -f travel_plans.sqlite
```

---

## Ejecución

Correr el siguiente comando para iniciar el servidor en modo desarrollo y crear la base de datos embebida:

```bash
npm run start:dev
```

---

## Endpoints disponibles

### Usuarios

**POST /users** — Crear usuario
```json
// Body
{ "name": "Ana García", "email": "ana@ejemplo.com" }

// Respuesta 201
{ "id": 1, "name": "Ana García", "email": "ana@ejemplo.com" }
```

**GET /users** — Listar todos los usuarios

**GET /users/:id** — Obtener usuario (404 si no existe)

---

### Planes de viaje

**POST /travel-plans** — Crear plan (requiere `userId` existente)
```json
// Body
{
  "title": "Viaje a Colombia",
  "startDate": "2026-07-01",
  "endDate": "2026-07-15",
  "countryCode": "COL",
  "userId": 1
}

// Respuesta 201
{
  "id": 1,
  "title": "Viaje a Colombia",
  "startDate": "2026-07-01T00:00:00.000Z",
  "endDate": "2026-07-15T00:00:00.000Z",
  "countryCode": "COL",
  "userId": 1,
  "expenses": [],
  "country": { "id": 1, "alphaCode": "COL", "name": "Colombia", ... }
}
```

**GET /travel-plans** — Listar todos los planes (con país y gastos)

**GET /travel-plans/:id** — Detalle con gastos embebidos
```json
// Respuesta 200
{
  "id": 1,
  "title": "Viaje a Colombia",
  "expenses": [
    { "description": "Vuelo ida", "amount": 850, "category": "Transporte" },
    { "description": "Hotel 5 noches", "amount": 600, "category": "Alojamiento" }
  ],
  "country": { ... }
}
```

**POST /travel-plans/:id/expenses** — Agregar gasto embebido
```json
// Body
{ "description": "Vuelo ida", "amount": 850, "category": "Transporte" }

// Respuesta 201 — devuelve el plan completo con el gasto acumulado
```

**DELETE /travel-plans/:id** — Eliminar plan (404 si no existe)

---

## Telemetría

El middleware registra en consola cada acceso a `/travel-plans` y `/users`:

```
[User: 42] accedió a /travel-plans - POST
[User: ANONYMOUS] accedió a /travel-plans/1 - GET
```

Para enviar un ID de usuario en la petición:

```bash
curl -H "x-user-id: 42" http://localhost:3000/travel-plans
```

Si el header `x-user-id` está ausente, el log muestra `ANONYMOUS` sin lanzar errores.

---

## Tests

### Tests unitarios

Prueban `TravelPlansService` y `TelemetryMiddleware` de forma aislada, sin servidor HTTP ni BD real.

```bash
# Ejecutar todos los tests unitarios
npm run test

# Ejecutar un archivo específico
npx jest telemetry.middleware.spec.ts
npx jest travel-plans.service.spec.ts

# Modo watch (re-ejecuta al guardar)
npm run test:watch

# Con reporte de cobertura
npm run test:cov
```

### Tests de integración (e2e)

Levantan el servidor NestJS completo con SQLite en memoria (`:memory:`) y un mock de `RestCountriesProvider`. No requieren BD ni variables de entorno adicionales.

```bash
npm run test:e2e
```

### Cobertura de rúbrica

| Archivo | Tipo | Rúbrica |
|---|---|---|
| `src/travel-plans/travel-plans.service.spec.ts` | Unitario | Parte 1.1, Parte 2A |
| `src/common/middleware/telemetry.middleware.spec.ts` | Unitario | Parte 2B |
| `test/travel-plans.e2e-spec.ts` | Integración | Parte 1.1, 1.2, 2A, 2B |

---

## Estrategia de Persistencia de Gastos Embebidos

Se eligió el enfoque embebido (columna JSON en la tabla `travel_plans`) en lugar de una tabla separada de gastos porque el rubric lo exige explícitamente y porque los gastos son datos que siempre se leen junto al plan, sin necesidad de consultarlos independientemente.

Dado que el ORM utilizado es **TypeORM sobre SQLite**, se declaró la columna con el tipo `simple-json`:

```typescript
@Column({ type: 'simple-json', default: '[]' })
expenses: Expense[];
```

TypeORM serializa el arreglo a texto JSON al escribir y lo deserializa al leer, sin ningún código adicional. La inserción es **incremental**: el servicio carga el plan, aplica spread y llama a `save()`:

```typescript
plan.expenses = [...(plan.expenses ?? []), newExpense];
await this.travelPlanRepository.save(plan);
```

Esto garantiza que llamadas sucesivas a `POST /travel-plans/:id/expenses` **acumulen** gastos en el arreglo en lugar de sobrescribirlo. En un stack MongoDB/Mongoose el equivalente sería el operador `$push` de MongoDB.
