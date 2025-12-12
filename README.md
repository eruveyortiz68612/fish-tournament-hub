# Treasury Holding System 🏦
**Sistema de Gestión de Tesorería para Holding Empresarial Multi-Nivel**

> Plataforma integral de gestión financiera diseñada para holdings empresariales con estructura en cascada de 5+ niveles, incluyendo conciliación bancaria, facturación inter-empresarial, y control de flujo de efectivo consolidado.

### 💬 Comentarios - Título y Descripción
```
[Agrega tus comentarios aquí si necesitas cambiar el título o descripción general]


```
- [ ] ✅ Aprobado

---

## 📋 Descripción del Proyecto

**Treasury Holding System** es una solución empresarial para gestionar operaciones financieras en estructuras de holding complejas donde múltiples entidades corporativas están interconectadas en jerarquías de 5 o más niveles.

### Estructura del Holding

```
CLIENTES EXTERNOS (Fuera del Holding)
    ↓ Pagan servicios
FACTURADORAS (Nivel 0 - Top)
    ↓ Solicitan servicios / Facturan hacia arriba
EMPRESAS INTERMEDIAS "A" (Nivel 1)
    ↓ Solicitan servicios / Facturan hacia arriba
EMPRESAS INTERMEDIAS "B" (Nivel 2)
    ↓ (Se repite hasta 5+ niveles)
EMPRESAS PAGADORAS (Nivel N - Bottom)
    ↓ Dispersan préstamos
EMPLEADOS (Beneficiarios finales)
```

### Flujos Principales

**1. Dinero hacia abajo (Cliente → Empleados)**
```
Cliente externo → Factoradora → Nivel A → Nivel B → ... → Pagadora → Empleados
```

**2. Facturación hacia arriba (Pagadora → Cliente)**
```
Pagadora factura → Nivel B → Nivel A → Factoradora → Cliente externo
```

**3. Conciliación bancaria (Todos los niveles)**
- Cada empresa tiene cuentas bancarias

```
- [ ] ✅ Aprobado

---

## 🏗️ Arquitectura del Sistema

### Stack Tecnológico

**Backend:**
- Node.js 20+ + Express.js
- PostgreSQL 15 (base de datos relacional)
- JWT para autenticación
- bcrypt para passwords
- Multer + Cloudinary para archivos
- ExcelJS para procesamiento de datos

**Frontend:**
- Next.js 14 (App Router)
- React 18
- TypeScript
- TailwindCSS
- Axios
- Recharts (visualizaciones)

**DevOps:**
- Docker + Docker Compose
- PostgreSQL en contenedor
- Backups automatizados
- CI/CD ready

### 💬 Comentarios - Stack Tecnológico
```
[¿El stack es correcto? ¿Falta alguna tecnología? ¿Cambiarías algo?]


```
- [ ] ✅ Aprobado

---

## 🗄️ Modelo de Datos (Schema Principal)

### Tablas Core

#### **companies**
```sql
- id (UUID PK)
- name, rfc, legal_name
- company_level (INTEGER)
- level_name (VARCHAR)
- parent_company_id (UUID FK)
- path (TEXT) -- materialized path
- bank_accounts (JSONB)
- active (BOOLEAN)
```

#### **company_hierarchy**
```sql
- id (UUID PK)
- company_id (UUID FK)
- ancestor_id (UUID FK)
- depth (INTEGER)
- path (TEXT)
```

#### **intercompany_invoices**
```sql
- id (UUID PK)
- invoice_number (VARCHAR UNIQUE)
- biller_company_id (UUID FK)
- billable_company_id (UUID FK)
- amount (DECIMAL)
- service_description (TEXT)
- invoice_date, due_date
- payment_status (VARCHAR)
- related_transfer_id (UUID FK)
```

#### **intercompany_transfers**
```sql
- id (UUID PK)
- transaction_number (VARCHAR UNIQUE)
- source_company_id, target_company_id (UUID FK)
- source_level, target_level (INTEGER)
- transfer_direction (VARCHAR)
- amount (DECIMAL)
- chain_id (UUID)
- hop_number (INTEGER)
- reconciled (BOOLEAN)
```

#### **bank_statements**
```sql
- id (UUID PK)
- company_id (UUID FK)
- file_path (TEXT)
- bank_name, account_number
- start_date, end_date
- processed (BOOLEAN)
```

#### **bank_deposits**
```sql
- id (UUID PK)
- statement_id (UUID FK)
- deposit_date, amount
- description, counterparty_name
- is_intercompany (BOOLEAN)
```

#### **disbursements**
```sql
- id (UUID PK)
- payer_company_id (UUID FK)
- total_amount (DECIMAL)
- disbursement_date
- status (VARCHAR)
```

#### **employees**
```sql
- id (UUID PK)
- name, rfc, nss, curp
- payer_company_id (UUID FK)
- bank_name, clabe
- active (BOOLEAN)
```

### 💬 Comentarios - Modelo de Datos
```
[¿Las 9 tablas son suficientes? ¿Falta alguna tabla o campo importante?]


