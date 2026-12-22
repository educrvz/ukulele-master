/* Traditional words from the learner's one-finger sheet. Times are eighth
   notes from the first sung pickup. Quarter-note downbeats start at tick 1. */
(() => {
  const lines = [
    ['Bor|bo|le|ti|nha', [0,1,3,5,6]],
    ['tá |na |co|zi|nha', [8,9,11,13,14]],
    ['Fa|zen|do |cho|co|la|te', [16,17,18,19,20,21,22]],
    ['pa|ra a |ma|dri|nha', [24,25,27,29,30]],
    ['Po|ti-|po|ti', [32,33,35,37]],
    ['per|na |de |pau', [40,41,43,45]],
    ['O|lho |de |vi|dro', [48,49,51,53,54]],
    ['e |na|riz |de |pi|ca-|pau', [55,56,57,58,59,60,61]],
    ['Pau-|pau', [63,65]]
  ].map(([text,ticks])=>({syllables:text.split('|'),ticks}));
  const attacks = [5,13,21,29,37,45,53,61,63,65].map((tick,i)=>({
    tick, chord:[1,2,5,6].includes(i)?'C7':'Fadd9', phrase:tick<32?0:1, accent:true
  }));
  const buffers = new Map();
  function vocal(ctx,bpm) {
    const url='audio/'+this.id+'/guide-'+bpm+'.mp3';
    if(!buffers.has(url)) buffers.set(url,fetch(url)
      .then(r=>{if(!r.ok) throw Error('Vocal unavailable');return r.arrayBuffer();})
      .then(bytes=>ctx.decodeAudioData(bytes))
      .catch(err=>{buffers.delete(url);throw err;}));
    return buffers.get(url);
  }

  // A private output lets navigation stop even pre-scheduled notes.
  function perform({ctx,buffer,bpm,from,to,voice,clicks,onTick,onEnd}) {
    const unit=30/bpm, start=ctx.currentTime+.1;
    // Start the waltz on ONE. The three pickup eighths enter after beat two.
    const lead=this.meter===3 ? 2 : 4;
    const offset=(this.downbeat-from+2*this.end)%2;
    const pickup=start+(2*lead-offset)*unit;
    const bus=ctx.createGain(), guide=ctx.createGain(), band=Object.create(Snd);
    bus.connect(Snd.out); guide.connect(bus); band.out=bus;
    const vocalLevel=.57;
    guide.gain.value=voice ? vocalLevel : 0;
    const source=ctx.createBufferSource();
    source.buffer=buffer;
    source.connect(guide);
    source.start(pickup,from*unit,(to-from)*unit);
    for(let n=0;n<lead;n++) band.click(start+2*n*unit,n%this.meter===0);
    for(let tick=from+offset;tick<to;tick+=2) {
      const at=pickup+(tick-from)*unit;
      if(clicks && tick<=this.attacks.at(-1).tick) band.click(at,(tick-this.downbeat)%(this.meter*2)===0);
    }
    for(const e of this.attacks) {
      if(e.tick>=from && e.tick<to) band.strum(UKE.CHORDS[e.chord].midi,pickup+(e.tick-from)*unit,'D',.32);
    }
    let frame,last=-Infinity,closed=false;
    function stop() {
      if(closed) return;
      closed=true; cancelAnimationFrame(frame);
      source.stop(); bus.disconnect();
    }
    function update() {
      if(closed) return;
      const tick=Math.floor((ctx.currentTime-pickup)*2/unit)/2+from;
      if(tick>=to) {stop();onEnd();return;}
      if(tick!==last) {last=tick;onTick(tick);}
      frame=requestAnimationFrame(update);
    }
    update();
    return {stop, setVoice(on){guide.gain.setTargetAtTime(on ? vocalLevel : 0,ctx.currentTime,.018);}};
  }
  window.Borboletinha={id:'borboletinha',title:'Borboletinha',art:'garden',lines,attacks,vocal,perform,
    downbeat:1,meter:2,tempo:[90,120],end:69,sections:[0,32,69],excerpts:[[0,16],[0,8],[8,16],[0,16]]};
  const book=[window.Borboletinha];
  for(const id of ['sapo','sapo-pe','pombinha','marcha','samba']) {
    const spec=window.CANTIGAS[id];
    const sections=id==='samba' ? [0,64,128,192,256,320,384] : [0,spec.split,spec.end];
    const song={...spec,id,art:id,sections,downbeat:spec.downbeat ?? (id==='pombinha'?3:0),vocal,perform,
      lines:spec.lines.map(([text,ticks])=>({syllables:text.split('|'),ticks})),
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
