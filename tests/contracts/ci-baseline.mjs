import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(process.env.AIMARKET_CI_ROOT ?? process.cwd());
const nodeExecutable = process.execPath;

const apiSourceRoots = ['src', 'api', 'server'];
const apiTestRoots = ['tests/api'];
const e2eTestRoots = ['tests/e2e'];
const a11yTestRoots = ['tests/a11y'];
const sourceExtensions = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx']);
const runnableTestExtensions = new Set(['.js', '.mjs', '.cjs', '.ts']);

export function listFiles(root = repoRoot) {
  const files = [];

  function visit(currentPath) {
    if (!existsSync(currentPath)) {
      return;
    }

    const currentStat = statSync(currentPath);
    if (currentStat.isDirectory()) {
      if (['.git', 'node_modules', 'dist', 'coverage', 'playwright-report', 'test-results'].includes(path.basename(currentPath))) {
        return;
      }

      for (const entry of readdirSync(currentPath)) {
        visit(path.join(currentPath, entry));
      }
      return;
    }

    if (currentStat.isFile()) {
      files.push(path.relative(root, currentPath).split(path.sep).join('/'));
    }
  }

  visit(root);
  return files.sort();
}

function hasRoot(filePath, roots) {
  return roots.some((root) => filePath === root || filePath.startsWith(`${root}/`));
}

function hasExtension(filePath, extensions) {
  return extensions.has(path.extname(filePath));
}

function isNodeTestFile(filePath, roots) {
  if (!hasRoot(filePath, roots) || !hasExtension(filePath, runnableTestExtensions)) {
    return false;
  }

  const basename = path.basename(filePath);
  return basename.endsWith('.test.js') || basename.endsWith('.test.mjs') || basename.endsWith('.test.cjs') || basename.endsWith('.test.ts');
}

export function findApiSourceFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => hasRoot(filePath, apiSourceRoots) && hasExtension(filePath, sourceExtensions));
}

export function findFormatFiles(root = repoRoot) {
  return listFiles(root).filter(
    (filePath) =>
      (hasRoot(filePath, [...apiSourceRoots, ...apiTestRoots]) && hasExtension(filePath, sourceExtensions)) ||
      isNodeTestFile(filePath, [...e2eTestRoots, ...a11yTestRoots]),
  );
}

export function findApiTestFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => isNodeTestFile(filePath, apiTestRoots));
}

export function findE2eTestFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => isNodeTestFile(filePath, e2eTestRoots));
}

export function findA11yTestFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => isNodeTestFile(filePath, a11yTestRoots));
}

function printNotApplicable(command, activation) {
  console.log(`${command} not applicable during F1 bootstrap; no ${activation} files were found.`);
}

function run(command, args, root = repoRoot) {
  const childEnv = { ...process.env };
  for (const key of Object.keys(childEnv)) {
    if (key.startsWith('NODE_TEST')) {
      delete childEnv[key];
    }
  }

  const result = spawnSync(command, args, {
    cwd: root,
    env: childEnv,
    stdio: 'inherit',
    shell: false,
  });

  if (result.error) {
    throw result.error;
  }

  return result.status ?? 1;
}

export function translateNodeTestArgs(args) {
  const translated = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--grep') {
      translated.push('--test-name-pattern', args[index + 1] ?? '');
      index += 1;
    } else if (arg.startsWith('--grep=')) {
      translated.push('--test-name-pattern', arg.slice('--grep='.length));
    } else {
      translated.push(arg);
    }
  }

  return translated;
}

export function checkFormat(root = repoRoot) {
  const files = findFormatFiles(root);
  if (files.length === 0) {
    printNotApplicable('format:check', 'API, E2E, or accessibility');
    return 0;
  }

  const violations = [];
  for (const filePath of files) {
    const content = readFileSync(path.join(root, filePath), 'utf8');
    if (!content.endsWith('\n')) {
      violations.push(`${filePath}: missing final newline`);
    }

    const lines = content.split(/\n/);
    lines.forEach((line, lineIndex) => {
      if (/[ \t]$/.test(line)) {
        violations.push(`${filePath}:${lineIndex + 1}: trailing whitespace`);
      }
      if (line.includes('\t')) {
        violations.push(`${filePath}:${lineIndex + 1}: tab indentation`);
      }
    });
  }

  if (violations.length > 0) {
    console.error(violations.join('\n'));
    return 1;
  }

  console.log(`format:check passed for ${files.length} file(s).`);
  return 0;
}

export function runBuild(root = repoRoot) {
  const sourceFiles = findApiSourceFiles(root);
  if (sourceFiles.length === 0) {
    printNotApplicable('build', 'API source');
    return 0;
  }

  const jsFiles = sourceFiles.filter((filePath) => ['.js', '.mjs', '.cjs'].includes(path.extname(filePath)));
  for (const jsFile of jsFiles) {
    const status = run(nodeExecutable, ['--check', jsFile], root);
    if (status !== 0) {
      return status;
    }
  }

  const tsFiles = sourceFiles.filter((filePath) => ['.ts', '.tsx'].includes(path.extname(filePath)));
  if (tsFiles.length > 0) {
    const tscPath = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
    if (!existsSync(tscPath)) {
      console.error('TypeScript is required for build validation. Run npm ci before npm run build.');
      return 1;
    }

    const args = existsSync(path.join(root, 'tsconfig.json'))
      ? ['--noEmit']
      : ['--noEmit', '--target', 'ES2022', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', '--strict', '--skipLibCheck', ...tsFiles];
    const status = run(nodeExecutable, [tscPath, ...args], root);
    if (status !== 0) {
      return status;
    }
  }

  console.log(`build passed for ${sourceFiles.length} API source file(s).`);
  return 0;
}

function runNodeTests(command, files, args) {
  if (files.length === 0) {
    const activation = command === 'test:api' ? 'API test' : command === 'test:e2e' ? 'E2E node test' : 'accessibility node test';
    printNotApplicable(command, activation);
    return 0;
  }

  return run(nodeExecutable, ['--test', ...translateNodeTestArgs(args), ...files]);
}

export function runCommand(command, args = []) {
  if (command === 'format:check') {
    return checkFormat();
  }
  if (command === 'build') {
    return runBuild();
  }
  if (command === 'test:api') {
    return runNodeTests(command, findApiTestFiles(), args);
  }
  if (command === 'test:e2e') {
    return runNodeTests(command, findE2eTestFiles(), args);
  }
  if (command === 'test:a11y') {
    return runNodeTests(command, findA11yTestFiles(), args);
  }

  console.error(`Unknown CI baseline command: ${command}`);
  return 1;
}

const currentFilePath = fileURLToPath(import.meta.url);
if (process.argv[1] === currentFilePath) {
  process.exitCode = runCommand(process.argv[2], process.argv.slice(3));
}
