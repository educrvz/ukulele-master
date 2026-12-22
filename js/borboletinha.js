/* Traditional words & melodies verified against Brazilian public-domain editions
   (Traverzim p. 114 & Galinha Pintadinha tempos). Times are eighth notes from tick 0. */
(() => {
  const lines = [
    ['Bor|bo|le|ti|nha', [0,1,3,5,6], [72,74,72,77,77]],
    ['tá |na |co|zi|nha', [8,9,11,13,14], [72,74,72,76,76]],
    ['Fa|zen|do |cho|co|la|te', [16,17,18,19,20,21,22], [72,74,74,72,72,76,76]],
    ['pa|ra a |ma|dri|nha', [24,25,27,29,30], [72,74,72,77,77]],
    ['Po|ti-|po|ti', [32,33,35,37], [72,74,72,77]],
    ['per|na |de |pau', [40,41,43,45], [72,74,72,76]],
    ['O|lho |de |vi|dro', [48,49,51,53,54], [72,74,72,76,76]],
    ['e |na|riz |de |pi|ca-|pau', [55,56,57,58,59,60,61], [72,74,74,72,72,76,77]],
    ['Pau-|pau', [63,65], [72,77]]
  ].map(([text,ticks,notes])=>({syllables:text.split('|'),ticks,notes}));
  const attacks = [5,13,21,29,37,45,53,61,63,65].map((tick,i)=>({
    tick, chord:[1,2,5,6].includes(i)?'C7':'Fadd9', phrase:tick<32?0:1, accent:true
  }));
  const voiceBuffers = new Map();
  function vocal(ctx,bpm) {
    if(!this.hasVoice) return Promise.resolve(null);
    const url='audio/'+this.id+'/voice-'+bpm+'.mp3';
    if(!voiceBuffers.has(url)) {
      voiceBuffers.set(url,fetch(url)
        .then(r=>{if(!r.ok) throw Error('Vocal unavailable');return r.arrayBuffer();})
        .then(bytes=>ctx.decodeAudioData(bytes))
        .catch(()=>{voiceBuffers.delete(url);return null;}));
    }
    return voiceBuffers.get(url);
  }

  // A private output lets navigation stop even pre-scheduled notes.
  // Supports audioMode: 'both' (voice + subtle melody), 'melody' (melody only), 'backing' (ukulele only).
  function perform({ctx,buffer,bpm,from,to,voice,audioMode,clicks,onTick,onEnd}) {
    const unit=30/bpm, start=ctx.currentTime+.1;
    // Start the waltz on ONE. The three pickup eighths enter after beat two.
    const lead=this.meter===3 ? 2 : 4;
    const offset=(this.downbeat-from+2*this.end)%2;
    const pickup=start+(2*lead-offset)*unit;
    const bus=ctx.createGain(), vocalGain=ctx.createGain(), melodyGain=ctx.createGain();
    const band=Object.create(Snd), leadInst=Object.create(Snd);
    bus.connect(Snd.out); vocalGain.connect(bus); melodyGain.connect(bus);
    band.out=bus; leadInst.out=melodyGain;
    const hasBuf=Boolean(buffer);
    const levels=m=>{
      if(m==='backing') return [0,0];
      if(m==='melody') return [0,1];
      return [hasBuf?0.72:0, hasBuf?0.35:1];
    };
    const initial=audioMode || (voice===false ? 'backing' : (hasBuf ? 'both' : 'melody'));
    const [vg,mg]=levels(initial);
    vocalGain.gain.value=vg; melodyGain.gain.value=mg;
    let source=null;
    if(hasBuf) {
      source=ctx.createBufferSource();
      source.buffer=buffer;
      source.connect(vocalGain);
      source.start(pickup,from*unit,(to-from)*unit);
    }
    for(let n=0;n<lead;n++) band.click(start+2*n*unit,n%this.meter===0);
    for(let tick=from+offset;tick<to;tick+=2) {
      const at=pickup+(tick-from)*unit;
      if(clicks && tick<=this.attacks.at(-1).tick) band.click(at,(tick-this.downbeat)%(this.meter*2)===0);
    }
    for(const e of this.attacks) {
      if(e.tick>=from && e.tick<to) band.strum(UKE.CHORDS[e.chord].midi,pickup+(e.tick-from)*unit,'D',.30);
    }
    const events=this.lines.flatMap(l=>l.ticks.map((tick,i)=>({tick,midi:l.notes[i]})))
      .filter(ev=>ev.tick>=from && ev.tick<to);
    for(let i=0;i<events.length;i++) {
      const ev=events[i], nextTick=events[i+1]?.tick;
      const gap=nextTick!=null ? Math.min(nextTick-ev.tick, 3.0) : 2.5;
      const dur=Math.max(0.16, Math.min(gap*unit*0.92, 0.85));
      leadInst.melody(ev.midi, pickup+(ev.tick-from)*unit, dur, 0.28);
    }
    let frame,last=-Infinity,closed=false;
    function stop() {
      if(closed) return;
      closed=true; cancelAnimationFrame(frame);
      try { source?.stop(); } catch {}
      bus.disconnect();
    }
    function setAudioMode(m) {
      const [nv,nm]=levels(m);
      vocalGain.gain.setTargetAtTime(nv,ctx.currentTime,.018);
      melodyGain.gain.setTargetAtTime(nm,ctx.currentTime,.018);
    }
    function update() {
      if(closed) return;
      const tick=Math.floor((ctx.currentTime-pickup)*2/unit)/2+from;
      if(tick>=to) {stop();onEnd();return;}
      if(tick!==last) {last=tick;onTick(tick);}
      frame=requestAnimationFrame(update);
    }
    update();
    return {stop, setAudioMode, setVoice(on){setAudioMode(on ? (hasBuf?'both':'melody') : 'backing');}};
  }
  window.Borboletinha={id:'borboletinha',title:'Borboletinha',art:'garden',hasVoice:false,lines,attacks,vocal,perform,
    downbeat:1,meter:2,tempo:[90,120],end:69,sections:[0,32,69],excerpts:[[0,16],[0,8],[8,16],[0,16]]};
  const book=[window.Borboletinha];
  for(const id of ['sapo','sapo-pe','pombinha','marcha','samba']) {
    const spec=window.CANTIGAS[id];
    const sections=id==='samba' ? [0,32,64,96,128,160,192] : [0,spec.split,spec.end];
    const song={...spec,id,art:id,hasVoice:false,sections,downbeat:spec.downbeat ?? (id==='pombinha'?3:0),vocal,perform,
      lines:spec.lines.map(([text,ticks,notes])=>({syllables:text.split('|'),ticks,notes})),
      attacks:spec.attacks.map(([tick,c])=>({tick,chord:c==='F'?'Fadd9':'C7',accent:true}))};
    book.push(song);
    const entry={title:song.title,artist:'Tradicional (1 dedo)',kidPack:true,key:'F',coverage:'full',source:song.source,
      beats:song.meter,tempo:song.tempo[1],groove:'steady4',sections:sections.slice(1).map((end,i)=>({
        name:'Parte '+String.fromCharCode(65+i),chords:song.attacks.filter(e=>e.tick>=sections[i] && e.tick<end).map(e=>e.chord)
      }))};
    const old=window.SONG_CATALOG.findIndex(s=>s.title===song.title && s.kidPack);
    if(old>=0) window.SONG_CATALOG[old]=entry;
    else window.SONG_CATALOG.push(entry);
  }
  window.SongBook=book;
})();
