import { useEffect, useMemo, useState } from 'react';
import { csharpProjectFiles } from 'virtual:csharp-project';
import { Check, Copy, Download, FileCode2, FolderGit2, X } from 'lucide-react';
import { buildZipArchive } from '../utils/zipBuilder';

interface CSharpProjectModalProps {
  isOpen: boolean;
  initialRepo?: 'unity-map' | 'battle-royale';
  onClose: () => void;
}

export function CSharpProjectModal({ isOpen, initialRepo = 'unity-map', onClose }: CSharpProjectModalProps) {
  const [repo, setRepo] = useState<'unity-map' | 'battle-royale'>(initialRepo);
  const [filter, setFilter] = useState<string>('All');
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRepo(initialRepo);
      setFilter('All');
      setSelectedPath('');
    }
  }, [isOpen, initialRepo]);

  const repoFiles = useMemo(
    () => csharpProjectFiles.filter((f) => f.repo === repo),
    [repo],
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(repoFiles.map((f) => f.category)));
    return ['All', ...unique];
  }, [repoFiles]);

  const visibleFiles = useMemo(() => {
    if (filter === 'All') return repoFiles;
    return repoFiles.filter((f) => f.category === filter);
  }, [filter, repoFiles]);

  const activeFile = useMemo(
    () =>
      repoFiles.find((f) => f.path === selectedPath) ??
      visibleFiles.find((f) => f.path.endsWith('.cs')) ??
      visibleFiles[0] ??
      null,
    [repoFiles, selectedPath, visibleFiles],
  );

  if (!isOpen) return null;

  const handleSwitchRepo = (nextRepo: 'unity-map' | 'battle-royale') => {
    setRepo(nextRepo);
    setFilter('All');
    setSelectedPath('');
  };

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in headless context
    }
  };

  const handleDownloadZip = () => {
    const folderPrefix = repo === 'unity-map' ? 'LastStand-Unity' : 'LastStand-CSharp';
    const blob = buildZipArchive(
      repoFiles.map((f) => ({
        path: `${folderPrefix}/${f.path}`,
        content: f.content,
      })),
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${folderPrefix}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="C# Repositories and GitHub Actions Inspector"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 md:p-8"
    >
      <div className="flex flex-col w-full max-w-6xl h-[86vh] bg-[#0F1722] border border-slate-700/70 rounded-xl overflow-hidden shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-800 bg-[#0B1117]">
          <div className="flex items-center gap-3 min-w-0">
            <FolderGit2 className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-100 truncate">
                {repo === 'unity-map' ? 'LastStand-Unity (Map & Location)' : 'LastStand-CSharp (Battle Royale)'}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {repo === 'unity-map'
                  ? `Unity 2022.3 LTS C# · 4 Regions, Buildings, Loot, MiniMap & Pin CI (${repoFiles.length} files)`
                  : `.NET 8 Modular Core · Godot 4.3 Android & PC · GitHub Actions APK CI (${repoFiles.length} files)`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download {repo === 'unity-map' ? 'Unity Project' : 'C# Project'} (.zip)
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close C# project inspector"
              className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Repository Switcher + Category Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 border-b border-slate-800 bg-[#0D141D]">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1117] border border-slate-800">
            <button
              type="button"
              onClick={() => handleSwitchRepo('unity-map')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                repo === 'unity-map' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Unity Map & Location
            </button>
            <button
              type="button"
              onClick={() => handleSwitchRepo('battle-royale')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                repo === 'battle-royale' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Battle Royale Core
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === cat
                    ? 'bg-slate-800 text-sky-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Split Sidebar & Code Viewer */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-800 bg-[#0B1117] overflow-y-auto p-2.5 max-h-48 md:max-h-none shrink-0">
            <div className="space-y-1">
              {visibleFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                        : 'text-slate-300 hover:bg-slate-800/70'
                    }`}
                  >
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="truncate font-mono">{file.path}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="flex-1 flex flex-col min-w-0 bg-[#0D141D]">
            {activeFile && (
              <>
                <div className="flex items-center justify-between gap-4 px-5 py-2.5 border-b border-slate-800/80">
                  <span className="font-mono text-xs text-slate-300 truncate">{activeFile.path}</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="flex-1 overflow-auto p-5 text-xs leading-relaxed font-mono text-slate-200 whitespace-pre">
                  <code>{activeFile.content}</code>
                </pre>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
