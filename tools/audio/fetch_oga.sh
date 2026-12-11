#!/bin/bash
# Downloads the CC0 recordings from OpenGameArt that ambience.py uses into oga/.
cd "$(dirname "$0")"; mkdir -p oga; cd oga
B=https://opengameart.org/sites/default/files
for f in crowd_shouting_0.ogg amb_morning.wav crickets-oneloop.mp3 amb_rain_loop_1.wav rain-thunder.ogg \
  medieval-weapons-impacts.ogg Trot.ogg fire-1.wav sls.mp3 park_ambience_birds.wav park_ambience_river.wav \
  park_ambience_wind.wav chopper_0.mp3 80-CC0-RPG-SFX_0.zip sword_clash_-_starninjas_0.zip sword_-_starninjas_1.zip \
  wave_01_cc0-18363__jasinski__alkaibeach.flac wave_02_cc0-18363__jasinski__alkaibeach.flac wave_03_cc0-18363__jasinski__alkaibeach.flac; do
  [ -s "$f" ] || curl -s --retry 3 -o "$f" "$B/$f"
done
mkdir -p rpg swa swb
(cd rpg && unzip -qo ../80-CC0-RPG-SFX_0.zip) && (cd swa && unzip -qo ../sword_clash_-_starninjas_0.zip) && (cd swb && unzip -qo ../sword_-_starninjas_1.zip)
