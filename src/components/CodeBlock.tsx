import React, { useState } from 'react';
import { Check, Copy, TerminalWindow } from '@phosphor-icons/react';

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  compact?: boolean;
  className?: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  language = 'kotlin',
  filename,
  compact = false,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for non-secure contexts
      const el = document.createElement('textarea');
      el.value = code;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#070c17] text-slate-100 shadow-sm ${className}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-800/90 bg-[#0b1222] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <TerminalWindow className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="font-mono text-slate-300 truncate">
            {filename || language}
          </span>
          {filename && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 shrink-0">
              {language}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-200 transition-colors hover:border-emerald-500/50 hover:bg-slate-800 hover:text-emerald-300"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" weight="bold" aria-hidden="true" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className={`overflow-x-auto ${compact ? 'p-3.5' : 'p-4'}`}>
        <pre className="font-mono text-[12.5px] leading-relaxed text-slate-200">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};
