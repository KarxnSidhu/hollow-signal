# Hollow Signal

An eye made from type. Drag through the iris and the letters peel away, then settle back into place.

Open **index.html** in a modern browser. Drop a video onto the page or pick one with **Open film**. Switch between Spectral, Silver and Paper. Pause and use **Save PNG** to keep a print. The player works from disk. The bundled demo draws its own iris.

## Render a film

Use Node.js 22 or later with FFmpeg and ffprobe on PATH. Run these commands in the project directory.

```sh
npm install
npm test
npm run render -- input.webm master.mp4
```

For the original 41-second timing, append `score` to the render command. The next optional argument limits the render to a number of seconds. Run `sh tools/finish.sh master.mp4 final.mp4` to add soft light to a landscape master.

At 1080p each frame has 21,600 cells. The printer reads brightness, contrast and edge direction, then copies a glyph from an ink atlas. Only its position changes during the spiral. The sound envelope raises the ink density on loud passages.

- **press.js** handles ink, shape and displacement.
- **cues.js** sets the eye, butterfly and skyline timings.
- **player.js** owns file selection, playback and pointer input.

Use your own footage. Media and rendered files are excluded from version control.
