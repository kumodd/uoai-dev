import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Database,
  MagnifyingGlass,
  ShieldCheck,
  ShieldWarning,
  Square,
  Stack,
  TerminalWindow,
} from '@phosphor-icons/react';
import {
  ARCHITECTURE_MODULES,
  ERROR_PLAYBOOK,
  PRERELEASE_CHECKLIST,
  ROOM_TABLES,
} from '../data/uoaiData';
import { CodeBlock } from '../components/CodeBlock';

const STORAGE_KEY = 'uoai_prerelease_checklist_v1';

export const ArchitectureOpsView: React.FC = () => {
  const [selectedMod, setSelectedMod] = useState(ARCHITECTURE_MODULES[0].name);
  const [errorQuery, setErrorQuery] = useState('');
  const [errorScope, setErrorScope] = useState<'All' | 'LLM & Core' | 'Registration IPC' | 'Audio & External'>('All');
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // ignore storage errors
    }
  }, [checkedIds]);

  const activeModule =
    ARCHITECTURE_MODULES.find((m) => m.name === selectedMod) || ARCHITECTURE_MODULES[0];

  const filteredErrors = useMemo(() => {
    const q = errorQuery.trim().toLowerCase();
    return ERROR_PLAYBOOK.filter((e) => {
      if (errorScope !== 'All' && e.scope !== errorScope) return false;
      if (!q) return true;
      return (
        e.status.toLowerCase().includes(q) ||
        e.code.toLowerCase().includes(q) ||
        e.sdkException.toLowerCase().includes(q) ||
        e.recovery.toLowerCase().includes(q)
      );
    });
  }, [errorQuery, errorScope]);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const progressPct = Math.round((checkedIds.length / PRERELEASE_CHECKLIST.length) * 100);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-14">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          <Stack className="w-4 h-4" aria-hidden="true" />
          <span>System Internals · Security · Operations</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Architecture, Error Playbook &amp; Production Ops
        </h1>
        <p className="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Everything senior Android engineers and security reviewers need to audit module boundaries, Room persistence, error recovery, ADB debugging, and release readiness.
        </p>
      </div>

      {/* 10-MODULE ARCHITECTURE EXPLORER */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              10-Module Gradle Architecture &amp; Persistent Service Lifecycle (v1.0.2)
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Select any module to inspect responsibilities, dependencies, and strict boundaries. Legacy MediaPipe/Gemma 3 is removed in favor of pure LiteRT-LM 0.19.1.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
            <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
              START_STICKY · stopWithTask=false
            </span>
            <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-sky-700 dark:text-sky-300">
              16 KB ELF · 29.08 MB AAB
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {ARCHITECTURE_MODULES.map((mod) => {
              const active = mod.name === activeModule.name;
              return (
                <button
                  key={mod.name}
                  type="button"
                  onClick={() => setSelectedMod(mod.name)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {mod.name}
                  </span>
                  <span className="rounded bg-slate-200/70 dark:bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                    {mod.layer}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400">
                {activeModule.name}
              </h3>
              <span className="rounded-full border border-slate-300 dark:border-slate-700 px-2.5 py-0.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                {activeModule.layer}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {activeModule.responsibilities}
            </p>

            <div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Module Dependencies
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeModule.dependencies.map((d) => (
                  <span
                    key={d}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-700 dark:text-slate-200"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>

            {activeModule.rule && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-mono font-semibold uppercase">Enforced Boundary: </span>
                  {activeModule.rule}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ROOM 8-TABLE SCHEMA */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-emerald-500" weight="duotone" aria-hidden="true" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Room v2 Database Schema (10 Entities · MIGRATION_1_2 · Zero External Prompt Storage)
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {ROOM_TABLES.map((t) => (
            <div
              key={t.name}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-4 space-y-1.5"
            >
              <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {t.name}
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {t.columns}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">{t.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* INTERACTIVE ERROR RECOVERY PLAYBOOK */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <ShieldWarning className="w-4 h-4" aria-hidden="true" />
              <span>Failure Handling &amp; Recovery</span>
            </div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              Error Codes &amp; Client UI Recovery Playbook
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <MagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={errorQuery}
                onChange={(e) => setErrorQuery(e.target.value)}
                placeholder="Filter 401, certificate_mismatch..."
                aria-label="Filter error codes"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {(['All', 'LLM & Core', 'Registration IPC', 'Audio & External'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setErrorScope(sc)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  errorScope === sc
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {sc}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">HTTP / IPC</th>
                  <th className="px-4 py-3 font-semibold">error.code</th>
                  <th className="px-4 py-3 font-semibold">SDK Exception</th>
                  <th className="px-4 py-3 font-semibold">Recommended Client Recovery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredErrors.map((err, i) => (
                  <tr key={i} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono font-bold text-rose-700 dark:text-rose-300">
                        {err.status}
                      </span>
                      <div className="mt-1 text-[10px] text-slate-500">{err.scope}</div>
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-slate-900 dark:text-slate-100">
                      {err.code}
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-sky-700 dark:text-sky-300 whitespace-nowrap">
                      {err.sdkException}
                    </td>
                    <td className="px-4 py-3 align-top text-slate-600 dark:text-slate-300 leading-relaxed">
                      {err.recovery}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ADB DEBUGGING + INTERACTIVE PRE-RELEASE CHECKLIST */}
      <section className="grid gap-6 lg:grid-cols-12 items-start">
        {/* ADB Debugging */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2">
            <TerminalWindow className="w-5 h-5 text-emerald-500" aria-hidden="true" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Workstation ADB Debugging
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Forward loopback port <code className="font-mono text-xs">8765</code> from a USB-connected Android device to inspect health, capabilities, streaming chat, or audio directly from your terminal.
          </p>
          <CodeBlock
            filename="adb-debug.sh"
            language="bash"
            code={`# 1. Forward device loopback port to your workstation
adb forward tcp:8765 tcp:8765

# 2. Unauthenticated health check
curl -s http://127.0.0.1:8765/v1/health

# 3. Inspect active models, 32K context & audio status
export TOKEN="uoai_your_registered_client_token"
curl -s -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8765/v1/capabilities
curl -s -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8765/v1/audio/status

# 4. Verify zero weights inside your release APK
unzip -l app/build/outputs/apk/release/app-release.apk | grep -E '\\.(task|litertlm|bin)$'`}
          />
        </div>

        {/* Interactive Pre-Release Checklist */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Interactive Pre-Release Checklist
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saved automatically in your browser before shipping your release APK.
              </p>
            </div>
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {progressPct}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <ul className="space-y-2">
            {PRERELEASE_CHECKLIST.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                      checked
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" weight="fill" aria-hidden="true" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <div>
                      <div
                        className={`text-xs font-semibold ${
                          checked
                            ? 'line-through text-slate-500 dark:text-slate-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
};
