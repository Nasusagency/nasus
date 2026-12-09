// Nasus Assistant para Android: Trusted Web Activity (TWA). La app abre el tablero de nasus.mx en Chrome a
// pantalla completa; todo el contenido y las actualizaciones vienen del sitio (no hay que publicar otra versión
// para cambiar el tablero). Ver android/README.md.
plugins {
    id("com.android.application")
}

val sitio = "nasus.mx"
val urlInicio = "https://$sitio/app"

android {
    namespace = "mx.nasus.asistente"
    compileSdk = 36

    defaultConfig {
        applicationId = "mx.nasus.asistente"
        minSdk = 23
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"

        manifestPlaceholders["hostName"] = sitio
        manifestPlaceholders["launchUrl"] = urlInicio
        // Digital Asset Links: la app declara que confía en nasus.mx; nasus.mx/.well-known/assetlinks.json
        // declara la huella de esta app (variable ANDROID_APP_SHA256 en Vercel). Con ambos, sin barra de dirección.
        resValue("string", "assetStatements", "[{ \\\"relation\\\": [\\\"delegate_permission/common.handle_all_urls\\\"], \\\"target\\\": {\\\"namespace\\\": \\\"web\\\", \\\"site\\\": \\\"https://$sitio\\\"}}]")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        resValues = true
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
}
