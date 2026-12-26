// Render against media time instead of the browser's refresh rate.
const { spawn, execFileSync } = require('node:child_process')
const { once } = require('node:events')
const { resolve } = require('node:path')
const { existsSync } = require('node:fs')

async function render(input, output, cut, limit) {
  if (!input || !output) throw Error('Use node tools/render.cjs input.webm output.mp4 [score] [seconds]')
  if (existsSync(output)) throw Error('Choose a new output file')
  input = resolve(input)
  const info = JSON.parse(execFileSync('ffprobe', ['-v','error','-of','json','-show_streams','-show_format',input]))
  const video = info.streams.find(s => s.codec_type === 'video')
  const dur = Math.min(Number(limit || Infinity), Number(info.format.duration))
  if (!(dur>0 && dur<3601)) throw Error('Expected a clip up to one hour long')
  const count = Math.max(1, Math.round(dur*25))
  const audio = info.streams.some(s => s.codec_type === 'audio')
  const volume = new Float32Array(count)
  if (audio) {
    const pcm = execFileSync('ffmpeg',['-loglevel','error','-i',input,'-t',String(dur),'-vn','-ac','1','-ar','12000','-f','f32le','-'],{maxBuffer:180000000})
    for (let i = 0; i+4<=pcm.length; i+=4) volume[Math.floor(i/1920)] += pcm.readFloatLE(i)**2
  }
  const w = video.width >= video.height ? 1920 : 1080
  const h = w===1920 ? 1080 : 1920
  const size = w/8 * (h/12) * 4
  const decode = spawn('ffmpeg',['-v','error','-threads','3','-i',input,'-an','-vf',
    `fps=25,scale=${w/8}:${h/8}:force_original_aspect_ratio=decrease:flags=area,format=rgba,pad=${w/8}:${h/8}:(ow-iw)/2:(oh-ih)/2,scale=${w/8}:${h/12}:flags=area,format=rgba`,
    '-frames:v',String(count),'-f','rawvideo','-'],{stdio:['ignore','pipe','inherit']})
  const encode = spawn('ffmpeg',['-v','error','-n','-f','rawvideo','-pix_fmt','rgba','-s',w+'x'+h,'-framerate','25','-i','-','-i',input,
    '-map','0:v','-map','1:a?','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-preset','veryfast',
    '-c:a','aac','-b:a','192k','-t',String(dur),'-movflags','+faststart',output],{stdio:['pipe','inherit','inherit']})
  const finished = once(encode,'close')
  const feed = decode.stdout[Symbol.asyncIterator]()
  let buffer = Buffer.alloc(0)
  const {createCanvas} = require('@napi-rs/canvas')
  const Press = require('../press.js')
  const choreography = require('../cues.js')
  const press = new Press(createCanvas(w,h),w,h)
  let pulse = 0
  try {
    for (let i=0; i<count; i++) {
      while (buffer.length < size) {
        const part = await feed.next()
        if (part.done) break
        buffer = Buffer.concat([buffer,part.value])
      }
      if (buffer.length<size) break
      pulse = Math.max(pulse*0.79, Math.min(1,Math.sqrt(volume[i]/480)*10))
      press.draw(buffer.subarray(0,size),i/25,pulse,0,cut==='score' ? choreography(i/25) : null)
      buffer = buffer.subarray(size)
      const rgba = press.canvas.data()
      if (!encode.stdin.write(rgba)) await once(encode.stdin,'drain')
      if (!(i%100)) console.log(i+' / '+count)
    }
    encode.stdin.end()
    if ((await finished)[0]) throw Error('Encoding failed')
  } finally {
    decode.kill()
    encode.kill()
  }
}
render(...process.argv.slice(2)).catch(error=>{console.error(error);process.exitCode=1})
