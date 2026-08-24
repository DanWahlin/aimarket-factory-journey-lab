import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(process.env.AIMARKET_CI_ROOT ?? process.cwd());
const nodeExecutable = process.execPath;

const apiSourceRoots = ['api/src'];
const apiTestRoots = ['api/tests/models', 'api/tests/repositories', 'api/tests/routes'];
const clientSourceRoots = ['client/src'];
const clientComponentTestRoots = ['client/tests/components'];
const clientE2eTestRoots = ['client/tests/e2e'];
const sourceExtensions = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx']);
const runnableTestExtensions = new Set(['.js', '.mjs', '.cjs', '.ts']);
const npmExecutable = process.platform === 'win32' ? 'npm.cmd' : 'npm';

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

function isSpecFile(filePath, roots) {
  return hasRoot(filePath, roots) && hasExtension(filePath, sourceExtensions) && path.basename(filePath).includes('.spec.');
}

export function findApiSourceFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => hasRoot(filePath, apiSourceRoots) && hasExtension(filePath, sourceExtensions));
}

export function findClientSourceFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => hasRoot(filePath, clientSourceRoots) && hasExtension(filePath, sourceExtensions));
}

export function findClientComponentTestFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => hasRoot(filePath, clientComponentTestRoots) && hasExtension(filePath, sourceExtensions));
}

export function findFormatFiles(root = repoRoot) {
  return listFiles(root).filter(
    (filePath) =>
      (hasRoot(filePath, [...apiSourceRoots, ...apiTestRoots]) && hasExtension(filePath, sourceExtensions)) ||
      (hasRoot(filePath, [...clientSourceRoots, ...clientComponentTestRoots]) && hasExtension(filePath, sourceExtensions)) ||
      isSpecFile(filePath, clientE2eTestRoots),
  );
}

export function findApiTestFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => isNodeTestFile(filePath, apiTestRoots));
}

export function findE2eTestFiles(root = repoRoot) {
  return listFiles(root).filter((filePath) => isSpecFile(filePath, clientE2eTestRoots));
}

export function findA11yTestFiles(root = repoRoot) {
  return listFiles(root).filter(
    (filePath) =>
      (hasRoot(filePath, [...clientSourceRoots, ...clientComponentTestRoots]) && hasExtension(filePath, sourceExtensions)) ||
      isSpecFile(filePath, clientE2eTestRoots),
  );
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

function runNpmScript(script, args = [], root = repoRoot) {
  const npmArgs = ['run', script];
  if (args.length > 0) {
    npmArgs.push('--', ...args);
  }

  return run(npmExecutable, npmArgs, root);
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

export function runBuild(root = repoRoot, args = []) {
  const sourceFiles = findApiSourceFiles(root);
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

  if (sourceFiles.length > 0) {
    console.log(`build passed for ${sourceFiles.length} API source file(s).`);
  }

  const clientPackagePath = path.join(root, 'client', 'package.json');
  if (existsSync(clientPackagePath)) {
    return runNpmScript('build', args, path.join(root, 'client'));
  }

  const clientFiles = [...findClientSourceFiles(root), ...findClientComponentTestFiles(root), ...findE2eTestFiles(root)];
  if (clientFiles.length > 0) {
    console.error('build requires client/package.json when client files are present.');
    return 1;
  }

  if (sourceFiles.length === 0) {
    printNotApplicable('build', 'API source or client package');
  }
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
    return runBuild(repoRoot, args);
  }
  if (command === 'test:api') {
    return runNodeTests(command, findApiTestFiles(), args);
  }
  if (command === 'test:e2e') {
    if (existsSync(path.join(repoRoot, 'client', 'package.json'))) {
      return runNpmScript('test:e2e', args, path.join(repoRoot, 'client'));
    }
    if (findE2eTestFiles().length > 0) {
      console.error('test:e2e requires client/package.json so browser specs run through the client test runner.');
      return 1;
    }
    printNotApplicable('test:e2e', 'client E2E spec');
    return 0;
  }
  if (command === 'test:a11y') {
    if (existsSync(path.join(repoRoot, 'client', 'package.json'))) {
      return runNpmScript('test:a11y', args, path.join(repoRoot, 'client'));
    }
    if (findA11yTestFiles().length > 0) {
      console.error('test:a11y requires client/package.json so accessibility checks run through the client test runner.');
      return 1;
    }
    printNotApplicable('test:a11y', 'client accessibility');
    return 0;
  }

  console.error(`Unknown CI baseline command: ${command}`);
  return 1;
}

const currentFilePath = fileURLToPath(import.meta.url);
if (process.argv[1] === currentFilePath) {
  process.exitCode = runCommand(process.argv[2], process.argv.slice(3));
}
