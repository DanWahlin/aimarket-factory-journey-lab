import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { checkFormat, findA11yTestFiles, findApiSourceFiles, findApiTestFiles, findE2eTestFiles, runBuild, translateNodeTestArgs } from './ci-baseline.mjs';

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
      'tests/api/models.test.mjs',
      "import { test } from 'node:test';\nimport { writeFileSync } from 'node:fs';\ntest('models acceptance executes', () => writeFileSync('api-ran.txt', 'yes'));\ntest('orders acceptance is filtered out', () => { throw new Error('grep failed'); });\n",
    );

    const result = runBaseline(root, 'test:api', ['--grep', 'models']);

    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(path.join(root, 'api-ran.txt'), 'utf8'), 'yes');
    assert.deepEqual(findApiTestFiles(root), ['tests/api/models.test.mjs']);
  });

  it('detects API files for format before F5', () => {
    const root = makeTempRepo();
    writeFile(root, 'src/models/product.ts', 'export const productName: string = "UltraBook Pro 15";\n');

    assert.deepEqual(findApiSourceFiles(root), ['src/models/product.ts']);
    assert.equal(checkFormat(root), 0);
  });

  it('fails format:check when an API file has formatting violations', () => {
    const root = makeTempRepo();
    writeFile(root, 'src/models/product.ts', 'export const productName = "UltraBook Pro 15"; \n');

    assert.equal(checkFormat(root), 1);
  });

  it('runs build validation when API JavaScript files appear', () => {
    const root = makeTempRepo();
    writeFile(root, 'api/products.mjs', 'export const products = [];\n');

    assert.equal(runBuild(root), 0);
  });

  it('runs E2E and accessibility node tests when matching files appear', () => {
    const root = makeTempRepo();
    writeFile(root, 'tests/e2e/catalog.test.mjs', "import { test } from 'node:test';\ntest('catalog e2e baseline', () => {});\n");
    writeFile(root, 'tests/a11y/cart.test.mjs', "import { test } from 'node:test';\ntest('cart a11y baseline', () => {});\n");

    assert.deepEqual(findE2eTestFiles(root), ['tests/e2e/catalog.test.mjs']);
    assert.deepEqual(findA11yTestFiles(root), ['tests/a11y/cart.test.mjs']);
    assert.equal(runBaseline(root, 'test:e2e').status, 0);
    assert.equal(runBaseline(root, 'test:a11y').status, 0);
  });
});
