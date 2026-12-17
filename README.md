# Music Notes

A single-page app for learning to read piano music, built for iPad touch use. It has two modes:

- **Read** — flashcards. A note, interval or chord appears on a grand staff and you play it on the on-screen piano.
- **Play** — a small step composer. Write notes and rests on a grand staff and listen to them.

Everything is in `index.html`. There is no build step and nothing to install to use it.

## Running it

Open `index.html` in a browser, or serve the folder from any static web host. On an iPad, use Share → Add to Home Screen to run it full screen.

Sound starts after the first tap, because browsers block audio until then.

## Read mode

Each round has up to 10 challenges. Notes can be played in any order. The target sounds when a card appears and again when you finish it. A card you get wrong comes back once at the end of the round.

| Level | What it covers | Max Note Count |
|---|---|---|
| 1. Clefs & Landmarks | Treble and bass clef, plus Bass C, Bass F, Middle C, Treble G, Treble C | 1 |
| 2. Anchor Notes | The notes between the landmark Cs on each staff, and intervals between them | up to 2 |
| 3. All Natural Notes | Every white key from A2 to F5, with intervals and triads | up to 3 |
| 4. Sharps & Flats | Black keys written as sharps or flats; 8 of every 10 cards carry one | up to 3 |

Intervals run from a 2nd to a 6th. Chords are triads in root position or either inversion.

**Clef Focus** limits cards to the treble staff, the bass staff, or both. **Max Note Count** sets whether cards are single notes, intervals or chords.

Pressing **New Round** without touching the dropdowns works through the material automatically:

1. Rounds of challenges not yet seen at the current setting.
2. From Level 3 on, one shuffled review round.
3. The next setting: Max Note Count steps first, then Clef Focus, then Level.

Level 4 settings are large, so each gets at most five rounds of new challenges before its review. Changing a dropdown by hand restarts that setting.

## Play mode

- **Time:** 3/4 or 4/4.
- **Note Length:** Quarter, Half, Dotted Half or Whole. The choice applies to the beats you enter next; **Apply to Beat** changes a beat already written. **Rest** writes a rest of the selected length.
- **Entry:** *Single* writes one note per key press and moves on. *Chord* stacks keys on the current beat until you tap the dotted box or press →.
- **Listen / Stop** and a **Tempo** slider (40–200 BPM).

A note never crosses a bar line: one that is too long for the rest of its measure is shortened. A chord spanning an octave or less stays on one staff.

Keyboard shortcuts: → or Space for the next beat, ← for the previous one, Backspace to clear a beat, Esc to stop playback.

## Not saved

Only the count of completed rounds is kept between visits. Read progress and Play compositions are lost on reload.

## Tests

```
npm install
npm test
```

The tests need Node. They load `index.html` in [jsdom](https://github.com/jsdom/jsdom) and check the rules: the challenge list, levels, round and progression logic, and Play mode's note lengths, measures and staff updates. They do not check how the page looks or sounds.

## License

MIT. See `LICENSE`.
