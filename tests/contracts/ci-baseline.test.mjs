import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  checkFormat,
  findA11yTestFiles,
  findApiSourceFiles,
  findApiTestFiles,
  findClientComponentTestFiles,
  findClientSourceFiles,
  findE2eTestFiles,
  runBuild,
  translateNodeTestArgs,
} from './ci-baseline.mjs';

const tempRoots = [];
const runnerPath = new URL('./ci-baseline.mjs', import.meta.url).pathname;

function makeTempRepo() {
  const root = mkdtempSync(path.join(tmpdir(), 'aimarket-ci-baseline-'));
  tempRoots.push(root);
  return root;
}

function writeFile(root, relativePath, content) {
  const filePath = path.join(root, relativePath);
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, content);
}

function runBaseline(root, command, args = []) {
  return spawnSync(process.execPath, [runnerPath, command, ...args], {
    cwd: root,
    env: { ...process.env, AIMARKET_CI_ROOT: root },
    encoding: 'utf8',
  });
}

afterEach(() => {
  while (tempRoots.length > 0) {
    rmSync(tempRoots.pop(), { force: true, recursive: true });
  }
});

describe('F1 CI baseline runner', () => {
  it('translates --grep to the Node test runner name-pattern option', () => {
    assert.deepEqual(translateNodeTestArgs(['--grep', 'models']), ['--test-name-pattern', 'models']);
    assert.deepEqual(translateNodeTestArgs(['--grep=models']), ['--test-name-pattern', 'models']);
  });

  it('lets test:api -- --grep models pass during F1 bootstrap', () => {
    const root = makeTempRepo();

    const result = runBaseline(root, 'test:api', ['--grep', 'models']);

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /test:api not applicable/);
  });

  it('runs matching API tests when they appear', () => {
    const root = makeTempRepo();
    writeFile(
      root,
      'api/tests/models/models.test.ts',
      "import { test } from 'node:test';\nimport { writeFileSync } from 'node:fs';\ntest('models acceptance executes', () => writeFileSync('api-ran.txt', 'yes'));\ntest('orders acceptance is filtered out', () => { throw new Error('grep failed'); });\n",
    );

    const result = runBaseline(root, 'test:api', ['--grep', 'models']);

    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(path.join(root, 'api-ran.txt'), 'utf8'), 'yes');
    assert.deepEqual(findApiTestFiles(root), ['api/tests/models/models.test.ts']);
  });

  it('detects API files for format before F5', () => {
    const root = makeTempRepo();
    writeFile(root, 'api/src/models/product.ts', 'export const productName: string = "UltraBook Pro 15";\n');

    assert.deepEqual(findApiSourceFiles(root), ['api/src/models/product.ts']);
    assert.equal(checkFormat(root), 0);
  });

  it('fails format:check when an API file has formatting violations', () => {
    const root = makeTempRepo();
    writeFile(root, 'api/src/models/product.ts', 'export const productName = "UltraBook Pro 15"; \n');

    assert.equal(checkFormat(root), 1);
  });

  it('runs build validation when API files appear before F5', () => {
    const root = makeTempRepo();
    writeFile(root, 'api/src/models/products.mjs', 'export const products = [];\n');

    assert.equal(runBuild(root), 0);
  });

  it('detects approved client source, component, and Playwright spec paths', () => {
    const root = makeTempRepo();
    writeFile(root, 'client/src/App.tsx', 'export function App() {\n  return null;\n}\n');
    writeFile(root, 'client/tests/components/App.test.tsx', 'export const componentTest = true;\n');
    writeFile(root, 'client/tests/e2e/storefront.spec.ts', 'export const playwrightSpec = true;\n');

    assert.deepEqual(findClientSourceFiles(root), ['client/src/App.tsx']);
    assert.deepEqual(findClientComponentTestFiles(root), ['client/tests/components/App.test.tsx']);
    assert.deepEqual(findE2eTestFiles(root), ['client/tests/e2e/storefront.spec.ts']);
    assert.deepEqual(findA11yTestFiles(root), [
      'client/src/App.tsx',
      'client/tests/components/App.test.tsx',
      'client/tests/e2e/storefront.spec.ts',
    ]);
    assert.equal(checkFormat(root), 0);
  });

  it('delegates client build, E2E, and accessibility scripts with forwarded arguments', () => {
    const root = makeTempRepo();
    writeFile(
      root,
      'client/package.json',
      JSON.stringify({
        private: true,
        type: 'module',
        scripts: {
          build: 'node scripts/record-args.mjs build',
          'test:e2e': 'node scripts/record-args.mjs e2e',
          'test:a11y': 'node scripts/record-args.mjs a11y',
        },
      }),
    );
    writeFile(
      root,
      'client/scripts/record-args.mjs',
      "import { writeFileSync } from 'node:fs';\nconst [command, ...args] = process.argv.slice(2);\nwriteFileSync(`../${command}-args.json`, JSON.stringify(args));\n",
    );
    writeFile(root, 'client/tests/e2e/shell.spec.ts', 'export const shellSpec = true;\n');

    assert.equal(runBaseline(root, 'build', ['--mode', 'ci']).status, 0);
    assert.equal(runBaseline(root, 'test:e2e', ['--grep', 'shell']).status, 0);
    assert.equal(runBaseline(root, 'test:a11y', ['--project', 'accessibility']).status, 0);
    assert.equal(readFileSync(path.join(root, 'build-args.json'), 'utf8'), JSON.stringify(['--mode', 'ci']));
    assert.equal(readFileSync(path.join(root, 'e2e-args.json'), 'utf8'), JSON.stringify(['--grep', 'shell']));
    assert.equal(readFileSync(path.join(root, 'a11y-args.json'), 'utf8'), JSON.stringify(['--project', 'accessibility']));
  });

  it('does not run approved Playwright specs through the Node test runner', () => {
    const root = makeTempRepo();
    writeFile(root, 'client/tests/e2e/storefront.spec.ts', "throw new Error('node runner should not execute this spec');\n");

    const result = runBaseline(root, 'test:e2e');

    assert.equal(result.status, 1);
    assert.match(result.stderr, /requires client\/package\.json/);
  });
});
