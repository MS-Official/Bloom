#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { parseMasterJdl } from './jdl-utils.mjs';

const EXPECTED_NHIPSTER_VERSION = '4.2.0';
const EXPECTED_JHIPSTER_VERSION = '9.4.0';

function resolveNhipsterRoot() {
  if (process.env.BLOOM_NHIPSTER_ROOT) {
    const envRoot = path.resolve(process.env.BLOOM_NHIPSTER_ROOT);
    return fs.existsSync(envRoot) ? envRoot : null;
  }

  const candidates = [];
  try {
    const globalRoot = execFileSync('npm', ['root', '-g'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (globalRoot) {
      candidates.push(path.join(globalRoot, 'generator-jhipster-nodejs'));
    }
  } catch {
    // Fallback to standard system locations below
  }

  candidates.push(
    '/opt/homebrew/lib/node_modules/generator-jhipster-nodejs',
    '/usr/local/lib/node_modules/generator-jhipster-nodejs',
  );

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
  }
  return null;
}

const jdlPath = path.resolve(process.argv[2] || 'backend/jdl/Bloom.jdl');
if (!fs.existsSync(jdlPath)) {
  console.error(`[ERROR] JDL file not found: ${jdlPath}`);
  process.exit(1);
}

const content = fs.readFileSync(jdlPath, 'utf8');
const parsed = parseMasterJdl(content);

const errors = parsed.diagnostics.filter(d => d.severity === 'error');
if (errors.length > 0) {
  for (const err of errors) console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}

console.log(`Static JDL check passed: ${parsed.entities.size} entities, ${parsed.enums.size} enums, ${parsed.relationships.length} relationships.`);

const nhipsterRoot = resolveNhipsterRoot();
if (!nhipsterRoot) {
  console.error(
    `[ERROR] Pinned generator-jhipster-nodejs@${EXPECTED_NHIPSTER_VERSION} not found. ` +
      'Set BLOOM_NHIPSTER_ROOT or install generator-jhipster-nodejs@4.2.0 in an isolated directory.',
  );
  process.exit(1);
}

const require = createRequire(import.meta.url);
const nhipsterPkgPath = path.join(nhipsterRoot, 'package.json');
const nhipsterPkg = require(nhipsterPkgPath);
if (nhipsterPkg.version !== EXPECTED_NHIPSTER_VERSION) {
  console.error(
    `[ERROR] Expected generator-jhipster-nodejs@${EXPECTED_NHIPSTER_VERSION}, found ${nhipsterPkg.version} at ${nhipsterRoot}.`,
  );
  process.exit(1);
}

const nhipsterRequire = createRequire(nhipsterPkgPath);
let jhipsterPkgPath;
try {
  jhipsterPkgPath = nhipsterRequire.resolve('generator-jhipster/package.json');
} catch {
  console.error(`[ERROR] generator-jhipster JDL parser could not be resolved from ${nhipsterRoot}.`);
  process.exit(1);
}

const jhipsterRoot = path.dirname(jhipsterPkgPath);
const jhipsterJdlPath = path.join(jhipsterRoot, 'dist', 'lib', 'jdl', 'index.js');

if (!fs.existsSync(jhipsterJdlPath)) {
  console.error(`[ERROR] generator-jhipster JDL parser entrypoint missing at ${jhipsterJdlPath}.`);
  process.exit(1);
}

const jhipsterPkg = require(jhipsterPkgPath);
if (jhipsterPkg.version !== EXPECTED_JHIPSTER_VERSION) {
  console.error(
    `[ERROR] Expected nested generator-jhipster@${EXPECTED_JHIPSTER_VERSION}, found ${jhipsterPkg.version}.`,
  );
  process.exit(1);
}

const { createImporterFromFiles } = await import(pathToFileURL(jhipsterJdlPath).href);
const importer = createImporterFromFiles([jdlPath]);
const importState = importer.import();
const app = Object.values(importState.exportedApplicationsWithEntities || {})[0];
const entityCount = app?.entities?.length ?? Object.keys(importState.exportedEntities || {}).length;

if (!entityCount || entityCount < 1) {
  console.error(`[ERROR] Pinned NHipster parser imported 0 entities from ${jdlPath}.`);
  process.exit(1);
}

console.log(
  `Pinned NHipster ${nhipsterPkg.version} (generator-jhipster ${jhipsterPkg.version}) JDL parser PASSED: ${entityCount} entities parsed cleanly.`,
);
