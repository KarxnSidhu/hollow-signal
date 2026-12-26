const clamp = x => Math.max(0, Math.min(1, x))
const noise = n => {
  let h = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

class Press {
  constructor(canvas, width = 1920, height = 1080) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', {alpha:false})
    canvas.width = width
    canvas.height = height
    this.cols = Math.floor(width / 8)
    this.rows = Math.floor(height / 12)
    this.light = new Float32Array(this.cols * this.rows)
    this.salt = Float32Array.from(this.light, (_, i) => noise(i + 7))
    this.ramp = "  .,:;i!+*rxzcvunojft1LXUY0CZ%8&@#M"
    this.makeAtlas()
    this.image = this.ctx.createImageData(width, height)
    this.screen = new Uint32Array(this.image.data.buffer)
  }

  makeAtlas() {
    // Pack luminance levels vertically, then tint the whole sheet once per ink.
    const inks = [[214,236,255],[46,151,255],[79,246,255],[255,159,49],
      [255,222,136],[255,246,223],[255,84,52],[99,255,193],[232,232,228],[35,27,52]]
    this.atlas = typeof document === 'undefined' ? require('@napi-rs/canvas').createCanvas(1,1) : document.createElement('canvas')
    this.atlas.width = 96 * 8
    this.atlas.height = inks.length * 16 * 12
    const a = this.atlas.getContext('2d')
    a.font = 'bold 12px monospace'
    a.textAlign = 'center'
    inks.forEach((ink, k) => {
      for (let l = 0; l < 16; l++) {
        const top = (k * 16 + l) * 12
        const power = (l + 1) / 16
        const color = v => 'rgb(' + ink.map(c => Math.round(c * v)).join(',') + ')'
        if (k === 9) a.fillStyle = '#ece6d7'
        else a.fillStyle = color(0.009 + (k===2 || k===1 ? 0.53 : 0.28) * power ** 5)
        a.fillRect(0, top, 768, 12)
        a.fillStyle = k === 9 ? 'rgba(16,10,30,' + power + ')' : color(power * 1.13)
        for (let g = 0; g < 95; g++) a.fillText(String.fromCharCode(g + 32), g*8 + 4, top + 10)
      }
    })
    this.type = new Uint32Array(a.getImageData(0,0,768,this.atlas.height).data.buffer)
  }

  draw(pixels, t, pulse, mode = 0, cue = null, pointer = null) {
    const {ctx:c, canvas, cols:w, rows:h, light:L, salt} = this
    const {width, height} = canvas
    const cx = width * (cue?.x ?? 0.5), cy = height * (cue?.y ?? 0.5)
    const cut = cue?.cut || 0, spin = cue?.spin || 0, burst = cue?.wings || 0
    const wind = (cue?.lift || 0) * 0.6
    const frame = Math.floor(t * 25)
    const paper = mode === 2
    const out = this.screen, type = this.type
    out.fill(paper ? 0xffd7e6ec : 0xff0b0502)
    for (let i = 0; i < L.length; i++) {
      const p = 4 * i
      L[i] = (pixels[p]*0.26 + pixels[p+1]*0.57 + pixels[p+2]*0.17) / 255
    }
    const padX = (width - w*8)/2, padY = (height - h*12)/2
    const r = this.ramp
    for (let y = 0; y < h; y++) {
      const strip = noise((y>>1) + frame*79)
      const slip = strip > 0.78 ? (strip-0.89)*width*0.42*cut : 0
      for (let x = 0; x < w; x++) {
        const i = y*w+x, p = i*4, seed = salt[i]
        const v = L[i]
        const left = x ? L[i-1] : v, right = x<w-1 ? L[i+1] : v
        const up = y ? L[i-w] : v, down = y<h-1 ? L[i+w] : v
        const gx = right-left, gy = down-up
        const edge = Math.min(1, Math.hypot(gx,gy)*2.3)
        const detail = 4*v - left-right-up-down
        const red = pixels[p], green = pixels[p+1], blue = pixels[p+2]
        const chroma = (Math.max(red,green,blue)-Math.min(red,green,blue))/255
        const dx = x*8+padX-cx, dy = y*12+padY-cy
        const d = Math.sqrt(dx*dx+dy*dy)
        const falloff = 1 - 0.38*(dx*dx/(width*width)+dy*dy/(height*height))
        let ink = clamp((v-0.32)*1.36 + detail*0.67 + chroma*0.16)
        ink = clamp(ink * falloff * (1 + 0.08*pulse) + edge*0.11)
        if (paper) ink = 1-ink
        if (ink < 0.034 && edge < 0.24) continue
        let k = 0
        if (mode === 1) k = 8
        else if (paper) k = 9
        else if (blue-red > 20) k = green > red+40 && green > blue*0.74 ? 2 : 1
        else if (green > red+12 && green > blue+10) k = 7
        else if (red-green > 55 && green < 124) k = 6
        else if (cue?.cold) k = blue > red-12 && v < 0.73 ? 1 : 0
        else if (red-blue > 28) k = green < red*0.79 ? 3 : 4
        else k = v>0.76 ? 5 : 0
        if (mode===0 && (k===1 || k===2) && blue-red>38) ink=clamp(ink+chroma*0.43)
        const grain = seed*0.8 + noise(i + Math.floor(t*7)*1717)*0.2 - 0.5
        let ch = r[Math.floor(clamp(ink + grain*0.16)*(r.length-1))]
        if (edge>0.40 && ink<0.86) {
          ch = Math.abs(gx)>Math.abs(gy)*1.9 ? '|' : Math.abs(gy)>Math.abs(gx)*1.9 ? '-' : gx*gy>0 ? '/' : '\\'
        }
        if (ch===' ') continue
        const level = Math.min(15, Math.floor(2 + 13*ink + edge*5 + grain*2))
        let px = dx+cx+slip, py = dy+cy
        if (spin>0.001) {
          const twist = spin * Math.exp(-d/(width*0.16)) * (1+seed*0.4)
          px += dx*(Math.cos(twist)-1)-dy*Math.sin(twist)
          py += dy*(Math.cos(twist)-1)+dx*Math.sin(twist)
        }
        if (burst>0.001 && seed>0.43) {
          const force = burst*(seed-0.43)**3 * 3.5
          px += force * (dx + Math.sign(dx)*width*0.22)
          py += force * (dy + height*0.25*Math.sin(x*0.2+t*5))
        }
        if (pointer) {
          const ax = px-pointer.x, ay = py-pointer.y
          const f = pointer.strength * 1.8 * Math.exp(-(ax*ax+ay*ay)/(width*width*0.008))
          px += f*(ax-ay*0.55)
          py += f*(ay+ax*0.55)
        }
        const ix = Math.round(px), iy = Math.round(py)
        if (ix<0 || ix>width-8 || iy<0 || iy>height-12) continue
        let dst = iy*width + ix
        let src = (ch.charCodeAt(0)-32)*8 + (16*k+level)*12*768
        for (let row=0; row<12; row++, dst+=width, src+=768) {
          for (let n=0; n<8; n++) out[dst+n] = type[src+n]
        }
      }
    }
    c.putImageData(this.image,0,0)
    if (cue) this.traces(t, pulse, cue, cx, cy, wind, mode)
  }

  traces(t, pulse, cue, cx, cy, wind, mode) {
    const c = this.ctx, {width:w, height:h} = this.canvas
    c.save()
    c.fillStyle = mode===2 ? '#110d26' : mode===1 ? '#ffffff' : cue.cold ? '#65eeff' : '#ffebad'
    c.font = 'bold 14px monospace'
    for (let j=0; j<460; j++) {
      const seed = noise(j+500)
      const angle = noise(j+900)*6.283 + t*(0.26+seed*0.3)
      const radius = w*(0.067 + seed**3*0.19)*(1+0.04*pulse)
      if (cue.orbit>0) {
        c.globalAlpha = cue.orbit * (0.25+0.72*noise(j+876))
        c.fillText('01*+:.|'[j%7], cx+Math.cos(angle)*radius, cy+Math.sin(angle)*radius*0.91)
      }
      if (wind + cue.wings > 0.02) {
        c.globalAlpha = clamp((wind+cue.wings)*seed)
        c.fillText('.*:+/'[j%5], noise(j+12)*w+22*Math.sin(t*2+j), h*(1-(noise(j+255)+t*(0.035+seed*0.12))%1))
      }
    }
    c.restore()
    if (cue.end<1) {
      c.fillStyle = 'rgba(0,0,0,'+(1-cue.end)+')'
      c.fillRect(0,0,w,h)
    }
  }
}
if (typeof module !== 'undefined') module.exports = Press
