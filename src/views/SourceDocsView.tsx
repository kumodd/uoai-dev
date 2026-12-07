import React, { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BookOpenText, Check, Copy, FileText, GitBranch } from '@phosphor-icons/react';
import { SOURCE_DOCS } from '../data/uoaiData';

interface SourceDocsViewProps {
  initialDocId?: string;
}

export const SourceDocsView: React.FC<SourceDocsViewProps> = ({ initialDocId }) => {
  const [activeDocId, setActiveDocId] = useState(initialDocId || SOURCE_DOCS[0].id);
  const [copied, setCopied] = useState(false);
  const [remoteCache, setRemoteCache] = useState<Record<string, string>>({});
  const [loadingRemote, setLoadingRemote] = useState(false);

  useEffect(() => {
    if (initialDocId && SOURCE_DOCS.some((d) => d.id === initialDocId)) {
      setActiveDocId(initialDocId);
    }
  }, [initialDocId]);

  const activeDoc = useMemo(
    () => SOURCE_DOCS.find((d) => d.id === activeDocId) || SOURCE_DOCS[0],
    [activeDocId]
  );

  const resolvedContent = activeDoc.content || remoteCache[activeDoc.filename] || '';

  useEffect(() => {
    if (activeDoc.content || remoteCache[activeDoc.filename]) return;
    let cancelled = false;
    setLoadingRemote(true);
    fetch(`https://raw.githubusercontent.com/kumodd/uoai-provider/main/docs/${activeDoc.filename}`)
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (!cancelled && text) {
          setRemoteCache((prev) => ({ ...prev, [activeDoc.filename]: text }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeDoc.content, activeDoc.filename, remoteCache]);

  const headings = useMemo(() => {
    return resolvedContent
      .split('\n')
      .filter((line) => line.startsWith('## '))
      .map((line) => line.replace(/^##\s+/, '').trim());
  }, [resolvedContent]);

  const handleCopyRaw = async () => {
    if (!resolvedContent) return;
    try {
      await navigator.clipboard.writeText(resolvedContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <BookOpenText className="w-4 h-4" aria-hidden="true" />
            <span>Cloned Directly From kumodd/uoai-provider/docs</span>
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Full Source Documentation
          </h1>
        </div>
        <a
          href="https://github.com/kumodd/uoai-provider/tree/main/docs"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-700 dark:text-slate-300 hover:border-emerald-500/60"
        >
          <GitBranch className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
          <span>github.com/kumodd/uoai-provider</span>
        </a>
      </div>

      {/* Layout */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Doc Picker + Outline */}
        <aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-20">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-3 space-y-1">
            <div className="px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Repository Files (6)
            </div>
            {SOURCE_DOCS.map((doc) => {
              const active = doc.id === activeDoc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setActiveDocId(doc.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  <FileText
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      active ? 'text-emerald-500' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {doc.title}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {doc.filename}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {headings.length > 0 && (
            <div className="hidden lg:block rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-4 space-y-2">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Sections in This File
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {headings.map((h) => (
                  <li key={h} className="truncate">
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        {/* Rendered Markdown Document */}
        <article className="lg:col-span-9 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-6 py-3.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                docs/{activeDoc.filename}
              </span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                {activeDoc.tag}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyRaw}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500/50"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" weight="bold" aria-hidden="true" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied Markdown</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Raw MD</span>
                </>
              )}
            </button>
          </div>

          <div className="p-6 sm:p-8 doc-prose max-w-none">
            {resolvedContent ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{resolvedContent}</ReactMarkdown>
            ) : loadingRemote ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Loading {activeDoc.filename} from GitHub...
              </p>
            ) : (
              <div className="space-y-2">
                <p>{activeDoc.summary}</p>
                <p>
                  View the full markdown on{' '}
                  <a
                    href={`https://github.com/kumodd/uoai-provider/blob/main/docs/${activeDoc.filename}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    GitHub ({activeDoc.filename})
                  </a>
                  .
                </p>
              </div>
            )}
          </div>
        </article>
      </div>
    </div>
  );
};
