const levels = [
  {title:'Pust på’n', bpm:80, bars:24, action:'Blås', help:'Følg damptråden. Blås når den ryker, ett slag etter siste tikk.', window:.17},
  {title:'Ost på rømmen', bpm:116, bars:32, action:'Fang', help:'Fang osten midt under klokka. Et ekstra skvikk betyr at osten glir et halvt slag lenger.', window:.13},
  {title:'Værvarsel for månen', bpm:144, bars:28, action:'Slå inn', help:'Se maskinen slå. Når teknikeren løfter hånda, gjentar du rytmen på neste slag.', window:.095},
];
const commands = {Vind:[0], Snø:[0,1], Lyn:[0,.5]};
const finale  = ['Vind','Vind','Snø','Snø','Lyn','Lyn',
  'Vind','Snø','Lyn','Snø','Vind','Lyn'];

function makeChart(index) {
  if (index === 2) return finale.map((name, i) => ({
    beat:(4 + 2*i)*4, name, demo:[0,2,4].includes(i),
    cues:[...commands[name].map(n=>n+2),4],
    notes:commands[name].map(n=>n+5),
  }));
  if (index === 0) return [2,4,6,8,10,12,14,16,18,20,22,23].map(bar => {
    const large = [12,14,18,22].includes(bar);
    return {beat:bar*4, name:large?'Stor sky':'Liten sky', demo:bar===2 || bar===12,
      cues:large?[0,1,2]:[0,1],notes:[large?3:2]};
  });
  return [2,4,6,8,10,12,14,16,18,20,22,24,25,26,27,28,29,30,31].map(bar => {
    const sock = [12,14,18,22,25,28,30].includes(bar);
    return {beat:bar*4,name:sock?'Sokkeost':'Ost',demo:bar===2 || bar===12,
      cues:sock?[0,1,1.5]:[0,1],notes:[sock?2.5:2]};
  });
}

const select = selector => document.querySelector(selector);
const canvas = select('canvas');
const pen = canvas.getContext('2d');
const label = select('#cue');
const title = select('#title');
const message = select('#message');
const progress = select('#progress');
const bar = select('progress');
const start = select('#start');
const stop = select('#stop');
const tap = select('#tap');
const buttons = [...document.querySelectorAll('[data-level]')];
let index = 0;
let audio;
let run;
let frame;
let launch = 0;

function tone(output, when, pitch, duration, volume, type='sine', end=pitch) {
  const voice = audio.createOscillator();
  const gain = audio.createGain();
  voice.type = type;
  voice.frequency.setValueAtTime(pitch, when);
  voice.frequency.exponentialRampToValueAtTime(end, when+duration);
  gain.gain.setValueAtTime(.0001, when);
  gain.gain.linearRampToValueAtTime(volume, when+.005);
  gain.gain.exponentialRampToValueAtTime(.0001, when+duration);
  voice.connect(gain).connect(output);
  voice.start(when);
  voice.stop(when+duration);
}

const teaChords = [[48,55,59,64],[45,52,55,60],[41,53,57,60],[43,53,59,62]];
const teaMelody = [
  [[0,72],[.5,76],[1.5,74],[2,72],[3,67]],
  [[0,69],[1,72],[1.5,76],[2.5,79],[3,76]],
  [[0,77],[.5,76],[1.5,72],[2,69],[3,72]],
  [[0,71],[1,74],[2,67],[2.5,69],[3,71]],
];
const moonBass = [38,38,41,43,36,36,43,45];
const moonHook = [
  [[0,74],[.5,77],[1.5,79],[2.5,77],[3,74]],
  [[0,72],[.5,74],[1.5,77],[2.5,81],[3,79]],
];
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

function noise(game, when, duration, volume, pitch) {
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = game.drumNoise;
  filter.type = 'highpass';
  filter.frequency.value = pitch;
  gain.gain.setValueAtTime(volume, when);
  gain.gain.exponentialRampToValueAtTime(.0001, when+duration);
  source.connect(filter).connect(gain).connect(game.output);
  source.start(when, 0, duration);
}

