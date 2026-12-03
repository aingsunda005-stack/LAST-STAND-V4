import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function collectProjectFiles(
  rootDir: string,
  repo: 'battle-royale' | 'unity-map',
  currentDir = rootDir,
): Array<{
  repo: 'battle-royale' | 'unity-map';
  path: string;
  name: string;
  category: string;
  language: string;
  content: string;
}> {
  if (!fs.existsSync(currentDir)) return [];
  const entries = fs.readdirSync(currentDir, {withFileTypes: true});
  const results: Array<{
    repo: 'battle-royale' | 'unity-map';
    path: string;
    name: string;
    category: string;
    language: string;
    content: string;
  }> = [];

  for (const entry of entries) {
    if (entry.name === 'bin' || entry.name === 'obj' || entry.name === '.godot' || entry.name === 'Library') continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectProjectFiles(rootDir, repo, fullPath));
    } else {
      const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      let category = 'GitHub & Config';
      if (repo === 'battle-royale') {
        category = relPath.startsWith('src/LastStand.Core/')
          ? 'Core'
          : relPath.startsWith('src/LastStand.Game/')
            ? 'Game'
            : relPath.startsWith('tests/')
              ? 'Tests'
              : 'GitHub & Config';
      } else {
        category = relPath.startsWith('Assets/Scripts/')
          ? 'Unity C# Scripts'
          : relPath.startsWith('Assets/Scenes/')
            ? 'Scenes'
            : relPath.startsWith('ProjectSettings/') || relPath.startsWith('Packages/')
              ? 'Unity Config'
              : 'GitHub & Config';
      }
      const ext = path.extname(entry.name).toLowerCase();
      const language =
        ext === '.cs' ? 'csharp' : ext === '.yml' || ext === '.yaml' ? 'yaml' : ext === '.md' ? 'markdown' : 'text';
      results.push({
        repo,
        path: relPath,
        name: entry.name,
        category,
        language,
        content: fs.readFileSync(fullPath, 'utf-8'),
      });
    }
  }
  return results.sort((a, b) => a.path.localeCompare(b.path));
}

export default defineConfig(() => {
  const virtualId = 'virtual:csharp-project';
  const resolvedVirtualId = '\0' + virtualId;

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'csharp-project-virtual-module',
        resolveId(id) {
          if (id === virtualId) return resolvedVirtualId;
        },
        load(id) {
          if (id === resolvedVirtualId) {
            const brFiles = collectProjectFiles(path.resolve(__dirname, 'LastStand-CSharp'), 'battle-royale');
            const unityFiles = collectProjectFiles(path.resolve(__dirname, 'LastStand-Unity'), 'unity-map');
            return `export const csharpProjectFiles = ${JSON.stringify([...brFiles, ...unityFiles])};`;
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
