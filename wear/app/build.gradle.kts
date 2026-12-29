plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Firma: tiene que ser la MISMA que la app del teléfono (la de EAS), si no el reloj y el
// teléfono no se pueden hablar. Se pasa por variables de entorno (GitHub Actions secrets).
val keystorePath: String? = System.getenv("FORJA_KEYSTORE_PATH")

android {
    namespace = "com.forja.wear"
    compileSdk = 35

    defaultConfig {
        // Mismo id que el teléfono: requisito del Data Layer de Wear OS.
        applicationId = "com.forja.app"
        minSdk = 30
        targetSdk = 35
        // Play exige que el reloj tenga su propio número de versión, distinto del teléfono.
        versionCode = (System.getenv("FORJA_WEAR_VERSION_CODE") ?: "210001").toInt()
        versionName = "2.1.0-wear"
    }

    signingConfigs {
        if (keystorePath != null) {
            create("forja") {
                storeFile = file(keystorePath)
                storePassword = System.getenv("FORJA_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("FORJA_KEY_ALIAS")
                keyPassword = System.getenv("FORJA_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (keystorePath != null) signingConfigs.getByName("forja") else signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.wear.compose:compose-material:1.4.0")
    implementation("androidx.wear.compose:compose-foundation:1.4.0")
    implementation("com.google.android.gms:play-services-wearable:19.0.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.9.0")
}
