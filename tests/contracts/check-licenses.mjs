import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const allowedLicenses = new Set(['Apache-2.0', 'BSD-3-Clause', 'MIT']);
const lockfile = JSON.parse(readFileSync(new URL('../../package-lock.json', import.meta.url), 'utf8'));

for (const [packagePath, packageMetadata] of Object.entries(lockfile.packages ?? {})) {
  if (!packagePath.startsWith('node_modules/')) {
    continue;
  }

  assert.ok(packageMetadata.license, `${packagePath} must declare a license`);
  assert.ok(
    allowedLicenses.has(packageMetadata.license),
    `${packagePath} declares unapproved license ${packageMetadata.license}`,
  );
}

console.log('license check passed for F1 dependencies');