function musicBeat(game, n) {
  const when = game.zero+n*game.seconds;
  const measure = Math.floor(n/4);
  const step = n%4;
  const root = [130.81,110,98,116.54][measure%4];
  const play = (offset,...voice) => tone(game.output, when+offset*game.seconds,...voice);
  if (game.index===0) {
    const chord = teaChords[measure%4];
    const phrase = game.chart.find(p=>p.beat===measure*4);
    play(0,hz(chord[0]+(step===2?7:0)),step%2===0?.35:.14,.08,'triangle');
    for (const [i,note] of chord.slice(1).entries()) {
      play(.045+i*.035,hz(note),.26,.033,'triangle');
    }
    noise(game,when,step%2===0?.038:.078,step%2===0?.017:.041,step%2===0?4300:2200);
    for (const [offset,note] of teaMelody[measure%4]) {
      if (Math.floor(offset)===step && (!phrase || offset>phrase.notes[0]+.25)) {
        play(offset-step,hz(note),.29,.072,'triangle');
        play(offset-step,hz(note)*2,.075,.018);
      }
    }
  } else if (game.index===1) {
    play(0,step%2?170:105,.12,.13,'triangle',step%2?65:42);
    play(0,root*[.5,.75,1,.5][step],.19,.12,'triangle');
    play(.5,root*[2,2.5,3,2][step],.075,.045,'sawtooth');
    if (step===3 && (measure<12 || measure>=16)) play(.25,root*4,.13,.045,'triangle');
  } else {
    const bass = moonBass[(measure%2)*4+step];
    if (step!==1) play(0,146,.155,.17,'sine',45);
    if (step%2===1) {
      play(0,204,.08,.085,'triangle',112);
      noise(game,when,.12,.15,1500);
    }
    noise(game,when+.5*game.seconds,.045,.058,6200);
    play(0,hz(bass),.15,.085,'triangle');
    if (step===0 || step===3) play(.5,hz(bass+12),.075,.041,'triangle');
    // Keep the demonstration and response beats open for their sound cues.
    const open = measure<4 || (measure%2===0?step<2:step===3);
    if (open) for (const [offset,note] of moonHook[measure%2]) {
      if (Math.floor(offset)===step) {
        play(offset-step,hz(note),.14,.057,'square');
        play(offset-step,hz(note-12),.18,.039,'triangle');
      }
    }
  }
}

function addCues(game) {
  const event = (beat,pitch,volume,type='triangle') => {
    game.sounds.push({beat,pitch,volume,type});
  };
  for (const phrase of game.chart) {
    phrase.cues.forEach((offset,i) => {
      const pitches = game.index===0 ? [990,990,1240] :
        game.index===1 ? [490,820,1050] : [690,540];
      const pitch = game.index===2 && offset===4 ? 1200 : pitches[i];
      event(phrase.beat+offset,pitch,.18,game.index===1 && !i?'sawtooth':'triangle');
    });
    if (phrase.demo) phrase.notes.forEach(note => event(phrase.beat+note,game.index===2?510:360,.21));
  }
  game.sounds.sort((a,b) => a.beat-b.beat);
}

function schedule(game) {
  const edge = audio.currentTime+.15;
  while (game.music < game.level.bars*4 && game.zero+game.music*game.seconds < edge) {
    if (game.zero+game.music*game.seconds >= audio.currentTime) musicBeat(game,game.music);
    game.music++;
  }
  while (game.next < game.sounds.length) {
    const cue = game.sounds[game.next];
    const time = game.zero+cue.beat*game.seconds;
    if (time>=edge) break;
    if (time>=audio.currentTime) tone(game.output,time,cue.pitch,.09,cue.volume,cue.type,cue.pitch*.72);
    game.next++;
  }
}