```
- [ ] ✅ Aprobado

---

## 📊 Módulos del Sistema

### 1. Gestión de Jerarquía (`/api/hierarchy`)
- GET `/companies/tree`
- GET `/companies/level/:level`
- POST `/companies`
- PUT `/companies/:id/move`

### 2. Facturación Inter-Empresarial (`/api/invoices`)
- POST `/`
- GET `/company/:id/payable`
- GET `/company/:id/receivable`
- POST `/:id/mark-paid`

### 3. Transferencias en Cascada (`/api/transfers`)
- POST `/cascade`
- GET `/chain/:chainId`
- POST `/:id/reconcile`

### 4. Conciliación Bancaria (`/api/reconciliation`)
- POST `/upload-statement`
- POST `/auto-match`
- GET `/consolidated`

### 5. Dispersiones (`/api/disbursements`)
- POST `/`
- POST `/:id/upload-confirmation`

### 6. Reportes (`/api/reports`)
- GET `/cash-flow-waterfall`
- GET `/levels-balance`

### 💬 Comentarios - Módulos
```
[¿Los 6 módulos cubren todo? ¿Falta algún endpoint importante?]


```
- [ ] ✅ Aprobado

---

## 🚀 Instalación

```bash
# 1. Clonar
git clone <repo>
cd treasury-holding-system

# 2. Dependencias
cd backend && npm install
cd ../frontend && npm install

# 3. Configurar .env
cp backend/.env.example backend/.env

# 4. Docker
docker-compose up -d

# 5. Migraciones
cd backend && npm run migrate

# 6. Seed (opcional)
npm run seed
```

### Acceso
- Frontend: http://localhost:3000
- Backend: http://localhost:3001

### 💬 Comentarios - Instalación
```
[¿Las instrucciones son claras? ¿Falta algún paso?]


```
- [ ] ✅ Aprobado

---

## 📈 Roadmap

### Phase 1: Foundation (v0.1 - v0.5) - Rule-Based System

**v0.1.0 - Foundation** ✅ Current
- [x] Setup inicial del proyecto
- [x] Documentación completa
- [ ] Database schema
- [ ] Docker setup

**v0.2.0 - Company Hierarchy**
- [ ] CRUD de empresas
- [ ] Árbol jerárquico visual
- [ ] Navegación por niveles

**v0.3.0 - Inter-Company Invoicing**
- [ ] Generación de facturas
- [ ] Tracking de pagos

**v0.4.0 - Transfers & Cascade**
- [ ] Transferencias inter-empresariales
- [ ] Motor de cascada automática

**v0.5.0 - Bank Reconciliation (Rule-Based)**
- [ ] Upload estados de cuenta
- [ ] **Matching con scoring FIJO** (no ML)
- [ ] **Logging de decisiones para training futuro** ← Preparación

### Phase 2: Intelligent Agents (v0.6+) - AI-Powered

**v0.6.0 - Smart Matching Agent** 🤖
- [ ] Agente aprende de matches manuales
- [ ] Auto-ajusta scoring weights
- [ ] Dashboard de métricas

**v0.7.0 - Anomaly Detection Agent** 🤖
- [ ] Detecta patrones inusuales
- [ ] Alertas inteligentes automáticas

**v0.8.0 - Disbursements & Reports**
- [ ] Dispersiones a empleados
- [ ] Reportes consolidados

**v0.9.0 - Testing & Hardening**
- [ ] Testing completo
- [ ] Performance optimization

### Phase 3: Advanced Agents (v1.0+)

**v1.0.0 - Production Ready**
- [ ] Deployment production
- [ ] Monitoring

**v1.1.0 - Cash Flow Prediction Agent** 🤖
- [ ] Predice necesidades de liquidez

**v1.2.0 - Route Optimization Agent** 🤖
- [ ] Optimiza rutas de cascada

**v1.3.0 - Financial Chatbot Agent** 🤖
- [ ] Consultas en lenguaje natural

**Ver:** `docs/AI_AGENTS_STRATEGY.md` para detalles técnicos

### 💬 Comentarios - Roadmap
```
[¿El roadmap con AI agents es realista? ¿Cambiarías prioridades?]


```
- [ ] ✅ Aprobado

---

## ✅ APROBACIÓN FINAL DEL README

- [ ] **README.md completo aprobado** - Listo para proceder

### 💬 Comentarios Finales
```
[Cambios generales que aplican a todo el documento]


```

---

**Fecha:** 2024-12-03
**Versión:** v0.1.0-alpha
**Status:** 🚧 En documentación
