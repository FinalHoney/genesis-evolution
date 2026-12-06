import { describe, expect, it } from 'vitest';
import { assertSafeArtifactPath, assertSafeArtifactPaths, InvalidArtifactPathError } from './artifact-path.ts';

describe('artifact paths', () => {
  it.each(['index.html', 'styles/nav.css', 'assets/icons/menu-open.svg', '.well-known/readme.md'])(
    'accepts %j',
    (path) => {
      expect(() => assertSafeArtifactPath(path)).not.toThrow();
    },
  );

  it.each([
    ['empty', ''],
    ['absolute', '/etc/passwd'],
    ['parent traversal', '../outside.txt'],
    ['embedded traversal', 'a/../../outside.txt'],
    ['current-directory segment', './index.html'],
    ['empty segment', 'a//b.html'],
    ['trailing separator', 'a/'],
    ['Windows separator', 'a\\b.html'],
    ['drive letter', 'C:/Windows/win.ini'],
    ['drive-relative', 'C:secret.txt'],
    ['alternate data stream', 'index.html:hidden'],
    ['reserved device name', 'nul'],
    ['reserved device name with extension', 'assets/CON.txt'],
    ['trailing dot', 'index.html.'],
    ['trailing space', 'index.html '],
    ['control character', 'a\u0000b.html'],
    ['wildcard', 'a*.html'],
    ['over-long path', `${'a'.repeat(256)}`],
  ])('rejects a path that is %s', (_label, path) => {
    expect(() => assertSafeArtifactPath(path)).toThrow(InvalidArtifactPathError);
  });

  it('rejects paths that differ only by case, which would collide on Windows and macOS', () => {
    expect(() => assertSafeArtifactPaths(['nav.html', 'styles/nav.css'])).not.toThrow();
    expect(() => assertSafeArtifactPaths(['nav.html', 'NAV.html'])).toThrow(InvalidArtifactPathError);
  });
});
