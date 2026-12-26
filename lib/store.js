'use strict';
/** Tiny JSON-file store. On a Sprite the disk persists across sleeps,
 *  so tasks survive restarts with zero database setup. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const HOUR = 3600e3;
const DAY = 24 * HOUR;

/** Seed deadlines are relative to first run so the demo always shows
 *  an overdue item, a tonight item, and a this-week item. */
function seedTasks(now = Date.now()) {
  const mk = (title, offsetMs, prizeUsd, effortHours, extra = {}) => ({
    id: crypto.randomUUID(),
    title,
    dueAt: new Date(now + offsetMs).toISOString(),
    prizeUsd,
    effortHours,
    status: 'open',
    createdAt: new Date(now).toISOString(),
    ...extra,
  });
  return [
    mk('Rescue: submit yesterday\'s giveaway entry form', -5 * HOUR, 50, 0.5),
    mk('Record 60s demo video for Hack-mas entry', 6 * HOUR, 0, 1.5),
    mk('Post demo on X and tag @flydotio', 20 * HOUR, 1000, 0.5,
      { hardStop: 'public post as you — needs your approval' }),
    mk('Submit Hack-mas entry (code link + demo + description)', 3 * DAY, 2500, 2),
    mk('File daily brief to Box via connector', 2 * DAY, 1500, 1),
    mk('Polish ugly-sweater UI (more tinsel, worse taste)', 5 * DAY, 0, 3),
    { ...mk('Register Fly.io account', -2 * DAY, 0, 0.5), status: 'done' },
  ];
}

function createStore(file) {
  const dataFile = file || process.env.DATA_FILE
    || path.join(__dirname, '..', 'data', 'tasks.json');
  let tasks;
  try {
    tasks = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    if (!Array.isArray(tasks)) throw new Error('tasks file is not an array');
  } catch {
    tasks = seedTasks();
    persist();
  }
  function persist() {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(tasks, null, 2));
  }
  return {
    file: dataFile,
    list: () => [...tasks],
    add(task) {
      const t = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: 'open', ...task };
      tasks.push(t);
      persist();
      return t;
    },
    update(id, patch) {
      const t = tasks.find((x) => x.id === id);
      if (!t) return null;
      Object.assign(t, patch);
      persist();
      return t;
    },
    remove(id) {
      const before = tasks.length;
      tasks = tasks.filter((x) => x.id !== id);
      if (tasks.length !== before) persist();
      return tasks.length !== before;
    },
  };
}

module.exports = { createStore, seedTasks };
