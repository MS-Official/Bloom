#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { extractEntitySlice, writeWithOverwriteProtection } from './jdl-utils.mjs';

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const jdlPath = path.resolve(getArg('--jdl', 'backend/jdl/Bloom.jdl'));
const entitiesArg = getArg('--entities', getArg('--entity', 'LifeArea'));
const target = getArg('--target', 'nhipster');
const outPath = getArg('--out', '');
const force = args.includes('--force');

const entities = entitiesArg
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

const jdlContent = fs.readFileSync(jdlPath, 'utf8');
const result = extractEntitySlice(jdlContent, entities, target);

if (outPath) {
  writeWithOverwriteProtection(path.resolve(outPath), result.output, force);
  console.log(`Wrote ${target} JDL for [${result.entities.join(', ')}] to ${outPath}`);
} else {
  process.stdout.write(result.output);
}

for (const w of result.warnings) {
  console.error(`[${w.target}:${w.severity}] ${w.message}`);
}
