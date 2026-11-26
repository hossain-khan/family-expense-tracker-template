import React from 'react';
import { Sparkles, GitCommit, Database, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';

export const Footer: React.FC = () => {
  const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
  const commit = typeof __COMMIT_HASH__ !== 'undefined' ? __COMMIT_HASH__ : 'main';

  const repoBase = APP_CONFIG.repositoryUrl.replace(/\/+$/, '');
  const commitUrl = repoBase ? `${repoBase}/commit/${commit}` : '';

  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-slate-950/60 backdrop-blur-xl py-8 px-4 sm:px-6 lg:px-8 relative z-10">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
        {/* Brand & Credit */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-emerald-400 flex items-center justify-center text-white shadow-md shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white tracking-tight">{APP_CONFIG.appName}</span>
              <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full font-mono">
                v{version}
              </span>
            </div>
            {APP_CONFIG.footerCredit && <p className="text-xs text-slate-400 mt-0.5">{APP_CONFIG.footerCredit}</p>}
          </div>
        </div>

        {/* Tech Stack & Commit Details */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
          {APP_CONFIG.showDeploymentBadges && (
            <>
              <span className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl">
                <Database className="w-3.5 h-3.5 text-indigo-400" />
                Cloudflare D1 / Local Storage
              </span>

              <span className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Privacy-First Processing
              </span>
            </>
          )}

          {commitUrl ? (
            <a
              href={commitUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 hover:text-white hover:border-indigo-500/60 px-3 py-1.5 rounded-xl transition-all font-mono font-semibold"
              title="View git commit"
            >
              <GitCommit className="w-3.5 h-3.5 text-indigo-400" />
              Commit: {commit}
            </a>
          ) : (
            <span className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-xl font-mono">
              <GitCommit className="w-3.5 h-3.5 text-indigo-400" />
              Build: {commit}
            </span>
          )}
        </div>
      </div>
    </footer>
  );
};