function box(x,y,w,h,color,r=0) {
  pen.fillStyle=color;
  pen.beginPath();
  pen.roundRect(x,y,w,h,r);
  pen.fill();
}
function oval(x,y,rx,ry,color) {
  pen.fillStyle=color;
  pen.beginPath();
  pen.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  pen.fill();
}
function face(x,y,happy) {
  oval(x-12,y,3,5,'#20253b');
  oval(x+12,y,3,5,'#20253b');
  if (happy) oval(x,y+11,7,4,'#20253b');
}
const clamp = n => Math.max(0,Math.min(1,n));
function draw(gameIndex, phrase, local, feedback, pulse) {
  const hit = feedback==='hit' || feedback==='complete';
  const miss = feedback==='miss';
  if (gameIndex===0) {
    box(0,0,800,320,'#e5d6b9');
    box(520,26,202,208,'#b3c4aa',15);
    box(532,38,178,184,'#cee0c4',10);
    box(616,38,9,184,'#b3c4aa');
    if (miss) oval(573,106,35,26,'#e7eee1');
    box(0,258,800,62,'#b58b73');
    oval(400,281,142,15,'#927366');
    oval(503,211,48,40,'#799779');
    oval(503,211,26,23,'#e5d6b9');
    box(274,167,228,105,'#799779',33);
    oval(388,169,111,21,'#536b56');
    if (hit) oval(389,169,65,8,'#c9a37b');
    const relative = phrase ? local-phrase.notes[0] : 0;
    const released = phrase && relative>=0;
    const lift = phrase ? 38*clamp(local/phrase.notes[0]) : 5*pulse;
    const bobs = phrase ? phrase.cues.reduce((sum,tick)=>sum+clamp(1-(local-tick)*4)*(local>=tick?1:0),0) : 0;
    box(407,134-lift*.45-9*bobs,52,53,'#f9e8c1',11);
    face(433,154-lift*.45-9*bobs,hit);
    const scale = phrase?.name==='Stor sky' ? 1.45:1;
    const x = 354-(hit?65+120*clamp(relative):0)+(released && !hit?155*clamp(relative):0);
    const y = 145-lift-(released?24*clamp(relative):0);
    if (phrase && !released && !hit) {
      box(351,y,6,169-y,'#fbf1dc',3);
    }
    oval(x,y,26*scale,12*scale,'#fff4de');
    oval(x+17,y-6,15*scale,15*scale,'#fff4de');
    if (released && relative<.18) {
      oval(354,165,20,4,'#e5ba76');
    }
  } else if (gameIndex===1) {
    box(0,0,800,320,'#b83c53');
    box(0,185,800,135,'#27324b');
    for (let i=0;i<14;i++) box(i*60,276,30,44,'#eee1c6');
    box(0,191,800,85,'#4daaa1');
    oval(475,217,56,11,'#27605e');
    const elapsed = phrase ? clamp((local-1)/(phrase.notes[0]-1)) : 0;
    const x = miss ? 630 : 164+elapsed*311;
    box(x-33,166,66,40,'#ffcd54',10);
    face(x,181,hit || miss);
    if (phrase?.name==='Sokkeost') {
      box(x-36,198,18,11,'#fff6e7',4);
      box(x+19,198,18,11,'#fff6e7',4);
    }
    box(562,139,117,55,'#26314a',14);
    oval(620,103,38,40,'#f5bd92');
    face(620,103,hit);
    const y = hit ? 143 : miss ? 151 : 97-8*pulse;
    box(416,y,118,66,'#a8ddd8a8',30);
    box(458,y-10,34,15,'#f7d28c',7);
  } else {
    box(0,0,800,320,'#101935');
    box(85,38,630,164,'#222e55',25);
    for (let i=0;i<18;i++) oval(105+(i*107)%580,53+(i*41)%110,2,2,'#d1e3ff');
    oval(420,207,270,61,'#455679');
    if (phrase && feedback==='complete' && local>=phrase.notes.at(-1)+.16) {
      for (let i=0;i<9;i++) {
        const x=363+i*28;
        const y=96+(i*17)%48;
        if (phrase.name==='Vind') oval(x,y,22,4,'#8ff4ff');
        else if (phrase.name==='Snø') oval(x,y,5,5,'#dceeff');
        else oval(x,y,20,10,'#72ffd1');
      }
    }
    box(0,222,800,98,'#283758');
    oval(287,193,59,61,'#fb995e');
    box(249,166,77,42,'#b8e5ff',20);
    face(286,181,hit);
    box(405,236,168,30,'#101935',11);
    const showing = phrase?.cues.some(n=>n<4 && local>=n && local<n+.22);
    const ready = phrase && local>=4 && local<5;
    const pressed = showing || feedback==='hit' ||
      (feedback==='complete' && local<phrase.notes.at(-1)+.16);
    const handY = pressed?221:ready?167:192;
    const handX = showing?490:453;
    pen.strokeStyle=showing?'#a9c8e8':'#fb995e';
    pen.lineWidth=15;
    pen.lineCap='round';
    pen.beginPath();
    pen.moveTo(showing?598:328,showing?132:214);
    pen.lineTo(handX,handY);
    pen.stroke();
    oval(handX,handY,18,13,showing?'#dcefff':'#ffd0a8');
    box(422,pressed?230:216,137,23,miss?'#ff826f':'#ffbc6d',9);
    if (ready) oval(489,187,12,12,'#84efff');
    if (miss) box(550,207,16,22,'#ff826f',4);
  }
}

function setText(element,text) {
  if (element.textContent!==text) element.textContent=text;
}

function showLevel(next) {
  end(false);
  index=next;
  const level=levels[index];
  buttons.forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
  setText(title,level.title);
  setText(message,level.help);
  setText(progress,`${level.bpm} BPM · ${Math.round(level.bars*240/level.bpm)} sekunder`);
  start.textContent='Start runden';
  bar.value=0;
  draw(index,null,0,null,0);
}

function end(results) {
  launch++;
  cancelAnimationFrame(frame);
  start.disabled=false;
  if (!run) return;
  const game=run;
  run=null;
  clearInterval(game.scheduler);
  game.output.disconnect();
  start.hidden=false;
  stop.hidden=true;
  tap.hidden=true;
  setText(label,'');
  if (!results) return;
  const hits=game.targets.filter(target=>target.hit).length;
  setText(title,hits===game.targets.length && !game.extras?'På slaget!':'Runden er ferdig');
  setText(message,`${hits} av ${game.targets.length} på slaget · ${game.extras} ekstra trykk`);
  setText(progress,game.level.title);
  start.textContent='Spill igjen';
  start.focus();
}

