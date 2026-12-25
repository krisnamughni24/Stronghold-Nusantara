# Stronghold: Nusantara

A fan-made castle-building and siege game in the browser, inspired by Stronghold Crusader and set in Majapahit-era Java (1292–1478). Build a village economy, raise walls and towers, train troops, and defend the keraton against raiders and rival kingdoms. The interface is in Indonesian.

Not affiliated with FireFly Studios.

The game is made for PC (mouse and keyboard). On a phone it shows a notice first; there is no phone version.

## Play modes

- **Kisah Wilwatikta**: a 12-chapter story from the clearing of Alas Tarik (1292) to *Sirna Ilang Kertaning Bumi* (1478). It has a sand-table trail map and wayang kulit story scenes.
- **Perang Kerajaan**: war against one to four bot kingdoms (Daha, Tuban, Lamajang, Wirabhumi).
- **Pertempuran Bebas**: survive waves of raiders on generated worlds (valley, coast, mountains, savanna, river delta, islands), up to 224×224 cells.
- **Benteng Contoh**: a ready-made castle to explore.

On coasts, a **Dermaga** (Industri tab) brings trade boats with kepeng every few days and keeps a war jong at its berth, which shoots enemy boats and attackers near the shore. From the second wave on, part of an attack may land by boat on the beach nearest the keraton.

**Penyunting Peta** (map editor, on the main menu): paint terrain with brushes (grass, sand, marsh, river, sea, rock, ore, hills, forest), place starting buildings for free, set the rules (defend N waves or reach N people, first attack day, starting stock), then play it, save it as a `.json` file or open one. The draft is kept in the browser.

In a War of Kingdoms, **Diplomasi** (under the list of rivals) sends envoys: tribute buys goodwill and delays the next march, rivals who are not hostile trade bricks and wood, and a friendly lord will become an ally who stops attacking and sends tribute. In a free war, allying with every rival also wins; in the story, history wants conquest.

Settings → Tampilan has **English** (the whole interface and story), larger text for the cards and dialogs, and colour-blind friendly team colours (own troops blue, enemies orange). Battle sounds are placed on the map: they pan left and right and fade with distance from the camera.

New players can start with **Belajar Bermain**, a guided lesson: an advisor points at each button, from the first logger to beating a small attack. Every story chapter also has events during play (settlers arriving, allies, an earlier attack, tribute).

Progress is kept in the browser: an automatic save behind *Lanjutkan*, plus three save slots (menu → *Simpan atau muat*, or *Muat simpanan* on the main menu).

## Graphics quality

- **Tinggi**: close-up models near the camera (shaped arms, legs, hands and faces on people; animals with jointed legs and long heads; tree crowns of leaf clumps; leafy palm fronds; grass clumps on open ground; rounder corners and curves). They are built a few at a time while you play, so zooming never stalls, and nothing outside the view is drawn.
- **Tinggi** and **Sedang**: surface detail drawn per pixel with no textures: bricks in running bond, andesite blocks, wood grain, bamboo nodes, ijuk thatch, roof tiles, leaves, bark, cloth folds, hammered gold and bronze, grass, soil and sand, and water with drifting ripples, sky reflections and foam along the bank. The detail fades out as you zoom out, so the overview stays calm. River and coast banks are smoothed into diagonals instead of steps.
- **Hemat**: the original blocky shapes, flat colours and no shadows, for slow computers.

Until a player picks a level, the game starts on Tinggi and steps down by itself if frames stay slow.

## Project layout

