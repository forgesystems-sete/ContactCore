import JSZip from 'jszip';
import type { Contact } from '../types/contact';
import { serializeContactsToJson } from './contactEngine';

export interface KmpProjectFile {
  path: string;
  label: string;
  platform: 'shared' | 'android' | 'ios' | 'desktop' | 'config';
  content: string;
}

export function buildKmpProjectFiles(contacts: Contact[] = []): KmpProjectFile[] {
  const files: KmpProjectFile[] = [
    {
      path: 'settings.gradle.kts',
      label: 'settings.gradle.kts',
      platform: 'config',
      content: `rootProject.name = "ContactCore"
enableFeaturePreview("TYPESAFE_PROJECT_ACCESSORS")

pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
    }
}

include(":composeApp")`,
    },
    {
      path: 'gradle/libs.versions.toml',
      label: 'gradle/libs.versions.toml',
      platform: 'config',
      content: `[versions]
agp = "8.7.3"
kotlin = "2.1.0"
compose-multiplatform = "1.7.1"
coroutines = "1.9.0"
serialization = "1.7.3"
androidx-activityCompose = "1.9.3"
androidx-lifecycle = "2.8.4"

[libraries]
kotlinx-coroutines-core = { module = "org.jetbrains.kotlinx:kotlinx-coroutines-core", version.ref = "coroutines" }
kotlinx-coroutines-swing = { module = "org.jetbrains.kotlinx:kotlinx-coroutines-swing", version.ref = "coroutines" }
kotlinx-serialization-json = { module = "org.jetbrains.kotlinx:kotlinx-serialization-json", version.ref = "serialization" }
androidx-activity-compose = { module = "androidx.activity:activity-compose", version.ref = "androidx-activityCompose" }
androidx-lifecycle-viewmodel = { module = "org.jetbrains.androidx.lifecycle:lifecycle-viewmodel-compose", version.ref = "androidx-lifecycle" }

[plugins]
androidApplication = { id = "com.android.application", version.ref = "agp" }
composeMultiplatform = { id = "org.jetbrains.compose", version.ref = "compose-multiplatform" }
composeCompiler = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
kotlinMultiplatform = { id = "org.jetbrains.kotlin.multiplatform", version.ref = "kotlin" }
kotlinSerialization = { id = "org.jetbrains.kotlin.plugin.serialization", version.ref = "kotlin" }`,
    },
    {
      path: 'composeApp/build.gradle.kts',
      label: 'composeApp/build.gradle.kts',
      platform: 'config',
      content: `import org.jetbrains.compose.desktop.application.dsl.TargetFormat
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
    alias(libs.plugins.kotlinSerialization)
}

kotlin {
    androidTarget {
        compilerOptions {
            jvmTarget.set(JvmTarget.JVM_17)
        }
    }

    listOf(
        iosX64(),
        iosArm64(),
        iosSimulatorArm64()
    ).forEach { iosTarget ->
        iosTarget.binaries.framework {
            baseName = "ComposeApp"
            isStatic = true
        }
    }

    // Desktop JVM target covering Windows, Linux and macOS
    jvm("desktop")

    sourceSets {
        val desktopMain by getting

        commonMain.dependencies {
            implementation(compose.runtime)
            implementation(compose.foundation)
            implementation(compose.material3)
            implementation(compose.ui)
            implementation(compose.materialIconsExtended)
            implementation(libs.kotlinx.coroutines.core)
            implementation(libs.kotlinx.serialization.json)
        }

        androidMain.dependencies {
            implementation(libs.androidx.activity.compose)
        }

        desktopMain.dependencies {
            implementation(compose.desktop.currentOs)
            implementation(libs.kotlinx.coroutines.swing)
        }
    }
}

android {
    namespace = "com.contactcore.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.contactcore.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

compose.desktop {
    application {
        mainClass = "com.contactcore.app.MainKt"

        nativeDistributions {
            targetFormats(
                TargetFormat.Dmg,      // macOS
                TargetFormat.Msi,      // Windows
                TargetFormat.Deb,      // Linux Debian/Ubuntu
                TargetFormat.AppImage  // Linux portable
            )
            packageName = "ContactCore"
            packageVersion = "1.0.0"
            description = "Gerenciador inteligente de contatos ContactCore"
            vendor = "ContactCore"
        }
    }
}`,
    },
    {
      path: 'composeApp/src/commonMain/kotlin/com/contactcore/model/Contact.kt',
      label: 'Contact.kt (commonMain)',
      platform: 'shared',
      content: `package com.contactcore.model

import kotlinx.serialization.Serializable

@Serializable
enum class ContactSource {
    manual,
    json,
    csv,
    vcard,
    google_drive
}

@Serializable
data class Contact(
    val id: String,
    val fullName: String,
    val phone: String = "",
    val secondaryPhone: String = "",
    val email: String = "",
    val company: String = "",
    val jobTitle: String = "",
    val group: String = "Pessoal",
    val tags: List<String> = emptyList(),
    val notes: String = "",
    val address: String = "",
    val birthday: String = "",
    val website: String = "",
    val favorite: Boolean = false,
    val source: ContactSource = ContactSource.manual,
    val createdAt: String = "",
    val updatedAt: String = ""
)

@Serializable
data class ContactCoreExportEnvelope(
    val app: String = "ContactCore",
    val schemaVersion: String = "1.0",
    val exportedAt: String = "",
    val totalContacts: Int = 0,
    val contacts: List<Contact> = emptyList()
)`,
    },
    {
      path: 'composeApp/src/commonMain/kotlin/com/contactcore/data/ContactJsonCodec.kt',
      label: 'ContactJsonCodec.kt (commonMain)',
      platform: 'shared',
      content: `package com.contactcore.data

import com.contactcore.model.Contact
import com.contactcore.model.ContactCoreExportEnvelope
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray

object ContactJsonCodec {
    private val json = Json {
        prettyPrint = true
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
    }

    fun exportToJson(contacts: List<Contact>, timestampIso: String): String {
        val envelope = ContactCoreExportEnvelope(
            app = "ContactCore",
            schemaVersion = "1.0",
            exportedAt = timestampIso,
            totalContacts = contacts.size,
            contacts = contacts
        )
        return json.encodeToString(envelope)
    }

    fun importFromJson(rawJson: String): List<Contact> {
        val trimmed = rawJson.trim().removePrefix("\\uFEFF")
        val element = json.parseToJsonElement(trimmed)
        return when (element) {
            is JsonArray -> json.decodeFromJsonElement(
                kotlinx.serialization.builtins.ListSerializer(Contact.serializer()),
                element
            )
            is JsonObject -> {
                val contactsArray = element["contacts"]?.jsonArray
                    ?: element["contatos"]?.jsonArray
                if (contactsArray != null) {
                    json.decodeFromJsonElement(
                        kotlinx.serialization.builtins.ListSerializer(Contact.serializer()),
                        contactsArray
                    )
                } else {
                    listOf(json.decodeFromJsonElement(Contact.serializer(), element))
                }
            }
            else -> emptyList()
        }
    }
}`,
    },
    {
      path: 'composeApp/src/commonMain/kotlin/com/contactcore/domain/DuplicateDetector.kt',
      label: 'DuplicateDetector.kt (commonMain)',
      platform: 'shared',
      content: `package com.contactcore.domain

import com.contactcore.model.Contact

data class DuplicateGroup(
    val key: String,
    val reason: String,
    val contacts: List<Contact>
)

object DuplicateDetector {
    fun normalizePhoneKey(phone: String): String {
        val digits = phone.filter { it.isDigit() }
        return when {
            digits.length < 7 -> ""
            digits.length >= 12 && digits.startsWith("55") -> digits.drop(2)
            digits.length >= 10 && digits.startsWith("0") -> digits.drop(1)
            else -> digits
        }
    }

    fun findDuplicates(contacts: List<Contact>): List<DuplicateGroup> {
        val groups = mutableListOf<DuplicateGroup>()

        contacts
            .filter { it.email.isNotBlank() }
            .groupBy { it.email.trim().lowercase() }
            .filterValues { it.size > 1 }
            .forEach { (email, list) ->
                groups += DuplicateGroup("email:$email", "E-mail idêntico", list)
            }

        contacts
            .mapNotNull { c -> normalizePhoneKey(c.phone).takeIf { it.length >= 8 }?.let { it to c } }
            .groupBy({ it.first }, { it.second })
            .filterValues { it.size > 1 }
            .forEach { (phoneKey, list) ->
                groups += DuplicateGroup("phone:$phoneKey", "Telefone semelhante", list)
            }

        return groups
    }

    fun merge(primary: Contact, secondary: Contact, updatedAtIso: String): Contact {
        val phones = listOf(primary.phone, primary.secondaryPhone, secondary.phone, secondary.secondaryPhone)
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .distinctBy { normalizePhoneKey(it).ifEmpty { it } }

        val mergedNotes = listOf(primary.notes.trim(), secondary.notes.trim())
            .filter { it.isNotEmpty() }
            .distinct()
            .joinToString("\\n---\\n")

        return primary.copy(
            phone = phones.getOrElse(0) { "" },
            secondaryPhone = phones.getOrElse(1) { "" },
            email = primary.email.ifBlank { secondary.email },
            company = primary.company.ifBlank { secondary.company },
            jobTitle = primary.jobTitle.ifBlank { secondary.jobTitle },
            group = if (primary.group != "Pessoal") primary.group else secondary.group,
            tags = (primary.tags + secondary.tags).distinct().take(12),
            notes = mergedNotes,
            address = primary.address.ifBlank { secondary.address },
            birthday = primary.birthday.ifBlank { secondary.birthday },
            website = primary.website.ifBlank { secondary.website },
            favorite = primary.favorite || secondary.favorite,
            updatedAt = updatedAtIso
        )
    }
}`,
    },
    {
      path: 'composeApp/src/commonMain/kotlin/com/contactcore/data/PlatformStorage.kt',
      label: 'PlatformStorage.kt (expect)',
      platform: 'shared',
      content: `package com.contactcore.data

expect class PlatformStorage() {
    fun saveJson(filename: String, content: String)
    fun loadJson(filename: String): String?
}`,
    },
    {
      path: 'composeApp/src/commonMain/kotlin/com/contactcore/ui/ContactCoreApp.kt',
      label: 'ContactCoreApp.kt (Compose UI)',
      platform: 'shared',
      content: `package com.contactcore.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.contactcore.model.Contact

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ContactCoreApp(
    initialContacts: List<Contact> = emptyList(),
    onExportJson: (List<Contact>) -> Unit = {},
    onImportJson: () -> List<Contact> = { emptyList() }
) {
    var contacts by remember { mutableStateOf(initialContacts) }
    var searchQuery by remember { mutableStateOf("") }

    val filtered = remember(contacts, searchQuery) {
        if (searchQuery.isBlank()) contacts
        else contacts.filter {
            it.fullName.contains(searchQuery, ignoreCase = true) ||
                it.email.contains(searchQuery, ignoreCase = true) ||
                it.phone.contains(searchQuery, ignoreCase = true) ||
                it.company.contains(searchQuery, ignoreCase = true)
        }
    }

    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = androidx.compose.ui.graphics.Color(0xFF1D4ED8),
            background = androidx.compose.ui.graphics.Color(0xFFF8FAFC),
            surface = androidx.compose.ui.graphics.Color(0xFFFFFFFF)
        )
    ) {
        Scaffold(
            topBar = {
                TopAppBar(
                    title = { Text("ContactCore", fontWeight = FontWeight.Bold) },
                    actions = {
                        TextButton(onClick = { contacts = onImportJson() }) {
                            Text("Importar JSON")
                        }
                        TextButton(onClick = { onExportJson(contacts) }) {
                            Text("Exportar JSON")
                        }
                    }
                )
            }
        ) { padding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(horizontal = 16.dp)
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
                    placeholder = { Text("Buscar por nome, telefone, e-mail ou empresa") },
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                    singleLine = true
                )

                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(filtered, key = { it.id }) { contact ->
                        ElevatedCard(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column {
                                    Text(contact.fullName, style = MaterialTheme.typography.titleMedium)
                                    val subtitle = listOfNotNull(
                                        contact.phone.ifBlank { null },
                                        contact.email.ifBlank { null }
                                    ).joinToString(" · ")
                                    if (subtitle.isNotEmpty()) {
                                        Text(subtitle, style = MaterialTheme.typography.bodySmall)
                                    }
                                }
                                if (contact.favorite) {
                                    Icon(Icons.Default.Star, contentDescription = "Favorito")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}`,
    },
    {
      path: 'composeApp/src/androidMain/kotlin/com/contactcore/app/MainActivity.kt',
      label: 'MainActivity.kt (Android)',
      platform: 'android',
      content: `package com.contactcore.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.contactcore.data.ContactJsonCodec
import com.contactcore.data.PlatformStorage
import com.contactcore.ui.ContactCoreApp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        PlatformStorage.appContext = applicationContext
        val storage = PlatformStorage()
        val initial = storage.loadJson("contacts.json")
            ?.let { runCatching { ContactJsonCodec.importFromJson(it) }.getOrNull() }
            .orEmpty()

        setContent {
            ContactCoreApp(
                initialContacts = initial,
                onExportJson = { list ->
                    storage.saveJson("contacts.json", ContactJsonCodec.exportToJson(list, ""))
                },
                onImportJson = {
                    storage.loadJson("contacts.json")
                        ?.let { ContactJsonCodec.importFromJson(it) }
                        .orEmpty()
                }
            )
        }
    }
}`,
    },
    {
      path: 'composeApp/src/androidMain/kotlin/com/contactcore/data/PlatformStorage.android.kt',
      label: 'PlatformStorage.android.kt',
      platform: 'android',
      content: `package com.contactcore.data

import android.content.Context
import java.io.File

actual class PlatformStorage actual constructor() {
    actual fun saveJson(filename: String, content: String) {
        val dir = appContext?.filesDir ?: return
        File(dir, filename).writeText(content, Charsets.UTF_8)
    }

    actual fun loadJson(filename: String): String? {
        val dir = appContext?.filesDir ?: return null
        val file = File(dir, filename)
        return if (file.exists()) file.readText(Charsets.UTF_8) else null
    }

    companion object {
        var appContext: Context? = null
    }
}`,
    },
    {
      path: 'composeApp/src/iosMain/kotlin/com/contactcore/app/MainViewController.kt',
      label: 'MainViewController.kt (iOS)',
      platform: 'ios',
      content: `package com.contactcore.app

import androidx.compose.ui.window.ComposeUIViewController
import com.contactcore.data.ContactJsonCodec
import com.contactcore.data.PlatformStorage
import com.contactcore.ui.ContactCoreApp

fun MainViewController() = ComposeUIViewController {
    val storage = PlatformStorage()
    val initial = storage.loadJson("contacts.json")
        ?.let { runCatching { ContactJsonCodec.importFromJson(it) }.getOrNull() }
        .orEmpty()

    ContactCoreApp(
        initialContacts = initial,
        onExportJson = { list ->
            storage.saveJson("contacts.json", ContactJsonCodec.exportToJson(list, ""))
        },
        onImportJson = {
            storage.loadJson("contacts.json")
                ?.let { ContactJsonCodec.importFromJson(it) }
                .orEmpty()
        }
    )
}`,
    },
    {
      path: 'composeApp/src/iosMain/kotlin/com/contactcore/data/PlatformStorage.ios.kt',
      label: 'PlatformStorage.ios.kt',
      platform: 'ios',
      content: `package com.contactcore.data

import kotlinx.cinterop.ExperimentalForeignApi
import platform.Foundation.NSDocumentDirectory
import platform.Foundation.NSFileManager
import platform.Foundation.NSString
import platform.Foundation.NSUTF8StringEncoding
import platform.Foundation.NSUserDomainMask
import platform.Foundation.stringWithContentsOfFile
import platform.Foundation.writeToFile

@OptIn(ExperimentalForeignApi::class)
actual class PlatformStorage actual constructor() {
    private fun pathFor(filename: String): String {
        val urls = NSFileManager.defaultManager.URLsForDirectory(
            NSDocumentDirectory,
            NSUserDomainMask
        )
        val dir = urls.first().toString().removePrefix("file://")
        return "$dir/$filename"
    }

    actual fun saveJson(filename: String, content: String) {
        (content as NSString).writeToFile(
            pathFor(filename),
            atomically = true,
            encoding = NSUTF8StringEncoding,
            error = null
        )
    }

    actual fun loadJson(filename: String): String? {
        return NSString.stringWithContentsOfFile(
            pathFor(filename),
            encoding = NSUTF8StringEncoding,
            error = null
        )
    }
}`,
    },
    {
      path: 'composeApp/src/desktopMain/kotlin/com/contactcore/app/Main.kt',
      label: 'Main.kt (Windows / Linux / macOS)',
      platform: 'desktop',
      content: `package com.contactcore.app

import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState
import com.contactcore.data.ContactJsonCodec
import com.contactcore.data.PlatformStorage
import com.contactcore.ui.ContactCoreApp

fun main() = application {
    val storage = PlatformStorage()
    val initial = storage.loadJson("contacts.json")
        ?.let { runCatching { ContactJsonCodec.importFromJson(it) }.getOrNull() }
        .orEmpty()

    Window(
        onCloseRequest = ::exitApplication,
        title = "ContactCore",
        state = rememberWindowState(width = 1200.dp, height = 800.dp)
    ) {
        ContactCoreApp(
            initialContacts = initial,
            onExportJson = { list ->
                storage.saveJson("contacts.json", ContactJsonCodec.exportToJson(list, ""))
            },
            onImportJson = {
                storage.loadJson("contacts.json")
                    ?.let { ContactJsonCodec.importFromJson(it) }
                    .orEmpty()
            }
        )
    }
}`,
    },
    {
      path: 'composeApp/src/desktopMain/kotlin/com/contactcore/data/PlatformStorage.desktop.kt',
      label: 'PlatformStorage.desktop.kt',
      platform: 'desktop',
      content: `package com.contactcore.data

import java.io.File

actual class PlatformStorage actual constructor() {
    private val baseDir = File(System.getProperty("user.home"), ".contactcore").apply { mkdirs() }

    actual fun saveJson(filename: String, content: String) {
        File(baseDir, filename).writeText(content, Charsets.UTF_8)
    }

    actual fun loadJson(filename: String): String? {
        val file = File(baseDir, filename)
        return if (file.exists()) file.readText(Charsets.UTF_8) else null
    }
}`,
    },
    {
      path: 'README.md',
      label: 'README.md',
      platform: 'config',
      content: `# ContactCore — Kotlin Multiplatform (5 Plataformas)

Projeto estruturado em **Compose Multiplatform** compartilhando modelos, serialização JSON (\`kotlinx.serialization\`), detecção de duplicatas e interface entre:

1. **Android** (\`:composeApp\` — APK / AAB)
2. **iOS** (\`iosArm64\`, \`iosSimulatorArm64\`, \`iosX64\` — Xcode Framework)
3. **Windows** (Desktop JVM — instalador \`.msi\`)
4. **Linux** (Desktop JVM — pacotes \`.deb\` e \`.AppImage\`)
5. **macOS** (Desktop JVM — instalador \`.dmg\`)

## Compatibilidade JSON 100%

O arquivo \`composeApp/src/commonMain/resources/seed_contacts.json\` (quando incluído na exportação) usa exatamente o mesmo formato \`ContactCore v1.0\` do aplicativo web.

## Como compilar

- **Android:** \`./gradlew :composeApp:assembleRelease\`
- **Desktop (Windows/Linux/macOS):** \`./gradlew :composeApp:packageDistributionForCurrentOS\`
- **iOS (no macOS com Xcode):** \`./gradlew :composeApp:embedAndSignAppleFrameworkForXcode\`
- **Executar Desktop em desenvolvimento:** \`./gradlew :composeApp:run\`
`,
    },
  ];

  if (contacts.length > 0) {
    files.push({
      path: 'composeApp/src/commonMain/resources/seed_contacts.json',
      label: `seed_contacts.json (${contacts.length})`,
      platform: 'shared',
      content: serializeContactsToJson(contacts, true),
    });
  }

  return files;
}

export async function downloadKmpProjectZip(contacts: Contact[]): Promise<void> {
  const zip = new JSZip();
  const files = buildKmpProjectFiles(contacts);
  for (const file of files) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'ContactCore-KMP.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
