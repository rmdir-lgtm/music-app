// Play mode: note lengths, measures, entry modes, the staff drawing and audio clips.

setMode("play");

function resetPlay() {
  stopPlayback();
  curDur = 1;
  timeSig = 4;
  entryMode = "single";
  restartComposition();
}

// The staff as it stands now, and as a from-scratch redraw would make it
function staffSnapshot() {
  return gs.svg.outerHTML + "#" + document.getElementById("gsHead").innerHTML;
}
function rebuiltSnapshot() {
  gs = null;
  gsHeadKey = "";
  renderPlay();
  return staffSnapshot();
}

test("Single mode: each key writes one note and moves on", () => {
  resetPlay();
  [60, 62, 64].forEach(handlePlayKey);
  assertEqual(seq.length, 4, "three notes and an empty beat");
  assertEqual(playActive, 3, "cursor");
  assertEqual(seq.slice(0, 3).map(e => e.notes.join()).join(" "), "60 62 64", "notes");
});

test("Chord mode: keys stack on the beat, a second tap removes, the cursor stays", () => {
  resetPlay();
  setEntryMode("chord");
  [55, 59, 60].forEach(handlePlayKey);
  assertEqual(playActive, 0, "cursor");
  assertEqual(seq[0].notes.join(), "55,59,60", "stacked");
  handlePlayKey(59);
  assertEqual(seq[0].notes.join(), "55,60", "removed");
  selectBeatAt(layoutSeq().total);   // tap the dotted box
  assertEqual(playActive, 1, "advanced by the next-beat box");
});

test("the selected length carries forward and never alters a written beat", () => {
  resetPlay();
  setDuration(2);
  handlePlayKey(60);
  handlePlayKey(62);
  assertEqual(seq[0].dur + "," + seq[1].dur, "2,2", "carried forward");
  selectBeatAt(0);
  setDuration(1);
  assertEqual(seq[0].dur, 2, "written beat changed by the selector");
  assert(!document.getElementById("applyDurBtn").disabled, "Apply to Beat should be available");
  applyDurationToBeat();
  assertEqual(seq[0].dur, 1, "Apply to Beat");
  assert(document.getElementById("applyDurBtn").disabled, "Apply to Beat should be greyed out");
});

test("rests take the selected length and move on in both entry modes", () => {
  resetPlay();
  setEntryMode("chord");
  setDuration(2);
  insertRest();
  assert(seq[0].rest && seq[0].dur === 2, "rest written");
  assertEqual(playActive, 1, "cursor");
});

test("dotted half: three beats, fills a 3/4 measure, drawn with a dot", () => {
  resetPlay();
  setDuration(3);
  handlePlayKey(60);
  handlePlayKey(62);
  let items = layoutSeq().items;
  assertEqual(items[0].dur, 3, "first note");
  assertEqual(items[1].start + "/" + items[1].dur, "3/1", "second is cut to the one beat left in 4/4");
  setTimeSig(3);
  items = layoutSeq().items;
  assertEqual(items[0].dur + "," + items[1].dur, "3,3", "both fit in 3/4");
  assert(/<circle/.test(gs.evEls[0].innerHTML), "no dot drawn");
});

test("3/4: Whole is not offered and falls back to Dotted Half", () => {
  resetPlay();
  setDuration(4);
  setTimeSig(3);
  assertEqual(curDur, 3, "selected length");
  assert(document.querySelector('#durSeg button[data-value="4"]').disabled, "Whole not greyed out");
  assert(document.getElementById("gsHead").innerHTML.includes(">3<"), "time signature not drawn");
});

