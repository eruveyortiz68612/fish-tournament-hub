# Changelog
Historial de cambios de Treasury Holding System

Formato basado en [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
Este proyecto sigue [Semantic Versioning](https://semver.org/spec/v2.0.0.html)

> **📝 SECCIÓN EN REVISIÓN**
> **💬 Tus comentarios:**
> _(¿El roadmap v0.1 → v1.0 es realista? ¿Cambiarías prioridades de versiones?)_
>
> - [ ] ✅ Aprobado - Estructura de versionado

---

## [Unreleased]

### Planeado para v0.2.0 - Company Hierarchy
- [ ] CRUD de empresas
- [ ] Árbol jerárquico visual
- [ ] Navegación por niveles
- [ ] Validación de ciclos

### Planeado para v0.3.0 - Inter-Company Invoicing
- [ ] Generación de facturas
- [ ] Tracking de pagos
- [ ] Reportes payable/receivable

### Planeado para v0.4.0 - Transfers & Cascade
- [ ] Transferencias inter-empresariales
- [ ] Motor de cascada automática
- [ ] Visualización de flujo

### Planeado para v0.5.0 - Bank Reconciliation
- [ ] Upload estados de cuenta
- [ ] Matching automático
- [ ] Conciliación manual

### Planeado para v1.0.0 - Production Ready
- [ ] Dispersiones a empleados
- [ ] Reportes consolidados
- [ ] Testing completo
- [ ] Deployment

> **📝 ROADMAP EN REVISIÓN**
> **💬 Tus comentarios:**
> _(¿El orden de features v0.2 → v1.0 es correcto? ¿Cambiarías algo?)_
>
> - [ ] ✅ Aprobado - Roadmap de versiones

---

## [0.2.0-beta] - 2024-12-05

### Added - Fase 3: Frontend Foundation
- ✅ **Frontend Initialization (Next.js 16)**
  - App Router architecture
  - TypeScript strict mode
  - Tailwind CSS setup
  - Custom Dockerfile (Node 20 Alpine)
- ✅ **Core Components**
  - `lib/api.ts` - Tipado para todos los módulos
  - `Sidebar.tsx` - Navegación responsiva
  - `dashboard/layout.tsx` - Layout persistente
  - `dashboard/page.tsx` - KPIs y Quick Actions

### Fixed - Security & DevOps
- 🔒 **Docker Security**: Eliminado `.dockerignore` de `.gitignore` (config debe versionarse)
- 🐛 **Build Fixes**:
  - Upgrade a Node 20 (requerido por Next.js 16)
  - Reemplazo de fuente Geist (offline) por Inter
  - Fix de HMR en Docker (volumes)
- ✅ **Database Stability**: Verificación de ejecución de seeds (`02_core_entities.js`) confirmada exitosa.

### Changed - Process
- 📝 **Protocolo Post-Mortem Agregado** (`.cursorrules` y `TROUBLESHOOTING.md`)
  - Obligatorio tras 30 min de debugging
  - Checklist de prevención para incidentes futuros

---

## [0.1.0-alpha] - 2024-12-03

### Added - Fase 0: Documentación
- ✅ **Estructura del proyecto creada**
  - Directorio `treasury-holding-system/`
  - Subdirectorio `docs/`

- ✅ **Documentación Obligatoria (User Rules v2.0)**
  - `README.md` - Arquitectura completa (700+ líneas)
    - Descripción del sistema multi-nivel
    - Estructura de holding (5+ niveles)
    - 9 tablas principales documentadas
    - 6 módulos core con endpoints
    - Flujos financieros (dinero down, facturación up)
    - Stack tecnológico
    - Instalación y setup
    - Roadmap v0.1 → v1.0

  - `task.md` - Breakdown de tareas (400+ lines)
    - 4 fases (Docs, Database, Backend, Frontend, Testing)
    - Feature Library extraction plan
    - Progress tracking

  - `.ai-rules.md` - Reglas del proyecto (Pending)
    - Patrones de arquitectura
    - Algoritmos de matching
    - Convenciones de código
    - Workflows clave
    - Decisiones técnicas

  - `CHANGELOG.md` - Este archivo

### Context
Esta es la primera versión del proyecto, creado como reemplazo de `nomina-web-app` (demo). El nuevo proyecto se construyó desde cero aplicando la metodología **Elite Dev System v2.0**, con toda la documentación obligatoria ANTES de escribir código.

### Technical Decisions
- **Materialized Path** para jerarquías (en lugar de Adjacency List)
- **UUID** para IDs (en lugar de INTEGER)
- **Separation of Concerns**: invoices vs transfers (contable vs bancario)
- **Chain tracking** para transferencias multi-hop

> **📝 v0.1.0 EN REVISIÓN**
> **💬 Tus comentarios:**
> _(¿Las decisiones técnicas son correctas? ¿Falta documentar algo?)_
>
> - [ ] ✅ Aprobado - v0.1.0-alpha

---

## Tipos de Cambios

- `Added` - Nuevas features
- `Changed` - Cambios en funcionalidad existente
- `Deprecated` - Features que se removerán
- `Removed` - Features removidas
- `Fixed` - Bug fixes
- `Security` - Vulnerabilidades y parches

---

**Mantenido por:** Jorge
**Última actualización:** 2024-12-03
**Versión actual:** v0.1.0-alpha

---

## ✅ APROBACIÓN FINAL DE CHANGELOG

> **Una vez que hayas revisado el CHANGELOG:**
>
> - [ ] ✅ CHANGELOG.md completo aprobado

> **💬 Comentarios finales:**
> _(Cambios al formato o contenido del changelog)_
