#!/bin/bash
# Renders and finishes every picture of the land that the site shows, one after the other (one Blender at a time; about two hours on 4 cores).
#   pictures.sh <land folder> <work folder> [part of a name ...]       no name: all of them. VIEWS=<file>: another views.json
# A finished render (<work>/exr/<name>.exr) is not made again: delete it to repeat it, start again after a stop.
# Results in <work>/out: shot-<view>.png, base-<core|near>.png, both-<w|p>.png, light/<w|p>-<state>.png; the map pieces in <work>/map/exr
# Then: 1. python3 web_data.py <land> ../../public/land <work>/out      2. python3 accent.py <work>/out/light <work>/acc <work>/exr/hero-<v>-lit.exr <v>, webp -> public/land/light-<state>-<v>.webp
#       3. the first moment of the living light -> shot-hero-<v>.webp, ridge.py      4. both-<v>.png -> public/home/both-<v>.webp      5. python3 plan_land.py cut <land> <work>/map
B=$(cd "$(dirname "$0")" && pwd); L=$(realpath "$1"); D=$(realpath -m "$2"); shift 2; mkdir -p "$D/exr" "$D/log" "$D/out/light"; cd "$D" || exit 1; V=${VIEWS:+--views $(realpath "$VIEWS")}
want() { [ $# -eq 1 ] && return 0; local n=$1 q; shift; for q in "$@"; do case "$n" in *$q*) return 0;; esac; done; return 1; }
say() { echo "$(date -u +%T) $*" >> log/all.log; }
render() { # name view state width samples [more]
  local n=$1 v=$2 s=$3 w=$4 q=$5; shift 5; [ -s "exr/$n.exr" ] && return 0
  python3 "$B/land_scene.py" render "$L" "$D/exr/$n.part.exr" $V --view "$v" --state "$s" --w "$w" --spp "$q" "$@" > "log/$n.log" 2>&1 && mv "exr/$n.part.exr" "exr/$n.exr" && say "$n" || say "FAILED $n"
}
finish() { local n=$1 v=$2 s=$3 o=$4; shift 4; [ -s "exr/$n.exr" ] && { [ "$o" -nt "exr/$n.exr" ] || python3 "$B/finish.py" "$L" "exr/$n.exr" "$o" $V --view "$v" --state "$s" "$@" >> "log/$n.log" 2>&1; }; }
NAMES=("$@")
shot() { want "$1" "${NAMES[@]}" || return 0; render "$1" "$1" "$2" "$3" "$4" $5; finish "$1" "$1" "$2" "out/shot-$1.png" & }
# name, light, width (a tall view is .46 of it), samples; --near: the small things close to the camera
shot plan-w  aft    2592 24
shot where-w front  2592 16
shot gate-w  gold   3456 18 --near
shot A-w     gold   2592 16
shot B-w     gold   2592 16
shot C-w     gold   2592 16
shot plan-p  frontp 2348 14
shot where-p front  2348 14
shot gate-p  gold   2348 18 --near
shot A-p     gold   2348 14
shot B-p     gold   2348 14
shot C-p     gold   2348 14
# the living light of the first picture: five lights from one camera. The night gets the shape of the land from the soft daylight ("dim")
for v in w p; do want hero-$v "${NAMES[@]}" || continue; [ $v = w ] && z="2592" || z="960"; x=$([ $v = p ] && echo --px)
  for s in lit dim low dusk; do render hero-$v-$s hero-$v $s $z 14 $x; finish hero-$v-$s hero-$v $s out/light/$v-$s.png & done
  render hero-$v-late hero-$v late $z 20 $x; wait; finish hero-$v-late hero-$v late out/light/$v-late.png --moon exr/hero-$v-dim.exr
done
for v in w p; do want night-$v "${NAMES[@]}" || continue; z=$([ $v = w ] && echo 2592 || echo 2348)
  render night-$v night-$v night $z 20; render night-$v-dim night-$v dim $z 16; finish night-$v night-$v night out/shot-night-$v.png --moon exr/night-$v-dim.exr
done
for v in w p; do want both-$v "${NAMES[@]}" && { render both-$v both-$v both $([ $v = w ] && echo 3072 12 || echo 2348 14); finish both-$v both-$v both out/both-$v.png & }; done
# the pieces of the numbered map, straight from above. A run renders only what is not there yet; it stops by itself when the memory gets short, so it starts again
if want map "${NAMES[@]}"; then mkdir -p map/exr; python3 "$B/plan_land.py" list "$L" map > log/map.log 2>&1
  for i in 1 2 3 4; do [ "$(ls map/exr | grep -vc part)" -ge "$(python3 -c 'import json; print(len(json.load(open("map/pieces.json"))))')" ] && break; python3 "$B/land_scene.py" plan "$L" map/exr --pieces map/pieces.json --state plan --spp 8 --threads 4 >> log/map.log 2>&1; done; say "map: $(ls map/exr | grep -vc part) pieces"
fi
# the ground for the moments between two pictures: each in four parts (less memory), joined; the parts lie over each other by 32 dots
for v in core near; do want base-$v "${NAMES[@]}" || continue; w=$([ $v = core ] && echo 4096 || echo 3072)
  [ -s exr/base-$v.exr ] || { mapfile -t P < <(python3 - "$B/views.json" $v $w <<'P'
import sys, json
a, b, c, d = json.load(open(sys.argv[1]))['ortho'][sys.argv[2]]; W = int(sys.argv[3]); H = round(W * (d - c) / (b - a)); O = 32; print(W, H)
for j in (0, 1):
    for i in (0, 1):
        x0, x1, y0, y1 = max(0, i * W // 2 - O), min(W, (i + 1) * W // 2 + O), max(0, j * H // 2 - O), min(H, (j + 1) * H // 2 + O); print(f'{x0},{y0},{x1},{y1} {x0 / W:.10f},{x1 / W:.10f},{1 - y1 / H:.10f},{1 - y0 / H:.10f}')
P
); a=(); for k in 1 2 3 4; do render base-$v.$k $v gold $w 10 --border ${P[$k]#* }; a+=("exr/base-$v.$k.exr" "${P[$k]% *}"); done; python3 "$B/join.py" exr/base-$v.exr ${P[0]} "${a[@]}" >> log/base-$v.log 2>&1; }
  finish base-$v $v gold out/base-$v.png --ortho 1 &
done
wait; say "done"
