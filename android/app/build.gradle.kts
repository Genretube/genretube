import java.util.Properties

plugins { id("com.android.application") }

// Release signing: android/keystore.properties (never committed) names the release keystore:
//   storeFile=../genretube-release.jks
//   storePassword=...
//   keyAlias=genretube
//   keyPassword=...
// Without it the build falls back to the debug key, which is fine for local testing but must never ship:
// anyone holding a debug key could sign an "update" that installs over users' copies.
val ks = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
val hasReleaseKey = ks.getProperty("storeFile") != null

android {
    namespace = "app.genretube"
    compileSdk = 35
    defaultConfig {
        applicationId = "app.genretube"
        minSdk = 24
        targetSdk = 35
        versionCode = 66
        versionName = "1.65"
    }
    signingConfigs {
        if (hasReleaseKey) create("release") {
            storeFile = rootProject.file(ks.getProperty("storeFile"))
            storePassword = ks.getProperty("storePassword")
            keyAlias = ks.getProperty("keyAlias")
            keyPassword = ks.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName(if (hasReleaseKey) "release" else "debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    // assets are compressed: 14 MB of stored text deflates to about 4 MB, so updates download 3-4x faster.
    // MainActivity reads each file once and keeps it in memory, so decompression costs one read per file.
}

dependencies {
    // the Depth look on the lock screen: what is in a cover, cut out on the phone through Play services (DepthCut)
    implementation("com.google.android.gms:play-services-mlkit-subject-segmentation:16.0.0-beta1")
}

if (!hasReleaseKey) logger.warn("genretube: no android/keystore.properties, so this release APK is signed with the DEBUG key. Do not publish it.")
