// Read mode: the challenge list, round rules and the automatic progression.

const noteCards = ALL_CHALLENGES.filter(c => c.type === "notes");
const ALL_SETTINGS = [];
[1, 2, 3, 4].forEach(level => ["treble", "bass", "all"].forEach(clef => {
  for (let n = 1; n <= MAX_NOTES_BY_LEVEL[level]; n++) ALL_SETTINGS.push({ level, clef, maxNotes: n });
}));

test("challenge list: sizes and unique ids", () => {
  assertEqual(new Set(ALL_CHALLENGES.map(c => c.id)).size, ALL_CHALLENGES.length, "duplicate ids");
  assertEqual(Object.keys(NOTE_INFO).length, 20, "natural notes A2..F5");
  assertEqual(ALL_CHALLENGES.filter(c => c.type === "clef").length, 2, "clef cards");
  assertEqual(noteCards.filter(c => !c.acc).length, 126, "natural cards");
  assertEqual(noteCards.filter(c => c.acc).length, 276, "sharp / flat cards");
});

test("every card uses keys on the keyboard, lowest first", () => {
  noteCards.forEach(c => {
    c.notes.forEach((m, i) => {
      assert(m >= READ_MIN_MIDI && m <= READ_MAX_MIDI, `${c.id}: key ${m} is off the keyboard`);
      assert(i === 0 || m > c.notes[i - 1], `${c.id}: notes not ascending`);
    });
  });
});

test("chords are triads no wider than a 6th, with no 2nds and no tritone", () => {
  noteCards.filter(c => c.noteCount === 3).forEach(c => {
    const steps = c.notes.map((m, i) => getStaffInfo(m - (c.acc ? c.acc[i] : 0), c.clef).step);
    assert(steps[2] - steps[0] <= 5, `${c.id}: wider than a 6th`);
    assert(steps[1] - steps[0] >= 2 && steps[2] - steps[1] >= 2, `${c.id}: contains a 2nd`);
    c.notes.forEach((a, i) => c.notes.slice(i + 1).forEach(b => assert((b - a) % 12 !== 6, `${c.id}: tritone`)));
  });
});

test("sharp / flat cards: one kind per card, always a black key", () => {
  noteCards.filter(c => c.acc).forEach(c => {
    const kinds = new Set(c.acc.filter(a => a));
    assertEqual(kinds.size, 1, `${c.id}: mixes sharps and flats`);
    c.acc.forEach((a, i) => {
      if (a) assert(!NATURAL_PCS.includes(c.notes[i] % 12), `${c.id}: altered note is a white key`);
    });
    assertEqual(c.level, 4, `${c.id}: level`);
  });
});

test("every card draws, with labels and a wrong note, without broken numbers", () => {
  ALL_CHALLENGES.forEach(c => {
    const svg = renderStaffSVG(c, new Set(c.notes || []), c.notes ? 61 : null);
    assert(!/NaN|undefined/.test(svg), `${c.id}: bad SVG`);
  });
});

test("what each level offers", () => {
  const size = (level, clef, maxNotes) => filteredPool({ level, clef, maxNotes }).length;
  assertEqual(size(1, "treble", 1), 5, "Level 1 treble: both clef cards + 3 landmarks");
  assertEqual(size(1, "bass", 1), 5, "Level 1 bass");
  assertEqual(size(1, "all", 1), 8, "Level 1 all");
  assertEqual(size(2, "treble", 1), 8, "Level 2 treble singles");
  assertEqual(size(2, "treble", 2), 33, "Level 2 treble with intervals");
  assertEqual(size(3, "treble", 1), 11, "Level 3 treble singles: every natural C4..F5");
  assertEqual(size(3, "all", 3), 126, "Level 3: every natural card");
  assertEqual(size(4, "all", 3), 336, "Level 4");
  [2, 3, 4].forEach(level => assert(
    !filteredPool({ level, clef: "all", maxNotes: 3 }).some(c => c.type === "clef"), `clef card at Level ${level}`));
  const landmarks = filteredPool({ level: 1, clef: "all", maxNotes: 1 }).filter(c => c.type === "notes").map(c => c.id).sort();
  assertEqual(landmarks.join(" "), "b_c3 b_c4 b_f3 t_c4 t_c5 t_g4", "landmark notes");
});

test("every card can be reached at some setting", () => {
  const reachable = new Set();
  ALL_SETTINGS.forEach(f => filteredPool(f).forEach(c => reachable.add(c.id)));
  assertEqual(reachable.size, ALL_CHALLENGES.length, "reachable cards");
});

test("a round: up to 10 different cards that match the filters", () => {
  ALL_SETTINGS.forEach(f => {
    for (let i = 0; i < 30; i++) {
      setFilters(f.level, f.clef, f.maxNotes);
      const pool = filteredPool(f);
      const label = `${f.level}/${f.clef}/${f.maxNotes}`;
      assertEqual(roundChallenges.length, Math.min(10, pool.length), `${label}: round length`);
      assertEqual(new Set(roundChallenges.map(c => c.id)).size, roundChallenges.length, `${label}: repeated card`);
      assert(roundChallenges.every(c => pool.includes(c)), `${label}: card outside the filters`);
      if (f.level === 4) assertEqual(roundChallenges.filter(c => c.acc).length, 8, `${label}: sharp / flat share`);
    }
  });
});

