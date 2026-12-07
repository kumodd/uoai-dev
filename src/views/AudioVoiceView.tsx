import React, { useMemo, useState } from 'react';
import {
  CloudArrowUp,
  Cpu,
  GlobeHemisphereEast,
  Microphone,
  SlidersHorizontal,
  SpeakerHigh,
  Translate,
  Waveform,
} from '@phosphor-icons/react';
import {
  AUDIO_FORMATS,
  AUDIO_PROVIDERS,
  HINGLISH_SCRIPT_MODES,
  TTS_FAMILIES,
} from '../data/uoaiData';
import { CodeBlock } from '../components/CodeBlock';

export const AudioVoiceView: React.FC = () => {
  // Interactive Provider Resolution Tester
  const [testProvider, setTestProvider] = useState<string>('auto');
  const [testModel, setTestModel] = useState<string>('gemma-4');
  const [whisperLoaded, setWhisperLoaded] = useState<boolean>(false);

  // Hinglish Script Mode Previewer
  const [scriptMode, setScriptMode] = useState<string>('roman');

  const resolvedRoute = useMemo(() => {
    if (testProvider !== 'auto') {
      return {
        engine: testProvider,
        reason: `Explicit provider="${testProvider}" always takes highest precedence (Rule 1).`,
      };
    }
    if (testModel.startsWith('gemma-4') || testModel === 'llm-direct') {
      return {
        engine: 'gemma4',
        reason: `Explicit model="${testModel}" matches Gemma 4 direct Conformer multimodal encoder (Rule 2).`,
      };
    }
    if (['akshar-v4', 'akshar-lite-v4', 'shruti-hi'].includes(testModel)) {
      return {
        engine: 'cactus',
        reason: `Explicit model="${testModel}" routes to lightweight 4-bit Hinglish Cactus ASR (Rule 2).`,
      };
    }
    if (testModel.startsWith('whisper') || ['fast', 'balanced', 'accurate'].includes(testModel)) {
      return {
        engine: 'whisper',
        reason: `Explicit model="${testModel}" routes to whisper.cpp v1.9.6 local ASR (Rule 2).`,
      };
    }
    if (testModel === 'gemini-2.5-flash') {
      return {
        engine: 'gemini-cloud (external)',
        reason: `Model "${testModel}" matches an enabled external provider's default_model / supported_models (Rule 2).`,
      };
    }
    // Both auto
    if (whisperLoaded) {
      return {
        engine: 'whisper',
        reason: 'Both provider & model are "auto", and Whisper is loaded/auto-load enabled — preserves backward compatibility (Rule 3).',
      };
    }
    return {
      engine: 'gemma4',
      reason: 'Both provider & model are "auto", Whisper is not loaded, and multimodal Gemma 4 is ready — falls back to direct Gemma 4 (Rule 3).',
    };
  }, [testProvider, testModel, whisperLoaded]);

  const activeScript =
    HINGLISH_SCRIPT_MODES.find((m) => m.mode === scriptMode) || HINGLISH_SCRIPT_MODES[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          <Waveform className="w-4 h-4" aria-hidden="true" />
          <span>Multimodal Speech-to-Text · External Routing · Offline Neural TTS</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Audio, Hinglish ASR &amp; Voice Layer
        </h1>
        <p className="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Add voice input and speech synthesis to your Android app without bundling ASR or TTS runtimes. Route to direct on-device{' '}
          <strong>Gemma 4 Multimodal</strong>, <strong>Whisper.cpp</strong>, ultra-light{' '}
          <strong>Cactus Hinglish</strong>, pluggable <strong>External Providers</strong>, and{' '}
          <strong>Sherpa-ONNX TTS</strong> through one loopback API.
        </p>
      </div>

      {/* 4 ASR Engine Cards */}
      <section className="grid gap-4 md:grid-cols-2">
        {AUDIO_PROVIDERS.map((p) => (
          <div
            key={p.id}
            className={`rounded-2xl border p-5 bg-white dark:bg-[#0b1120] space-y-3 ${
              p.id === 'gemma4'
                ? 'border-emerald-500/50 shadow-sm'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">
                    provider={p.id}
                  </span>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                    {p.kind}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{p.name}</h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold shrink-0 ${
                  p.id === 'gemma4'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {p.badge}
              </span>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {p.strengths}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{p.notes}</p>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {p.models.map((m) => (
                <code
                  key={m}
                  className="rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300"
                >
                  {m}
                </code>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Interactive Provider Resolution Order Tester */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Interactive Routing Simulator</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Test Provider &amp; Model Resolution Order
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            POST /v1/audio/transcriptions
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="prov-select" className="block font-mono text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              provider parameter
            </label>
            <select
              id="prov-select"
              value={testProvider}
              onChange={(e) => setTestProvider(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="auto">"auto" (or omitted)</option>
              <option value="gemma4">"gemma4"</option>
              <option value="whisper">"whisper"</option>
              <option value="cactus">"cactus"</option>
              <option value="remote-gemma4">"remote-gemma4" (external)</option>
            </select>
          </div>

          <div>
            <label htmlFor="model-select" className="block font-mono text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              model parameter
            </label>
            <select
              id="model-select"
              value={testModel}
              onChange={(e) => setTestModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="auto">"auto" (or omitted)</option>
              <option value="gemma-4">"gemma-4"</option>
              <option value="whisper-1">"whisper-1"</option>
              <option value="akshar-v4">"akshar-v4"</option>
              <option value="gemini-2.5-flash">"gemini-2.5-flash"</option>
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={whisperLoaded}
                onChange={(e) => setWhisperLoaded(e.target.checked)}
                className="accent-emerald-500 rounded"
              />
              <span>Whisper model currently loaded</span>
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
              Resolved Engine
            </div>
            <div className="font-mono text-lg font-bold text-slate-900 dark:text-white">
              {resolvedRoute.engine}
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 max-w-xl">
            {resolvedRoute.reason}
          </p>
        </div>
      </section>

      {/* Interactive Hinglish Script Mode Previewer */}
      <section className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Translate className="w-4 h-4" aria-hidden="true" />
            <span>Cross-Provider Hinglish Output</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Hinglish Script Modes (`script`)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The optional <code className="font-mono text-xs">script</code> parameter works uniformly across Gemma 4, Whisper, Cactus, and external providers. Whenever <code className="font-mono text-xs">script</code> is passed or Devanagari text is detected, JSON responses also include both <code className="font-mono text-xs">roman_hinglish</code> and <code className="font-mono text-xs">devanagari_hinglish</code>.
          </p>

          <div className="grid grid-cols-2 gap-2">
            {HINGLISH_SCRIPT_MODES.map((m) => (
              <button
                key={m.mode}
                type="button"
                onClick={() => setScriptMode(m.mode)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  scriptMode === m.mode
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120]'
                }`}
              >
                <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                  script="{m.mode}"
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {m.label}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          <CodeBlock
            filename={`response-script-${activeScript.mode}.json`}
            language="json"
            code={JSON.stringify(
              {
                id: 'asr-9e7c3114-58d2-4d30-a1a7-01a2b3c4d5e6',
                provider: 'gemma4',
                model: 'gemma-4-e2b',
                language: 'en,hi',
                text: activeScript.text,
                roman_hinglish: 'Bhai kal meeting hai, tum presentation bhej dena.',
                devanagari_hinglish: 'भाई कल meeting है, तुम presentation भेज देना।',
              },
              null,
              2
            )}
          />
        </div>
      </section>

      {/* Supported Formats & Limits */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Microphone className="w-4 h-4" aria-hidden="true" />
              <span>MediaCodec Decoding &amp; Limits</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Supported Audio Formats (Auto-Decoded to 16 kHz Mono)
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-xs">
            <span className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] px-3 py-1.5 text-slate-700 dark:text-slate-300">
              Max upload: <strong>25 MiB</strong> (413)
            </span>
            <span className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] px-3 py-1.5 text-slate-700 dark:text-slate-300">
              Max duration: <strong>600 s</strong> (400)
            </span>
            <span className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] px-3 py-1.5 text-slate-700 dark:text-slate-300">
              Timeout: <strong>180 s</strong> (up to 300 s)
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Format</th>
                  <th className="px-4 py-3 font-semibold">Extensions</th>
                  <th className="px-4 py-3 font-semibold">MIME Types</th>
                  <th className="px-4 py-3 font-semibold">Internal Decoder Path</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {AUDIO_FORMATS.map((f) => (
                  <tr key={f.format}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{f.format}</td>
                    <td className="px-4 py-2.5 font-mono text-emerald-700 dark:text-emerald-400">{f.ext}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300">{f.mime}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{f.decoder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* External Provider Security + Offline Neural TTS */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* External Inference Providers */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <CloudArrowUp className="w-5 h-5 text-sky-500" weight="duotone" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              External Inference Provider Types
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Register self-hosted vLLM/llama.cpp Gemma 4 servers, Groq/OpenAI Whisper, or Gemini Multimodal endpoints via <code className="font-mono">POST /v1/audio/providers</code> (or Provider → <strong>Models → ASR → Engines → External Inference Providers</strong>). Upstream API keys are AES-256-GCM encrypted in <code className="font-mono">SecretVault</code>.
          </p>
          <div className="space-y-2.5">
            {[
              {
                type: 'openai_compatible_chat_audio',
                target: 'POST {base_url}/chat/completions (input_audio WAV)',
                header: 'Authorization: Bearer <api_key>',
              },
              {
                type: 'openai_compatible_audio',
                target: 'POST {base_url}/audio/transcriptions (multipart WAV)',
                header: 'Authorization: Bearer <api_key>',
              },
              {
                type: 'gemini_multimodal',
                target: 'POST {base_url}/models/{model}:generateContent (inline_data WAV)',
                header: 'x-goog-api-key: <api_key>',
              },
            ].map((ext) => (
              <div
                key={ext.type}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1"
              >
                <div className="font-mono text-xs font-bold text-sky-700 dark:text-sky-300">
                  {ext.type}
                </div>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  {ext.target}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  Default auth: {ext.header}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Offline Neural TTS */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <SpeakerHigh className="w-5 h-5 text-amber-500" weight="duotone" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Offline Neural TTS (`sherpa-onnx` v2.0.3 · 7 Voice Families)
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Hardware-aware INT8 / FP16 / FP32 synthesis via <code className="font-mono">POST /v1/audio/speech</code> + <code className="font-mono">piper-phonemize v1.6.1</code> with live TTFA, Total-Ms, and Peak RSS response headers.
          </p>
          <div className="space-y-2.5">
            {TTS_FAMILIES.map((fam) => (
              <div
                key={fam.name}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <GlobeHemisphereEast className="w-4 h-4 text-amber-500" aria-hidden="true" />
                    {fam.name}
                  </span>
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                    {fam.quantization}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {fam.languages}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{fam.highlight}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
            <Cpu className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
            <span>Memory-guarded load: GET /v1/audio/tts/recommend?family=&lt;id&gt;</span>
          </div>
        </div>
      </section>
    </div>
  );
};
