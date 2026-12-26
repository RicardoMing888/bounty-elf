'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildPlan, parseQuickAdd, renderBrief, spokenSummary, scoreTask } = require('../lib/elf');

const NOW = new Date('2026-12-26T12:00:00Z').getTime();
const H = 3600e3, D = 24 * H;
const task = (title, offset, extra = {}) => ({
  id: title, title, dueAt: new Date(NOW + offset).toISOString(),
  prizeUsd: 0, effortHours: null, status: 'open', ...extra,
});

test('overdue beats due-tonight beats next-week', () => {
  const plan = buildPlan([
    task('next week', 6 * D, { prizeUsd: 2500 }),
    task('tonight', 5 * H),
    task('overdue', -3 * H),
  ], NOW);
  assert.deepEqual(plan.allOpen.map((t) => t.title), ['overdue', 'tonight', 'next week']);
  assert.equal(plan.overdue.length, 1);
  assert.match(plan.verdict, /rescue mode/);
});

test('prize and feasibility alarm raise score with reasons', () => {
  const plain = scoreTask(task('a', 2 * D), NOW);
  const rich = scoreTask(task('b', 2 * D, { prizeUsd: 2500, effortHours: 40 }), NOW);
  assert.ok(rich.score > plain.score);
  assert.ok(rich.reasons.some((r) => r.includes('$2,500')));
  assert.ok(rich.reasons.some((r) => r.includes('⚠')));
});

test('done tasks excluded; prize-at-stake sums 7d open only', () => {
  const plan = buildPlan([
    task('soon', 1 * D, { prizeUsd: 1000 }),
    task('far', 30 * D, { prizeUsd: 9999 }),
    { ...task('finished', 1 * D, { prizeUsd: 500 }), status: 'done' },
  ], NOW);
  assert.equal(plan.openCount, 2);
  assert.equal(plan.doneCount, 1);
  assert.equal(plan.prizeAtStake7d, 1000);
});

test('quick-add parses ISO date, prize, effort (EN)', () => {
  const p = parseQuickAdd('Submit Hack-mas entry by 2027-01-01 prize $2,500 effort 2h', NOW);
  assert.equal(p.title, 'Submit Hack-mas entry');
  assert.equal(p.dueAt.slice(0, 10), '2027-01-01');
  assert.equal(p.prizeUsd, 2500);
  assert.equal(p.effortHours, 2);
  assert.equal(p.assumedDue, false);
});

test('quick-add parses tomorrow / Chinese, flags assumed date', () => {
  const t = parseQuickAdd('Post demo tomorrow $1000 1h', NOW);
  assert.equal(t.title, 'Post demo');
  assert.equal(new Date(t.dueAt).getTime(), NOW + D);
  const zh = parseQuickAdd('交作品 2027-01-01 奖金2500 用时3小时', NOW);
  assert.equal(zh.prizeUsd, 2500);
  assert.equal(zh.effortHours, 3);
  const assumed = parseQuickAdd('Water the reindeer', NOW);
  assert.equal(assumed.assumedDue, true);
  assert.throws(() => parseQuickAdd('   ', NOW), /empty/);
});

test('brief and spoken summary mention top task', () => {
  const plan = buildPlan([task('Ship it', 4 * H, { prizeUsd: 2500 })], NOW);
  const brief = renderBrief(plan);
  assert.match(brief, /Bounty Elf daily brief/);
  assert.match(brief, /Ship it/);
  assert.match(spokenSummary(plan), /Number 1: Ship it, due in 4h/);
});
