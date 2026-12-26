#!/bin/bash
# Renders and finishes every picture of the land that the site shows, one after the other (one Blender at a time; about two hours on 4 cores).
#   pictures.sh <land folder> <work folder> [part of a name ...]       no name: all of them. VIEWS=<file>: another views.json
# WIDE=3456: only the wide views, larger, for laptops with a fine screen (own work folder). The steps 1 to 3 then with the word fine (-x in place of -w)
# A finished render (<work>/exr/<name>.exr) is not made again: delete it to repeat it, start again after a stop.
# Results in <work>/out: shot-<view>.png, base-<core|near>.png, both-<w|p>.png, round-<A|B|C>.png, light/<w|p>-<state>.png; the map pieces in <work>/map/exr
# Then: 1. python3 web_data.py <land> ../../public/land, python3 to_web.py <work>/out ../../public/land      2. python3 accent.py <work>/out/light <work>/acc <work>/exr/hero-<v>-lit.exr <v>, python3 to_web.py <work>/acc ../../public/land
#       3. the first moment of the living light: node ../land/first.cjs <p|w|x> -> shot-hero-<v>.webp, ridge.py      4. python3 to_web.py <work>/out ../../public/home both      5. python3 plan_land.py cut <land> <work>/map
B=$(cd "$(dirname "$0")" && pwd); L=$(realpath "$1"); D=$(realpath -m "$2"); shift 2; mkdir -p "$D/exr" "$D/log" "$D/out/light"; cd "$D" || exit 1; V=${VIEWS:+--views $(realpath "$VIEWS")}
want() { [ $# -eq 1 ] && return 0; local n=$1 q; shift; for q in "$@"; do case "$n" in *$q*) return 0;; esac; done; return 1; }
room() { while [ "$(jobs -rp | wc -l)" -ge 2 ]; do wait -n; done; }      # not more than two finishing steps at a time: each needs up to 3 GB
say() { echo "$(date -u +%T) $*" >> log/all.log; }
render() { # name view state width samples [more]
  local n=$1 v=$2 s=$3 w=$4 q=$5; shift 5; [ -s "exr/$n.exr" ] && return 0
  python3 "$B/land_scene.py" render "$L" "$D/exr/$n.part.exr" $V --view "$v" --state "$s" --w "$w" --spp "$q" "$@" > "log/$n.log" 2>&1 && mv "exr/$n.part.exr" "exr/$n.exr" && say "$n" || say "FAILED $n"
}
finish() { local n=$1 v=$2 s=$3 o=$4; shift 4; [ -s "exr/$n.exr" ] && { [ "$o" -nt "exr/$n.exr" ] || python3 "$B/finish.py" "$L" "exr/$n.exr" "$o" $V --view "$v" --state "$s" "$@" >> "log/$n.log" 2>&1; }; }
NAMES=("$@"); few() { [ -n "$WIDE" ] && echo $(($1 * 7 / 10)) || echo $1; }; FRAMES=$([ -n "$WIDE" ] && echo w || echo "w p")      # WIDE has 1.8 times the dots, so each dot needs fewer samples
shot() { want "$1" "${NAMES[@]}" || return 0; [ -n "$WIDE" ] && [ "${1: -1}" = p ] && return 0; render "$1" "$1" "$2" "${WIDE:-$3}" "$(few $4)" $5; room; finish "$1" "$1" "$2" "out/shot-$1.png" & }
# name, light, width (a tall view is .46 of it), samples; --near: the small things close to the camera; --thin: thin lamp posts
shot plan-w  aft    2592 24
shot where-w front  2592 16
shot gate-w  gold   3456 18 --near
shot A-w     gold   2592 16
shot B-w     gold   2592 16
shot C-w     gold   2592 16 --thin
shot plan-p  aftp   2348 14
shot where-p front  2348 14
shot gate-p  gold   2348 18 --near
shot A-p     gold   2348 14
shot B-p     gold   2348 14
shot C-p     gold   2348 14 --thin
# the living light of the first picture: six lights from one camera. "early" is the first sun, from the east. The night gets the shape of the land from the soft daylight ("dim")
for v in $FRAMES; do want hero-$v "${NAMES[@]}" || continue; [ $v = w ] && z="${WIDE:-2592}" || z="960"; x=$([ $v = p ] && echo --px)
  for s in lit dim low dusk early; do render hero-$v-$s hero-$v $s $z $(few 14) $x; room; finish hero-$v-$s hero-$v $s out/light/$v-$s.png & done
  render hero-$v-late hero-$v late $z $(few 20) $x; wait; finish hero-$v-late hero-$v late out/light/$v-late.png --moon exr/hero-$v-dim.exr
done
for v in $FRAMES; do want night-$v "${NAMES[@]}" || continue; z=$([ $v = w ] && echo ${WIDE:-2592} || echo 2348)
  render night-$v night-$v night $z $(few 20); render night-$v-dim night-$v dim $z $(few 16); finish night-$v night-$v night out/shot-night-$v.png --moon exr/night-$v-dim.exr
done
[ -n "$WIDE" ] && { wait; say "done"; exit 0; }
for v in w p; do want both-$v "${NAMES[@]}" && { render both-$v both-$v both $([ $v = w ] && echo 3072 12 || echo 2348 14); room; finish both-$v both-$v both out/both-$v.png & }; done
# the pieces of the numbered map, straight from above. A run renders only what is not there yet; it stops by itself when the memory gets short, so it starts again
if want map "${NAMES[@]}"; then mkdir -p map/exr; python3 "$B/plan_land.py" list "$L" map > log/map.log 2>&1
  for i in 1 2 3 4; do [ "$(ls map/exr | grep -vc part)" -ge "$(python3 -c 'import json; print(len(json.load(open("map/pieces.json"))))')" ] && break; python3 "$B/land_scene.py" plan "$L" map/exr --pieces map/pieces.json --state plan --spp 8 --threads 4 >> log/map.log 2>&1; done; say "map: $(ls map/exr | grep -vc part) pieces"
fi
# a large picture in four parts (less memory), joined; the parts lie over each other by 32 dots
big() { # name view state width height samples
  local n=$1 k a=() P; [ -s "exr/$n.exr" ] && return 0
  mapfile -t P < <(python3 - $4 $5 <<'P'
import sys
W, H = map(int, sys.argv[1:]); O = 32
for j in (0, 1):
    for i in (0, 1):
        x0, x1, y0, y1 = max(0, i * W // 2 - O), min(W, (i + 1) * W // 2 + O), max(0, j * H // 2 - O), min(H, (j + 1) * H // 2 + O); print(f'{x0},{y0},{x1},{y1} {x0 / W:.10f},{x1 / W:.10f},{1 - y1 / H:.10f},{1 - y0 / H:.10f}')
P
); for k in 0 1 2 3; do render "$n.$k" "$2" "$3" $4 $6 --border ${P[$k]#* }; a+=("exr/$n.$k.exr" "${P[$k]% *}"); done; python3 "$B/join.py" "exr/$n.exr" $4 $5 "${a[@]}" >> "log/$n.log" 2>&1 && rm -f "exr/$n".[0-3].exr
}
tall() { python3 -c "import json; V = json.load(open('$B/views.json')); $1"; }
# the ground for the moments between two pictures
for v in core near; do want base-$v "${NAMES[@]}" || continue; w=$([ $v = core ] && echo 4096 || echo 3072)
  big base-$v $v gold $w $(tall "a, b, c, d = V['ortho']['$v']; print(round($w * (d - c) / (b - a)))") 10; room; finish base-$v $v gold out/base-$v.png --ortho 1 &
done
# all around from the air above a block (src/around.js). The finish works in four strips, or it needs too much memory
for v in A B C; do want round-$v "${NAMES[@]}" || continue
  big round-$v round-$v gold 12288 $(tall "a, b = V['around']['$v']['round']; print(round(12288 * (b - a) / 360))") 8; wait; [ -s "exr/round-$v.exr" ] || continue; [ out/round-$v.png -nt exr/round-$v.exr ] && continue
  for k in 0 1 2 3; do finish round-$v round-$v gold out/round-$v.$k.png --strip $k/4; done
  python3 -c "import cv2, numpy as np; cv2.imwrite('out/round-$v.png', np.hstack([cv2.imread('out/round-$v.%d.png' % k) for k in range(4)]), [16, 1])" && rm out/round-$v.[0-3].png && say "round-$v finished"
done
wait; say "done"
