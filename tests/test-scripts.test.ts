import { expect, test } from 'bun:test';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('package scripts discover new tests and keep the two suites disjoint', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'mcp-cli-test-scripts-'));
  const unit = ['tests/new.test.ts', 'tests/parser/nested.test.ts'];
  const integration = [
    'tests/integration/new.test.ts',
    'tests/integration/transport/nested.test.ts',
  ];
  const all = [...unit, ...integration];

  try {
    await copyFile(
      join(import.meta.dir, '..', 'package.json'),
      join(cwd, 'package.json'),
    );
    for (const path of all) {
      await Bun.write(
        join(cwd, path),
        `import { test } from 'bun:test'; test('probe', () => console.log('${path}'));`,
      );
    }

    function selected(script: string) {
      const result = Bun.spawnSync([process.execPath, 'run', script], { cwd });
      expect(result.exitCode, result.stderr.toString()).toBe(0);
      return result.stdout
        .toString()
        .split(/\r?\n/)
        .filter((line) => all.includes(line))
        .sort();
    }

    expect(selected('test:unit')).toEqual(unit);
    expect(selected('test:integration')).toEqual(integration);
    expect(selected('test')).toEqual(all.sort());
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
