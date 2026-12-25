"""Lists the recorded lines in public/audio/voice/ into voices.json, which the game reads.

Usage: python3 tools/voice/manifest.py [voice-dir]
"""
import json, pathlib, sys
here = pathlib.Path(__file__).resolve().parent
folder = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else here.parent.parent / 'public' / 'audio' / 'voice'
folder.mkdir(parents=True, exist_ok=True)
lines = sorted(p.stem for p in folder.glob('*.mp3'))
(folder / 'voices.json').write_text(json.dumps({'lines': lines}, indent=1) + '\n', encoding='utf-8')
print(f'{len(lines)} recordings listed in {folder / "voices.json"}')
