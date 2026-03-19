# InventarIA Backend

Backend de la aplicacion InventarIA, un sistema de gestion de inventario inteligente para pequenas tiendas retail en Colombia. Construido con Firebase Functions v2 y TypeScript.

## Tech Stack

- **Runtime**: Node.js 20
- **Framework**: Firebase Functions v2 + Express
- **Base de datos**: Cloud Firestore
- **Autenticacion**: Firebase Auth
- **Storage**: Firebase Storage (exports, imagenes)
- **Lenguaje**: TypeScript (strict mode)
- **Validacion**: Zod
- **Fechas**: date-fns

## Estructura de Carpetas

```
functions/
  src/
    api/            # Endpoints HTTP (Express routers)
      auth.ts       # Registro y login
      products.ts   # CRUD productos, variantes, merge
      inventory.ts  # Movimientos de stock, ajustes
      sales.ts      # Registro y resumen de ventas
      batches.ts    # Gestion de lotes
      alerts.ts     # Consulta y gestion de alertas
      restock.ts    # Sugerencias IA y listas de compra
      reservations.ts # Reservaciones de productos
      cycleCount.ts # Sesiones de conteo ciclico
      analytics.ts  # KPIs, tendencias, rotacion, margenes
      exports.ts    # Exportar datos (CSV/PDF)
      audit.ts      # Logs de auditoria
      telemetry.ts  # Eventos de telemetria
      pricing.ts    # Recalculo de precios
    triggers/       # Firestore triggers
      onStockChange.ts    # Alerta al cambiar stock
      onSaleCreated.ts    # Audit log al crear venta
      onBatchCreated.ts   # Alerta si cambia costo
      onMovementCreated.ts # Audit log por movimiento
    scheduled/      # Cloud Functions programadas
      checkExpirations.ts  # Diario: verificar lotes por vencer
      detectDeadStock.ts   # Semanal: detectar stock muerto
      expireReservations.ts # Cada hora: expirar reservaciones
    services/       # Logica de negocio
      inventoryService.ts  # Operaciones de stock
      alertEngine.ts       # Motor de alertas
      pricingService.ts    # Calculo de margenes y precios
      restockAIService.ts  # Sugerencias de reabastecimiento
      analyticsService.ts  # KPIs y reportes
      auditService.ts      # Logging de auditoria
      exportService.ts     # Generacion de exports
    models/         # Interfaces TypeScript
    middleware/     # Auth y role guard
    utils/         # Validadores Zod, paginacion, errores
    config/        # Configuracion de Firebase Admin
    index.ts       # Entry point - exporta todas las functions
```

## Desarrollo Local

### Prerequisitos

- Node.js 20+
- Firebase CLI (`npm install -g firebase-tools`)
- Java JDK 11+ (para emuladores Firestore)

### Setup

```bash
# Clonar el repo
git clone https://github.com/Mobile-Development-App/Back.git
cd Back

# Instalar dependencias
cd functions && npm install

# Copiar variables de entorno
cp .env.example .env

# Compilar TypeScript
npm run build

# Iniciar emuladores
cd .. && firebase emulators:start
```

La UI de emuladores estara en `http://localhost:4000`.

La API estara en `http://localhost:5001/{project-id}/us-central1/api`.

### Compilacion en modo watch

```bash
cd functions && npm run build:watch
```

## Deploy

```bash
# Login a Firebase
firebase login

# Seleccionar proyecto
firebase use your-project-id

# Deploy completo
firebase deploy

# Deploy solo functions
firebase deploy --only functions

# Deploy solo reglas
firebase deploy --only firestore:rules,storage
```

## Endpoints Principales

Todos los endpoints (excepto `/auth/*`) requieren:
- Header `Authorization: Bearer <firebase-id-token>`
- Header `X-Store-Id: <store-id>`

### Autenticacion
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| POST | `/auth/register` | Registrar tienda + usuario |
| POST | `/auth/login` | Actualizar claims del token |

### Productos
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| GET | `/products` | Listar productos (paginado, filtros) |
| GET | `/products/:id` | Detalle con lotes |
| POST | `/products` | Crear producto |
| PATCH | `/products/:id` | Actualizar producto |
| DELETE | `/products/:id` | Soft delete |
| GET | `/products/low-stock` | Productos con stock bajo |
| GET | `/products/out-of-stock` | Productos agotados |
| GET | `/products/expiring-soon` | Lotes por vencer |
| GET | `/products/dead-stock` | Productos sin ventas |
| POST | `/products/:id/variants` | Agregar variante |
| POST | `/products/:id/merge` | Fusionar duplicados |

### Ventas
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| POST | `/sales` | Registrar venta |
| GET | `/sales` | Historial de ventas |
| GET | `/sales/summary` | Resumen por periodo |

