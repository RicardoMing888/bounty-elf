'use strict';
/**
 * Bounty Elf core logic: pure functions, zero dependencies.
 * An "agent" here is deliberately deterministic and explainable:
 * every ranking decision carries human-readable reasons, so the
 * daily plan can be audited instead of trusted blindly.
 */

const HOUR = 3600e3;
const DAY = 24 * HOUR;

function hoursLeft(task, now = Date.now()) {
  return (new Date(task.dueAt).getTime() - now) / HOUR;
}

/**
 * Score an open task. Higher = do it sooner.
 * Components: urgency (dominant), prize at stake (log-scaled so a
 * $2,500 prize doesn't bury a deadline tonight), effort (quick wins
 * get a small nudge), and a hard-stop penalty flag (tasks needing a
 * human-only step are surfaced separately, not silently ranked top).
 */
function scoreTask(task, now = Date.now()) {
  const reasons = [];
  if (task.status === 'done') return { score: -Infinity, reasons: ['already done'] };
  const h = hoursLeft(task, now);
  let score = 0;

  if (h < 0) {
    score += 1000 + Math.min(200, -h * 2);
    reasons.push(`overdue by ${fmtDuration(-h)}`);
  } else if (h <= 6) {
    score += 800 - h * 20;
    reasons.push(`due in ${fmtDuration(h)} — tonight territory`);
  } else if (h <= 24) {
    score += 600 - h * 8;
    reasons.push(`due in ${fmtDuration(h)}`);
  } else if (h <= 72) {
    score += 400 - h * 2;
    reasons.push(`due in ${fmtDuration(h)}`);
  } else if (h <= 24 * 7) {
    score += 200 - h / 4;
    reasons.push(`due in ${fmtDuration(h)}`);
  } else {
    score += Math.max(0, 60 - h / 24);
    reasons.push(`due in ${fmtDuration(h)} — plenty of runway`);
  }

  const prize = Number(task.prizeUsd) || 0;
  if (prize > 0) {
    const pts = Math.round(Math.log10(prize + 1) * 40);
    score += pts;
    reasons.push(`$${prize.toLocaleString('en-US')} at stake (+${pts})`);
  }

  const effort = Number(task.effortHours);
  if (Number.isFinite(effort) && effort > 0) {
    if (effort <= 1) { score += 25; reasons.push('quick win (≤1h)'); }
    else if (effort >= 8) { score -= 15; reasons.push('big lift (≥8h) — start early or split it'); }
    // Feasibility alarm: not enough waking hours left for the effort.
    if (h > 0 && effort > h * 0.7) {
      score += 150;
      reasons.push(`⚠ ~${effort}h of work but only ${fmtDuration(h)} left`);
    }
  }

  if (task.hardStop) {
    reasons.push(`hard stop: ${task.hardStop} (needs a human)`);
  }
  return { score: Math.round(score), reasons, hoursLeft: h };
}

function fmtDuration(hours) {
  const abs = Math.abs(hours);
  if (abs < 1) return `${Math.max(1, Math.round(abs * 60))}m`;
  if (abs < 48) return `${Math.round(abs)}h`;
  return `${Math.round(abs / 24)}d`;
}

function enrich(tasks, now = Date.now()) {
  return tasks.map((t) => ({ ...t, ...scoreTask(t, now) }));
}

/** Build the elf's daily plan from a task list. */
function buildPlan(tasks, now = Date.now()) {
  const open = enrich(tasks.filter((t) => t.status !== 'done'), now)
    .sort((a, b) => b.score - a.score);
  const done = tasks.filter((t) => t.status === 'done');
  const overdue = open.filter((t) => t.hoursLeft < 0);
  const due24h = open.filter((t) => t.hoursLeft >= 0 && t.hoursLeft <= 24);
  const dueWeek = open.filter((t) => t.hoursLeft > 24 && t.hoursLeft <= 24 * 7);
  const hardStops = open.filter((t) => t.hardStop);
  const quickWins = open.filter(
    (t) => Number(t.effortHours) > 0 && Number(t.effortHours) <= 1 && t.hoursLeft <= 24 * 7 && t.hoursLeft >= 0
  );
  const prizeAtStake7d = open
    .filter((t) => t.hoursLeft <= 24 * 7)
    .reduce((sum, t) => sum + (Number(t.prizeUsd) || 0), 0);

  let verdict;
  if (open.length === 0) verdict = 'All clear. The elf is knitting. 🧶';
  else if (overdue.length > 0) verdict = `${overdue.length} overdue — rescue mode: submit something imperfect today, polish never.`;
  else if (due24h.length > 0) verdict = `${due24h.length} deadline(s) in the next 24h. Top of the list first, everything else is decoration.`;
  else verdict = 'No fires today. Bank progress on the top item while it is still cheap.';

  return {
    generatedAt: new Date(now).toISOString(),
    verdict,
    focusTop3: open.slice(0, 3),
    overdue,
    due24h,
    dueWeek,
    quickWins,
    hardStops,
    openCount: open.length,
    doneCount: done.length,
    prizeAtStake7d,
    allOpen: open,
  };
}

