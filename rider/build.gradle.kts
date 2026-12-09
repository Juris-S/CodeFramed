import org.jetbrains.intellij.platform.gradle.IntelliJPlatformType

plugins {
    id("java")
    id("org.jetbrains.kotlin.jvm") version "2.0.21"
    id("org.jetbrains.intellij.platform") version "2.2.1"
}

group = "uk.paradigmshifters"
version = "0.1.0"

repositories {
    mavenCentral()
    intellijPlatform {
        defaultRepositories()
    }
}

dependencies {
    intellijPlatform {
        // Compile against IntelliJ IDEA Community (much smaller download than Rider)
        // while targeting Rider and all IntelliJ Platform IDEs via com.intellij.modules.platform.
        create(IntelliJPlatformType.IntellijIdeaCommunity, "2024.2.5")
    }
}

kotlin {
    jvmToolchain(21)
}

val webviewDistDir = rootProject.projectDir.parentFile.resolve("dist/webview")
val generatedWebviewDir = layout.buildDirectory.dir("generated-webview")

val copyWebview by tasks.registering(Copy::class) {
    from(webviewDistDir)
    into(generatedWebviewDir.map { it.dir("webview") })
    doFirst {
        if (!webviewDistDir.exists() || !webviewDistDir.resolve("index.html").exists()) {
            throw GradleException("Webview build missing at ${webviewDistDir.absolutePath}. Run 'npm run build:webview' from the repository root first.")
        }
    }
}

sourceSets {
    main {
        resources.srcDir(generatedWebviewDir)
    }
}

tasks.named("processResources") {
    dependsOn(copyWebview)
}

intellijPlatform {
    pluginConfiguration {
        id = "uk.paradigmshifters.codeframed"
        name = "Code Framed"
        version = project.version.toString()
        description = """
            Turn selected code into framed PNG, SVG and animated GIF images with themes, gradients,
            window chrome, brand footers and social sizes. Free, open source (AGPL-3.0), fully offline.
        """.trimIndent()
        vendor {
            name = "Paradigm Shifters"
            url = "https://paradigmshifters.uk"
        }
        ideaVersion {
            sinceBuild = "242"
            untilBuild = provider { null }
        }
    }

    buildSearchableOptions = false
}
