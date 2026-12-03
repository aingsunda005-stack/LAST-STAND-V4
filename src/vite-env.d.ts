/// <reference types="vite/client" />

declare module 'virtual:csharp-project' {
  export interface CSharpProjectFile {
    repo: 'battle-royale' | 'unity-map';
    path: string;
    name: string;
    category: string;
    language: string;
    content: string;
  }

  export const csharpProjectFiles: CSharpProjectFile[];
}