/**
 * Parse a one-line quick-add, e.g.
 *   "Submit Hack-mas entry by 2027-01-01 prize $2500 effort 3h"
 *   "Post demo tomorrow $1000 1h"
 *   "交 Hack-mas 作品 2027-01-01 奖金2500 用时3小时"
 * Unrecognised text becomes the title; missing date defaults to +3 days
 * and is flagged via `assumedDue` so the UI can show it was a guess.
 */
function parseQuickAdd(text, now = Date.now()) {
  if (!text || !String(text).trim()) throw new Error('empty quick-add text');
  let s = ` ${String(text).trim()} `;
  let dueAt = null;
  let assumedDue = false;

  const iso = s.match(/(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (iso) {
    dueAt = new Date(`${iso[1]}T${iso[2] || '23:59'}:00`).toISOString();
    s = s.replace(iso[0], ' ');
  } else if (/\b(tomorrow|明天)\b/i.test(s)) {
    dueAt = new Date(now + DAY).toISOString();
    s = s.replace(/\b(tomorrow|明天)\b/i, ' ');
  } else if (/\b(today|tonight|今天|今晚)\b/i.test(s)) {
    dueAt = new Date(now + 6 * HOUR).toISOString();
    s = s.replace(/\b(today|tonight|今天|今晚)\b/i, ' ');
  } else {
    const inDays = s.match(/\bin\s+(\d+)\s*(?:d|days?)\b/i) || s.match(/(\d+)\s*天后/);
    if (inDays) {
      dueAt = new Date(now + Number(inDays[1]) * DAY).toISOString();
      s = s.replace(inDays[0], ' ');
    }
  }
  if (!dueAt) {
    dueAt = new Date(now + 3 * DAY).toISOString();
    assumedDue = true;
  }

  let prizeUsd = 0;
  const prize = s.match(/(?:prize|奖金|奖池)?\s*\$\s*([\d,]+(?:\.\d+)?)/i)
    || s.match(/(?:prize|奖金|奖池)\s*([\d,]+)/i);
  if (prize) {
    prizeUsd = Number(prize[1].replace(/,/g, ''));
    s = s.replace(prize[0], ' ');
  }

  let effortHours = null;
  const effort = s.match(/(?:effort|用时)?\s*(\d+(?:\.\d+)?)\s*(?:hours?|h|小时)(?![a-z])/i);
  if (effort) {
    effortHours = Number(effort[1]);
    s = s.replace(effort[0], ' ');
  }

  const title = s
    .replace(/\b(by|due|deadline|prize|effort)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-–—:：,，\s]+|[-–—:：,，\s]+$/g, '');
  if (!title) throw new Error('could not find a title in quick-add text');

  return { title, dueAt, assumedDue, prizeUsd, effortHours, status: 'open' };
}

/** Render the daily brief as Markdown (this is what gets filed to Box). */
function renderBrief(plan) {
  const line = (t) =>
    `- [ ] **${t.title}** — due ${t.dueAt.slice(0, 16).replace('T', ' ')}` +
    (t.prizeUsd ? ` · $${Number(t.prizeUsd).toLocaleString('en-US')}` : '') +
    `\n  - why: ${t.reasons.join('; ')}`;
  const section = (name, items) =>
    items.length ? `\n## ${name}\n${items.map(line).join('\n')}\n` : '';
  return [
    `# 🎄 Bounty Elf daily brief — ${plan.generatedAt.slice(0, 10)}`,
    '',
    `> ${plan.verdict}`,
    '',
    `Open: ${plan.openCount} · Done: ${plan.doneCount} · Prize at stake (7d): $${plan.prizeAtStake7d.toLocaleString('en-US')}`,
    section('🎯 Focus top 3', plan.focusTop3),
    section('🚨 Overdue', plan.overdue),
    section('⏰ Due in 24h', plan.due24h),
    section('📅 Due this week', plan.dueWeek),
    section('⚡ Quick wins', plan.quickWins),
    section('🛑 Hard stops (need a human)', plan.hardStops),
    '',
    '_Filed by Bounty Elf, the deadline elf in the ugly sweater._',
    '',
  ].join('\n');
}

/** Short spoken summary for Deepgram TTS (keep it under ~60s of speech). */
function spokenSummary(plan) {
  if (!plan.focusTop3.length) return 'All clear. No open deadlines. The elf is knitting.';
  const top = plan.focusTop3
    .map((t, i) => t.hoursLeft < 0
      ? `Number ${i + 1}: ${t.title}, overdue by ${fmtDuration(-t.hoursLeft)}.`
      : `Number ${i + 1}: ${t.title}, due in ${fmtDuration(t.hoursLeft)}.`)
    .join(' ');
  return `Bounty Elf report. ${plan.verdict} ${top} Prize at stake this week: ${plan.prizeAtStake7d} dollars.`;
}

module.exports = { scoreTask, buildPlan, parseQuickAdd, renderBrief, spokenSummary, fmtDuration };
