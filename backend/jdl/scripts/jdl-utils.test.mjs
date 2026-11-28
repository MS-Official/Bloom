import assert from 'node:assert/strict';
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
const masterJdl = fs.readFileSync(masterJdlPath, 'utf8');

test('master Bloom.jdl contains 24 entities, 32 enums, and uses NHipster-compatible paginate directive', () => {
  const parsed = parseMasterJdl(masterJdl);
  assert.equal(parsed.entities.size, 24);
  assert.equal(parsed.enums.size, 32);
  assert.equal(parsed.diagnostics.filter(d => d.severity === 'error').length, 0);
});

test('flags unsupported pagination directive for pinned NHipster 4.2.0', () => {
  const bad = `${masterJdl}\npagination * with pagination\n`;
  const parsed = parseMasterJdl(bad);
  assert.ok(parsed.diagnostics.some(d => d.target === 'nhipster' && d.severity === 'error'));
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

test('preserves referenced enums and transitive required relationships', () => {
  const cf = extractEntitySlice(masterJdl, ['Milestone'], 'crudforge');
  assert.deepEqual(cf.entities, ['Goal', 'Milestone']);
  assert.ok(cf.enums.includes('MilestoneStatus'));
  assert.ok(cf.enums.includes('GoalStatus'));
  assert.match(cf.output, /Milestone\{goal\(title\)\} to Goal/);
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

test('CRUDForge pagination-envelope & version-propagation adapter fixture contract', () => {
  // Simulates the planned Angular HttpInterceptor adapting Bloom ADR-002 envelope for CRUDForge 1.0.3
  const bloomApiResponse = {
    data: [{ id: 1, name: 'Health', sortOrder: 0, isArchived: false, version: 3 }],
    meta: { page: 0, size: 20, total: 42, totalPages: 3 },
  };

  const adaptEnvelopeForCrudForge = responseBody => {
    if (responseBody && Array.isArray(responseBody.data) && responseBody.meta && typeof responseBody.meta.total === 'number') {
      return {
        body: responseBody.data,
        headers: { 'X-Total-Count': String(responseBody.meta.total) },
      };
    }
    return { body: responseBody, headers: {} };
  };

  const adapted = adaptEnvelopeForCrudForge(bloomApiResponse);
  assert.equal(adapted.headers['X-Total-Count'], '42');
  assert.equal(adapted.body.length, 1);
  assert.equal(adapted.body[0].id, 1);
  assert.equal(adapted.body[0].version, 3);
});
