import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generatePassword } from '../src/lib/passwords.js';
import { buildSeed, uid } from '../src/seed/sampleData.js';

test('generated sample passwords are long, mixed and unique', () => {
  const set = new Set(Array.from({ length: 200 }, () => generatePassword()));
  assert.equal(set.size, 200);
  for (const p of set) { assert.ok(p.length >= 16); assert.match(p, /[A-Z]/); assert.match(p, /[a-z]/); assert.match(p, /\d/); assert.match(p, /[#$%&*?!]/); }
});
test('sample seed is deterministic, idempotent and fully flagged sample-safe', () => {
  const a = buildSeed(new Date('2026-12-02T10:00:00Z')), b = buildSeed(new Date('2026-12-02T10:00:00Z'));
  assert.deepEqual(a.users.map(u => u.id), b.users.map(u => u.id)); assert.equal(a.tables.attendance.length, b.tables.attendance.length);
  assert.equal(new Set(a.tables.attendance.map(r => r.id)).size, a.tables.attendance.length, 'no duplicate attendance ids');
  assert.deepEqual([a.users.filter(u => u.role === 'admin').length, a.users.filter(u => u.role === 'teacher').length, a.users.filter(u => u.role === 'student').length], [1, 3, 8]);
  assert.ok(a.users.every(u => /@gutech-sample\.example\.com$/.test(u.email)), 'only fictional sample email addresses');
  assert.ok(a.tables.attendance.every(r => ['present', 'late', 'absent', 'excused'].includes(r.status as string)));
  assert.ok(a.tables.marks.some(m => m.published === false) && a.tables.marks.some(m => m.published === true));
  assert.equal(uid('x'), uid('x'));
});
