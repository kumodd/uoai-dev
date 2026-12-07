import React, { useState } from 'react';
import {
  AndroidLogo,
  ArrowRight,
  Broadcast,
  CheckCircle,
  Cpu,
  Key,
  Lightning,
  LockKey,
  Microphone,
  Package,
  RocketLaunch,
  ShieldCheck,
  SpeakerHigh,
  Wrench,
} from '@phosphor-icons/react';
import { KEY_CONSTANTS, LIFECYCLE_STEPS, NavSection } from '../data/uoaiData';
import { CodeBlock } from '../components/CodeBlock';

interface OverviewViewProps {
  onNavigate: (section: NavSection, payload?: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({ onNavigate }) => {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const currentStep = LIFECYCLE_STEPS[activeStepIdx];

  return (
    <div className="space-y-16 pb-16">
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800 swiss-grid">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <AndroidLogo className="w-4 h-4" weight="fill" aria-hidden="true" />
                <span>Android On-Device AI Infrastructure</span>
                <span className="text-emerald-500/60">•</span>
                <span className="font-mono">127.0.0.1:8765</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
                Add an Offline AI Layer to Your Existing Android App —{' '}
                <span className="text-emerald-600 dark:text-emerald-400">
                  Zero Bundled Weights.
                </span>
              </h1>

              <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                <strong>Universal Offline AI Provider</strong> (<code className="text-sm font-mono text-emerald-700 dark:text-emerald-300">com.uoai.provider</code>, <span className="font-mono text-xs">v1.0.2</span>) hosts a single shared on-device{' '}
                <strong>LiteRT-LM (Gemma 4 &amp; Qwen)</strong> LLM, multimodal &amp; Hinglish ASR (Whisper, Cactus 4.0), and neural TTS (Sherpa-ONNX) behind a persistent (<code className="font-mono text-xs">START_STICKY</code>) loopback OpenAI-compatible HTTP/SSE API. Integrate in minutes with a{' '}
                <strong>~112 KB Kotlin AAR</strong> or direct HTTP.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('quickstart')}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors"
                >
                  <RocketLaunch className="w-4 h-4" weight="bold" aria-hidden="true" />
                  <span>Start 5-Minute Integration</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('api')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-emerald-500/60 transition-colors"
                >
                  <Broadcast className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                  <span>Explore v1 HTTP/SSE API</span>
                </button>
              </div>

              {/* Quick Proof Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
                {[
                  { value: '~112 KB', label: 'Client SDK AAR' },
                  { value: '0 MB', label: 'Weights in Your APK' },
                  { value: '32,768', label: 'Max Context Tokens' },
                  { value: '100%', label: 'Loopback Offline' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0b1120]/90 p-3.5"
                  >
                    <div className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                      {stat.value}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero Right: Instant Drop-in Snippet */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-4 shadow-xl">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    DROP-IN KOTLIN AI LAYER
                  </span>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    minSdk 26 · R8-ready
                  </span>
                </div>
                <CodeBlock
                  filename="AiRepository.kt"
                  language="kotlin"
                  compact
                  code={`val ai = UniversalAIClient(applicationContext)

// 1. Preflight check (install + auth + health + model)
when (val state = ai.checkConnection()) {
    is ConnectionState.NeedsRegistration ->
        regLauncher.launch(state.registrationIntent)
    is ConnectionState.Connected -> {
        // 2. Stream LiteRT-LM (Gemma 4 / Qwen) tokens over SSE
        val chat = ai.startChat("Be concise.")
        chat.sendStream("Summarize this note")
            .collect { token -> appendToUi(token) }
    }
    is ConnectionState.ProviderNotRunning ->
        state.launchProviderIntent?.let(::startActivity)
    else -> handleState(state)
}`}
                />
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                    Auto-merged manifest, Keystore &amp; ProGuard rules
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('quickstart')}
                    className="font-mono text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    Customize →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES GRID */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              One Model · Multiple Client Apps
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Everything Your Android AI Layer Needs
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">
            Stop shipping 2.5 GB model weights inside every APK. Let UOAI manage the native heap, priority queue, and user permissions centrally.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Cpu,
              accent: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/25',
              title: 'Gemma 4 & Qwen (LiteRT-LM)',
              desc: 'LiteRT-LM 0.19.1 (.litertlm) with AUTO/CPU/GPU/NPU backends, up to 32K context, SSE streaming, and priority scheduling.',
              action: () => onNavigate('api', 'chat-completions'),
              cta: 'Inspect /v1/chat/completions',
            },
            {
              icon: Wrench,
              accent: 'text-violet-500 bg-violet-500/10 border-violet-500/25',
              title: 'Client & Safe Tools',
              desc: 'Define private client-owned functions (your data never leaves your app) or enable built-in calculator & device_info tools.',
              action: () => onNavigate('quickstart'),
              cta: 'See Tool Calling Flow',
            },
            {
              icon: Microphone,
              accent: 'text-sky-500 bg-sky-500/10 border-sky-500/25',
              title: 'Multimodal & Hinglish ASR',
              desc: 'Direct Gemma 4 Conformer audio, 99-language Whisper.cpp, 25 MB Cactus Hinglish (Roman + Devanagari), or external routing.',
              action: () => onNavigate('audio'),
              cta: 'Explore Audio Engines',
            },
            {
              icon: SpeakerHigh,
              accent: 'text-amber-500 bg-amber-500/10 border-amber-500/25',
              title: 'Offline Neural TTS',
              desc: 'Sherpa-ONNX synthesis with Piper VITS (Hindi/English/Malayalam), Kokoro v1.0, and PocketTTS zero-shot voice cloning.',
              action: () => onNavigate('api', 'tts-speech'),
              cta: 'Inspect /v1/audio/speech',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div>
                  <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${card.accent}`}>
                    <Icon className="w-5 h-5" weight="duotone" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {card.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={card.action}
                  className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <span>{card.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* INTERACTIVE CONNECTION & TRUST LIFECYCLE */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-6 sm:p-8 shadow-sm">
          <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <LockKey className="w-4 h-4" aria-hidden="true" />
                <span>Interactive Lifecycle &amp; Trust Walkthrough</span>
              </div>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                How Your Android App Connects Securely
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
              Loopback is not authentication. Click each phase below to inspect the exact Android OS verification, Keystore token flow, and HTTP/SSE wire contract.
            </p>
          </div>

          {/* Step Selector Pills */}
          <div className="grid gap-2 sm:grid-cols-5 mb-6" role="tablist" aria-label="Integration lifecycle steps">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const active = idx === activeStepIdx;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveStepIdx(idx)}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/10 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-mono text-xs font-bold ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                      {step.stepNumber}
                    </span>
                    <span className="rounded bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                      {step.actor}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {step.title}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Step Inspector */}
          <div className="grid gap-6 lg:grid-cols-12 items-start rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-5">
            <div className="lg:col-span-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Phase {currentStep.stepNumber}
                </span>
                <span className="rounded-md bg-slate-200 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                  {currentStep.transport}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {currentStep.title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {currentStep.detail}
              </p>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                <div className="mb-1 flex items-center gap-1.5 font-mono font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  <Key className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Production Guardrail</span>
                </div>
                {currentStep.securityNote}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={activeStepIdx === 0}
                  onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={activeStepIdx === LIFECYCLE_STEPS.length - 1}
                  onClick={() => setActiveStepIdx((i) => Math.min(LIFECYCLE_STEPS.length - 1, i + 1))}
                  className="rounded-lg bg-slate-900 dark:bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                >
                  Next Phase →
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <CodeBlock
                filename={`phase-${currentStep.stepNumber}-${currentStep.id}.kt`}
                language={activeStepIdx >= 3 ? 'http' : 'kotlin'}
                code={currentStep.wireSnippet}
              />
            </div>
          </div>
        </div>
      </section>

      {/* PATH A vs PATH B DECISION MATRIX */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Choose Your Integration Path
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Zero-Config Kotlin AAR or Direct Loopback HTTP/SSE
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Path A */}
          <div className="relative rounded-2xl border-2 border-emerald-500/50 bg-white dark:bg-[#0b1120] p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                <Package className="w-5 h-5 text-emerald-500" weight="duotone" aria-hidden="true" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Path A — Kotlin SDK (`sdk-release.aar`)
                </h3>
              </div>
              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Recommended
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Best for native Kotlin &amp; Jetpack Compose Android apps. Just 3 Gradle lines with zero manifest or ProGuard boilerplate.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {[
                'Auto-merges INTERNET, <queries>, and loopback networkSecurityConfig',
                'AES/GCM/NoPadding Android Keystore TokenStore out of the box',
                'checkConnection() preflight + stateful ChatSession with rollback',
                'Cold Flow<String> streaming that auto-calls POST /v1/cancel on cancel',
                'Embedded R8 / ProGuard consumer rules (~112 KB, minSdk 26)',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" weight="fill" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('quickstart', 'sdk')}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors"
            >
              <span>Configure Path A Wizard</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Path B */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                <Lightning className="w-5 h-5 text-sky-500" weight="duotone" aria-hidden="true" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Path B — Direct HTTP/SSE (No AAR)
                </h3>
              </div>
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Java · Flutter · RN · OkHttp
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Best for Java-only apps, custom OkHttp/Ktor stacks, Flutter MethodChannels, React Native native modules, or ADB Python tooling.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {[
                'Standard OpenAI-compatible REST & SSE endpoints at 127.0.0.1:8765/v1',
                'Manual <queries> + loopback-only network_security_config.xml setup',
                'Launch com.uoai.provider.action.REGISTER via StartActivityForResult',
                'Persist uoai_<token> in EncryptedSharedPreferences / Keystore',
                'Full access to Chat, Tool Calling, Audio STT, External Providers & TTS',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" weight="fill" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('quickstart', 'http')}
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-sky-500/60 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors"
            >
              <span>Configure Path B Wizard</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* KEY CONSTANTS REFERENCE */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Contract Cheat Sheet
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Key Provider Constants &amp; Hard Limits
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('docs', 'handover')}
            className="font-mono text-xs text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            Read Full Handover Doc →
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {KEY_CONSTANTS.map((c) => (
            <div
              key={c.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-4"
            >
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {c.label}
              </div>
              <div
                className={`mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 break-all ${
                  c.mono ? 'font-mono text-emerald-700 dark:text-emerald-300' : ''
                }`}
              >
                {c.value}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {c.note}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