function render(game) {
  const elapsed=audio.currentTime-game.zero;
  const beat=elapsed/game.seconds;
  const total=game.level.bars*4;
  if (beat>=total) {
    bar.value=1;
    end(true);
    return;
  }
  bar.value=clamp(beat/total);
  const span=game.index===2?8:4;
  const phrase=game.chart.find(p=>beat>=p.beat && beat<p.beat+span);
  const local=phrase?beat-phrase.beat:0;
  const first=phrase?.notes[0];
  const turn=phrase && local>=(game.index===2?4:first-.40);
  setText(label,phrase?(phrase.demo?'Se og lytt':turn?'Din tur':game.index===2?'Se og lytt':phrase.name):'');
  const expired=game.targets.find(t=>!t.hit && !t.missed && elapsed>t.at+t.window);
  if (expired) {
    expired.missed=true;
    game.feedback='miss';
    game.feedbackUntil=elapsed+.22;
    tone(game.output,audio.currentTime,145,.08,.10,'triangle',80);
  }
  const demo=phrase?.demo && phrase.notes.some(note=>local>=note && local<note+.23);
  draw(game.index,phrase,local,demo?'hit':elapsed<game.feedbackUntil?game.feedback:null,
    Math.max(0,1-(Math.max(0,beat)%1)*3));
  frame=requestAnimationFrame(()=>render(game));
}

function strike() {
  if (!run) return;
  const game=run;
  const elapsed=audio.currentTime-game.zero;
  if (elapsed<0) return;
  const beat=elapsed/game.seconds;
  const active=game.chart.find(p=>!p.demo && beat>=p.beat+(game.index===2?4.4:.65) &&
    beat<p.beat+p.notes.at(-1)+.65);
  if (!active) return;
  const target=game.targets.find(t=>!t.hit && !t.missed && Math.abs(t.at-elapsed)<=t.window);
  if (target) target.hit=true;
  else game.extras++;
  const complete=game.index===2 && target && game.targets
    .filter(note=>note.phrase===active).every(note=>note.hit);
  game.feedback=complete?'complete':target?'hit':'miss';
  game.feedbackUntil=elapsed+(complete?.64:.18);
  tone(game.output,audio.currentTime,target?[360,650,950][game.index]:135,
    .085,.16,'triangle',target?[255,270,500][game.index]:65);
}

start.addEventListener('click',async()=>{
  const ticket=++launch;
  start.disabled=true;
  try {
    const AudioEngine=window.AudioContext || window.webkitAudioContext;
    audio ||= new AudioEngine();
    await audio.resume();
    if (ticket!==launch) return;
    const level=levels[index];
    const seconds=60/level.bpm;
    const chart=makeChart(index);
    const output=audio.createGain();
    output.gain.value=.75;
    output.connect(audio.destination);
    run={index,level,seconds,chart,output,zero:audio.currentTime+.09,music:0,next:0,
      sounds:[],extras:0,feedbackUntil:0,targets:chart.filter(p=>!p.demo).flatMap(p=>
        p.notes.map(n=>({phrase:p,at:(p.beat+n)*seconds,window:level.window})))};
    const game=run;
    if (index!==1) {
      game.drumNoise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.15),audio.sampleRate);
      const samples=game.drumNoise.getChannelData(0);
      for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    }
    addCues(game);
    schedule(game);
    game.scheduler=setInterval(()=>schedule(game),25);
    tap.firstChild.textContent=level.action+' ';
    start.hidden=true;
    stop.hidden=false;
    tap.hidden=false;
    tap.focus();
    setText(title,level.title);
    setText(message,level.help);
    setText(progress,'Runden pågår');
    render(game);
  } catch {
    if (ticket===launch) {
      end(false);
      setText(message,'Lyden kunne ikke starte. Prøv igjen.');
    }
  } finally {
    if (ticket===launch) start.disabled=false;
  }
});
stop.addEventListener('click',()=>{showLevel(index);start.focus();});
tap.addEventListener('pointerdown',event=>{if(event.button===0) strike();});
tap.addEventListener('click',event=>{if(event.detail===0) strike();});
window.addEventListener('keydown',event=>{
  if (!run || event.code!=='Space' || (event.target instanceof HTMLButtonElement && event.target!==tap)) return;
  event.preventDefault();
  if (!event.repeat) strike();
});
buttons.forEach((button,i)=>button.addEventListener('click',()=>showLevel(i)));
showLevel(0);
