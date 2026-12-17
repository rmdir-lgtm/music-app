// Shared by every test file. Runs inside the page's own script (see run.js), so the
// page's functions and variables are in scope.

function test(name, fn) {
  try {
    fn();
    results.push({ name });
  } catch (e) {
    results.push({ name, error: e.stack || String(e) });
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || "assertion failed");
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) throw new Error(`${msg || "values differ"}: expected ${expected}, got ${actual}`);
}

// Timers are queued instead of waiting in real time (the app pauses 2 s between cards);
// flushTimers() runs everything that is due.
const pendingTimers = [];
let lastTimerId = 0;
window.setTimeout = fn => {
  pendingTimers.push({ id: ++lastTimerId, fn });
  return lastTimerId;
};
window.clearTimeout = id => {
  const i = pendingTimers.findIndex(t => t.id === id);
  if (i >= 0) pendingTimers.splice(i, 1);
};
function flushTimers() {
  while (pendingTimers.length) pendingTimers.shift().fn();
}

// ----- Read mode helpers -----

function setFilters(level, clef, maxNotes) {
  document.getElementById("levelSelect").value = String(level);
  document.getElementById("clefSelect").value = clef;
  document.getElementById("maxNotesSelect").value = String(maxNotes);
  onFilterChange();
}

function currentSetting() {
  const f = getFilters();
  return `${f.level}/${f.clef}/${f.maxNotes}`;
}

// Stand-in for a piano key or clef button element
function fakeKey(midi) {
  return { getAttribute: () => String(midi), classList: { add() {}, remove() {} } };
}

// Answer the card on screen correctly; with `withMistake`, press one wrong key first
function answerCurrent(withMistake) {
  const ch = roundChallenges[currentIndex];
  if (ch.type === "clef") {
    if (withMistake) handleClefGuess({ getAttribute: () => (ch.answer === "treble" ? "bass" : "treble"), classList: { add() {}, remove() {} } });
    handleClefGuess({ getAttribute: () => ch.answer, classList: { add() {}, remove() {} } });
  } else {
    if (withMistake) handleKeyGuess(fakeKey([46, 49, 51, 54].find(k => !ch.notes.includes(k))));
    ch.notes.slice().reverse().forEach(m => handleKeyGuess(fakeKey(m)));   // any order is accepted
  }
  assert(isTransitioning, `card ${ch.id} was not accepted`);
  flushTimers();
}

// Play the round on screen to the end. Returns the cards it started with.
function playRound(mistakeAtIndex) {
  const cards = roundChallenges.slice();
  let n = 0;
  while (currentIndex < roundChallenges.length) {
    answerCurrent(n === mistakeAtIndex);
    n++;
  }
  return cards;
}

// Small repeatable random number generator, so a failure can be reproduced
function makeRandom(seed) {
  let s = seed;
  return n => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s % n;
  };
}
