#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseMasterJdl } from './jdl-utils.mjs';

const jdlPath = path.resolve(process.argv[2] || 'backend/jdl/Bloom.jdl');
const content = fs.readFileSync(jdlPath, 'utf8');
const parsed = parseMasterJdl(content);

const errors = parsed.diagnostics.filter(d => d.severity === 'error');
if (errors.length > 0) {
  for (const err of errors) console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}

console.log(`Static JDL check passed: ${parsed.entities.size} entities, ${parsed.enums.size} enums, ${parsed.relationships.length} relationships.`);

// Validate against pinned global NHipster 4.2.0 (generator-jhipster 9.4.0) parser when available
const pinnedJhipsterJdlPath = '/opt/homebrew/lib/node_modules/generator-jhipster-nodejs/node_modules/generator-jhipster/dist/lib/jdl/index.js';
if (fs.existsSync(pinnedJhipsterJdlPath)) {
  const { createImporterFromFiles } = await import(pinnedJhipsterJdlPath);
  const importer = createImporterFromFiles([jdlPath]);
  const importState = importer.import();
  const app = Object.values(importState.exportedApplicationsWithEntities || {})[0];
  const entityCount = app?.entities?.length ?? Object.keys(importState.exportedEntities || {}).length;
  console.log(`Pinned NHipster 4.2.0 JDL parser PASSED: ${entityCount} entities parsed cleanly.`);
} else {
  const fallbackPkg = '/opt/homebrew/lib/node_modules/generator-jhipster-nodejs/package.json';
  if (fs.existsSync(fallbackPkg)) {
    const require = createRequire(import.meta.url);
    const pkg = require(fallbackPkg);
    console.log(`Found generator-jhipster-nodejs@${pkg.version} (using CLI parser check via nhipster jdl --dry-run if needed).`);
  } else {
    console.log('Global generator-jhipster-nodejs not installed in this environment; static JDL syntax check passed.');
  }
}
