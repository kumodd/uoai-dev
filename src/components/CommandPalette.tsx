import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpenText,
  Code,
  MagnifyingGlass,
  ShieldWarning,
  Stack,
  Terminal,
  X,
} from '@phosphor-icons/react';
import {
  API_ENDPOINTS,
  ARCHITECTURE_MODULES,
  ERROR_PLAYBOOK,
  NavSection,
  SDK_SYMBOLS,
  SOURCE_DOCS,
} from '../data/uoaiData';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (section: NavSection, payload?: string) => void;
}

interface SearchItem {
  id: string;
  group: 'Endpoint' | 'SDK Symbol' | 'Error Code' | 'Architecture' | 'Source Doc';
  title: string;
  subtitle: string;
  section: NavSection;
  payload?: string;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const allItems = useMemo<SearchItem[]>(() => {
    const items: SearchItem[] = [];
    API_ENDPOINTS.forEach((ep) =>
      items.push({
        id: `ep-${ep.id}`,
        group: 'Endpoint',
        title: `${ep.method} ${ep.path}`,
        subtitle: ep.summary,
        section: 'api',
        payload: ep.id,
      })
    );
    SDK_SYMBOLS.forEach((sym) =>
      items.push({
        id: `sdk-${sym.symbol}`,
        group: 'SDK Symbol',
        title: sym.symbol,
        subtitle: sym.purpose,
        section: 'quickstart',
      })
    );
    ERROR_PLAYBOOK.forEach((err, i) =>
      items.push({
        id: `err-${i}`,
        group: 'Error Code',
        title: `${err.status} · ${err.code}`,
        subtitle: `${err.sdkException} — ${err.recovery}`,
        section: 'architecture',
      })
    );
    ARCHITECTURE_MODULES.forEach((mod) =>
      items.push({
        id: `mod-${mod.name}`,
        group: 'Architecture',
        title: mod.name,
        subtitle: mod.responsibilities,
        section: 'architecture',
      })
    );
    SOURCE_DOCS.forEach((doc) =>
      items.push({
        id: `doc-${doc.id}`,
        group: 'Source Doc',
        title: doc.filename,
        subtitle: doc.summary,
        section: 'docs',
        payload: doc.id,
      })
    );
    return items;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 12);
    return allItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [allItems, query]);

  if (!open) return null;

  const getIcon = (group: SearchItem['group']) => {
    switch (group) {
      case 'Endpoint':
        return <Code className="w-4 h-4 text-emerald-500" aria-hidden="true" />;
      case 'SDK Symbol':
        return <Terminal className="w-4 h-4 text-sky-500" aria-hidden="true" />;
      case 'Error Code':
        return <ShieldWarning className="w-4 h-4 text-amber-500" aria-hidden="true" />;
      case 'Architecture':
        return <Stack className="w-4 h-4 text-violet-500" aria-hidden="true" />;
      case 'Source Doc':
        return <BookOpenText className="w-4 h-4 text-slate-400" aria-hidden="true" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search UOAI documentation"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 backdrop-blur-sm p-4 pt-16 sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#0b1120] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3.5">
          <MagnifyingGlass className="w-5 h-5 text-emerald-500 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search /v1/chat/completions, certificate_mismatch, gemma4, checkConnection..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matches for <span className="font-mono text-slate-900 dark:text-slate-200">"{query}"</span>
            </div>
          ) : (
            <ul className="space-y-1">
              {filtered.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(item.section, item.payload);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/80"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-0.5 shrink-0">{getIcon(item.group)}</div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </span>
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                            {item.group}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Search spans all LLM/ASR/TTS endpoints, SDK methods, error recovery, 10 modules &amp; raw markdown docs</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
};
