import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('distribution license metadata', () => {
  it('declares MIT and retains the license and third-party notices in the npm files of both packages', () => {
    const manifests = ['cli', 'sdk'].map((name) => JSON.parse(fs.readFileSync(new URL(`../../packages/${name}/package.json`, import.meta.url), 'utf8')));
    for (const manifest of manifests) {
      expect(manifest.license).toBe('MIT');
      expect(manifest.files).toEqual(expect.arrayContaining(['LICENSE', 'THIRD_PARTY_NOTICES']));
    }
    const dependencies = Object.assign({}, ...manifests.map((manifest) => manifest.dependencies));
    const license = fs.readFileSync(new URL('../../LICENSE', import.meta.url), 'utf8');
    expect(license).toMatch(/^MIT License\n/);
    expect(license).toContain('Copyright (c) 2026 DeckFlow');
    expect(license).toContain('Permission is hereby granted, free of charge');
    expect(license).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
    expect(fs.readFileSync(new URL('../../skills/deckops/LICENSE', import.meta.url), 'utf8')).toBe(license);
    const notices = fs.readFileSync(new URL('../../THIRD_PARTY_NOTICES', import.meta.url), 'utf8');
    for (const bundled of Object.keys(dependencies).filter((name) => ['axios', 'eventsource-parser', 'p-limit'].includes(name))) {
      expect(notices).toContain(`\n${bundled}\n`);
    }
    expect(notices).toContain('Permission is hereby granted, free of charge');
  });
});
