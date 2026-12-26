# Two clocks, one renderer
The browser owns decoding and playback. Sample a reduced canvas and pass its RGBA bytes, media time and audio envelope to the renderer. A pointer field is optional. Draw the same scene from the same inputs for repeatable exports.

For offline rendering, FFmpeg decodes a local file and Node with a native Canvas implementation draws the frames in order. Encode the result with the input audio. Keep the cue sheet separate from the player.
