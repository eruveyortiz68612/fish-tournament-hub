## Plan: Ajustar puntaje del TAG a 20 puntos

### Contexto
El reglamento indica que el TAG otorga **20 puntos** de bonificación, pero el código y textos de la interfaz aún muestran/calculan **10 puntos**.

### Cambios necesarios

1. **`src/pages/Reglamento.tsx`** (línea 92)
   - Cambiar `+10 pts` → `+20 pts` en la sección Marlin

2. **`src/components/jueceo/CapturaReview.tsx`** (3 lugares)
   - Línea 76: `puntos += 10` → `puntos += 20` (cálculo LIBERACIÓN)
   - Línea 100: `puntos += 10` → `puntos += 20` (cálculo PESAJE)
   - Línea 437: texto ayuda `+10 por TAG` → `+20 por TAG`

3. **`src/components/jueceo/CapturaManualDialog.tsx`** (2 lugares)
   - Línea 57: `puntos += 10` → `puntos += 20` (cálculo manual)
   - Línea 444: label `+10 pts` → `+20 pts`

### Resultado
El puntaje del TAG será consistente en **20 puntos** en todo el sistema: reglamento, cálculo automático de capturas, captura manual, y textos de ayuda.