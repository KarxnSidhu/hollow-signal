(() => {
  const $ = id => document.getElementById(id)
  const canvas = $('picture'), film = $('film'), stage = $('player')
  const mobile = matchMedia('(pointer: coarse)').matches
  const press = new Press(canvas,mobile ? 1440 : 1920,mobile ? 810 : 1080)
  const grid = document.createElement('canvas')
  const w = grid.width = press.cols, h = grid.height = press.rows
  const g = grid.getContext('2d',{willReadFrequently:true})
  const demo = new Uint8ClampedArray(w*h*4)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let scored = film.hasAttribute('src'), local = null
  let playingDemo = !scored && !reduced, demoTime=0, mode=0, last=0, dirty=true
  let pointer, audio, analyser, samples, pulse=0, idle
  const hasFilm = () => scored || !!local
  const playing = () => hasFilm() ? !film.paused : playingDemo
  const time = () => hasFilm() ? film.currentTime : demoTime
  const pad = n => String(Math.floor(n)).padStart(2,'0')
  function update() {
    $('play').textContent = playing() ? 'Pause' : 'Play'
    $('sound').disabled = !hasFilm()
    $('sound').textContent = !hasFilm() ? 'Silent' : film.muted ? 'Unmute' : 'Mute'
    $('progress').value = time()
    $('clock').textContent = pad(time()/60)+':'+pad(time()%60)
    dirty = true
  }

  // A procedurally engraved iris keeps the public edition usable without footage.
  function iris(t) {
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      const i = (y*w+x)*4
      const dx = (x-w/2)*1.78/h*0.67, dy = (y-h/2)/h
      const d = Math.hypot(dx,dy), a = Math.atan2(dy,dx)
      const spoke = Math.sin(a*87+Math.sin(a*39)*3 + d*22 - t*1.2)
      const fiber = clamp(0.66 + 0.24*spoke + 0.4*(noise(Math.floor(a*295))-0.5))
      const aperture = 0.124 + 0.016*Math.sin(t*2.0944)
      const ring = Math.exp(-Math.abs(d-0.361)*120)
      const eye = clamp((d-aperture)*70) * clamp((0.34-d)*12)
      const light = Math.exp(-((dx+0.14)**2+(dy+0.15)**2)*430)
      const v = ring*0.82+eye*fiber
      demo[i] = v*96+light*255
      demo[i+1] = v*242+light*255
      demo[i+2] = v*360+light*255
      demo[i+3] = 255
    }
    return demo
  }

  function sample() {
    const ratio = film.videoWidth / film.videoHeight
    const rw = w * Math.min(1,ratio/(16/9)), rh = h * Math.min(1,(16/9)/ratio)
    g.fillStyle = 'black'
    g.fillRect(0,0,w,h)
    g.drawImage(film,(w-rw)/2,(h-rh)/2,rw,rh)
    return g.getImageData(0,0,w,h).data
  }
  function frame(now) {
    requestAnimationFrame(frame)
    if (document.hidden || (!dirty && !playing() && !pointer) || now-last<32) return
    if (hasFilm() && film.readyState<2) return
    if (playingDemo) demoTime = (demoTime+Math.min(0.09,(now-last)/1000))%12
    last = now
    if (analyser) {
      analyser.getByteTimeDomainData(samples)
      let sum=0
      for (const n of samples) sum+=(n-128)**2
      pulse = Math.max(0.8*pulse,clamp(Math.sqrt(sum/samples.length)/13))
    }
    const t = time()
    press.draw(hasFilm()?sample():iris(t),t,pulse,mode,scored&&!reduced?choreography(t):null,pointer)
    if (pointer && (pointer.strength*=0.92)<0.02) pointer=null
    update()
    dirty = false
  }
  function toggle() {
    if (!hasFilm()) playingDemo=!playingDemo
    else if (film.paused) {
      if (!audio && window.AudioContext) {
        audio = new AudioContext()
        analyser = audio.createAnalyser()
        samples = new Uint8Array(analyser.fftSize)
        audio.createMediaElementSource(film).connect(analyser).connect(audio.destination)
      }
      audio?.resume()
      if (film.dataset.poster) {
        film.currentTime=0
        delete film.dataset.poster
      }
      film.play().catch(()=>{ $('status').textContent='Playback failed. Try a browser-compatible MP4.' })
    } else film.pause()
    update()
    wake()
  }
  function wake() {
    stage.classList.remove('quiet')
    clearTimeout(idle)
    if (playing()) idle=setTimeout(()=>stage.classList.add('quiet'),2400)
  }
  function loadFile(file) {
    if (!file) return
    film.pause()
    if (local) URL.revokeObjectURL(local)
    playingDemo=scored=false
    delete film.dataset.poster
    film.src=local=URL.createObjectURL(file)
    $('status').textContent=file.name
    update()
  }
  film.onloadedmetadata=()=>{
    $('progress').max = film.duration
    if (scored) {
      film.dataset.poster='yes'
      film.currentTime=15
      $('status').textContent='Press play from the beginning. Drag through the letters.'
    }
    update()
  }
  film.onerror=()=>{
    if (local) URL.revokeObjectURL(local)
    scored=playingDemo=false
    local=null
    $('progress').max=12
    $('status').textContent='Could not read that film. Try H.264 MP4 or WebM.'
    update()
  }
  film.onseeked=film.onloadeddata=film.onpause=film.onplay=film.onended=update
  $('open').onclick=()=>$('file').click()
  $('file').onchange=e=>{loadFile(e.target.files[0]); e.target.value=''}
  $('play').onclick=toggle
  $('progress').oninput=e=>{
    delete film.dataset.poster
    if (hasFilm()) film.currentTime=+e.target.value
    else demoTime=+e.target.value
    update()
  }
  $('sound').onclick=()=>{film.muted=!film.muted;update()}
  $('ink').onclick=()=>{
    mode=(mode+1)%3
    $('ink').textContent=['Spectral','Silver','Paper'][mode]
    update()
  }
  $('save').onclick=()=>canvas.toBlob(blob=>{
    const a = document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='Hollow-'+Math.round(time()*1000)+'.png'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  })
  $('full').onclick=async()=>{
    if(document.fullscreenElement) await document.exitFullscreen()
    else await stage.requestFullscreen()
    $('full').blur()
    wake()
  }
  $('full').hidden=!document.fullscreenEnabled
  document.onfullscreenchange=()=>{ $('full').textContent=document.fullscreenElement?'Exit':'Expand' }
  canvas.onpointerdown=canvas.onpointermove=e=>{
    const b=canvas.getBoundingClientRect()
    const s=Math.min(b.width/canvas.width,b.height/canvas.height)
    pointer={x:(e.clientX-b.left-b.width/2)/s+canvas.width/2,
      y:(e.clientY-b.top-b.height/2)/s+canvas.height/2,strength:e.buttons?1:0.54}
  }
  stage.onpointermove=stage.onpointerdown=wake
  window.ondragover=e=>e.preventDefault()
  window.ondrop=e=>{e.preventDefault();loadFile(e.dataTransfer.files[0])}
  window.onkeydown=e=>{
    if(e.code==='Space' && !e.repeat && !e.target.matches('button,input')) {
      e.preventDefault()
      toggle()
    }
  }
  if (scored && film.readyState>=1) film.onloadedmetadata()
  update()
  requestAnimationFrame(frame)
})()
