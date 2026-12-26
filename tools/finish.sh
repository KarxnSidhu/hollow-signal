#!/bin/sh
# Optional soft light pass for the 1920 x 1080 master.
set -eu
ffmpeg -n -i "$1" -filter_complex \
  '[0:v]format=gbrp,split[a][b];[b]scale=480:270,gblur=sigma=3,scale=1920:1080,format=gbrp[glow];[a][glow]blend=all_mode=screen:all_opacity=0.30,format=yuv420p,eq=saturation=1.27:contrast=1.06,format=yuv420p' \
  -c:v libx264 -preset fast -crf 21 -maxrate 17M -bufsize 30M -map '0:a?' -c:a copy -movflags +faststart "$2"
