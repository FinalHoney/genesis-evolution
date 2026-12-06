import type { FsProbe } from './types.ts';

export interface FakeFile {
  readonly text?: string;
  readonly executable?: boolean;
}

/** In-memory filesystem so locator logic can be tested on any operating system. */
export function fakeFs(files: Record<string, FakeFile>): FsProbe {
  return {
    async isFile(path) {
      return Object.hasOwn(files, path);
    },
    async isExecutable(path) {
      return files[path]?.executable === true;
    },
    async readText(path) {
      const file = files[path];
      if (file === undefined) throw new Error(`ENOENT: ${path}`);
      return file.text ?? '';
    },
  };
}
