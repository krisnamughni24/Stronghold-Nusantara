# Stronghold: Nusantara

A fan-made castle-building and siege game in the browser, inspired by Stronghold Crusader and set in Majapahit-era Java (1292–1478). Build a village economy, raise walls and towers, train troops, and defend the keraton against raiders and rival kingdoms. The interface is in Indonesian.

Not affiliated with FireFly Studios.

## Play modes

- **Kisah Wilwatikta**: a 12-chapter story from the clearing of Alas Tarik (1292) to *Sirna Ilang Kertaning Bumi* (1478). It has a sand-table trail map and wayang kulit story scenes.
- **Perang Kerajaan**: war against one to four bot kingdoms (Daha, Tuban, Lamajang, Wirabhumi).
- **Pertempuran Bebas**: survive waves of raiders on generated worlds (valley, coast, mountains, savanna, river delta, islands), up to 224×224 cells.
- **Benteng Contoh**: a ready-made castle to explore.

## Project layout

```
public/            The deployable site (static files only)
  index.html       The whole game in one page, built from src/
  audio/           Music, ambience beds and sound effects (MP3)
src/               Game source: rules (core, world, village, nature, army, rivals, campaign, session),
                   rendering (models, gfx, minimap), sound, story art, UI (app.js, page.html)
build.py           Joins src/ into public/index.html
tools/audio/       How the audio was made (optional; see below)
vercel.json        Static hosting settings for Vercel
```

The game has no npm dependencies and no build step on the server. three.js 0.160.1 is loaded from jsDelivr by the page.

## Run locally

Any static file server works. Opening `index.html` directly from disk will not load the audio in most browsers.

```
cd public
python3 -m http.server 8000
# open http://localhost:8000
```

## Change the game

Edit the files in `src/`, then rebuild the page:

```
python3 build.py
```

This rewrites `public/index.html`. If Node.js is installed, the script is also syntax-checked. Commit both `src/` and `public/`.

## Deploy on Vercel

1. Import this repository in Vercel (Add New → Project).
2. Framework preset: **Other**. Leave the build command empty. `vercel.json` already sets the output directory to `public`.
3. Deploy. Every push to the main branch deploys again.

## Saving progress and accounts

Progress is kept in the browser's `localStorage`: profile, statistics, story chapters, settings and the running game. Players can move it to another device with **Pengaturan → Data → Ekspor/Impor progres**.

An online account service can be plugged in later without changing the game rules. Call `window.kutaraja.useAccount(adapter)`, where `adapter` is:

```js
{
  label: 'Nama layanan',
  signIn: async () => ({ id, name }),   // the service's own sign-in page or popup
  signOut: async () => {},
  pull: async () => bundle | null,      // the latest saved progress bundle, or null
  push: async (bundle) => {}            // store a progress bundle
}
```

The game never shows a password field and never stores credentials or service keys. Only the `{ id, name }` returned by `signIn` is kept.

## Audio

`public/audio` already holds the finished files. `tools/audio` shows how they were made, in case you want to change them:

- `compose.py`: the seven music pieces, written as code and rendered with real orchestral samples (VSCO‑2 Community Edition, CC0) plus synthesised gamelan. Run `./fetch_vsco.sh` first.
- `ambience.py`: ambience beds and effects from CC0 recordings on OpenGameArt, plus synthesis (kentongan, tokek, frogs, conch). Run `./fetch_oga.sh` first.
- Requirements: Python 3 with numpy, scipy and soundfile, plus ffmpeg.

## Credits

- Music samples: Versilian Studios, VSCO‑2 Community Edition (CC0).
- Recordings (CC0, OpenGameArt): Thimras (park, river, wind), Kresiek The Furry (morning, rain), WuxiaScrub (thunder), Wolfgang_ (crickets), Jasinski via qubodup (beach waves), StarNinjas (crowd, sword clashes and swings), MedicineStorm (weapon impacts), qubodup (grunts), EZduzziteh (horse), AntumDeluge (fire), VishwaJai (axe), rubberduck (80 CC0 RPG SFX).
- three.js (MIT). Fonts: Rakkas and Mukta (SIL Open Font License).
- History follows the Majapahit period (Pararaton, Nagarakretagama and later scholarship), simplified for play.
