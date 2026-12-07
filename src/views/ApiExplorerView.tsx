import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Broadcast,
  Code,
  LockSimple,
  LockSimpleOpen,
  Play,
  StopCircle,
} from '@phosphor-icons/react';
import { API_ENDPOINTS, ApiEndpoint, EndpointCategory } from '../data/uoaiData';
import { CodeBlock } from '../components/CodeBlock';

interface ApiExplorerViewProps {
  initialEndpointId?: string;
}

const CATEGORY_LABELS: { id: 'all' | EndpointCategory; label: string }[] = [
  { id: 'all', label: 'All Endpoints' },
  { id: 'core', label: 'Core Chat & System' },
  { id: 'audio', label: 'Audio STT' },
  { id: 'providers', label: 'External Providers' },
  { id: 'tts', label: 'Offline TTS' },
];

const methodBadge = (method: ApiEndpoint['method']) => {
  switch (method) {
    case 'GET':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    case 'POST':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'DELETE':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  }
};

export const ApiExplorerView: React.FC<ApiExplorerViewProps> = ({ initialEndpointId }) => {
  const [category, setCategory] = useState<'all' | EndpointCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(initialEndpointId || 'chat-completions');
  const [langTab, setLangTab] = useState<'kotlinSdk' | 'okhttp' | 'curl' | 'python'>('kotlinSdk');

  // SSE Simulator state
  const [simRunning, setSimRunning] = useState(false);
  const [simLines, setSimLines] = useState<string[]>([]);
  const [simCancelled, setSimCancelled] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialEndpointId && API_ENDPOINTS.some((e) => e.id === initialEndpointId)) {
      setSelectedId(initialEndpointId);
      setCategory('all');
    }
  }, [initialEndpointId]);

  const filteredEndpoints = useMemo(
    () =>
      category === 'all'
        ? API_ENDPOINTS
        : API_ENDPOINTS.filter((e) => e.category === category),
    [category]
  );

  const endpoint = useMemo(
    () => API_ENDPOINTS.find((e) => e.id === selectedId) || API_ENDPOINTS[0],
    [selectedId]
  );

  useEffect(() => {
    // Reset simulation when switching endpoint
    if (timerRef.current) window.clearInterval(timerRef.current);
    setSimRunning(false);
    setSimLines([]);
    setSimCancelled(false);
    if (langTab === 'python' && !endpoint.snippets.python) {
      setLangTab('curl');
    }
  }, [endpoint.id, endpoint.snippets.python, langTab]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const startSseSimulation = () => {
    const frames = endpoint.sseFrames;
    if (!frames || frames.length === 0) return;
    if (timerRef.current) window.clearInterval(timerRef.current);
    setSimLines([]);
    setSimCancelled(false);
    setSimRunning(true);

    let idx = 0;
    timerRef.current = window.setInterval(() => {
      if (idx >= frames.length) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setSimRunning(false);
        return;
      }
      const nextFrame = frames[idx];
      setSimLines((prev) => [...prev, nextFrame]);
      idx += 1;
    }, 340);
  };

  const cancelSseSimulation = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    setSimRunning(false);
    setSimCancelled(true);
    setSimLines((prev) => [
      ...prev,
      '// Client invoked POST /v1/cancel with X-Request-Id',
      'data: {"choices":[{"index":0,"delta":{},"finish_reason":"cancelled"}]}',
      'data: [DONE]',
    ]);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Code className="w-4 h-4" aria-hidden="true" />
            <span>OpenAI-Compatible Loopback HTTP &amp; SSE · v1</span>
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interactive API Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Base URL: <code className="font-mono text-emerald-600 dark:text-emerald-400">http://127.0.0.1:8765/v1</code> · Loopback-only Ktor CIO server.
          </p>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_LABELS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                category === cat.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Pane */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Sidebar Endpoint List */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-3 space-y-1 lg:sticky lg:top-20 max-h-[75vh] overflow-y-auto">
          {filteredEndpoints.map((ep) => {
            const active = ep.id === endpoint.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => setSelectedId(ep.id)}
                className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold shrink-0 ${methodBadge(
                      ep.method
                    )}`}
                  >
                    {ep.method}
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {ep.path}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                  {ep.summary}
                </p>
              </button>
            );
          })}
        </aside>

        {/* Endpoint Detail Workspace */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-6 space-y-5">
            {/* Title + Auth Badges */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${methodBadge(
                    endpoint.method
                  )}`}
                >
                  {endpoint.method}
                </span>
                <code className="font-mono text-base sm:text-lg font-bold text-slate-900 dark:text-white break-all">
                  {endpoint.path}
                </code>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium border ${
                    endpoint.auth === 'None'
                      ? 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {endpoint.auth === 'None' ? (
                    <LockSimpleOpen className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <LockSimple className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{endpoint.auth === 'None' ? 'Unauthenticated' : 'Bearer uoai_<token>'}</span>
                </span>

                {endpoint.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-300"
                  >
                    perm: {perm}
                  </span>
                ))}
              </div>

              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {endpoint.description}
              </p>
            </div>

            {/* Key Headers */}
            {endpoint.headers && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Headers &amp; Telemetry
                </div>
                <ul className="space-y-1 font-mono text-xs text-slate-700 dark:text-slate-300">
                  {endpoint.headers.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Parameters Table */}
            {endpoint.params && endpoint.params.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Request Parameters
                </h2>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400">
                        <th className="px-3.5 py-2.5 font-semibold">Field</th>
                        <th className="px-3.5 py-2.5 font-semibold">Type</th>
                        <th className="px-3.5 py-2.5 font-semibold">Default</th>
                        <th className="px-3.5 py-2.5 font-semibold">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {endpoint.params.map((p) => (
                        <tr key={p.name}>
                          <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {p.name}
                            {p.required && (
                              <span className="ml-1.5 rounded bg-rose-500/15 px-1 py-0.5 text-[10px] text-rose-600 dark:text-rose-400">
                                req
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-sky-700 dark:text-sky-300 whitespace-nowrap">
                            {p.type}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {p.defaultVal || '—'}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                            {p.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Code Examples Tabs */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Client Code Snippets
                </h2>
                <div className="flex gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
                  {(
                    [
                      ['kotlinSdk', 'Kotlin SDK'],
                      ['okhttp', 'OkHttp'],
                      ['curl', 'curl + ADB'],
                      ...(endpoint.snippets.python ? [['python', 'Python']] : []),
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setLangTab(id as typeof langTab)}
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                        langTab === id
                          ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <CodeBlock
                language={
                  langTab === 'curl' ? 'bash' : langTab === 'python' ? 'python' : 'kotlin'
                }
                code={
                  (endpoint.snippets[langTab] as string) || endpoint.snippets.curl
                }
              />
            </div>

            {/* Request & Response Payloads */}
            <div className="grid gap-4 md:grid-cols-2">
              {endpoint.requestExample && (
                <div className="space-y-2">
                  <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Sample Request Body
                  </h3>
                  <CodeBlock language="json" compact code={endpoint.requestExample} />
                </div>
              )}
              <div className={`space-y-2 ${endpoint.requestExample ? '' : 'md:col-span-2'}`}>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Sample Response (200 OK)
                </h3>
                <CodeBlock
                  language={endpoint.path.includes('stream') ? 'text' : 'json'}
                  compact
                  code={endpoint.responseExample}
                />
              </div>
            </div>

            {/* Interactive SSE Stream Simulator */}
            {endpoint.sseFrames && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Broadcast className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                    <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Interactive SSE Stream &amp; Cancellation Simulator
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={startSseSimulation}
                      disabled={simRunning}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" weight="fill" aria-hidden="true" />
                      <span>{simRunning ? 'Streaming...' : 'Simulate SSE Stream'}</span>
                    </button>
                    {simRunning && (
                      <button
                        type="button"
                        onClick={cancelSseSimulation}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                      >
                        <StopCircle className="w-3.5 h-3.5" weight="fill" aria-hidden="true" />
                        <span>Invoke /v1/cancel</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#060b16] p-3.5 font-mono text-xs text-slate-200 min-h-[110px] space-y-1.5 overflow-x-auto">
                  {simLines.length === 0 ? (
                    <div className="text-slate-500">
                      Click "Simulate SSE Stream" to watch realistic <code className="text-emerald-400">text/event-stream</code> chunks arrive with <code className="text-sky-400">X-Request-Id</code> header and test mid-stream cancellation.
                    </div>
                  ) : (
                    simLines.map((line, i) => (
                      <div
                        key={i}
                        className={
                          line.startsWith('X-Request-Id')
                            ? 'text-sky-400'
                            : line.includes('[DONE]')
                              ? 'text-emerald-400 font-semibold'
                              : line.includes('cancelled')
                                ? 'text-amber-400'
                                : 'text-slate-200'
                        }
                      >
                        {line}
                      </div>
                    ))
                  )}
                </div>
                {simCancelled && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    Notice how cancelling emits <code className="font-mono">finish_reason: "cancelled"</code> followed by <code className="font-mono">data: [DONE]</code>. In the Kotlin SDK, simply cancelling the coroutine collector triggers this automatically.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
