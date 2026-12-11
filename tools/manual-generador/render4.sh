#!/bin/bash
# uso: render4.sh <dir_salida>   (primera pasada, calcula páginas, segunda pasada)
set -e
D=$(realpath $1); HERE=$(dirname $(realpath $0))
mkdir -p $D/img $D/pgs
cp ${IMG_SRC:-$HERE/pub}/*.jpg $D/img/
python3 $HERE/manuales.py $D $D/pgs >/dev/null
for h in $D/*.html; do n=$(basename $h .html); node $HERE/pdf.cjs $h $D/$n.pdf >/dev/null; done
python3 $HERE/paginas.py $D
python3 $HERE/manuales.py $D $D/pgs >/dev/null
for h in $D/*.html; do n=$(basename $h .html); node $HERE/pdf.cjs $h $D/$n.pdf >/dev/null; done
python3 $HERE/paginas.py $D check
