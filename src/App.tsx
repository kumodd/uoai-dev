import React, { useEffect, useState } from 'react';
import { AndroidLogo, ArrowUpRight } from '@phosphor-icons/react';
import { NavSection } from './data/uoaiData';
import { Navbar } from './components/Navbar';
import { CommandPalette } from './components/CommandPalette';
import { OverviewView } from './views/OverviewView';
import { QuickstartView } from './views/QuickstartView';
import { ApiExplorerView } from './views/ApiExplorerView';
import { AudioVoiceView } from './views/AudioVoiceView';
import { ArchitectureOpsView } from './views/ArchitectureOpsView';
import { SourceDocsView } from './views/SourceDocsView';

export const App: React.FC = () => {
  const [section, setSection] = useState<NavSection>('overview');
  const [navPayload, setNavPayload] = useState<string | undefined>(undefined);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigate = (target: NavSection, payload?: string) => {
    setSection(target);
    setNavPayload(payload);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] dark:bg-[#020617] text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar
        activeSection={section}
        onSelectSection={(s) => handleNavigate(s)}
        onOpenSearch={() => setSearchOpen(true)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="flex-1">
        {section === 'overview' && <OverviewView onNavigate={handleNavigate} />}
        {section === 'quickstart' && (
          <QuickstartView
            initialPath={navPayload === 'http' ? 'http' : 'sdk'}
          />
        )}
        {section === 'api' && <ApiExplorerView initialEndpointId={navPayload} />}
        {section === 'audio' && <AudioVoiceView />}
        {section === 'architecture' && <ArchitectureOpsView />}
        {section === 'docs' && <SourceDocsView initialDocId={navPayload} />}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#050914] py-8 mt-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AndroidLogo className="w-5 h-5 text-emerald-500" weight="duotone" aria-hidden="true" />
            <div>
              <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                Universal Offline AI Provider (com.uoai.provider)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                One model instance, one provider app, multiple independent Android clients.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => handleNavigate('quickstart')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              Quickstart
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('api')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              v1 API
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('docs')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              Source Docs
            </button>
            <a
              href="https://github.com/kumodd/uoai-provider/tree/main/docs"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              <span>GitHub Docs</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleNavigate}
      />
    </div>
  );
};

export default App;