test("chords stay on one staff; only wide two-hand stacks are split", () => {
  const where = notes => {
    const g = assignStaves(notes);
    return `${g.bass.join()}|${g.treble.join()}`;
  };
  assertEqual(where([55, 59, 60]), "55,59,60|", "G3 B3 C4 stays on bass");
  assertEqual(where([57, 60, 64]), "|57,60,64", "A3 C4 E4 stays on treble");
  assertEqual(where([60]), "|60", "Middle C alone");
  assertEqual(where([48, 52, 55, 60, 64, 67]), "48,52,55|60,64,67", "two hands split");
  assertEqual(where([48, 60, 64]), "48|60,64", "bass note under a chord");
});

test("random editing: no note crosses a bar line, and patching equals a full redraw", () => {
  resetPlay();
  const rnd = makeRandom(7);
  for (let k = 0; k < 1200; k++) {
    const r = rnd(20);
    if (r < 8) handlePlayKey(READ_MIN_MIDI + rnd(READ_MAX_MIDI - READ_MIN_MIDI + 1));
    else if (r < 10) insertRest();
    else if (r < 12) setDuration([1, 2, 3, 4][rnd(4)]);
    else if (r === 12) applyDurationToBeat();
    else if (r === 13) setTimeSig(rnd(2) ? 3 : 4);
    else if (r === 14) setEntryMode(rnd(2) ? "single" : "chord");
    else if (r < 17) selectBeatAt(rnd(layoutSeq().total + 2));
    else if (r === 17) clearActiveBeat();
    else if (r === 18) advanceBeat();
    else {
      playbackIdx = rnd(seq.length);   // as if playback were on this beat
      renderPlay();
      assert(staffSnapshot() === rebuiltSnapshot(), `step ${k}: playback highlight differs from a redraw`);
      playbackIdx = -1;
      renderPlay();
    }
    layoutSeq().items.forEach(it => assert(
      Math.floor(it.start / timeSig) === Math.floor((it.start + it.dur - 1) / timeSig), `step ${k}: note crosses a bar line`));
    if (k % 20 === 0) assert(staffSnapshot() === rebuiltSnapshot(), `step ${k}: patched staff differs from a redraw`);
  }
  assert(!/NaN|undefined/.test(staffSnapshot()), "bad SVG");
});

test("a key press redraws only the beat it touches", () => {
  resetPlay();
  for (let i = 0; i < 30; i++) handlePlayKey(60 + (i % 12));
  setEntryMode("chord");
  selectBeatAt(5);
  const before = gs.evEls.map(g => g.innerHTML);
  const elements = gs.evEls.slice();
  handlePlayKey(47);
  const changed = gs.evEls.filter((g, i) => g.innerHTML !== before[i]).length;
  assertEqual(changed, 1, "beats redrawn");
  assert(elements.every((g, i) => g === gs.evEls[i]), "beat elements were recreated");
});

test("tapping the staff selects the beat under the finger", () => {
  resetPlay();
  [60, 62, 64, 65].forEach(handlePlayKey);
  gs.svg.dispatchEvent(new window.MouseEvent("click", { clientX: GS.bodyPad + GS.colWidth * 2 + 5, bubbles: true }));
  assertEqual(playActive, 2, "third beat");
});

test("playback runs every written beat and can be stopped", () => {
  resetPlay();
  [60, 62, 64].forEach(handlePlayKey);
  startPlayback();
  assert(isPlaying(), "not playing");
  assert(!document.getElementById("stopBtn").disabled, "Stop greyed out while playing");
  assert(stopPlayback() && !isPlaying(), "did not stop");
  startPlayback();
  flushTimers();
  assert(!isPlaying(), "did not finish on its own");
});

