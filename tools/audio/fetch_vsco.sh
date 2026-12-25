#!/bin/bash
# Downloads the VSCO-2 Community Edition samples (CC0) that the score uses into vsco/, keeping their folders.
# The lists are list.txt and list2.txt, one path per line, relative to the root of github.com/sgossner/VSCO-2-CE.
cd "$(dirname "$0")"
while IFS= read -r p; do
  out="vsco/$p"; [ -s "$out" ] && continue
  mkdir -p "$(dirname "$out")"
  enc=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1]))" "$p")
  curl -s --retry 3 -o "$out" "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/$enc"
done < <(cat list.txt list2.txt)
