

# Publicar la App en Google Play Store y Apple App Store

Tu proyecto ya tiene Capacitor configurado con las plataformas Android e iOS. El proceso de publicación en las tiendas **requiere pasos manuales fuera de Lovable** que tú (o un desarrollador) deben ejecutar localmente. A continuación el plan completo.

---

## Cambios que haré en Lovable

1. **Actualizar `capacitor.config.ts`** con el nombre correcto de la app ("Masters del Golfo") y configuración de servidor para desarrollo.

2. **Actualizar `codemagic.yaml`** para generar builds firmados (release) listos para subir a las tiendas, en lugar de builds de debug.

3. **Agregar scripts de build** en `package.json` para facilitar el proceso: `build:mobile`, `cap:sync`.

---

## Pasos que TÚ debes hacer fuera de Lovable

### Requisitos previos
- **Google Play**: Cuenta de desarrollador ($25 USD, pago único) en [play.google.com/console](https://play.google.com/console)
- **Apple App Store**: Cuenta de Apple Developer ($99 USD/año) en [developer.apple.com](https://developer.apple.com)
- **Mac con Xcode** instalado (obligatorio para iOS)
- **Android Studio** instalado (para Android)

### Proceso paso a paso

1. **Exportar el proyecto a GitHub** usando el botón "Export to GitHub" en Lovable
2. **Clonar y preparar localmente**:
   ```bash
   git clone <tu-repo>
   cd <tu-repo>
   npm install
   npm run build
   npx cap sync
   ```

3. **Para Google Play Store (Android)**:
   - Generar un keystore de firma: `keytool -genkey -v -keystore masters-del-golfo.keystore -alias masters -keyalg RSA -keysize 2048 -validity 10000`
   - Configurar la firma en `android/app/build.gradle`
   - Generar el AAB (Android App Bundle): `cd android && ./gradlew bundleRelease`
   - Subir el archivo `.aab` a Google Play Console
   - Completar la ficha de la tienda (capturas, descripción, íconos)

4. **Para Apple App Store (iOS)**:
   - Abrir el proyecto en Xcode: `npx cap open ios`
   - Configurar el Bundle ID y el equipo de desarrollo (Signing & Capabilities)
   - Crear un App ID en Apple Developer Portal
   - Generar el archive: Product → Archive en Xcode
   - Subir a App Store Connect vía Xcode o Transporter
   - Completar la ficha de la tienda y enviar a revisión

### Alternativa: Builds automatizados con Codemagic
Tu proyecto ya tiene un `codemagic.yaml`. Puedes usar [Codemagic](https://codemagic.io) para automatizar los builds firmados y la subida a las tiendas sin necesidad de Mac local para iOS.

---

## Detalles técnicos

| Archivo | Cambio |
|---|---|
| `capacitor.config.ts` | Nombre de app → "Masters del Golfo", appId consistente |
| `codemagic.yaml` | Configurar builds release con firma para ambas plataformas |
| `android/app/src/main/res/values/strings.xml` | Actualizar nombre de la app |
| `ios/App/App/Info.plist` | Verificar CFBundleDisplayName |

