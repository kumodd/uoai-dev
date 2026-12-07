import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Cpu,
  GearSix,
  Lightning,
  Package,
  ShieldWarning,
  Square,
  Terminal,
} from '@phosphor-icons/react';
import { SDK_SYMBOLS } from '../data/uoaiData';
import { CodeBlock } from '../components/CodeBlock';

interface QuickstartViewProps {
  initialPath?: 'sdk' | 'http';
}

export const QuickstartView: React.FC<QuickstartViewProps> = ({ initialPath = 'sdk' }) => {
  const [path, setPath] = useState<'sdk' | 'http'>(initialPath);
  const [appId, setAppId] = useState('com.yourcompany.yourapp');
  const [customNetSec, setCustomNetSec] = useState(false);
  const [features, setFeatures] = useState({
    streaming: true,
    tools: true,
    audioStt: false,
    tts: false,
  });
  const [sdkFilter, setSdkFilter] = useState<'All' | 'Setup & Lifecycle' | 'Chat & Tools' | 'Audio & STT'>('All');

  const cleanPackage = appId.trim() || 'com.yourcompany.yourapp';

  const gradleCode = useMemo(() => {
    const deps =
      path === 'sdk'
        ? `dependencies {
    // 1. Copy sdk-release.aar (~112 KB, 0 MB weights) into app/libs/
    implementation(files("libs/sdk-release.aar"))
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.1")
}`
        : `dependencies {
    // Direct HTTP/SSE integration (OkHttp + AndroidX Security for Keystore token storage)
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
}`;

    return `android {
    defaultConfig {
        applicationId = "${cleanPackage}"
        minSdk = 26
        compileSdk = 36
        targetSdk = 36
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildTypes {
        debug {
            // CRITICAL: Prevents certificate_mismatch when switching debug <-> release
            applicationIdSuffix = ".debug"
        }
    }
}

${deps}`;
  }, [cleanPackage, path]);

  const manifestCode = useMemo(() => {
    if (path === 'sdk' && !customNetSec) {
      return `<!-- Zero UOAI entries required in AndroidManifest.xml! -->
<!-- sdk-release.aar automatically merges:
     1. <uses-permission android:name="android.permission.INTERNET" />
     2. <queries><package android:name="com.uoai.provider" /></queries>
     3. android:networkSecurityConfig="@xml/uoai_network_security_config" (127.0.0.1 & localhost only)
     4. consumer-rules.pro (preserves com.uoai.sdk.** & kotlinx.serialization under R8) -->`;
    }

    return `<!-- app/src/main/AndroidManifest.xml -->
<manifest xmlns:android="http://schemas.android.com/apk/res/android"${
      customNetSec ? '\n    xmlns:tools="http://schemas.android.com/tools"' : ''
    }>
    <uses-permission android:name="android.permission.INTERNET" />

    <!-- Mandatory on Android 11+ (API 30+) to detect & launch com.uoai.provider -->
    <queries>
        <package android:name="com.uoai.provider" />
    </queries>

    <application
        android:networkSecurityConfig="@xml/network_security_config"${
          customNetSec ? '\n        tools:replace="android:networkSecurityConfig"' : ''
        }>
        ...
    </application>
</manifest>

<!-- app/src/main/res/xml/network_security_config.xml -->
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">127.0.0.1</domain>
        <domain includeSubdomains="false">localhost</domain>
    </domain-config>
</network-security-config>`;
  }, [path, customNetSec]);

  const integrationCode = useMemo(() => {
    if (path === 'http') {
      return `package ${cleanPackage}.ai

import android.app.Activity
import android.content.Intent
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

object UoaiDirectClient {
    const val BASE_URL = "http://127.0.0.1:8765/v1"

    val http: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(3, TimeUnit.SECONDS)
        .readTimeout(300, TimeUnit.SECONDS)
        .build()

    // Launch with ActivityResultContracts.StartActivityForResult() — NEVER add FLAG_ACTIVITY_NEW_TASK!
    fun registrationIntent(): Intent =
        Intent("com.uoai.provider.action.REGISTER").setPackage("com.uoai.provider")

    fun parseRegistration(resultCode: Int, data: Intent?): Result<String> {
        if (resultCode == Activity.RESULT_OK) {
            val token = data?.getStringExtra("token")
                ?: return Result.failure(IllegalStateException("Missing token extra"))
            // Store securely in EncryptedSharedPreferences / Android Keystore (never log!)
            return Result.success(token)
        }
        val code = data?.getStringExtra("error_code") ?: "cancelled"
        val msg = data?.getStringExtra("error") ?: "Registration denied"
        return Result.failure(IllegalStateException("$code: $msg"))
    }

    fun chatCompletion(token: String, prompt: String): Pair<String?, String> {
        val safePrompt = JSONObject.quote(prompt)
        val payload = """
            {
              "model": "auto",
              "messages": [
                {"role": "system", "content": "Be concise."},
                {"role": "user", "content": $safePrompt}
              ],${features.tools ? '\n              "use_provider_tools": true,' : ''}
              "stream": false
            }
        """.trimIndent()

        val req = Request.Builder()
            .url("$BASE_URL/chat/completions")
            .header("Authorization", "Bearer $token")
            .post(payload.toRequestBody("application/json".toMediaType()))
            .build()

        http.newCall(req).execute().use { resp ->
            val requestId = resp.header("X-Request-Id")
            val body = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) error("HTTP \${resp.code}: $body")
            return requestId to body
        }
    }${
      features.audioStt
        ? `

    fun transcribeWav(token: String, wavBytes: ByteArray): String {
        val req = Request.Builder()
            .url("$BASE_URL/audio/transcriptions?provider=gemma4&language=en,hi&script=roman")
            .header("Authorization", "Bearer $token")
            .post(wavBytes.toRequestBody("audio/wav".toMediaType()))
            .build()
        http.newCall(req).execute().use { resp ->
            if (!resp.isSuccessful) error("Audio HTTP \${resp.code}: \${resp.body?.string()}")
            return resp.body?.string().orEmpty()
        }
    }`
        : ''
    }${
      features.tts
        ? `

    fun synthesizeSpeech(token: String, text: String): ByteArray {
        val safeText = JSONObject.quote(text)
        val json = """{"model":"piper-hi-pratham-int8","input":$safeText,"language":"hi","response_format":"wav"}"""
        val req = Request.Builder()
            .url("$BASE_URL/audio/speech")
            .header("Authorization", "Bearer $token")
            .post(json.toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(req).execute().use { resp ->
            if (!resp.isSuccessful) error("TTS HTTP \${resp.code}")
            return resp.body?.bytes() ?: ByteArray(0)
        }
    }`
        : ''
    }
}`;
    }

    // Path A: Kotlin SDK ViewModel
    const toolMethod = features.tools
      ? `

    fun askWithClientTool(prompt: String, readLocalNote: () -> String) = viewModelScope.launch {
        val docTool = ClientToolSpec(
            name = "read_active_note",
            description = "Reads the currently selected note inside this app.",
            parameters = buildJsonObject { put("type", "object") },
        )
        val turn1 = ai.chat(
            messages = listOf(ChatMessage(role = "user", content = prompt)),
            tools = listOf(docTool),
        )
        val call = turn1.toolCalls.firstOrNull()
        if (call == null) {
            _ui.update { it.copy(output = turn1.text) }
            return@launch
        }
        val localResult = readLocalNote()
        val turn2 = ai.chat(
            messages = listOf(
                ChatMessage(role = "user", content = prompt),
                ChatMessage(role = "assistant", content = "<tool_call>{\\"name\\":\\"\${call.name}\\",\\"arguments\\":\${call.argumentsJson}}</tool_call>"),
                ChatMessage(role = "tool", content = localResult, toolCallId = call.id, name = call.name),
            ),
        )
        _ui.update { it.copy(output = turn2.text) }
    }`
      : '';

    const audioMethod = features.audioStt
      ? `

    fun transcribeAudio(recordedWav: java.io.File) = viewModelScope.launch {
        val result = ai.transcribe(
            audioFile = recordedWav,
            provider = "gemma4", // Direct Gemma 4 multimodal Conformer audio
            model = "gemma-4",
            language = "en,hi",
            script = "roman",    // "canonical" | "devanagari" | "roman" | "both"
        )
        _ui.update { it.copy(output = result.romanHinglish ?: result.text) }
    }`
      : '';

    const streamSnippet = features.streaming
      ? `    fun send(prompt: String) {
        if (prompt.isBlank() || _ui.value.streaming) return
        _ui.update { it.copy(output = "", streaming = true, notice = null) }
        streamJob = viewModelScope.launch {
            try {
                session.sendStream(prompt).collect { token ->
                    _ui.update { it.copy(output = it.output + token) }
                }
                _ui.update { it.copy(streaming = false) }
            } catch (_: CancellationException) {
                _ui.update { it.copy(streaming = false, notice = "Stopped") }
            } catch (e: NotRegisteredException) {
                ai.clearCredentials()
                _ui.update { it.copy(streaming = false, notice = e.message) }
                refreshConnection()
            } catch (e: UniversalAIException) {
                _ui.update { it.copy(streaming = false, notice = e.message) }
                refreshConnection()
            }
        }
    }

    fun stop() { streamJob?.cancel() } // automatically calls POST /v1/cancel`
      : `    fun send(prompt: String) = viewModelScope.launch {
        _ui.update { it.copy(streaming = true, notice = null) }
        try {
            val res = ai.generate(prompt = prompt, maxTokens = 512)
            _ui.update { it.copy(output = res.text, streaming = false) }
        } catch (e: UniversalAIException) {
            _ui.update { it.copy(streaming = false, notice = e.message) }
            refreshConnection()
        }
    }`;

    return `package ${cleanPackage}.ai

import android.app.Application
import android.content.Intent
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.uoai.sdk.*
import com.uoai.sdk.exceptions.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch${
      features.tools ? '\nimport kotlinx.serialization.json.buildJsonObject\nimport kotlinx.serialization.json.put' : ''
    }

data class AiUiState(
    val connection: ConnectionState? = null,
    val output: String = "",
    val streaming: Boolean = false,
    val notice: String? = null,
)

class AiViewModel(app: Application) : AndroidViewModel(app) {
    // Zero-config: defaults to http://127.0.0.1:8765/v1, model = "auto"
    private val ai = UniversalAIClient(app)
    private val session = ai.startChat(systemPrompt = "You are a helpful, concise assistant.")

    private val _ui = MutableStateFlow(AiUiState())
    val ui: StateFlow<AiUiState> = _ui.asStateFlow()
    private var streamJob: Job? = null

    init { refreshConnection() }

    // Call from ON_RESUME too so returning from Provider auto-connects
    fun refreshConnection() = viewModelScope.launch {
        _ui.update { it.copy(connection = ai.checkConnection()) }
    }

    fun onRegistrationResult(resultCode: Int, data: Intent?) {
        when (val res = ai.handleRegistrationResult(resultCode, data)) {
            RegistrationResult.Approved -> {
                _ui.update { it.copy(notice = null) }
                refreshConnection()
            }
            is RegistrationResult.Denied ->
                _ui.update { it.copy(notice = "Denied (\${res.code}): \${res.message}") }
        }
    }

${streamSnippet}${toolMethod}${audioMethod}
}`;
  }, [cleanPackage, path, features]);

  const composeUiCode = `// In your Activity or Composable Screen:
val regLauncher = rememberLauncherForActivityResult(
    ActivityResultContracts.StartActivityForResult(),
) { r -> vm.onRegistrationResult(r.resultCode, r.data) }

// Re-check connection whenever returning from com.uoai.provider
val lifecycleOwner = LocalLifecycleOwner.current
DisposableEffect(lifecycleOwner) {
    val obs = LifecycleEventObserver { _, ev ->
        if (ev == Lifecycle.Event.ON_RESUME) vm.refreshConnection()
    }
    lifecycleOwner.lifecycle.addObserver(obs)
    onDispose { lifecycleOwner.lifecycle.removeObserver(obs) }
}

when (val conn = ui.connection) {
    ConnectionState.ProviderNotInstalled ->
        Text("Install Universal Offline AI Provider (com.uoai.provider)")
    is ConnectionState.NeedsRegistration ->
        Button(onClick = { regLauncher.launch(conn.registrationIntent) }) {
            Text("Approve AI Access")
        }
    is ConnectionState.ProviderNotRunning ->
        Button(onClick = { conn.launchProviderIntent?.let(::startActivity) }) {
            Text("Open Provider & Start API")
        }
    is ConnectionState.ModelNotReady ->
        Button(onClick = { conn.launchProviderIntent?.let(::startActivity) }) {
            Text("Load Model (\${conn.modelState})")
        }
    is ConnectionState.Error ->
        Button(onClick = vm::refreshConnection) { Text("Retry: \${conn.message}") }
    is ConnectionState.Connected -> {
        Text("Ready: \${conn.activeModel?.name} (ctx=\${conn.capabilities.contextWindowTokens})")
        // Render your app's AI prompt & streaming output UI
    }
    null -> CircularProgressIndicator()
}`;

  const filteredSymbols = SDK_SYMBOLS.filter(
    (s) => sdkFilter === 'All' || s.category === sdkFilter
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          <GearSix className="w-4 h-4" aria-hidden="true" />
          <span>Interactive Android Integration Wizard</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Wire UOAI Into Your Existing Android App
        </h1>
        <p className="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Configure your app’s package ID, integration path, and capabilities below. Every Gradle, Manifest, ViewModel, and Compose snippet updates live so you can copy-paste directly into Android Studio.
        </p>
      </div>

      {/* Configurator Panel */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-5 sm:p-6 shadow-sm space-y-5">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Integration Path */}
          <div className="lg:col-span-4 space-y-2">
            <label className="block font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1. Integration Path
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPath('sdk')}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                  path === 'sdk'
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'
                }`}
              >
                <Package className={`w-4 h-4 ${path === 'sdk' ? 'text-emerald-500' : 'text-slate-400'}`} aria-hidden="true" />
                <span className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                  Path A: Kotlin AAR
                </span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  sdk-release.aar
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPath('http')}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                  path === 'http'
                    ? 'border-sky-500 bg-sky-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'
                }`}
              >
                <Lightning className={`w-4 h-4 ${path === 'http' ? 'text-sky-500' : 'text-slate-400'}`} aria-hidden="true" />
                <span className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                  Path B: Direct HTTP
                </span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  OkHttp / Java / RN
                </span>
              </button>
            </div>
          </div>

          {/* Application ID */}
          <div className="lg:col-span-4 space-y-2">
            <label
              htmlFor="app-id-input"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              2. Your Android applicationId
            </label>
            <input
              id="app-id-input"
              type="text"
              value={appId}
              onChange={(e) => setAppId(e.target.value)}
              placeholder="com.yourcompany.yourapp"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            {path === 'sdk' && (
              <button
                type="button"
                onClick={() => setCustomNetSec((v) => !v)}
                className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              >
                {customNetSec ? (
                  <CheckSquare className="w-4 h-4 text-emerald-500" weight="fill" aria-hidden="true" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" aria-hidden="true" />
                )}
                <span>My app already defines its own networkSecurityConfig</span>
              </button>
            )}
          </div>

          {/* Capabilities */}
          <div className="lg:col-span-4 space-y-2">
            <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              3. Include Capabilities
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['streaming', 'SSE Streaming'],
                  ['tools', 'Tool Calling'],
                  ['audioStt', 'Audio STT'],
                  ['tts', 'Offline TTS'],
                ] as const
              ).map(([key, label]) => {
                const enabled = features[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFeatures((f) => ({ ...f, [key]: !f[key] }))}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                      enabled
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {enabled ? (
                      <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" weight="fill" aria-hidden="true" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Generated Steps */}
      <div className="space-y-8">
        {/* Step 1 */}
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 space-y-2">
            <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
              STEP 01 · GRADLE &amp; SIGNING
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Dependencies &amp; Certificate Pinning Safety
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              UOAI pins your <code className="font-mono text-xs">packageName</code> to its single-signer APK SHA-256 certificate on first registration. Separating debug builds with <code className="font-mono text-xs">applicationIdSuffix = ".debug"</code> prevents <code className="font-mono text-xs">certificate_mismatch</code> during development.
            </p>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <ShieldWarning className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Multi-signer APKs are rejected by CallerIdentityResolver. Sign release builds with a single signing key.</span>
            </div>
          </div>
          <div className="lg:col-span-8">
            <CodeBlock filename="app/build.gradle.kts" language="kotlin" code={gradleCode} />
          </div>
        </div>

        {/* Step 2 */}
        <div className="grid gap-6 lg:grid-cols-12 items-start border-t border-slate-200 dark:border-slate-800 pt-8">
          <div className="lg:col-span-4 space-y-2">
            <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
              STEP 02 · MANIFEST &amp; LOOPBACK
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Package Visibility &amp; Cleartext Scope
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {path === 'sdk' && !customNetSec
                ? 'sdk-release.aar embeds INTERNET, <queries>, loopback-only networkSecurityConfig, and R8 consumer rules automatically.'
                : 'Restrict cleartext traffic strictly to 127.0.0.1 and localhost — never enable app-wide usesCleartextTraffic="true".'}
            </p>
          </div>
          <div className="lg:col-span-8">
            <CodeBlock filename="AndroidManifest.xml" language="xml" code={manifestCode} />
          </div>
        </div>

        {/* Step 3 */}
        <div className="grid gap-6 lg:grid-cols-12 items-start border-t border-slate-200 dark:border-slate-800 pt-8">
          <div className="lg:col-span-4 space-y-2">
            <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
              STEP 03 · AI LAYER CODE
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {path === 'sdk' ? 'Drop-In AiViewModel' : 'Direct OkHttp + Registration Helper'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Uses <code className="font-mono text-xs">"model": "auto"</code> so your app seamlessly works whether the user loaded Gemma 4 (E2B/E4B/12B/26B-A4B/31B) or compact Qwen (qwen3-0.6b, qwen3.5-0.8b).
            </p>
          </div>
          <div className="lg:col-span-8">
            <CodeBlock
              filename={path === 'sdk' ? 'AiViewModel.kt' : 'UoaiDirectClient.kt'}
              language="kotlin"
              code={integrationCode}
            />
          </div>
        </div>

        {/* Step 4 (Compose Lifecycle Recovery) */}
        {path === 'sdk' && (
          <div className="grid gap-6 lg:grid-cols-12 items-start border-t border-slate-200 dark:border-slate-800 pt-8">
            <div className="lg:col-span-4 space-y-2">
              <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                STEP 04 · LIFECYCLE &amp; RECOVERY UI
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Compose Host with ON_RESUME Recovery
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                <code className="font-mono text-xs">ProviderService</code> runs persistently (<code className="font-mono text-xs">START_STICKY</code>, <code className="font-mono text-xs">stopWithTask="false"</code>) so loaded models stay resident across app close — wiring <code className="font-mono text-xs">ON_RESUME</code> ensures smooth recovery after reboots or manual stops.
              </p>
            </div>
            <div className="lg:col-span-8">
              <CodeBlock filename="AiScreen.kt" language="kotlin" code={composeUiCode} />
            </div>
          </div>
        )}
      </div>

      {/* SDK Public API Reference */}
      <section className="border-t border-slate-200 dark:border-slate-800 pt-10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Terminal className="w-4 h-4" aria-hidden="true" />
              <span>:sdk Public Surface</span>
            </div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              Kotlin SDK Quick Reference
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Setup & Lifecycle', 'Chat & Tools', 'Audio & STT'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSdkFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  sdkFilter === tab
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Symbol</th>
                  <th className="px-4 py-3 font-semibold">Signature</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredSymbols.map((sym) => (
                  <tr key={sym.symbol} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {sym.symbol}
                      </div>
                      <span className="mt-1 inline-block rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                        {sym.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-xs text-slate-700 dark:text-slate-300">
                      {sym.signature}
                    </td>
                    <td className="px-4 py-3 align-top text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {sym.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Building From Source Note */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Cpu className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Building the SDK AAR &amp; Release Bundle (JDK 17 · AGP 8.13.2 · Kotlin 2.3.21)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Assemble <code className="font-mono">sdk-release.aar</code> (~90–112 KB), run all 124 unit tests, or build the 16 KB ELF-aligned <code className="font-mono">29.08 MB</code> signed release <code className="font-mono">.aab</code> (<code className="font-mono">compileSdk 36</code>, NDK 28.2).
              </p>
            </div>
          </div>
          <CodeBlock
            compact
            language="bash"
            className="lg:w-[540px] shrink-0"
            code={`export JAVA_HOME=$(/usr/libexec/java_home -v 17)
./gradlew testDebugUnitTest # 27 suites, 124 tests
./gradlew :provider-app:assembleDebug :sdk:assembleRelease
./gradlew :provider-app:bundleRelease :provider-app:assembleRelease`}
          />
        </div>
      </section>
    </div>
  );
};
