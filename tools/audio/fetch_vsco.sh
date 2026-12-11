#!/bin/bash
# Downloads the VSCO-2 Community Edition samples (CC0) that the score uses into vsco/, keeping their folders.
# The list is list.txt, one path per line, relative to the root of github.com/sgossner/VSCO-2-CE.
cd "$(dirname "$0")"
while IFS= read -r p; do
  out="vsco/$p"; [ -s "$out" ] && continue
  mkdir -p "$(dirname "$out")"
  enc=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1]))" "$p")
  curl -s --retry 3 -o "$out" "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/$enc"
done < list.txt