test("playback scrolls a measure at a time, like turning a page", () => {
  resetPlay();
  for (let i = 0; i < 24; i++) handlePlayKey(60 + (i % 8));   // six measures of quarter notes in 4/4
  const scroller = document.getElementById("gsScroll");
  const measureW = 4 * GS.colWidth;
  // jsdom does no layout, so give the staff a window 2.5 measures wide
  Object.defineProperty(scroller, "clientWidth", { value: Math.round(2.5 * measureW), configurable: true });
  const positions = [];
  for (let i = 0; i < 24; i++) {
    playbackIdx = i;
    renderPlay();
    positions.push(scroller.scrollLeft);
    const left = colLeft(Math.floor(i / 4) * 4);
    assert(left >= scroller.scrollLeft && left + measureW <= scroller.scrollLeft + scroller.clientWidth, `beat ${i}: its measure is not fully on screen`);
  }
  playbackIdx = -1;
  for (let i = 1; i < 24; i++) {
    if (i % 4 !== 0) assertEqual(positions[i], positions[i - 1], `beat ${i}: the staff moved in the middle of a measure`);
  }
  // Measures 1-2 fit in the first window; measure 3 does not, so it becomes the new left edge
  assertEqual(positions[4], positions[0], "second measure was already visible");
  assertEqual(positions[8], colLeft(8) - GS.bodyPad, "third measure starts the next page");
  assertEqual(positions[16], colLeft(16) - GS.bodyPad, "fifth measure starts the page after");
  delete scroller.clientWidth;
  renderPlay();
});

test("keyboard: same range as Read mode, with landmark markers", () => {
  ["#playKeyboard", "#pianoKeyboard"].forEach(id => {
    if (!document.querySelector(id)) return;   // the Read keyboard is absent on a clef card
    assertEqual(document.querySelectorAll(`${id} .white-key`).length, 20, `${id} white keys`);
    assert(document.querySelector(`${id} [data-midi="${READ_MIN_MIDI}"]`) && !document.querySelector(`${id} [data-midi="${READ_MIN_MIDI - 1}"]`), `${id} lowest key`);
    assertEqual(document.querySelectorAll(`${id} .landmark-dot`).length, 2, `${id} dots on Bass C and Treble C`);
    assertEqual(document.querySelectorAll(`${id} .middle-c-star`).length, 1, `${id} star on Middle C`);
  });
});

test("audio: note waves, clips and the clip cache", () => {
  const wave = synthNote(60, SAMPLE_RATE, NOTE_MAX_SEC);
  let peak = 0;
  wave.forEach(v => { peak = Math.max(peak, Math.abs(v)); });
  assert(peak > 20000 && peak <= 32767, `peak ${peak}`);
  assert(Math.abs(wave[wave.length - 1]) < 600, "note has not faded by the end");

  assert(buildWavDataUri([60, 64, 67], 2).startsWith("data:audio/wav;base64,UklGR"), "not a WAV");
  for (let i = 0; i < WAV_CACHE_MAX + 30; i++) buildWavDataUri([60], 0.5 + i * 0.05);
  assertEqual(wavCache.size, WAV_CACHE_MAX, "cache size");
  assert(buildWavDataUri([60], 99) === buildWavDataUri([60], NOTE_MAX_SEC), "over-long clip not clamped");
});

test("audio: Web Audio is used when running, with sounds booked on its clock", () => {
  const started = [];
  let stopped = 0;
  const fake = {
    state: "running",
    currentTime: 10,
    destination: {},
    resume: () => Promise.resolve(),
    createBuffer: (channels, length) => ({ length, getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => ({ connect() {}, start(t) { started.push(t); }, stop(t) { if (t === undefined) stopped++; } }),
    createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} })
  };
  const realCtx = audioCtx;
  audioCtx = fake;
  try {
    playChord([60, 64, 67], 2);
    assertEqual(started.join(), "10,10,10", "one voice per note, starting now");
    resetPlay();
    [60, 62].forEach(handlePlayKey);
    started.length = 0;
    startPlayback();
    assert(started[0] > 10 && started[0] < 10.2, `first note booked at ${started[0]}`);
    stopPlayback();
    assert(stopped > 0 && activeOscs.size === 0, "Stop did not cut the sound");
    fake.state = "suspended";
    assert(playWebAudio([60], 1) === false, "should fall back when not running");
  } finally {
    stopPlayback();
    audioCtx = realCtx;
  }
});
