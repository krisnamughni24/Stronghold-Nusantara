# Balance check

`simulate.js` plays every story chapter that has fighting, without a browser, and reports how hard each one presses. War chapters are also played at all three war difficulties.

```
node tools/balance/simulate.js [src-dir] [days] [chapter-id ...]
node tools/balance/simulate.js src 36            # all chapters, 36 in-game days each
node tools/balance/simulate.js src 36 bali sirna # only these chapters
```

It prints one line per run and writes `balance.json`. A full run takes about four minutes.

## Method

Each chapter is set up the way the game does it (`startChapter` and `applyChapter` in `app.js`): same map, stock, given troops, wave timing and rival kingdoms. Then it is played three ways for 36 in-game days:

| Setup | What stands | What it measures |
|---|---|---|
| `open` | Only the keraton and the troops the chapter gives | Raw pressure: the day the keraton falls when nothing is built |
| `modest` | A plain brick ring with two gates and two towers, the Benteng Contoh village, six soldiers | An average first castle that is never improved |
| `castle` | The full Benteng Contoh layout (towers, bastions, moat, traps, stairs) with its garrison | Whether a sound castle can always hold |

Columns: `fell` is the day the keraton fell (`k`) or the ruler died (`r`); `first` is the day of the first attack; `sizes` are the first attack sizes; `keraton` is its lowest health.

## Findings

- **Difficulty levels scale consistently** for every lord: on *sulit* attacks come 3 to 6 days sooner and about twice as large as on *mudah*; the open keraton falls 6 to 14 days sooner.
- **No chapter is unwinnable:** the full castle held in every chapter at every level, the keraton never below 97%.
- **Three chapters were easier than the ones before them** (measured with the modest castle at the chapter's own level):
  - *Lamajang* (chapter 5): Nambi marched only once in 36 days, first on day 22.
  - *Badander* (chapter 6): five elite guards plus waves of 8, 13 and 18 never touched the keraton, easier than *Mengusir Tartar* (chapter 3).
  - *Bali* (chapter 9): two small marches; the modest castle stayed at 100%.

## Changes

| Chapter | Change | Modest castle before | After |
|---|---|---|---|
| Lamajang | `pace: .75` (rivals march sooner and more often; new chapter field) | held, 1 march, first day 22 | held, 3 marches, first day 16 |
| Badander | `from: 1` (waves start one step stronger) | held at 100% | held at 44% |
| Bali | `level: 'sulit'` (was *sedang*) | held at 100% | fell on day 31 |
| Puncak Wilwatikta | `from: 1` | held at 11% | fell on day 30 |

## Results after the changes (chapter's own level)

| # | Chapter | Level | Open: fell | Modest: fell or lowest keraton | Castle: lowest keraton |
|---|---|---|---|---|---|
| 2 | Runtuhnya Daha | mudah | held (94%) | held (100%) | 100% |
| 3 | Mengusir Tartar | waves | day 34 | day 29.6 | 100% |
| 4 | Tuban Membara | sedang | day 26.7 | day 32 | 100% |
| 5 | Lamajang | sedang, pace .75 | day 23.6 | held (100%) | 100% |
| 6 | Badander | waves from 1 | day 14.8 | held (44%) | 100% |
| 7 | Sadeng dan Keta | sedang | day 33.6 | day 28.5 | 100% |
| 9 | Bali | sulit | day 21 (ruler) | day 31.4 | 100% |
| 10 | Puncak Wilwatikta | waves from 1 | day 31.4 | day 30.1 | 100% |
| 11 | Perang Paregreg | sulit | day 27 (ruler) | day 30.4 | 100% |
| 12 | Sirna Ilang Kertaning Bumi | waves from 3 | day 9.9 | day 15.4 | 97% |

Chapters 1 and 8 are peaceful and are not simulated. In the war chapters the player must also take the rival keraton, which grows stronger with the level; the table measures only the defence.

Since boats arrived (phase C), part of a wave can land by sea on coastal maps. Rerun after that change: *Mengusir Tartar* is unchanged (modest castle falls on day 29.6); in *Puncak Wilwatikta* the modest castle now holds at 16% (it fell on day 30.1), because landing parties come in smaller groups.
