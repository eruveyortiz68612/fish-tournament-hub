

# Plan: Agregar Modalidad de Torneo (Marlin + Junior)

## Resumen

Agregar un campo `modalidad` a la tabla `torneos` que determine las reglas, especies, sistema de puntuacion e inscripcion de cada torneo. Inicialmente se soportan dos modalidades: **MARLIN** (actual) y **JUNIOR** (nuevo, basado en el reglamento proporcionado).

## Cambios en Base de Datos

### 1. Migración: campo `modalidad` en torneos
```sql
-- Tipo enum para modalidad
CREATE TYPE public.modalidad_torneo AS ENUM ('MARLIN', 'JUNIOR', 'SABALO');

-- Agregar campo a torneos con default MARLIN para datos existentes
ALTER TABLE public.torneos ADD COLUMN modalidad public.modalidad_torneo NOT NULL DEFAULT 'MARLIN';

-- Campo opcional: modalidad de participación en inscripciones (muro/lancha para Junior)
ALTER TABLE public.inscripciones ADD COLUMN modalidad_participacion TEXT;
```

## Cambios por Archivo

### `src/pages/Admin.tsx`
- Agregar selector de modalidad al crear torneo (MARLIN, JUNIOR, SABALO)
- Mostrar la modalidad como badge en la lista de torneos
- Al seleccionar JUNIOR, ocultar campos no relevantes (ej: pollas betting complejas)

### `src/pages/Inscripcion.tsx`
- Detectar la modalidad del torneo activo
- **MARLIN**: flujo actual sin cambios (equipo + participantes + pollas + pago)
- **JUNIOR**: adaptar formulario:
  - Titulo cambia a "Inscripcion Participante"
  - EquipoForm se simplifica: nombre del nino, edad, nombre del adulto responsable, contacto
  - Selector de modalidad de participacion: "Pesca desde muro" o "Pesca desde lancha"
  - Pollas opcionales o deshabilitadas segun configuracion
  - Permiso de pesca es opcional (los ninos pueden no tenerlo)

### `src/components/inscripcion/EquipoForm.tsx`
- Recibir prop `modalidadTorneo`
- Si es JUNIOR: campos adaptados (nombre participante, edad 6-16, adulto responsable)
- Si es MARLIN: formulario actual sin cambios

### `src/pages/RegistrarCaptura.tsx`
- Detectar modalidad del torneo
- **MARLIN**: flujo actual (especie libre, tipo PESAJE/LIBERACION, tag)
- **JUNIOR**: solo tipo LIBERACION, especie via selector predefinido (Sabalo 50pts, Tunidos 40pts, Peto 30pts, Robalo 25pts, Jurel 20pts, Barracuda 15pts, Bonito 10pts, Bagre 5pts), sin campo tag, sin peso/longitud

### `src/components/jueceo/CapturaReview.tsx` y `src/pages/Jueceo.tsx`
- Adaptar calculo de puntos segun modalidad:
  - **MARLIN**: logica actual (LIBERACION por especie, PESAJE por libra, bonos de peso, tag)
  - **JUNIOR**: puntos fijos por especie segun tabla del reglamento, sin peso/longitud

### `src/pages/Reglamento.tsx`
- Mostrar tabs o selector para ver reglamento de cada modalidad
- Agregar el PDF/contenido del reglamento Junior
- Copiar el documento Junior a `public/docs/reglamento-junior-2026.pdf`

### `src/pages/Leaderboard.tsx`
- El leaderboard ya filtra por torneo, asi que automaticamente separa resultados
- Para torneos JUNIOR: mostrar separacion por modalidad (muro vs lancha) si el torneo tiene esa data

### `src/pages/Equipos.tsx`
- Para torneos JUNIOR: cambiar etiquetas ("Participante" en vez de "Equipo", "Adulto responsable" en vez de "Capitan")

## Tabla de Puntuacion Junior (hardcoded por modalidad)

```text
Especie     Puntos
Sabalo      50
Tunidos     40
Peto        30
Robalo      25
Jurel       20
Barracuda   15
Bonito      10
Bagre        5
```

## Archivos Afectados

| Archivo | Cambio |
|---------|--------|
| DB Migration | Agregar `modalidad` a torneos, `modalidad_participacion` a inscripciones |
| `src/pages/Admin.tsx` | Selector de modalidad al crear torneo |
| `src/pages/Inscripcion.tsx` | Flujo condicional segun modalidad |
| `src/components/inscripcion/EquipoForm.tsx` | Formulario adaptado para Junior |
| `src/pages/RegistrarCaptura.tsx` | Especies predefinidas y solo liberacion para Junior |
| `src/pages/Jueceo.tsx` | Calculo de puntos por modalidad |
| `src/components/jueceo/CapturaReview.tsx` | Puntos fijos por especie en Junior |
| `src/pages/Reglamento.tsx` | Tabs para reglamento por modalidad |
| `src/pages/Leaderboard.tsx` | Separacion por modalidad en Junior |
| `src/pages/Equipos.tsx` | Etiquetas adaptadas para Junior |

