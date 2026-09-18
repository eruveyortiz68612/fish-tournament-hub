# Cuadrar inscripciones y pollas con el control manual

Se toma el archivo del control manual como la verdad: montos de inscripción, pollas compradas e ingresos en Finanzas. Total del archivo: inscripciones $870,000 + pollas $2,910,000 = **$3,780,000**. Los montos quedan tal cual el archivo (lo que entra al banco), sin sumar comisión de tarjeta.

## Estatus: qué se va a cambiar y a quién

### 1. Equipos a los que les faltan pollas (se dan de alta, ya pagadas)
- **Las 5 pollas:** Big Boss, Bobby's Life
- **4 pollas:** La Chilasca (sin Mamastrosa), Centurión (sin Especies Varias), Perla Negra / Golfos Team (sin C&R)
- **3 pollas:** Lucky Charms, Norteños, Blue Demon, Yellow Tail (Especies Varias, C&R y Mini)
- **2 pollas:** Beeking, Don Neto, Pikilin (Especies Varias y C&R); Veromar (Especies Varias y Mini); Blue Marlin (Mini y Media)
- **1 polla:** Caroline (Mini)

### 2. Equipo al que se le quita una polla
- **La Soberana**: en el archivo no tiene pollas; se retira Especies Varias.

### 3. Equipos a los que solo se corrige el monto (sus pollas ya están bien)
Kairos, Peñasco, Travesía, Watcha, Martina, Pocoloco, Quimera, Alecrín, Tunamigos, Born 2 Run, Cachorrito, Cachorro, HCB Santo, Tico Time, Witaker, Moro, La Bonita, Great Escape, Mantarraya, Pepe's team, Don Balta.

### 4. Equipos a los que solo se corrige la inscripción (sin pollas en el archivo)
Belén, Chokani, Dixie Roma, Don Pepe, Taipan (de $20,000 a $17,500). Chepaz, Paulina y Tadeo 28 ya están correctos y no se tocan.

### 5. Equipos del archivo que no existen en la app: se crean
- **Danferolli** — inscripción $17,500 + las 5 pollas = $117,500
- **Dinamita** — inscripción $20,000 + las 5 pollas = $120,000

Se crean con el nombre del equipo también como nombre del capitán, con datos de contacto y permiso ficticios, inscripción pagada por transferencia y su usuario de acceso (te paso correo y contraseña al terminar).

### 6. Solo se reportan, no se tocan
- **Chokni** ($17,500): se cancela por duplicado de Chokani (equipo inactivo, inscripción rechazada y su ingreso retirado de Finanzas).
- **La Jose** ($17,500, pagada): no está en el archivo; solo se reporta y no se toca.
- Registros duplicados ya cancelados (Moro, Pepe's Teams, Mantarraya, Great Escape, Cachorrito) y los equipos de prueba quedan igual.

### 7. Finanzas
El ingreso de cada equipo se ajusta al monto del archivo: un ingreso de inscripción y un ingreso por sus pollas, de modo que el reporte sume exactamente $3,780,000 por estos conceptos.

## Detalles técnicos

- Torneo `0fd92969-3fc3-4e16-bea6-5730d2f2dc0e`; solo inscripciones con `estado_pago='PAGADO'`.
- Pollas faltantes: filas nuevas en `inscripcion_pollas` con `estado='activa'` y `aporte` en centavos (EV 1,000,000 / C&R 2,000,000 / Mini 1,000,000 / Media 2,000,000 / Mamastrosa 4,000,000). Se respeta la cadena Mini → Media → Mamastrosa que ya cumple el archivo.
- `inscripciones.total` = (inscripción + pollas del archivo) × 100, sin comisión Stripe.
- `ingresos`: un registro `tipo='inscripcion'` y uno `tipo='polla'` por inscripción, con `ON CONFLICT (referencia, tipo)` para actualizar el monto sin duplicar; se eliminan ingresos sobrantes de equipos cancelados.
- Alta de Danferolli y Dinamita: `equipos` + `participantes` (capitán con el nombre del equipo) + `inscripciones` PAGADO + 5 `inscripcion_pollas` activas; usuario creado por alta normal y ligado al participante.
- No se toca Stripe, ni capturas, ni el torneo de prueba, ni datos de equipos fuera de esta lista.