test("Max Note Count is capped by level", () => {
  setFilters(3, "treble", 3);
  setFilters(1, "treble", 3);
  assertEqual(document.getElementById("maxNotesSelect").value, "1", "Level 1 cap");
  assert(document.querySelector('#maxNotesSelect option[value="2"]').disabled, "2 Notes not greyed out at Level 1");
  setFilters(2, "treble", 3);
  assertEqual(document.getElementById("maxNotesSelect").value, "2", "Level 2 cap");
});

test("notes are accepted in any order; pressing a found note again is not a mistake", () => {
  setFilters(3, "treble", 3);
  currentIndex = roundChallenges.findIndex(c => c.noteCount === 3);
  const ch = roundChallenges[currentIndex];
  handleKeyGuess(fakeKey(ch.notes[2]));
  handleKeyGuess(fakeKey(ch.notes[2]));
  handleKeyGuess(fakeKey(ch.notes[0]));
  assert(matchedSet.size === 2 && !isTransitioning && !currentChallengeHadError, "after two notes");
  handleKeyGuess(fakeKey(ch.notes[1]));
  assert(isTransitioning && !currentChallengeHadError, "after the last note");
  flushTimers();
});

test("a missed card comes back once, at the end of the round", () => {
  setFilters(2, "treble", 2);
  const cards = playRound(3);
  assertEqual(roundChallenges.length, cards.length + 1, "round grew by one");
  assertEqual(roundChallenges[roundChallenges.length - 1].id, cards[3].id, "retry is the missed card");
});

test("the rounds-completed counter goes up once per finished round", () => {
  setFilters(1, "treble", 1);
  const before = roundsCompleted;
  playRound();
  assertEqual(roundsCompleted, before + 1, "counter");
  assert(document.getElementById("roundsCompletedText").textContent.includes(String(before + 1)), "counter text");
});

test("automatic progression from Level 1 to the end", () => {
  setFilters(1, "treble", 1);
  const visited = [];   // one entry per setting: { setting, rounds: ["new" | "review", ...] }
  for (let guard = 0; guard < 500; guard++) {
    const setting = currentSetting();
    if (!visited.length || visited[visited.length - 1].setting !== setting) {
      if (visited.some(v => v.setting === setting)) break;   // back on the last setting: done
      visited.push({ setting, rounds: [] });
    }
    const entry = visited[visited.length - 1];
    const wasReview = roundIsReview;
    const seenBefore = new Set(seenIds);
    const pool = filteredPool(getFilters());
    const cards = playRound(guard % 4 === 0 ? 1 : -1);

    assertEqual(cards.length, Math.min(10, pool.length), `${setting}: round length`);
    assertEqual(new Set(cards.map(c => c.id)).size, cards.length, `${setting}: repeated card`);
    if (wasReview) {
      assert(cards.every(c => seenBefore.has(c.id)), `${setting}: review round shows an unseen card`);
    } else {
      const fresh = cards.filter(c => !seenBefore.has(c.id)).length;
      assertEqual(fresh, Math.min(10, pool.length - seenBefore.size), `${setting}: new cards in the round`);
    }
    entry.rounds.push(wasReview ? "review" : "new");
    if (entry.rounds.length > 60) throw new Error(`${setting}: never moves on`);
    if (currentSetting() === "4/all/3" && wasReview) break;
    nextRound();
  }

  assertEqual(visited.map(v => v.setting).join(" "),
    "1/treble/1 1/bass/1 1/all/1 " +
    "2/treble/1 2/treble/2 2/bass/1 2/bass/2 2/all/1 2/all/2 " +
    "3/treble/2 3/treble/3 3/bass/2 3/bass/3 3/all/2 3/all/3 " +
    "4/treble/1 4/treble/2 4/treble/3 4/bass/1 4/bass/2 4/bass/3 4/all/1 4/all/2 4/all/3",
    "order of settings");

  visited.forEach(v => {
    const level = parseInt(v.setting, 10);
    const reviews = v.rounds.filter(r => r === "review").length;
    const news = v.rounds.length - reviews;
    if (level <= 2) {
      assertEqual(reviews, 0, `${v.setting}: Levels 1-2 have no review round`);
    } else {
      assertEqual(reviews, 1, `${v.setting}: one review round`);
      assertEqual(v.rounds[v.rounds.length - 1], "review", `${v.setting}: review comes last`);
    }
    if (level === 4) assert(news <= MAX_NEW_ROUNDS_BY_LEVEL[4], `${v.setting}: ${news} new rounds`);
  });
  const level4Rounds = visited.filter(v => v.setting[0] === "4").reduce((n, v) => n + v.rounds.length, 0);
  assert(level4Rounds <= 9 * (MAX_NEW_ROUNDS_BY_LEVEL[4] + 1), `Level 4 took ${level4Rounds} rounds`);
});

test("after the last setting it carries on with new cards instead of stopping", () => {
  setFilters(4, "all", 3);
  for (let i = 0; i < MAX_NEW_ROUNDS_BY_LEVEL[4]; i++) {
    assert(!roundIsReview, "review came early");
    playRound();
    nextRound();
  }
  assert(roundIsReview, "review after the capped new rounds");
  playRound();
  nextRound();
  assertEqual(currentSetting(), "4/all/3", "stays on the last setting");
  assert(!roundIsReview, "new cards again");
});

test("changing a dropdown by hand starts that setting from scratch", () => {
  setFilters(2, "treble", 1);
  playRound();
  assert(seenIds.size > 0, "nothing seen");
  setFilters(2, "bass", 1);
  assertEqual(seenIds.size, 0, "seen list");
  assert(!roundIsReview, "review flag");
});