```
public/            The deployable site (static files only)
  index.html       The whole game in one page, built from src/
  audio/           Music, ambience beds and sound effects (MP3)
  models/          The Blender file of all models; put library.glb here to replace models
src/               Game source: rules (core, world, village, nature, army, rivals, campaign, session, naval),
                   rendering (models, surface shading, gfx, minimap), sound, story art, voice lines, English (lang.js), UI (app.js, page.html)
build.py           Joins src/ into public/index.html
tools/audio/       How the audio was made (optional; see below)
tools/models/      Exports the built-in models for Blender and builds the .blend
tools/balance/     Plays the story chapters without a browser to check difficulty (see its README)
tools/voice/       Writes the recording script and the list of recorded voice lines
docs/naskah-suara.md  The recording script for the advisor and story voices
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

## Edit the models in Blender

Every model the game draws (buildings, wall pieces, troops, attackers, villagers, animals, trees, props) is in `public/models/stronghold-nusantara-models.blend`. It has 293 objects in 12 collections. It was saved with Blender 5.3. For an older Blender, use File → Import → glTF 2.0 on a `library.glb` instead (in-game: Pengaturan → Model 3D → Unduh paket Blender).

Rules, also in the Text Editor of the .blend (text `PANDUAN`):

- **Textures and animation.** An Image Texture on the Base Color (with a UV map) is read at each corner of the mesh, so add cuts for finer detail. Keyframes on a model object or its children (location, rotation, scale) are baked into 8 poses that the game plays in a loop.
- **Object names are the keys.** Do not rename objects. For example, `s:house:0:0` is a building (kind : connection or state : damage 0–2), `s:wall:5:0` is a wall piece (connections north 1 + east 2 + south 4 + west 8), and `soldier:tombak`, `attacker:spear`, `villager:farm`, `carry:rice`, `tool:axe`, `tree:3` and `std` are other models.
- **Units and orientation:** 1 Blender unit is 1 map cell. The object origin is the centre of the footprint on the ground. +Y is north, and fronts face −Y.
- **Object position:** ignored, because it only lays the objects out in the file. Object rotation and scale are applied. Objects parented to a model are merged into it.
- **Colour:** comes from the material name. A palette name (`Brick`, `Wood`, `Gold`, …) uses the game's palette colour. A new name uses its Base Color.
- **Owner colours:** `Team_A` and `Team_B` (keraton pennants, standards) and `ClothRaider` and `RaiderRed` (attackers) are replaced by the owner's colours.
- **Partial libraries are fine:** a model missing from the export keeps its built-in version.
- **Surface detail and close-ups:** the palette name also picks the surface the game draws on it (bricks for `Brick`, grain for `Wood`, tiles for `RoofTile`, leaves for `Leaf`, metal for `Gold`, …). A model from the library is used at every distance in place of the built-in close-up version.

Export with File → Export → glTF 2.0, format **glTF Binary (.glb)**, default settings. Then do one of these:

- **Try it at once:** in the game, open Pengaturan → Model 3D → Muat .glb dari Blender, or drop the file on the page. The file is kept in that browser until you choose "Pakai model bawaan".
- **Ship it to everyone:** save it as `public/models/library.glb` and push. The game loads it at start when it is there.

To rebuild the library from the code: `node tools/models/export_library.js library.glb`. Then build the .blend with `python3 tools/models/make_blend.py library.glb library.json out.blend` (needs the `bpy` module or Blender's Python).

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

- `score.py` (with `orchestra.py`): the seven music pieces, written as code for a full orchestra plus synthesised gamelan. The orchestra has strings in five parts with tremolo, spiccato and pizzicato, a solo violin, harp, piccolo, flutes, oboes, clarinets, bassoons, horns, trumpets, trombones, tuba, timpani with rolls, bass and ethnic drums, snare, cymbals, tam-tam and triangle. It is rendered from real recorded samples (VSCO‑2 Community Edition, CC0) in a hall with early reflections, then mastered. Run `./fetch_vsco.sh` first, then `python3 score.py`.
- `ambience.py`: ambience beds and effects from CC0 recordings on OpenGameArt, plus synthesis (kentongan, tokek, frogs, conch). Run `./fetch_oga.sh` first.
- Requirements: Python 3 with numpy, scipy and soundfile, plus ffmpeg.

## Credits

- Music samples: Versilian Studios, VSCO‑2 Community Edition (CC0).
- Recordings (CC0, OpenGameArt): Thimras (park, river, wind), Kresiek The Furry (morning, rain), WuxiaScrub (thunder), Wolfgang_ (crickets), Jasinski via qubodup (beach waves), StarNinjas (crowd, sword clashes and swings), MedicineStorm (weapon impacts), qubodup (grunts), EZduzziteh (horse), AntumDeluge (fire), VishwaJai (axe), rubberduck (80 CC0 RPG SFX).
- three.js (MIT). Fonts: Rakkas and Mukta (SIL Open Font License).
- History follows the Majapahit period (Pararaton, Nagarakretagama and later scholarship), simplified for play.

## Record the voices

The advisor and the story figures can speak. Every line is listed, with its file name, speaker and direction, in `docs/naskah-suara.md`. Put each recording in `public/audio/voice/` under its file name, run `python3 tools/voice/manifest.py`, then commit and push. Lines without a recording show as text only. After changing lines in `src/voice.js` or the chapter events, run `node tools/voice/naskah.js` to write the script again.
