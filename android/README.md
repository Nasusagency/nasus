# Nasus Assistant · app de Android

App de Google Play que abre el tablero de **nasus.mx** a pantalla completa (Trusted Web Activity: el tablero corre en
Chrome, sin barra de dirección). Todo el contenido viene del sitio: cambiar el tablero **no** requiere publicar otra
versión de la app. Solo se publica de nuevo para cambiar ícono, nombre o estos ajustes.

- Paquete: `mx.nasus.asistente` (no se puede cambiar después de publicar).
- Abre `https://nasus.mx/app`: si el teléfono ya tiene sesión, va directo al tablero; si no, «Entrar con WhatsApp».
- Los enlaces `https://nasus.mx/asistente/…` (incluido el enlace de acceso que manda el asistente) se abren en la app.

## 1. Abrir y probar

1. Android Studio → **Open** → esta carpeta `android/`. Deja que sincronice (descarga Gradle y las librerías).
   Si sugiere actualizar el Android Gradle Plugin, acepta.
2. Conecta tu teléfono (Depuración USB) o usa un emulador con Chrome → **Run ▶**.
   Mientras no esté el paso 3, la app muestra una barra con la dirección arriba: es normal.

## 2. Firmar y subir a Play

1. **Build → Generate Signed App Bundle / APK → Android App Bundle** → *Create new…* keystore.
   Guarda el archivo `.jks` y sus contraseñas fuera del repo (en tu gestor de contraseñas): si se pierde, no podrás
   actualizar la app. Nunca lo subas a Git ni lo pegues en un chat.
2. Play Console → Crear app → sube `app/release/app-release.aab` en **Prueba interna** primero.
   Ficha: nombre «Nasus Assistant», ícono 512 (`public/asistente/icon-512.png`), capturas del tablero,
   aviso de privacidad `https://nasus.mx/privacidad#asistente`.

## 3. Quitar la barra de dirección (Digital Asset Links)

Necesitas la huella **SHA-256** del certificado con el que Google firma la app:
Play Console → tu app → **Prueba y lanzamiento → Configuración → Integridad de la app → Firma de apps** →
«Huella digital del certificado SHA-256». Si también pruebas builds firmados por ti, agrega la de tu llave
(`keytool -list -v -keystore tu-llave.jks`).

En Vercel → Settings → Environment Variables (Production):

- `ANDROID_APP_SHA256` = la huella (`AA:BB:…`, 32 pares). Varias separadas por coma.
- `ANDROID_APP_PACKAGE` = solo si cambiaste el paquete.

Redeploy y revisa `https://nasus.mx/.well-known/assetlinks.json` (debe mostrar el paquete y la huella).
La huella es pública: identifica el certificado, no es la llave.

## Notas

- iPhone: no hay app en App Store; se instala desde Safari («Agregar a inicio»).
- Versión nueva: sube `versionCode` (+1) y `versionName` en `app/build.gradle.kts`.
- `targetSdk` 36: Google Play pide subirlo cada año; Android Studio avisa.