### Inventario
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| POST | `/inventory/movements` | Registrar movimiento |
| GET | `/inventory/movements` | Historial de movimientos |
| POST | `/inventory/adjust` | Ajuste manual de stock |
| GET | `/inventory/history/:productId` | Historial por producto |

### Lotes
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| GET | `/products/:id/batches` | Lotes de un producto |
| POST | `/products/:id/batches` | Registrar lote |
| PATCH | `/batches/:id` | Actualizar lote |
| POST | `/batches/:id/action` | Accion sobre lote |
| GET | `/batches/expiring` | Lotes por vencer |

### Alertas
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| GET | `/alerts` | Listar alertas |
| GET | `/alerts/summary` | Resumen por prioridad |
| PATCH | `/alerts/:id/read` | Marcar como leida |
| POST | `/alerts/mark-all-read` | Marcar todas como leidas |

### Reabastecimiento
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| GET | `/restock/suggestions` | Sugerencias IA |
| POST | `/restock/purchase-lists` | Crear lista de compra |
| GET | `/restock/purchase-lists` | Listar listas |
| GET | `/restock/purchase-lists/:id` | Detalle con items |
| PATCH | `/restock/purchase-lists/:id` | Cambiar estado |
| POST | `/restock/purchase-lists/:id/verify` | Verificar recepcion |

### Reservaciones
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| GET | `/reservations` | Listar reservaciones |
| POST | `/reservations` | Crear reservacion |
| PATCH | `/reservations/:id` | Actualizar |
| DELETE | `/reservations/:id` | Cancelar |

### Conteo Ciclico
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| GET | `/cycle-count/sessions` | Listar sesiones |
| POST | `/cycle-count/sessions` | Crear sesion |
| GET | `/cycle-count/sessions/:id` | Detalle con items |
| PATCH | `/cycle-count/sessions/:sid/items/:iid` | Registrar conteo |
| POST | `/cycle-count/sessions/:id/complete` | Completar sesion |

### Analytics
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| GET | `/analytics/dashboard` | KPIs del dashboard |
| GET | `/analytics/sales-trend` | Tendencia de ventas |
| GET | `/analytics/stock-by-category` | Stock por categoria |
| GET | `/analytics/rotation` | Ranking de rotacion |
| GET | `/analytics/margins` | Analisis de margenes |
| GET | `/analytics/waste` | Reporte de desperdicio |

### Otros
| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| POST | `/exports` | Generar export CSV/PDF |
| GET | `/audit/logs` | Logs de auditoria (OWNER) |
| POST | `/telemetry/events` | Enviar eventos |
| POST | `/pricing/recalculate` | Recalcular precios (MANAGER) |

## Firestore Collections Schema

```
stores/
  {storeId}/
    - name, address, phone, currency, language, timezone
    - darkMode, predictiveRestockEnabled, alertConfig
    - createdAt, updatedAt

    users/{userId}/
      - email, name, role, isActive, createdAt, lastLogin

    products/{productId}/
      - name, sku, barcode, costPrice, sellingPrice, margin
      - currentStock, minStock, categoryId, supplierId
      - location, imageUrl, unit, registrationMethod
      - isDeleted, createdAt, updatedAt

      variants/{variantId}/
        - attribute, value

    batches/{batchId}/
      - productId, supplierId, purchaseCost
      - quantity, remainingQty, expirationDate, receivedAt

    stockMovements/{movementId}/
      - productId, userId, batchId, type, quantity, reason, createdAt

    alerts/{alertId}/
      - productId, type, priority, message, isRead, createdAt, readAt

    saleRecords/{saleId}/
      - productId, userId, quantity, unitPrice, totalAmount, createdAt

    purchaseLists/{listId}/
      - name, supplierId, status, totalEstimatedCost, createdAt
      items/{itemId}/
        - productId, suggestedQty, confirmedQty, unitCost, estimatedTotal, isVerified

    reservations/{reservationId}/
      - productId, userId, customerName, quantity
      - pickupDeadline, status, createdAt

    cycleCountSessions/{sessionId}/
      - name, userId, status, totalItems, countedItems, discrepancies
      items/{itemId}/
        - productId, expectedQty, countedQty, discrepancy, isResolved

    auditLogs/{logId}/
      - userId, action, entityType, entityId, oldValue, newValue, createdAt
```

## Roles y Permisos

| Accion | EMPLOYEE | MANAGER | OWNER |
|--------|----------|---------|-------|
| Ver productos/ventas/alertas | Si | Si | Si |
| Crear productos/ventas | Si | Si | Si |
| Ajustar stock (> 50%) | No | Si | Si |
| Fusionar productos | No | Si | Si |
| Exportar datos | No | Si | Si |
| Recalcular precios | No | Si | Si |
| Ver audit logs | No | No | Si |
| Gestionar usuarios/tienda | No | No | Si |
