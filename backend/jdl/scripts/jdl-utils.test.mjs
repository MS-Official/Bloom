import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  crudforgeNaivePlural,
  extractEntitySlice,
  parseMasterJdl,
  pluralizeKebab,
  writeWithOverwriteProtection,
} from './jdl-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const masterJdlPath = path.resolve(__dirname, '..', 'Bloom.jdl');
const validateScriptPath = path.resolve(__dirname, 'validate-jdl.mjs');
const masterJdl = fs.readFileSync(masterJdlPath, 'utf8');

test('master Bloom.jdl contains 24 entities, 32 enums, and uses NHipster-compatible paginate directive', () => {
  const parsed = parseMasterJdl(masterJdl);
  assert.equal(parsed.entities.size, 24);
  assert.equal(parsed.enums.size, 32);
  assert.equal(parsed.unsupportedRelationships.length, 0);
  assert.equal(parsed.diagnostics.filter(d => d.severity === 'error').length, 0);
});

test('flags unsupported pagination directive for pinned NHipster 4.2.0', () => {
  const bad = `${masterJdl}\npagination * with pagination\n`;
  const parsed = parseMasterJdl(bad);
  assert.ok(parsed.diagnostics.some(d => d.target === 'nhipster' && d.severity === 'error'));
});

test('reports unsupported or malformed relationship syntax explicitly instead of silently skipping it', () => {
  const withUnsupportedRel = `
entity Alpha {
  name String required
}
entity Beta {
  title String required
}
relationship ManyToOne {
  Alpha{beta(title) required} to Beta{alphas(name)}
}
`;
  const parsed = parseMasterJdl(withUnsupportedRel);
  assert.equal(parsed.unsupportedRelationships.length, 1);
  assert.ok(
    parsed.diagnostics.some(d => d.severity === 'error' && d.message.includes('Unsupported or malformed ManyToOne relationship syntax')),
  );
});

test('extracts deterministic LifeArea slices for NHipster and CRUDForge', () => {
  const nh = extractEntitySlice(masterJdl, ['LifeArea'], 'nhipster');
  assert.deepEqual(nh.entities, ['LifeArea']);
  assert.match(nh.output, /entity LifeArea \(life_areas\)/);
  assert.match(nh.output, /paginate LifeArea with pagination/);
  assert.match(nh.output, /LifeArea\{owner\(login\) required\} to User with builtInEntity/);

  const cf = extractEntitySlice(masterJdl, ['LifeArea'], 'crudforge');
  assert.deepEqual(cf.entities, ['LifeArea']);
  assert.match(cf.output, /@EnableAudit\nentity LifeArea \{/);
  assert.doesNotMatch(cf.output, /\(life_areas\)/);
  assert.doesNotMatch(cf.output, /builtInEntity/);
  assert.doesNotMatch(cf.output, /paginate/);
});

test('handles relationship-heavy Goal + Milestone + Task slice deterministically with explicit diagnostics', () => {
  const nhA = extractEntitySlice(masterJdl, ['Goal', 'Milestone', 'Task'], 'nhipster');
  const nhB = extractEntitySlice(masterJdl, ['Task', 'Milestone', 'Goal'], 'nhipster');
  assert.equal(nhA.output, nhB.output);
  assert.deepEqual(nhA.entities, ['Goal', 'Milestone', 'Task']);
  assert.ok(nhA.enums.includes('GoalStatus'));
  assert.ok(nhA.enums.includes('MilestoneStatus'));
  assert.ok(nhA.enums.includes('TaskStatus'));
  assert.ok(nhA.enums.includes('TaskPriority'));
  assert.ok(nhA.enums.includes('EffortLevel'));
  // NHipster preserves required relation semantics verbatim
  assert.match(nhA.output, /Milestone\{goal\(title\) required\} to Goal/);
  assert.match(nhA.output, /Task\{goal\(title\)\} to Goal/);
  assert.match(nhA.output, /Task\{parentTask\(title\)\} to Task/);
  // Optional relationships to unselected entities (LifeArea, DailyPlan) are explicitly reported
  assert.ok(nhA.warnings.some(w => w.severity === 'info' && w.message.includes('Omitted optional relationship') && w.message.includes('LifeArea')));

  const cfA = extractEntitySlice(masterJdl, ['Goal', 'Milestone', 'Task'], 'crudforge');
  const cfB = extractEntitySlice(masterJdl, ['Task', 'Goal', 'Milestone'], 'crudforge');
  assert.equal(cfA.output, cfB.output);
  assert.match(cfA.output, /Milestone\{goal\(title\)\} to Goal/);
  // CRUDForge 1.0.3 limitation on `required` inside relationship declarations is explicitly warned
  assert.ok(
    cfA.warnings.some(
      w => w.target === 'crudforge' && w.severity === 'warning' && w.message.includes('rejects "required" inside relationship declarations'),
    ),
  );
  // Optional relations pointing outside slice are explicitly reported
  assert.ok(cfA.warnings.some(w => w.severity === 'info' && w.message.includes('Omitted optional relationship')));
});

test('computes controlled pluralization and flags CRUDForge naive plural mismatches', () => {
  assert.equal(pluralizeKebab('LifeArea'), 'life-areas');
  assert.equal(crudforgeNaivePlural('LifeArea'), 'life-areas');
  assert.equal(pluralizeKebab('JournalEntry'), 'journal-entries');
  assert.equal(crudforgeNaivePlural('JournalEntry'), 'journal-entrys');

  const cf = extractEntitySlice(masterJdl, ['JournalEntry'], 'crudforge');
  assert.ok(cf.warnings.some(w => w.severity === 'warning' && w.message.includes('journal-entrys')));
});

test('enforces overwrite protection unless --force is set', () => {
  const tmpFile = path.join(os.tmpdir(), `bloom-jdl-overwrite-${Date.now()}.jdl`);
  writeWithOverwriteProtection(tmpFile, 'v1', false);
  assert.throws(() => writeWithOverwriteProtection(tmpFile, 'v2', false), /Refusing to overwrite/);
  writeWithOverwriteProtection(tmpFile, 'v2', true);
  assert.equal(fs.readFileSync(tmpFile, 'utf8'), 'v2');
  fs.unlinkSync(tmpFile);
});

test('validate-jdl.mjs fails when pinned parser is missing or when JDL is invalid', () => {
  // 1. Missing pinned parser must fail (never silently skip)
  const missingParser = spawnSync(process.execPath, [validateScriptPath, masterJdlPath], {
    env: { ...process.env, BLOOM_NHIPSTER_ROOT: '/nonexistent/nhipster-root' },
    encoding: 'utf8',
  });
  assert.notEqual(missingParser.status, 0);
  assert.match(missingParser.stderr, /Pinned generator-jhipster-nodejs@4\.2\.0 not found/);

  // 2. Invalid JDL syntax must fail pinned NHipster parser
  const invalidJdlPath = path.join(os.tmpdir(), `bloom-invalid-${Date.now()}.jdl`);
  fs.writeFileSync(invalidJdlPath, 'entity Broken {\n  name String required(\n}\n', 'utf8');
  try {
    const invalidRun = spawnSync(process.execPath, [validateScriptPath, invalidJdlPath], {
      env: process.env,
      encoding: 'utf8',
    });
    assert.notEqual(invalidRun.status, 0);
  } finally {
    fs.unlinkSync(invalidJdlPath);
  }
});
