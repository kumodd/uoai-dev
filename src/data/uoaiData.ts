const localDocs = import.meta.glob('../../docs/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const getLocalDoc = (filename: string): string =>
  localDocs[`../../docs/${filename}`] ?? '';

const apiSpecMd = getLocalDoc('API_SPECIFICATION.md');
const architectureMd = getLocalDoc('ARCHITECTURE.md');
const audioApiMd = getLocalDoc('AUDIO_API_DOCUMENTATION.md');
const brdMd = getLocalDoc('BRD.md');
const clientIntegrationMd = getLocalDoc('CLIENT_INTEGRATION.md');
const handoverMd = getLocalDoc('EXTERNAL_DEVELOPER_HANDOVER.md');

export type NavSection =
  | 'overview'
  | 'quickstart'
  | 'api'
  | 'audio'
  | 'architecture'
  | 'docs';

export interface KeyConstant {
  label: string;
  value: string;
  note: string;
  mono?: boolean;
}

export const KEY_CONSTANTS: KeyConstant[] = [
  {
    label: 'Provider Package ID',
    value: 'com.uoai.provider',
    note: 'Declared in <queries> on Android 11+ (API 30+)',
    mono: true,
  },
  {
    label: 'Registration Intent',
    value: 'com.uoai.provider.action.REGISTER',
    note: 'Launch with startActivityForResult (never FLAG_ACTIVITY_NEW_TASK)',
    mono: true,
  },
  {
    label: 'Loopback Base URL',
    value: 'http://127.0.0.1:8765/v1',
    note: 'Loopback-only Ktor CIO server; never binds 0.0.0.0',
    mono: true,
  },
  {
    label: 'Auth Header',
    value: 'Authorization: Bearer uoai_<token>',
    note: 'Required on all /v1/* endpoints except GET /v1/health',
    mono: true,
  },
  {
    label: 'Recommended Model',
    value: '"auto"',
    note: 'Routes automatically to whichever LiteRT-LM Gemma 4 or Qwen model is loaded',
    mono: true,
  },
  {
    label: 'Max Request Size',
    value: '2 MiB LLM · 25 MiB ASR',
    note: 'HTTP 413 if exceeded · 600 s max audio duration',
  },
  {
    label: 'Context & Output Cap',
    value: 'Up to 32,768 tokens',
    note: 'effective = min(request.max_tokens, client_cap, 32768)',
  },
  {
    label: 'SDK & Provider Service',
    value: '~112 KB AAR · START_STICKY',
    note: 'minSdk 26 · R8-ready · stopWithTask=false keeps LLM resident',
  },
  {
    label: 'Queue & Concurrency',
    value: '1 active · 16 global / 4 per client',
    note: 'PriorityQueue scheduler · 300s LLM / 180s audio timeout',
  },
];

export interface LifecycleStep {
  id: string;
  stepNumber: string;
  title: string;
  actor: 'Client App' | 'Android OS' | 'UOAI Provider';
  transport: string;
  summary: string;
  detail: string;
  wireSnippet: string;
  securityNote: string;
}

export const LIFECYCLE_STEPS: LifecycleStep[] = [
  {
    id: 'discover',
    stepNumber: '01',
    title: 'Package Visibility & Preflight',
    actor: 'Client App',
    transport: 'PackageManager (<queries>)',
    summary: 'Detect whether com.uoai.provider is installed and check cached credentials.',
    detail:
      'On Android 11+ (API 30+), <queries><package android:name="com.uoai.provider" /></queries> grants visibility (auto-merged by sdk-release.aar). Calling ai.checkConnection() runs install, registration, server reachability, and model readiness checks in one suspend call.',
    wireSnippet: `val conn = ai.checkConnection()
when (conn) {
  ConnectionState.ProviderNotInstalled -> showInstallCta()
  is ConnectionState.NeedsRegistration -> regLauncher.launch(conn.registrationIntent)
  is ConnectionState.ProviderNotRunning -> conn.launchProviderIntent?.let(::startActivity)
  is ConnectionState.ModelNotReady -> conn.launchProviderIntent?.let(::startActivity)
  is ConnectionState.Connected -> enableAiLayer(conn.activeModel, conn.capabilities)
  is ConnectionState.Error -> showRetry(conn.message)
}`,
    securityNote: 'ProviderService runs with START_STICKY and stopWithTask="false" so loaded models stay resident after closing the UI — still re-run checkConnection() on ON_RESUME to handle manual stop, reboot, or OS memory reclaim.',
  },
  {
    id: 'register',
    stepNumber: '02',
    title: 'OS-Verified Caller Registration',
    actor: 'Android OS',
    transport: 'startActivityForResult IPC',
    summary: 'OS verifies your APK package name and single SHA-256 signing certificate.',
    detail:
      'Your app launches Intent("com.uoai.provider.action.REGISTER") via ActivityResultContracts.StartActivityForResult(). RegistrationActivity reads Activity.getCallingPackage() directly from the Android OS and verifies PackageManager.GET_SIGNING_CERTIFICATES. Package names in headers or intent extras are never trusted.',
    wireSnippet: `// Client App launches Activity result contract (NEVER add FLAG_ACTIVITY_NEW_TASK!)
val intent = Intent("com.uoai.provider.action.REGISTER")
    .setPackage("com.uoai.provider")
registrationLauncher.launch(intent)

// Provider returns once via RESULT_OK:
//   extra "token"     -> "uoai_<256-bit base64url>"
//   extra "client_id" -> "<uuid>"`,
    securityNote: 'Certificate Pinning: If an existing packageName presents a different signing cert, UOAI rejects with certificate_mismatch. Always use applicationIdSuffix = ".debug" on debug builds.',
  },
  {
    id: 'keystore',
    stepNumber: '03',
    title: 'Keystore Encryption & SHA-256 Hashing',
    actor: 'UOAI Provider',
    transport: 'Android Keystore + Room DB',
    summary: 'Raw token is encrypted on the client; provider stores only its SHA-256 digest.',
    detail:
      'On RESULT_OK, the SDK TokenStore encrypts uoai_<token> using Android Keystore AES/GCM/NoPadding. On the provider side, ClientRepository never saves the raw token — only its SHA-256 hex digest in client_credentials.token_hash. Revoking or disabling a client invalidates the token immediately.',
    wireSnippet: `// Provider Room DB (client_credentials)
token_hash = SHA256("uoai_...") // raw token discarded immediately

// Client Keystore (TokenStore)
AES/GCM/NoPadding -> Encrypted SharedPreferences

// Re-registration when already APPROVED + same cert:
// Silently rotates credential & revokes old token hash`,
    securityNote: 'Never log Bearer tokens to Logcat or crash reporters. On HTTP 401 invalid_token, call ai.clearCredentials() and re-trigger registration.',
  },
  {
    id: 'capabilities',
    stepNumber: '04',
    title: 'Health & Capabilities Handshake',
    actor: 'Client App',
    transport: 'HTTP GET 127.0.0.1:8765',
    summary: 'Inspect live model state, active 32K context window, and enabled tools/audio.',
    detail:
      'GET /v1/health is unauthenticated for lightweight readiness polling. Authenticated GET /v1/models and GET /v1/capabilities return the active model ID, context_window_tokens (512–32,768), max_tokens_limit, provider_tools, and audio features so your app never hardcodes model limits.',
    wireSnippet: `GET http://127.0.0.1:8765/v1/capabilities
Authorization: Bearer uoai_<token>

{
  "features": ["chat", "streaming", "cancellation", "tool-calling"],
  "max_request_bytes": 2097152,
  "max_tokens_limit": 32768,
  "concurrent_generations": 1,
  "provider_tools": ["calculator", "device_info"],
  "context_window_tokens": 32768,
  "default_max_tokens": 2048
}`,
    securityNote: 'Keep your client-side conversation history trimmed so prompt_tokens + max_tokens <= context_window_tokens. Provider never persists prompt text.',
  },
  {
    id: 'inference',
    stepNumber: '05',
    title: 'Queued Inference, SSE Streaming & Tools',
    actor: 'UOAI Provider',
    transport: 'HTTP JSON / text/event-stream',
    summary: 'Execute chat, tool calls, multimodal audio STT, or TTS on the shared runtime.',
    detail:
      'Requests enter InferenceScheduler (PriorityQueue, 1 active worker, 16 global / 4 per-client queue) backed by LiteRT-LM 0.19.1 (.litertlm Gemma 4 & Qwen), plus :asr (Gemma 4 audio, whisper.cpp, Cactus 4.0) and :tts (sherpa-onnx v2.0.3). Every response includes X-Request-Id for client-isolated cancellation via POST /v1/cancel.',
    wireSnippet: `POST http://127.0.0.1:8765/v1/chat/completions
Authorization: Bearer uoai_<token>
Accept: text/event-stream
-> X-Request-Id: chatcmpl-8b26e9d9-1b6b-41e9-aa85-fc8bdb7b163f

data: {"object":"chat.completion.chunk","choices":[{"delta":{"content":"On-device"}}]}
data: {"object":"chat.completion.chunk","choices":[{"delta":{"content":" AI ready."}}]}
data: [DONE]`,
    securityNote: 'Cancelling a Kotlin Flow collector in ai.generateStream() or session.sendStream() automatically disconnects and invokes POST /v1/cancel on the server.',
  },
];

export type EndpointCategory = 'core' | 'audio' | 'providers' | 'tts';

export interface EndpointParam {
  name: string;
  type: string;
  required: boolean;
  defaultVal?: string;
  description: string;
}

export interface ApiEndpoint {
  id: string;
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  category: EndpointCategory;
  auth: 'None' | 'Bearer';
  permissions: string[];
  summary: string;
  description: string;
  headers?: string[];
  params?: EndpointParam[];
  requestExample?: string;
  responseExample: string;
  sseFrames?: string[];
  snippets: {
    kotlinSdk: string;
    okhttp: string;
    curl: string;
    python?: string;
  };
}

export const API_ENDPOINTS: ApiEndpoint[] = [
  {
    id: 'health',
    method: 'GET',
    path: '/v1/health',
    category: 'core',
    auth: 'None',
    permissions: [],
    summary: 'Provider & active LLM readiness check',
    description:
      'Unauthenticated liveness and model lifecycle check. Safe to poll before connecting or prompting. Returns model_state across the 8 FR-01 lifecycle states: NOT_INSTALLED, DOWNLOADING, VERIFYING, LOADING, READY, GENERATING, UNLOADING, ERROR.',
    responseExample: `{
  "status": "ok",
  "model_state": "READY",
  "model_loaded": true,
  "api_version": "v1"
}`,
    snippets: {
      kotlinSdk: `val ai = UniversalAIClient(applicationContext)
val health = ai.health()
if (health.isReady) {
    println("Model ready: \${health.modelState}")
} else {
    println("Degraded: \${health.modelError}")
}`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/health")
    .get()
    .build()
http.newCall(req).execute().use { resp ->
    println(resp.body?.string())
}`,
      curl: `adb forward tcp:8765 tcp:8765
curl -s http://127.0.0.1:8765/v1/health`,
      python: `import requests
resp = requests.get("http://127.0.0.1:8765/v1/health", timeout=3)
print(resp.json())`,
    },
  },
  {
    id: 'models',
    method: 'GET',
    path: '/v1/models',
    category: 'core',
    auth: 'Bearer',
    permissions: ['Any approved client'],
    summary: 'List installed LLM bundles & context window',
    description:
      'Returns the installed/active LiteRT-LM (.litertlm) model managed by the provider — Gemma 4 (E2B/E4B Audio+Text, 12B, 26B-A4B, 31B) or compact Qwen (qwen3-0.6b, qwen3.5-0.8b) — along with its quantization, file size, readiness flag, and active context_window.',
    responseExample: `{
  "object": "list",
  "data": [
    {
      "id": "gemma-4-e2b",
      "object": "model",
      "owned_by": "universal-offline-ai",
      "name": "gemma-4-E2B-it",
      "format": "litertlm",
      "quantization": "e2b",
      "size_bytes": 2588100000,
      "ready": true,
      "context_window": 32768
    }
  ]
}`,
    snippets: {
      kotlinSdk: `val models = ai.models()
val active = models.firstOrNull { it.ready }
println("Active: \${active?.id} (\${active?.contextWindow} ctx)")`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/models")
    .header("Authorization", "Bearer $token")
    .build()`,
      curl: `curl -s -H "Authorization: Bearer $TOKEN" \\
  http://127.0.0.1:8765/v1/models`,
      python: `resp = requests.get(
    "http://127.0.0.1:8765/v1/models",
    headers={"Authorization": f"Bearer {TOKEN}"},
)
print(resp.json()["data"])`,
    },
  },
  {
    id: 'capabilities',
    method: 'GET',
    path: '/v1/capabilities',
    category: 'core',
    auth: 'Bearer',
    permissions: ['Any approved client'],
    summary: 'Inspect dynamic limits, 32K context & enabled tools',
    description:
      'Call on startup to inspect max_request_bytes (2 MiB), max_tokens_limit (32,768), context_window_tokens, default_max_tokens, enabled provider_tools, and active audio/external inference features.',
    responseExample: `{
  "features": ["chat", "streaming", "cancellation", "tool-calling"],
  "max_request_bytes": 2097152,
  "max_tokens_limit": 32768,
  "concurrent_generations": 1,
  "embeddings": false,
  "provider_tools": ["calculator", "device_info"],
  "context_window_tokens": 32768,
  "default_max_tokens": 2048
}`,
    snippets: {
      kotlinSdk: `val caps = ai.capabilities()
val budget = caps.contextWindowTokens
val tools = caps.providerTools // ["calculator", "device_info"]`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/capabilities")
    .header("Authorization", "Bearer $token")
    .build()`,
      curl: `curl -s -H "Authorization: Bearer $TOKEN" \\
  http://127.0.0.1:8765/v1/capabilities`,
    },
  },
  {
    id: 'chat-completions',
    method: 'POST',
    path: '/v1/chat/completions',
    category: 'core',
    auth: 'Bearer',
    permissions: ['chat', 'streaming (if stream=true)', 'toolCalling (if tools/use_provider_tools)'],
    summary: 'OpenAI-compatible chat, SSE streaming & tool calling',
    description:
      'Executes chat inference on the single shared LiteRT-LM (Gemma 4 / Qwen) instance via the priority scheduler. Supports non-streaming JSON, Server-Sent Events (SSE) token streaming, client-owned function schemas (tools), and provider-owned safe tools (use_provider_tools). Every 200 OK sets X-Request-Id.',
    headers: [
      'Authorization: Bearer uoai_<token>',
      'Content-Type: application/json',
      'Accept: text/event-stream (when stream=true)',
      'Response -> X-Request-Id: chatcmpl-<uuid>',
    ],
    params: [
      { name: 'model', type: 'string', required: false, defaultVal: '"auto"', description: 'Use "auto" (recommended), "default", family alias ("gemma-4", "qwen"), or exact active id (gemma-4-e2b..31b, qwen3-0.6b, qwen3.5-0.8b).' },
      { name: 'messages', type: 'array', required: true, description: 'List of {role, content, tool_call_id?, name?}. Roles: system | user | assistant | tool. Must include >=1 user or tool message.' },
      { name: 'temperature', type: 'float', required: false, defaultVal: '0.7', description: 'Sampling temperature in range 0.0 .. 2.0.' },
      { name: 'max_tokens', type: 'int', required: false, defaultVal: '2048', description: '1 .. 32768. Effective cap = min(max_tokens, client_cap, 32768).' },
      { name: 'top_p', type: 'float', required: false, defaultVal: '0.95', description: 'Nucleus sampling clamped to 0.05 .. 1.0.' },
      { name: 'top_k', type: 'int', required: false, defaultVal: '40', description: 'Top-k sampling clamped to 1 .. 128.' },
      { name: 'stream', type: 'boolean', required: false, defaultVal: 'false', description: 'true returns text/event-stream SSE chunks. Must be false when using tools.' },
      { name: 'tools', type: 'array', required: false, defaultVal: 'null', description: 'OpenAI-style client-owned function schemas (requires toolCalling permission, stream=false).' },
      { name: 'use_provider_tools', type: 'boolean', required: false, defaultVal: 'false', description: 'Auto-executes enabled built-in safe tools (calculator, device_info) on-device.' },
    ],
    requestExample: `{
  "model": "auto",
  "messages": [
    { "role": "system", "content": "Be concise and technical." },
    { "role": "user", "content": "Why run Gemma 4 through a shared Android provider?" }
  ],
  "temperature": 0.7,
  "max_tokens": 512,
  "stream": true
}`,
    responseExample: `{
  "id": "chatcmpl-d425bd9b-a9a2-44f1-9cb1-53fb58590ddb",
  "object": "chat.completion",
  "created": 1795105164,
  "model": "gemma-4-e2b",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Sharing one on-device model instance keeps every client APK at ~112 KB, eliminates duplicate gigabyte RAM allocations, and enforces OS-verified per-app permissions."
      },
      "finish_reason": "stop"
    }
  ]
}`,
    sseFrames: [
      'X-Request-Id: chatcmpl-8b26e9d9-1b6b-41e9-aa85-fc8bdb7b163f',
      'data: {"id":"chatcmpl-8b26e9d9","object":"chat.completion.chunk","created":1795105166,"model":"gemma-4-e2b","choices":[{"index":0,"delta":{"role":"assistant"}}]}',
      'data: {"id":"chatcmpl-8b26e9d9","object":"chat.completion.chunk","created":1795105166,"model":"gemma-4-e2b","choices":[{"index":0,"delta":{"content":"Sharing one on-device model instance "}}]}',
      'data: {"id":"chatcmpl-8b26e9d9","object":"chat.completion.chunk","created":1795105166,"model":"gemma-4-e2b","choices":[{"index":0,"delta":{"content":"keeps every client APK at ~112 KB, "}}]}',
      'data: {"id":"chatcmpl-8b26e9d9","object":"chat.completion.chunk","created":1795105166,"model":"gemma-4-e2b","choices":[{"index":0,"delta":{"content":"eliminates duplicate RAM copies, "}}]}',
      'data: {"id":"chatcmpl-8b26e9d9","object":"chat.completion.chunk","created":1795105166,"model":"gemma-4-e2b","choices":[{"index":0,"delta":{"content":"and enforces OS-verified permissions."}}]}',
      'data: {"id":"chatcmpl-8b26e9d9","object":"chat.completion.chunk","created":1795105166,"model":"gemma-4-e2b","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}',
      'data: [DONE]',
    ],
    snippets: {
      kotlinSdk: `// Multi-turn streaming with automatic history & rollback
val session = ai.startChat(systemPrompt = "Be concise and technical.")
session.sendStream("Why run Gemma 4 through a shared Android provider?")
    .collect { token -> appendToUi(token) }

// Or one-shot with provider-owned safe tools (calculator, device_info)
val calc = ai.generate(
    prompt = "What is (12.5 * 4) + 3?",
    useProviderTools = true,
)`,
      okhttp: `val http = OkHttpClient.Builder()
    .connectTimeout(3, TimeUnit.SECONDS)
    .readTimeout(300, TimeUnit.SECONDS)
    .build()

val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/chat/completions")
    .header("Authorization", "Bearer $token")
    .post("""{"model":"auto","messages":[{"role":"user","content":"Hi"}],"stream":false}"""
        .toRequestBody("application/json".toMediaType()))
    .build()

http.newCall(req).execute().use { resp ->
    val requestId = resp.header("X-Request-Id")
    val body = resp.body?.string().orEmpty()
    if (!resp.isSuccessful) error("HTTP \${resp.code}: $body")
}`,
      curl: `curl -s -N -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"auto","messages":[{"role":"user","content":"Hello!"}],"stream":true,"max_tokens":128}' \\
  http://127.0.0.1:8765/v1/chat/completions`,
      python: `import requests
r = requests.post(
    "http://127.0.0.1:8765/v1/chat/completions",
    headers={"Authorization": f"Bearer {TOKEN}"},
    json={
        "model": "auto",
        "messages": [{"role": "user", "content": "Explain on-device AI."}],
        "stream": False,
    },
    timeout=300,
)
print(r.json()["choices"][0]["message"]["content"])`,
    },
  },
  {
    id: 'cancel',
    method: 'POST',
    path: '/v1/cancel',
    category: 'core',
    auth: 'Bearer',
    permissions: ['Request owner'],
    summary: 'Cancel a queued or running LLM or audio request',
    description:
      'Client-isolated cancellation using the X-Request-Id returned when a chat or audio request started. Cancelling another app’s request ID or an unknown ID returns cancelled: false. In the Kotlin SDK, cancelling a Flow collector calls this automatically.',
    params: [
      { name: 'request_id', type: 'string', required: true, description: 'The chatcmpl-<uuid> or asr-<uuid> value from X-Request-Id.' },
    ],
    requestExample: `{
  "request_id": "chatcmpl-8b26e9d9-1b6b-41e9-aa85-fc8bdb7b163f"
}`,
    responseExample: `{
  "request_id": "chatcmpl-8b26e9d9-1b6b-41e9-aa85-fc8bdb7b163f",
  "cancelled": true
}`,
    snippets: {
      kotlinSdk: `// Automatic when cancelling stream coroutine:
streamJob?.cancel()

// Or explicit cancellation by X-Request-Id:
val cancelled = ai.cancel("chatcmpl-8b26e9d9-1b6b-41e9-aa85-fc8bdb7b163f")`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/cancel")
    .header("Authorization", "Bearer $token")
    .post("""{"request_id":"$requestId"}""".toRequestBody("application/json".toMediaType()))
    .build()`,
      curl: `curl -s -X POST http://127.0.0.1:8765/v1/cancel \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"request_id":"chatcmpl-8b26e9d9-1b6b-41e9-aa85-fc8bdb7b163f"}'`,
    },
  },
  {
    id: 'audio-transcriptions',
    method: 'POST',
    path: '/v1/audio/transcriptions',
    category: 'audio',
    auth: 'Bearer',
    permissions: ['speech_to_text'],
    summary: 'Transcribe or translate audio (Gemma 4, Whisper, Cactus, External)',
    description:
      'Accepts multipart/form-data (file part + form fields) OR raw audio binary body (audio/wav, audio/pcm, audio/mpeg, audio/mp4, audio/ogg, audio/flac, audio/webm) with query parameters. Max 25 MiB / 600 s. Automatically decodes to 16 kHz mono PCM/WAV and cleans temp files immediately.',
    headers: [
      'Authorization: Bearer uoai_<token>',
      'Content-Type: multipart/form-data OR audio/wav | audio/pcm | audio/mpeg',
      'Response -> X-Request-Id: asr-<uuid>',
    ],
    params: [
      { name: 'file', type: 'binary', required: true, description: 'Audio binary (multipart field "file" or raw request body). Max 25 MiB / 600s.' },
      { name: 'provider', type: 'string', required: false, defaultVal: '"auto"', description: '"gemma4" (recommended), "whisper", "cactus", or external provider id.' },
      { name: 'model', type: 'string', required: false, defaultVal: '"auto"', description: '"gemma-4", "gemma-4-e2b", "whisper-1", "akshar-v4", "shruti-hi", or external model.' },
      { name: 'language', type: 'string', required: false, defaultVal: '"auto"', description: '"auto", "en,hi" (Hinglish), or ISO-639-1 ("en", "hi", "mr", "ta", ...).' },
      { name: 'script', type: 'string', required: false, defaultVal: '"canonical"', description: 'Hinglish script output: "canonical" | "devanagari" | "roman" | "both".' },
      { name: 'response_format', type: 'string', required: false, defaultVal: '"json"', description: '"json", "verbose_json" (includes segments & elapsed_ms), or plain "text".' },
      { name: 'prompt', type: 'string', required: false, description: 'Optional domain vocabulary or context hint.' },
      { name: 'translate', type: 'boolean', required: false, defaultVal: 'false', description: 'true translates speech into English.' },
      { name: 'timestamps', type: 'boolean', required: false, defaultVal: 'true', description: 'Include segment start/end timestamps.' },
      { name: 'sample_rate / channels', type: 'int', required: false, defaultVal: '16000 / 1', description: 'Raw PCM only (signed 16-bit LE).' },
    ],
    responseExample: `{
  "id": "asr-9e7c3114-58d2-4d30-a1a7-01a2b3c4d5e6",
  "task": "transcribe",
  "model": "gemma-4-e2b",
  "language": "en,hi",
  "duration": 4.2,
  "text": "Bhai kal meeting hai, tum presentation bhej dena.",
  "segments": [
    {
      "id": 0,
      "start": 0.0,
      "end": 4.2,
      "text": "भाई कल meeting है, तुम presentation भेज देना।"
    }
  ],
  "elapsed_ms": 1420,
  "provider": "gemma4",
  "roman_hinglish": "Bhai kal meeting hai, tum presentation bhej dena.",
  "devanagari_hinglish": "भाई कल meeting है, तुम presentation भेज देना।"
}`,
    snippets: {
      kotlinSdk: `val result = ai.transcribe(
    audioFile = recordedWavFile,
    provider = "gemma4",
    model = "gemma-4",
    language = "en,hi",
    script = "roman", // "canonical" | "devanagari" | "roman" | "both"
)
println("Roman: \${result.romanHinglish}")
println("Devanagari: \${result.devanagariHinglish}")`,
      okhttp: `val body = recordedWavFile.asRequestBody("audio/wav".toMediaType())
val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/transcriptions?provider=gemma4&language=en,hi&script=roman")
    .header("Authorization", "Bearer $token")
    .post(body)
    .build()`,
      curl: `curl -s -X POST http://127.0.0.1:8765/v1/audio/transcriptions \\
  -H "Authorization: Bearer $TOKEN" \\
  -F "provider=gemma4" \\
  -F "model=gemma-4" \\
  -F "language=en,hi" \\
  -F "script=roman" \\
  -F "response_format=verbose_json" \\
  -F "file=@sample.wav;type=audio/wav"`,
      python: `import requests
with open("meeting.wav", "rb") as f:
    resp = requests.post(
        "http://127.0.0.1:8765/v1/audio/transcriptions",
        headers={"Authorization": f"Bearer {TOKEN}"},
        files={"file": ("meeting.wav", f, "audio/wav")},
        data={"provider": "gemma4", "model": "gemma-4", "language": "en,hi", "script": "roman"},
        timeout=180,
    )
print(resp.json()["roman_hinglish"])`,
    },
  },
  {
    id: 'audio-stream',
    method: 'POST',
    path: '/v1/audio/stream',
    category: 'audio',
    auth: 'Bearer',
    permissions: ['speech_to_text', 'streaming'],
    summary: 'SSE streaming audio transcription',
    description:
      'Accepts the exact same multipart or raw audio inputs as /v1/audio/transcriptions and streams audio.transcription.start, audio.transcription.segment, and audio.transcription.done events over text/event-stream.',
    responseExample: `data: {"id":"asr-123","object":"audio.transcription.start","model":"gemma-4-e2b","language":"en,hi","provider":"gemma4"}

data: {"id":"asr-123","object":"audio.transcription.segment","index":0,"start":0.0,"end":4.2,"text":"Bhai kal meeting hai.","language":"en,hi","is_final":true,"provider":"gemma4"}

data: {"id":"asr-123","object":"audio.transcription.done","model":"gemma-4-e2b","language":"en,hi","duration":4.2,"text":"Bhai kal meeting hai.","finish_reason":"stop","provider":"gemma4"}

data: [DONE]`,
    sseFrames: [
      'X-Request-Id: asr-4f82c0a1-7e31-42b0-9c12-61a8b7d20f9e',
      'data: {"id":"asr-4f82c0a1","object":"audio.transcription.start","model":"gemma-4-e2b","language":"en,hi","provider":"gemma4"}',
      'data: {"id":"asr-4f82c0a1","object":"audio.transcription.segment","index":0,"start":0.0,"end":2.1,"text":"Bhai kal meeting hai,","language":"en,hi","is_final":false,"provider":"gemma4"}',
      'data: {"id":"asr-4f82c0a1","object":"audio.transcription.segment","index":1,"start":2.1,"end":4.2,"text":" tum presentation bhej dena.","language":"en,hi","is_final":true,"provider":"gemma4"}',
      'data: {"id":"asr-4f82c0a1","object":"audio.transcription.done","model":"gemma-4-e2b","language":"en,hi","duration":4.2,"text":"Bhai kal meeting hai, tum presentation bhej dena.","finish_reason":"stop","provider":"gemma4"}',
      'data: [DONE]',
    ],
    snippets: {
      kotlinSdk: `ai.transcribeStream(
    audioFile = recordedWavFile,
    provider = "gemma4",
    language = "en,hi",
).collect { event ->
    when (event) {
        is TranscriptionStreamEvent.Started -> Unit
        is TranscriptionStreamEvent.Segment -> appendToUi(event.segment.text)
        is TranscriptionStreamEvent.Completed -> finishUi(event.text)
    }
}`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/stream?provider=gemma4&language=en,hi")
    .header("Authorization", "Bearer $token")
    .header("Accept", "text/event-stream")
    .post(recordedWavFile.asRequestBody("audio/wav".toMediaType()))
    .build()`,
      curl: `curl -s -N -X POST "http://127.0.0.1:8765/v1/audio/stream?provider=gemma4&language=en,hi" \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: audio/wav" \\
  --data-binary @sample.wav`,
    },
  },
  {
    id: 'audio-status',
    method: 'GET',
    path: '/v1/audio/status',
    category: 'audio',
    auth: 'Bearer',
    permissions: ['Any approved client'],
    summary: 'Live ASR engine state, Gemma 4 audio readiness & queue depth',
    description:
      'Reports gemma4_audio_ready, preferred_provider, external_providers_count, active Whisper/Cactus model state, queue depth, and hard upload limits (25 MiB / 600 s).',
    responseExample: `{
  "gemma4_audio_ready": true,
  "preferred_provider": "gemma4",
  "external_providers_count": 1,
  "active_whisper_state": "READY",
  "queue_depth": 0,
  "max_upload_bytes": 26214400,
  "max_audio_duration_sec": 600
}`,
    snippets: {
      kotlinSdk: `val providers = ai.audioProviders()
val gemma4Ready = providers.firstOrNull { it.id == "gemma4" }?.ready == true`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/status")
    .header("Authorization", "Bearer $token")
    .build()`,
      curl: `curl -s -H "Authorization: Bearer $TOKEN" \\
  http://127.0.0.1:8765/v1/audio/status`,
    },
  },
  {
    id: 'audio-models',
    method: 'GET',
    path: '/v1/audio/models',
    category: 'audio',
    auth: 'Bearer',
    permissions: ['Any approved client'],
    summary: 'List Gemma 4, Whisper, Cactus & external audio models',
    description:
      'Lists all Whisper profiles (tiny/base/small Q5_1), active local Gemma 4 direct audio model, Hinglish Cactus models (akshar-v4, akshar-lite-v4, shruti-hi), and models advertised by enabled external providers — each tagged with provider and engine_type.',
    responseExample: `{
  "object": "list",
  "data": [
    { "id": "gemma-4-e2b", "provider": "gemma4", "engine_type": "local_multimodal_llm", "ready": true },
    { "id": "whisper-base-q5", "provider": "whisper", "engine_type": "local_asr", "ready": true },
    { "id": "akshar-v4", "provider": "cactus", "engine_type": "local_asr", "ready": false }
  ]
}`,
    snippets: {
      kotlinSdk: `// Inspect available providers & advertised models
val providers = ai.audioProviders()
providers.forEach { println("\${it.id}: \${it.models}") }`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/models")
    .header("Authorization", "Bearer $token")
    .build()`,
      curl: `curl -s -H "Authorization: Bearer $TOKEN" \\
  http://127.0.0.1:8765/v1/audio/models`,
    },
  },
  {
    id: 'audio-models-load',
    method: 'POST',
    path: '/v1/audio/models/load',
    category: 'audio',
    auth: 'Bearer',
    permissions: ['asr_model_control'],
    summary: 'Preload a local Whisper or Cactus ASR model into RAM',
    description:
      'Preloads a dedicated local ASR model profile ("fast", "balanced", "accurate", "akshar-v4", "akshar-lite-v4", "shruti-hi") into RAM. Use POST /v1/audio/models/unload with {"force": false} to release RAM.',
    params: [
      { name: 'model', type: 'string', required: true, description: '"fast" | "balanced" | "accurate" | "akshar-v4" | "akshar-lite-v4" | "shruti-hi"' },
    ],
    requestExample: `{ "model": "balanced" }`,
    responseExample: `{ "model": "whisper-base-q5", "loaded": true }`,
    snippets: {
      kotlinSdk: `// Load via direct HTTP or provider control API
// POST /v1/audio/models/load with {"model": "balanced"}
// POST /v1/audio/models/unload with {"force": false}`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/models/load")
    .header("Authorization", "Bearer $token")
    .post("""{"model":"balanced"}""".toRequestBody("application/json".toMediaType()))
    .build()`,
      curl: `curl -s -X POST http://127.0.0.1:8765/v1/audio/models/load \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"balanced"}'`,
    },
  },
  {
    id: 'audio-providers-list',
    method: 'GET',
    path: '/v1/audio/providers',
    category: 'providers',
    auth: 'Bearer',
    permissions: ['Any approved client'],
    summary: 'List local & configured external audio providers',
    description:
      'Lists built-in local providers (gemma4, whisper, cactus) plus any configured external inference providers. Upstream API keys are never echoed; only has_api_key: true/false is returned.',
    responseExample: `{
  "object": "list",
  "preferred_provider": "gemma4",
  "data": [
    {
      "id": "gemma4",
      "name": "Gemma 4 Direct Multimodal (On-Device)",
      "kind": "local_multimodal_llm",
      "builtin": true,
      "enabled": true,
      "ready": true,
      "recommended": true,
      "default_model": "gemma-4-e2b",
      "models": ["gemma-4-e2b", "gemma-4", "gemma-4-audio"],
      "supports_streaming": true
    },
    {
      "id": "remote-gemma4",
      "name": "Self-Hosted Gemma 4 Server",
      "kind": "openai_compatible_chat_audio",
      "builtin": false,
      "enabled": true,
      "ready": true,
      "base_url": "https://inference.example.com/v1",
      "default_model": "gemma-4-e4b",
      "has_api_key": true
    }
  ]
}`,
    snippets: {
      kotlinSdk: `val providers = ai.audioProviders()
providers.forEach { p ->
    println("\${p.id} (builtin=\${p.builtin}, ready=\${p.ready})")
}`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/providers")
    .header("Authorization", "Bearer $token")
    .build()`,
      curl: `curl -s -H "Authorization: Bearer $TOKEN" \\
  http://127.0.0.1:8765/v1/audio/providers`,
    },
  },
  {
    id: 'audio-providers-upsert',
    method: 'POST',
    path: '/v1/audio/providers',
    category: 'providers',
    auth: 'Bearer',
    permissions: ['asr_model_control'],
    summary: 'Register or update an external inference provider',
    description:
      'Registers or updates a pluggable external audio inference provider without disturbing local models. Upstream api_key is encrypted with AES-256-GCM in Android Keystore (SecretVault) and never echoed back. Omit api_key when updating to keep the stored secret.',
    params: [
      { name: 'id', type: 'string', required: true, description: 'Unique slug (built-in IDs gemma4, whisper, cactus are reserved -> 400).' },
      { name: 'display_name', type: 'string', required: true, description: 'Human-readable label shown in Provider UI.' },
      { name: 'type', type: 'string', required: true, description: '"openai_compatible_chat_audio" | "openai_compatible_audio" | "gemini_multimodal".' },
      { name: 'base_url', type: 'string', required: true, description: 'Upstream HTTPS API base URL.' },
      { name: 'default_model', type: 'string', required: true, description: 'Default upstream model ID (e.g. gemma-4-e4b, gemini-2.5-flash, whisper-1).' },
      { name: 'api_key', type: 'string', required: false, description: 'Stored encrypted in SecretVault. Omit on updates to keep existing secret.' },
      { name: 'timeout_ms', type: 'int', required: false, defaultVal: '180000', description: 'Per-provider timeout up to 300,000 ms.' },
    ],
    requestExample: `{
  "id": "remote-gemma4",
  "display_name": "Self-Hosted Gemma 4 Server",
  "type": "openai_compatible_chat_audio",
  "base_url": "https://inference.example.com/v1",
  "default_model": "gemma-4-e4b",
  "supported_models": ["gemma-4-e4b", "gemma-4-e2b"],
  "api_key": "sk-your-upstream-key",
  "enabled": true,
  "timeout_ms": 120000
}`,
    responseExample: `{
  "id": "remote-gemma4",
  "name": "Self-Hosted Gemma 4 Server",
  "kind": "openai_compatible_chat_audio",
  "builtin": false,
  "enabled": true,
  "ready": true,
  "base_url": "https://inference.example.com/v1",
  "default_model": "gemma-4-e4b",
  "models": ["gemma-4-e4b", "gemma-4-e2b"],
  "has_api_key": true
}`,
    snippets: {
      kotlinSdk: `ai.registerExternalAudioProvider(
    ExternalAudioProviderRegistration(
        id = "remote-gemma4",
        displayName = "Team Gemma 4 Server",
        type = "openai_compatible_chat_audio",
        baseUrl = "https://inference.example.com/v1",
        defaultModel = "gemma-4-e4b",
        apiKey = "sk-...",
    ),
)`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/providers")
    .header("Authorization", "Bearer $token")
    .post(jsonBody.toRequestBody("application/json".toMediaType()))
    .build()`,
      curl: `curl -s -X POST http://127.0.0.1:8765/v1/audio/providers \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"id":"gemini-cloud","display_name":"Gemini Multimodal","type":"gemini_multimodal","base_url":"https://generativelanguage.googleapis.com/v1beta","default_model":"gemini-2.5-flash","api_key":"YOUR_KEY"}'`,
    },
  },
  {
    id: 'audio-providers-delete',
    method: 'DELETE',
    path: '/v1/audio/providers/{id}',
    category: 'providers',
    auth: 'Bearer',
    permissions: ['asr_model_control'],
    summary: 'Delete an external provider & wipe Keystore secret',
    description:
      'Removes a configured external inference provider and securely wipes its Keystore API key. Attempting to delete built-in IDs (gemma4, whisper, cactus) returns HTTP 400 reserved_provider.',
    responseExample: `{
  "id": "remote-gemma4",
  "deleted": true
}`,
    snippets: {
      kotlinSdk: `// DELETE /v1/audio/providers/remote-gemma4 (requires asr_model_control)`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/providers/remote-gemma4")
    .header("Authorization", "Bearer $token")
    .delete()
    .build()`,
      curl: `curl -s -X DELETE -H "Authorization: Bearer $TOKEN" \\
  http://127.0.0.1:8765/v1/audio/providers/remote-gemma4`,
    },
  },
  {
    id: 'tts-speech',
    method: 'POST',
    path: '/v1/audio/speech',
    category: 'tts',
    auth: 'Bearer',
    permissions: ['text_to_speech', 'streaming (if stream=true)'],
    summary: 'Synthesize offline neural speech (Piper, Kokoro, PocketTTS)',
    description:
      'Synthesizes speech completely offline via sherpa-onnx (Piper Hindi/English/Malayalam VITS, Kokoro Multilingual v1.0, PocketTTS zero-shot voice cloning). Supports wav, pcm, and f32le formats with optional streaming and telemetry headers.',
    headers: [
      'Authorization: Bearer uoai_<token>',
      'Response -> X-UOAI-TTS-Model, X-UOAI-TTS-Precision, X-UOAI-TTS-Sample-Rate',
      'Response -> X-UOAI-TTS-TTFA-Ms, X-UOAI-TTS-Total-Ms, X-UOAI-TTS-Peak-RSS-Mb',
    ],
    params: [
      { name: 'model', type: 'string', required: true, description: 'Installed TTS model ID (e.g. "piper-hi-pratham-int8", Kokoro, or PocketTTS).' },
      { name: 'input', type: 'string', required: true, description: 'Text to synthesize into speech.' },
      { name: 'language', type: 'string', required: false, description: 'Target language code (e.g. "hi", "en", "ml").' },
      { name: 'voice', type: 'string', required: false, description: 'Speaker voice identifier (e.g. "Pratham").' },
      { name: 'speed', type: 'float', required: false, defaultVal: '1.0', description: 'Speech playback rate multiplier.' },
      { name: 'response_format', type: 'string', required: false, defaultVal: '"wav"', description: '"wav" | "pcm" | "f32le".' },
      { name: 'sample_rate', type: 'int', required: false, defaultVal: '22050', description: 'Output audio sample rate in Hz.' },
      { name: 'stream', type: 'boolean', required: false, defaultVal: 'false', description: 'Requires streaming permission when true.' },
    ],
    requestExample: `{
  "model": "piper-hi-pratham-int8",
  "input": "नमस्ते, ऑफलाइन टेक्स्ट टू स्पीच तैयार है।",
  "language": "hi",
  "voice": "Pratham",
  "speed": 1.0,
  "response_format": "wav",
  "sample_rate": 22050,
  "stream": false
}`,
    responseExample: `HTTP/1.1 200 OK
Content-Type: audio/wav
X-UOAI-TTS-Model: piper-hi-pratham-int8
X-UOAI-TTS-Precision: int8
X-UOAI-TTS-Sample-Rate: 22050
X-UOAI-TTS-TTFA-Ms: 92
X-UOAI-TTS-Total-Ms: 318
X-UOAI-TTS-Peak-RSS-Mb: 148

<binary WAV audio stream>`,
    snippets: {
      kotlinSdk: `// Call POST /v1/audio/speech with Bearer token
// Play returned audio/wav or raw PCM via Android AudioTrack / MediaPlayer`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/speech")
    .header("Authorization", "Bearer $token")
    .post("""{"model":"piper-hi-pratham-int8","input":"Hello offline TTS","language":"en","response_format":"wav"}"""
        .toRequestBody("application/json".toMediaType()))
    .build()
http.newCall(req).execute().use { resp ->
    val ttfaMs = resp.header("X-UOAI-TTS-TTFA-Ms")
    val wavBytes = resp.body?.bytes()
}`,
      curl: `curl -s -X POST http://127.0.0.1:8765/v1/audio/speech \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -D - -o speech.wav \\
  -d '{"model":"piper-hi-pratham-int8","input":"नमस्ते, ऑफलाइन टेक्स्ट टू स्पीच तैयार है।","language":"hi","voice":"Pratham","speed":1.0,"response_format":"wav","sample_rate":22050,"stream":false}'`,
    },
  },
  {
    id: 'tts-models',
    method: 'GET',
    path: '/v1/audio/tts/models',
    category: 'tts',
    auth: 'Bearer',
    permissions: ['text_to_speech'],
    summary: 'Inspect device RAM snapshot & available INT8/FP16/FP32 TTS models',
    description:
      'Returns hardware memory snapshot, installed and downloadable TTS models across 7 curated voice families (Piper Hindi/English/Malayalam, Kokoro Multilingual v1.0, PocketTTS), voices, languages, and compatibility.',
    responseExample: `{
  "hardware": { "available_ram_mb": 3420, "recommended_precision": "int8" },
  "models": [
    {
      "id": "piper-hi-pratham-int8",
      "family": "piper",
      "precision": "int8",
      "languages": ["hi"],
      "voices": ["Pratham"],
      "installed": true,
      "compatible": true
    }
  ]
}`,
    snippets: {
      kotlinSdk: `// Query installed & compatible TTS voices before synthesizing
// GET /v1/audio/tts/models (requires text_to_speech permission)`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/tts/models")
    .header("Authorization", "Bearer $token")
    .build()`,
      curl: `curl -s -H "Authorization: Bearer $TOKEN" \\
  http://127.0.0.1:8765/v1/audio/tts/models`,
    },
  },
  {
    id: 'tts-recommend',
    method: 'GET',
    path: '/v1/audio/tts/recommend',
    category: 'tts',
    auth: 'Bearer',
    permissions: ['text_to_speech'],
    summary: 'Runtime RAM/VRAM compatibility table & safest TTS quantization',
    description:
      'Pass ?family=<id> to inspect the device RAM/VRAM compatibility matrix across INT8, FP16, and FP32 variants and pick the safest quantization before loading a TTS model.',
    params: [
      { name: 'family', type: 'string', required: false, description: 'Voice family identifier (e.g. "piper", "kokoro", "pockettts").' },
    ],
    responseExample: `{
  "family": "piper",
  "available_ram_mb": 3420,
  "recommended_quantization": "int8",
  "variants": [
    { "precision": "int8", "estimated_ram_mb": 148, "compatible": true },
    { "precision": "fp32", "estimated_ram_mb": 320, "compatible": true }
  ]
}`,
    snippets: {
      kotlinSdk: `// Check safest quantization for the current device RAM budget
// GET /v1/audio/tts/recommend?family=piper`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/tts/recommend?family=piper")
    .header("Authorization", "Bearer $token")
    .build()`,
      curl: `curl -s -H "Authorization: Bearer $TOKEN" \\
  "http://127.0.0.1:8765/v1/audio/tts/recommend?family=piper"`,
    },
  },
  {
    id: 'tts-models-load',
    method: 'POST',
    path: '/v1/audio/tts/models/load',
    category: 'tts',
    auth: 'Bearer',
    permissions: ['tts_model_control'],
    summary: 'Preload an installed TTS model with memory-guard check',
    description:
      'Preloads an installed sherpa-onnx TTS model into RAM. Blocked automatically if available device RAM is insufficient unless override_memory_guard is explicitly set to true. Call POST /v1/audio/tts/models/unload to release RAM.',
    params: [
      { name: 'model', type: 'string', required: true, description: 'Installed TTS model ID (e.g. "piper-hi-pratham-int8").' },
      { name: 'override_memory_guard', type: 'boolean', required: false, defaultVal: 'false', description: 'Set true to bypass low-RAM protection.' },
    ],
    requestExample: `{
  "model": "piper-hi-pratham-int8",
  "override_memory_guard": false
}`,
    responseExample: `{
  "model": "piper-hi-pratham-int8",
  "loaded": true
}`,
    snippets: {
      kotlinSdk: `// POST /v1/audio/tts/models/load (requires tts_model_control)
// POST /v1/audio/tts/models/unload to release active TTS runtime`,
      okhttp: `val req = Request.Builder()
    .url("http://127.0.0.1:8765/v1/audio/tts/models/load")
    .header("Authorization", "Bearer $token")
    .post("""{"model":"piper-hi-pratham-int8","override_memory_guard":false}"""
        .toRequestBody("application/json".toMediaType()))
    .build()`,
      curl: `curl -s -X POST http://127.0.0.1:8765/v1/audio/tts/models/load \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"piper-hi-pratham-int8","override_memory_guard":false}'`,
    },
  },
];

export interface SdkSymbol {
  symbol: string;
  category: 'Setup & Lifecycle' | 'Chat & Tools' | 'Audio & STT';
  signature: string;
  purpose: string;
}

export const SDK_SYMBOLS: SdkSymbol[] = [
  {
    symbol: 'UniversalAIClient',
    category: 'Setup & Lifecycle',
    signature: 'UniversalAIClient(context, config = ClientConfig(model = "auto"))',
    purpose: 'Main entry point. Manages Android Keystore-encrypted TokenStore and loopback HTTP/SSE.',
  },
  {
    symbol: 'checkConnection()',
    category: 'Setup & Lifecycle',
    signature: 'suspend fun checkConnection(): ConnectionState',
    purpose: 'One-call preflight returning ProviderNotInstalled, NeedsRegistration, ProviderNotRunning, ModelNotReady, Connected, or Error. Auto-clears revoked tokens.',
  },
  {
    symbol: 'registrationIntent()',
    category: 'Setup & Lifecycle',
    signature: 'fun registrationIntent(): Intent',
    purpose: 'Builds Intent("com.uoai.provider.action.REGISTER") for startActivityForResult. Never add FLAG_ACTIVITY_NEW_TASK.',
  },
  {
    symbol: 'handleRegistrationResult()',
    category: 'Setup & Lifecycle',
    signature: 'fun handleRegistrationResult(code: Int, data: Intent?): RegistrationResult',
    purpose: 'Encrypts issued token in Android Keystore and returns RegistrationResult.Approved or .Denied(code, message).',
  },
  {
    symbol: 'openProviderIntent()',
    category: 'Setup & Lifecycle',
    signature: 'fun openProviderIntent(): Intent?',
    purpose: 'Returns launch Intent (FLAG_ACTIVITY_NEW_TASK) for one-tap recovery when ProviderService is stopped or model not loaded.',
  },
  {
    symbol: 'clearCredentials()',
    category: 'Setup & Lifecycle',
    signature: 'fun clearCredentials()',
    purpose: 'Wipes cached token from Keystore-backed SharedPreferences (call on NotRegisteredException).',
  },
  {
    symbol: 'startChat()',
    category: 'Chat & Tools',
    signature: 'fun startChat(systemPrompt: String?, maxHistoryMessages: Int): ChatSession',
    purpose: 'Stateful multi-turn chat session with send(), sendStream(), restoreHistory(), clear(), and rollback on errors/cancel.',
  },
  {
    symbol: 'generate() / chat()',
    category: 'Chat & Tools',
    signature: 'suspend fun generate(prompt, tools, useProviderTools, ...): GenerationResult',
    purpose: 'One-shot or multi-turn non-streaming completions supporting client-owned tools and provider-owned safe tools.',
  },
  {
    symbol: 'generateStream() / chatStream()',
    category: 'Chat & Tools',
    signature: 'fun generateStream(prompt, ...): Flow<String>',
    purpose: 'Cold SSE token Flow; cancelling the coroutine collector automatically disconnects and calls POST /v1/cancel.',
  },
  {
    symbol: 'connect() / health() / models() / capabilities()',
    category: 'Chat & Tools',
    signature: 'suspend fun capabilities(): Capabilities',
    purpose: 'Low-level health check, installed models list, and dynamic 32K context / token limit discovery.',
  },
  {
    symbol: 'cancel()',
    category: 'Chat & Tools',
    signature: 'suspend fun cancel(requestId: String): Boolean',
    purpose: 'Explicitly cancels an in-flight LLM or audio request owned by your client via X-Request-Id.',
  },
  {
    symbol: 'transcribe() / transcribeStream()',
    category: 'Audio & STT',
    signature: 'suspend fun transcribe(audioFile, provider, model, language, script)',
    purpose: 'Transcribe audio via direct Gemma 4 multimodal, Whisper, Cactus Hinglish, or external providers (JSON or SSE Flow).',
  },
  {
    symbol: 'audioProviders() / registerExternalAudioProvider()',
    category: 'Audio & STT',
    signature: 'suspend fun audioProviders(): List<AudioProvider>',
    purpose: 'Inspect ready local/external audio engines or register an external OpenAI/Gemini upstream provider.',
  },
];

export interface AudioProviderInfo {
  id: string;
  name: string;
  badge: string;
  kind: 'Local Offline' | 'External Pluggable';
  models: string[];
  strengths: string;
  notes: string;
}

export const AUDIO_PROVIDERS: AudioProviderInfo[] = [
  {
    id: 'gemma4',
    name: 'Gemma 4 Direct Multimodal',
    badge: 'Recommended',
    kind: 'Local Offline',
    models: ['gemma-4', 'gemma-4-e2b', 'gemma-4-e4b', 'gemma-4-audio', 'llm-direct'],
    strengths: 'Best Hinglish, regional dialect, punctuation & multilingual fidelity via native Conformer audio encoder (LiteRT-LM).',
    notes: 'Auto-chunks audio > 15 s. Shares the loaded Gemma 4 E2B/E4B bundle — zero extra ASR RAM needed.',
  },
  {
    id: 'whisper',
    name: 'Whisper (whisper.cpp v1.9.6)',
    badge: '99 Languages',
    kind: 'Local Offline',
    models: ['whisper-1', 'whisper-tiny-q5 (fast)', 'whisper-base-q5 (balanced)', 'whisper-small-q5 (accurate)'],
    strengths: 'OpenAI-compatible alias (whisper-1), segment timestamps, and translate=true to English.',
    notes: 'Backward-compatible default when Whisper is already loaded or installed with auto-load enabled.',
  },
  {
    id: 'cactus',
    name: 'Cactus Hinglish ASR',
    badge: 'Ultra-Light ~25 MB',
    kind: 'Local Offline',
    models: ['akshar-v4', 'akshar-lite-v4', 'shruti-hi'],
    strengths: 'Specialized 4-bit/2-bit Hindi & Hinglish Whistle models built for low-RAM devices.',
    notes: '~20–30 MB disk footprint and ~64–80 MB RAM usage.',
  },
  {
    id: 'external',
    name: 'External Inference Providers',
    badge: 'Pluggable Cloud / LAN',
    kind: 'External Pluggable',
    models: ['openai_compatible_chat_audio', 'openai_compatible_audio', 'gemini_multimodal'],
    strengths: 'Route to self-hosted Gemma 4 (vLLM / llama.cpp), LiteLLM, Groq/OpenAI Whisper, or Gemini 2.5 Flash.',
    notes: 'Upstream API keys encrypted with AES-256-GCM in Android Keystore (SecretVault) and never echoed.',
  },
];

export const HINGLISH_SCRIPT_MODES = [
  {
    mode: 'canonical',
    label: 'Canonical (Default)',
    description: 'Unmodified verbatim model output.',
    text: 'भाई कल meeting है, तुम presentation भेज देना।',
  },
  {
    mode: 'devanagari',
    label: 'Devanagari Hinglish',
    description: 'Devanagari Hindi with English technical/borrowed words preserved.',
    text: 'भाई कल meeting है, तुम presentation भेज देना।',
  },
  {
    mode: 'roman',
    label: 'Roman Hinglish',
    description: 'Natural Latin-script Hinglish ideal for chat & search indexing.',
    text: 'Bhai kal meeting hai, tum presentation bhej dena.',
  },
  {
    mode: 'both',
    label: 'Both Scripts',
    description: 'Devanagari line followed by Roman Hinglish line.',
    text: 'भाई कल meeting है, तुम presentation भेज देना।\nBhai kal meeting hai, tum presentation bhej dena.',
  },
];

export const AUDIO_FORMATS = [
  { format: 'WAV', ext: '.wav', mime: 'audio/wav, audio/x-wav', decoder: 'PCM 8/16/24/32-bit int & float32 -> 16 kHz mono' },
  { format: 'Raw PCM', ext: '.pcm, .raw', mime: 'audio/pcm, audio/L16', decoder: 'Signed 16-bit LE (sample_rate=16000, channels=1)' },
  { format: 'MP3', ext: '.mp3', mime: 'audio/mpeg', decoder: 'Android MediaCodec -> 16 kHz mono' },
  { format: 'MP4 / M4A / AAC', ext: '.m4a, .mp4, .aac', mime: 'audio/mp4, audio/m4a, audio/aac', decoder: 'Android MediaCodec -> 16 kHz mono' },
  { format: 'OGG / Opus', ext: '.ogg, .opus', mime: 'audio/ogg, audio/opus', decoder: 'Android MediaCodec -> 16 kHz mono' },
  { format: 'FLAC', ext: '.flac', mime: 'audio/flac', decoder: 'Android MediaCodec -> 16 kHz mono' },
  { format: 'WebM / AMR', ext: '.webm, .amr', mime: 'audio/webm, audio/amr', decoder: 'Android MediaCodec -> 16 kHz mono' },
];

export const TTS_FAMILIES = [
  {
    name: 'Piper Hindi (Pratham · Priyamvada · Rohan)',
    languages: 'Hindi (hi) · 3 curated voices',
    quantization: 'INT8 / FP16 / FP32',
    highlight: 'Ultra-fast local VITS synthesis via piper-phonemize v1.6.1 (~92 ms TTFA on piper-hi-pratham-int8).',
  },
  {
    name: 'Kokoro Multilingual v1.0',
    languages: 'English + Hindi (EN+HI)',
    quantization: 'INT8 / FP16 / FP32',
    highlight: 'High-naturalness bilingual voices with runtime hardware RAM/VRAM compatibility scoring.',
  },
  {
    name: 'Piper English US (Lessac) & Malayalam (Meera)',
    languages: 'English US (en) · Malayalam (ml)',
    quantization: 'INT8 / FP16 / FP32',
    highlight: 'Trimmed espeak-ng-data (en_dict, hi_dict, ml_dict) keeps AAB size compact while preserving phonemization fidelity.',
  },
  {
    name: 'PocketTTS',
    languages: 'Zero-shot voice cloning',
    quantization: 'Hardware-guarded',
    highlight: 'On-device voice cloning guarded by available RAM checks (override_memory_guard option) with streaming AudioTrack playback.',
  },
];

export interface ArchitectureModule {
  name: string;
  layer: 'Provider Host' | 'Core & Runtime' | 'Client Distribution';
  responsibilities: string;
  dependencies: string[];
  rule?: string;
}

export const ARCHITECTURE_MODULES: ArchitectureModule[] = [
  {
    name: ':provider-app',
    layer: 'Provider Host',
    responsibilities:
      'ChatGPT-style chat-first Jetpack Compose app (Compose BOM 2025.04.01, Hilt 2.58): unified drawer (New Chat, Search & History, Models [LLM/ASR/TTS + Voice Lab], Overview, Clients, Plugins), zero-WebView native LaTeX/Canvas charts/Mermaid/Markdown renderers, multimodal attachments, real-time mic transcription, inline TTS playback, RegisterClientActivity, and persistent ProviderService (START_STICKY, stopWithTask=false).',
    dependencies: [':core', ':inference', ':asr', ':tts', ':provider-api', ':client-management', ':plugins'],
  },
  {
    name: ':provider-api',
    layer: 'Provider Host',
    responsibilities:
      'Embedded Ktor CIO (3.1.2) loopback-only server bound strictly to 127.0.0.1:8765 exposing Core LLM, ASR/External Audio, and TTS HTTP + SSE routes with Bearer auth, per-client permissions, 2 MiB LLM / 25 MiB ASR limits, and 300 s timeout.',
    dependencies: [':core', ':inference', ':asr', ':tts', ':client-management', ':plugins', 'Ktor CIO 3.1.2'],
    rule: 'Strictly loopback-bound (127.0.0.1:8765); never reachable over Wi-Fi or cellular.',
  },
  {
    name: ':inference',
    layer: 'Core & Runtime',
    responsibilities:
      'LiteRT-LM 0.19.1 exclusively (.litertlm — legacy MediaPipe/.task/Gemma 3 removed): Gemma 4 (E2B/E4B Audio+Text, 12B, 26B-A4B, 31B) & Qwen (qwen3-0.6b, qwen3.5-0.8b), AUTO/CPU/GPU/NPU backends, 512–32,768 context, ResumableFileDownloader (HTTP Range + SHA-256), InferenceScheduler (16 global / 4 per client), and ToolCallOrchestrator.',
    dependencies: [':core', 'LiteRT-LM 0.19.1'],
    rule: 'Zero dependency on Jetpack Compose, Ktor, or Room.',
  },
  {
    name: ':asr',
    layer: 'Core & Runtime',
    responsibilities:
      'Multi-engine STT stack: Direct Gemma 4 Multimodal Conformer (preferred), whisper.cpp JNI (libwhisper_jni.so arm64-v8a FP16+SDOT, 99 langs), Cactus 4.0 Hinglish (akshar-v4, shruti-hi), LiveAudioChunker + OrderedChunkProcessor real-time mic streaming, unified MediaCodec decoder, and Keystore-encrypted External Audio Providers.',
    dependencies: [':core', ':inference', 'whisper.cpp JNI', 'Cactus 4.0'],
  },
  {
    name: ':tts',
    layer: 'Core & Runtime',
    responsibilities:
      'Offline neural TTS powered by sherpa-onnx v2.0.3 + piper-phonemize v1.6.1 (local Maven), trimmed espeak-ng-data (en/hi/ml), 7 curated voice families (Piper Hindi/EN/ML, Kokoro v1.0, PocketTTS), INT8/FP16/FP32 RAM/VRAM compatibility guard, mono MP3 voice previews, and streaming AudioTrack playback.',
    dependencies: [':core', 'sherpa-onnx v2.0.3', 'piper-phonemize v1.6.1'],
  },
  {
    name: ':client-management',
    layer: 'Core & Runtime',
    responsibilities:
      'PackageManager single-signer SHA-256 certificate verification + OS callingPackage inspection during RegisterClientActivity, uoai_<token> generation, SHA-256 token hashing, per-client permissions & token-cap enforcement, and instant revocation.',
    dependencies: [':core'],
  },
  {
    name: ':plugins',
    layer: 'Core & Runtime',
    responsibilities:
      'Deterministic, offline-only compiled SafeToolHandler implementations (calculator, device_info) exposed when use_provider_tools: true. No arbitrary plugin code execution.',
    dependencies: [':core'],
  },
  {
    name: ':core',
    layer: 'Core & Runtime',
    responsibilities:
      'Room v2 AppDatabase (MIGRATION_1_2, 10 entities), hardware/RAM profiler, Android Keystore SecretVault (AES-256-GCM), shared domain models, and structured API error envelopes.',
    dependencies: ['AndroidX Room v2', 'Kotlin Coroutines', 'Serialization'],
    rule: 'External client API prompts and responses are never persisted in Room — metadata only.',
  },
  {
    name: ':sdk',
    layer: 'Client Distribution',
    responsibilities:
      'Standalone reusable AAR (~90–112 KB): UniversalAIClient, ChatSession, ApiClient, Keystore TokenStore, ClientConfig (model = "auto"), auto-merged loopback manifest & R8 consumer-rules.pro.',
    dependencies: ['kotlinx-coroutines-android', 'kotlinx-serialization-json'],
    rule: 'Contains zero model weights and zero native LLM libraries.',
  },
  {
    name: ':android-integration & :sample-client',
    layer: 'Client Distribution',
    responsibilities:
      ':android-integration is retained standalone in the repository (not bundled into :provider-app); optional :sample-client demonstrates multi-client :sdk integration.',
    dependencies: [':core', ':sdk'],
    rule: 'Kept decoupled from :provider-app release bundle (29.08 MB AAB, 16 KB ELF aligned).',
  },
];

export const ROOM_TABLES = [
  {
    name: 'registered_clients',
    columns: 'id, package_name, app_name, signing_certificate_digest, status, permissions_json, approved_at, last_connected_at, created_at',
    note: 'Pins package_name to a single APK SHA-256 signing certificate digest.',
  },
  {
    name: 'client_credentials',
    columns: 'id, client_id, token_hash, created_at, revoked_at',
    note: 'Stores SHA-256 hex digest only — raw uoai_<token> values are never persisted.',
  },
  {
    name: 'inference_requests',
    columns: 'id, client_id, model_id, request_status, request_json, created_at, started_at, completed_at, error_message',
    note: 'External API metadata only (latency, status, token counts) — client prompts are never persisted.',
  },
  {
    name: 'models',
    columns: 'id, model_name, model_version, model_path, model_format, quantization, file_size, installation_status, created_at',
    note: 'Tracks downloaded/imported LiteRT-LM (.litertlm) model bundles.',
  },
  {
    name: 'plugins',
    columns: 'id, name, version, description, adapter_type, config_json, enabled, created_at, updated_at',
    note: 'Registered compiled plugin bundles (e.g. builtin.utilities).',
  },
  {
    name: 'plugin_tools',
    columns: 'id, plugin_id, name, description, input_schema, execution_config, enabled',
    note: 'Safe predefined tool schemas (calculator, device_info).',
  },
  {
    name: 'permissions',
    columns: 'id, client_id, plugin_id, capability, granted, requires_confirmation',
    note: 'Fine-grained per-client capability grants (LLM, ASR, TTS).',
  },
  {
    name: 'audit_logs',
    columns: 'id, client_id, action, resource, status, details_json, created_at',
    note: 'Immutable trail of registrations, certificate_mismatch denials, and tool invocations.',
  },
  {
    name: 'chat_sessions (Room v2)',
    columns: 'id, title, model_id, created_at, updated_at (indexed)',
    note: 'Stores built-in Provider UI Chats workspace sessions (MIGRATION_1_2); isolated from external API clients.',
  },
  {
    name: 'chat_messages (Room v2)',
    columns: 'id, session_id (FK cascade), order_index, role, content, attachments_json, created_at',
    note: 'Stores built-in Provider UI chat history with cascade delete; never receives external client API prompts.',
  },
];

export interface ErrorEntry {
  scope: 'LLM & Core' | 'Registration IPC' | 'Audio & External';
  status: string;
  code: string;
  sdkException: string;
  recovery: string;
}

export const ERROR_PLAYBOOK: ErrorEntry[] = [
  {
    scope: 'LLM & Core',
    status: 'Package',
    code: 'provider_not_installed',
    sdkException: 'ProviderNotInstalledException',
    recovery: 'Show install CTA for Universal Offline AI Provider (com.uoai.provider).',
  },
  {
    scope: 'LLM & Core',
    status: 'Socket',
    code: 'connection_refused',
    sdkException: 'ProviderNotRunningException',
    recovery: 'Offer one-tap Open Provider button (openProviderIntent()) so user can tap Start API.',
  },
  {
    scope: 'LLM & Core',
    status: '400',
    code: 'invalid_json · missing_messages · invalid_role · invalid_temperature · invalid_max_tokens',
    sdkException: 'ApiException',
    recovery: 'Validate payload: temperature 0..2, max_tokens 1..32768, >=1 user or tool message.',
  },
  {
    scope: 'LLM & Core',
    status: '401',
    code: 'missing_token · invalid_token',
    sdkException: 'NotRegisteredException',
    recovery: 'Call ai.clearCredentials() and relaunch registrationIntent() to obtain a fresh token.',
  },
  {
    scope: 'LLM & Core',
    status: '403',
    code: 'permission_denied',
    sdkException: 'PermissionDeniedException',
    recovery: 'Tell user to enable chat, streaming, tool_calling, speech_to_text, or text_to_speech in Provider -> Clients.',
  },
  {
    scope: 'LLM & Core',
    status: '404',
    code: 'model_not_found',
    sdkException: 'ApiException',
    recovery: 'Pass "model": "auto" or query GET /v1/models for the active model ID.',
  },
  {
    scope: 'LLM & Core',
    status: '409',
    code: 'request_cancelled',
    sdkException: 'RequestCancelledException',
    recovery: 'Treat as clean user/caller abort rather than an error crash.',
  },
  {
    scope: 'LLM & Core',
    status: '413',
    code: 'request_too_large',
    sdkException: 'ApiException',
    recovery: 'Trim conversation history below max_request_bytes (2 MiB).',
  },
  {
    scope: 'LLM & Core',
    status: '429',
    code: 'queue_full',
    sdkException: 'ApiException',
    recovery: 'Queue cap reached (16 global / 4 per client). Back off briefly and retry.',
  },
  {
    scope: 'LLM & Core',
    status: '503',
    code: 'model_not_ready',
    sdkException: 'ModelNotReadyException',
    recovery: 'Poll GET /v1/health and prompt user to open Provider and load/download a model.',
  },
  {
    scope: 'LLM & Core',
    status: '504',
    code: 'request_timeout',
    sdkException: 'ApiException',
    recovery: 'Exceeded 300 s generation limit; lower max_tokens or shorten prompt.',
  },
  {
    scope: 'Registration IPC',
    status: 'CANCELED',
    code: 'no_caller',
    sdkException: 'RegistrationResult.Denied',
    recovery: 'You launched REGISTER without startActivityForResult or included FLAG_ACTIVITY_NEW_TASK. Remove NEW_TASK.',
  },
  {
    scope: 'Registration IPC',
    status: 'CANCELED',
    code: 'certificate_mismatch',
    sdkException: 'RegistrationResult.Denied',
    recovery: 'APK signing cert changed for this packageName. Separate debug & release via applicationIdSuffix = ".debug".',
  },
  {
    scope: 'Registration IPC',
    status: 'CANCELED',
    code: 'identity · disabled · rejected · cancelled',
    sdkException: 'RegistrationResult.Denied',
    recovery: 'Ensure single-signer APK (multi-signer rejected); handle user rejection or re-enable client in Provider.',
  },
  {
    scope: 'Audio & External',
    status: '400',
    code: 'gemma4_audio_unsupported · audio_too_long · corrupt_audio',
    sdkException: 'ApiException',
    recovery: 'Load Gemma 4 E2B/E4B .litertlm with Conformer audio encoder, keep audio <= 600 s, verify valid container.',
  },
  {
    scope: 'Audio & External',
    status: '400',
    code: 'reserved_provider · provider_disabled · invalid_provider_config',
    sdkException: 'ApiException',
    recovery: 'Do not overwrite/delete built-in IDs (gemma4, whisper, cactus); verify external provider type & base_url.',
  },
  {
    scope: 'Audio & External',
    status: '413',
    code: 'audio_too_large',
    sdkException: 'ApiException',
    recovery: 'Split or compress audio below 25 MiB (26,214,400 bytes).',
  },
  {
    scope: 'Audio & External',
    status: '502 / 503',
    code: 'external_provider_unreachable · insufficient_memory · thermal_throttled',
    sdkException: 'ApiException',
    recovery: 'Verify upstream endpoint/API key, or fall back to lighter model / wait for device thermal/RAM recovery.',
  },
];

export const PRERELEASE_CHECKLIST = [
  {
    id: 'model-auto',
    title: 'Use "model": "auto" & read GET /v1/capabilities dynamically',
    detail: 'Never hardcode model IDs or context windows; adapt history to context_window_tokens (up to 32K).',
  },
  {
    id: 'app-id-suffix',
    title: 'Separate debug & release applicationId + single signing cert',
    detail: 'Add applicationIdSuffix = ".debug" in build.gradle.kts so switching builds never triggers certificate_mismatch.',
  },
  {
    id: 'register-contract',
    title: 'Launch REGISTER via startActivityForResult (no FLAG_ACTIVITY_NEW_TASK)',
    detail: 'Android clears getCallingPackage() across tasks, causing no_caller rejections.',
  },
  {
    id: 'on-resume',
    title: 'Re-check connection on ON_RESUME with one-tap Open Provider recovery',
    detail: 'ProviderService stays resident (START_STICKY, stopWithTask=false), but re-checking on ON_RESUME handles reboot, manual stop, or OS low-memory reclaim cleanly.',
  },
  {
    id: 'network-sec',
    title: 'Restrict cleartext HTTP strictly to 127.0.0.1 / localhost',
    detail: 'Handled automatically by sdk-release.aar (or configure tools:replace if merging custom networkSecurityConfig).',
  },
  {
    id: 'r8-minify',
    title: 'Test an R8-minified release APK (isMinifyEnabled = true) on a real device',
    detail: 'Verify kotlinx.serialization DTOs and SDK calls survive obfuscation end-to-end.',
  },
  {
    id: 'zero-weights',
    title: 'Verify zero model weights inside your final APK',
    detail: 'Run unzip -l app-release.apk and confirm zero .task, .litertlm, or .bin weights were bundled.',
  },
];

export interface SourceDocFile {
  id: string;
  filename: string;
  title: string;
  tag: string;
  summary: string;
  content: string;
}

export const SOURCE_DOCS: SourceDocFile[] = [
  {
    id: 'handover',
    filename: 'EXTERNAL_DEVELOPER_HANDOVER.md',
    title: 'External Developer Handover',
    tag: 'Start Here',
    summary: 'Complete external integration guide covering Path A (sdk-release.aar), Path B (Direct HTTP/SSE), Compose ViewModel drop-in, and error recovery.',
    content: handoverMd,
  },
  {
    id: 'api-spec',
    filename: 'API_SPECIFICATION.md',
    title: 'Full API Specification',
    tag: 'Core v1',
    summary: 'Comprehensive v1 HTTP + SSE API reference, OS-verified registration contract, tool calling turns, 32K context budgeting, and ADB debugging.',
    content: apiSpecMd,
  },
  {
    id: 'audio-api',
    filename: 'AUDIO_API_DOCUMENTATION.md',
    title: 'Audio, External Inference & TTS',
    tag: 'Multimodal',
    summary: 'Gemma 4 direct Conformer transcription, Whisper.cpp, Cactus Hinglish ASR, pluggable external providers, Hinglish script modes, and Sherpa-ONNX TTS.',
    content: audioApiMd,
  },
  {
    id: 'architecture',
    filename: 'ARCHITECTURE.md',
    title: 'System Architecture (v1.0.2)',
    tag: 'Internals',
    summary: '10-module Gradle architecture (:asr, :tts, LiteRT-LM 0.19.1), Room v2 10-entity DB, START_STICKY service lifecycle, and 16 KB ELF Play optimization.',
    content: architectureMd,
  },
  {
    id: 'client-integration',
    filename: 'CLIENT_INTEGRATION.md',
    title: 'Client Build & SDK Guide',
    tag: 'Gradle & Build',
    summary: 'JDK 17 / AGP 8.13.2 / Kotlin 2.3.21 / SDK 36 toolchain, assembling signed release AAB (29.08 MB) + SDK AAR, and Kotlin SDK snippets.',
    content: clientIntegrationMd,
  },
  {
    id: 'brd',
    filename: 'BRD.md',
    title: 'Business Requirements (BRD)',
    tag: 'Traceability',
    summary: 'v1.0.2 executive summary and full FR-01 through FR-13 + Sections 7–9 requirements traceability matrix verified on Android hardware.',
    content: brdMd,
  },
];
