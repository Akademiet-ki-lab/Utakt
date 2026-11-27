const levels = [
  {title:'Pust på’n', bpm:80, bars:24, action:'Blås', help:'Hør to tikk og blås på neste slag. En stor sky har tre tikk.', window:.17},
  {title:'Ost på rømmen', bpm:116, bars:32, action:'Fang', help:'Fang osten midt under klokka. Et ekstra skvikk betyr at osten glir et halvt slag lenger.', window:.13},
  {title:'Værvarsel for månen', bpm:152, bars:40, action:'Slå inn', help:'Hør maskinens knepp. Gjenta rytmen fra slag to etter klar-signalet.', window:.045},
];
const commands = {
  Vind:[0,1], Lyn:[0,.25], Snø:[0,.5,1], Nordlys:[0,.5,1,1.25],
};
const finale = ['Vind','Snø','Vind','Snø','Lyn','Vind','Lyn','Nordlys',
  'Vind','Snø','Lyn','Nordlys','Snø','Lyn','Vind','Nordlys','Lyn','Nordlys'];

function makeChart(index) {
  if (index === 2) return finale.map((name, i) => {
    const beat = (4 + 2*i)*4;
    return {beat, name, cues:[0,.5,1,...commands[name].map(n => n+2),4],
      notes:commands[name].map(n => n+5)};
  });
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

function musicBeat(game, n) {
  const when = game.zero+n*game.seconds;
  const measure = Math.floor(n/4);
  const step = n%4;
  const root = [130.81,110,98,116.54][measure%4];
  const play = (offset,...voice) => tone(game.output, when+offset*game.seconds,...voice);
  if (game.index===0) {
    play(0,root*(step%2?2:1),.35,.11,'triangle');
    play(.035,root*3,.22,.039);
    if (step===2) play(0,185,.07,.043,'triangle',90);
    if (step===1 && measure%2===1) play(.5,root*4,.27,.06);
  } else if (game.index===1) {
    play(0,step%2?170:105,.12,.13,'triangle',step%2?65:42);
    play(0,root*[.5,.75,1,.5][step],.19,.12,'triangle');
    play(.5,root*[2,2.5,3,2][step],.075,.045,'sawtooth');
    if (step===3 && (measure<12 || measure>=16)) play(.25,root*4,.13,.045,'triangle');
  } else {
    const halftime = measure===18 || measure===19;
    play(0,step===1 || step===3 ? 210:135,.13,.16,'triangle',45);
    play(.5,1990,.04,.029,'square');
    if (!halftime || step===0) play(0,root*[.5,1,.75,1][step],.17,.065,'sawtooth');
    if (step===3 && measure%2===0) play(.5,root*4,.16,.05,'triangle');
  }
}

function addCues(game) {
  const event = (beat,pitch,volume,type='triangle') => {
    game.sounds.push({beat,pitch,volume,type});
  };
  for (const phrase of game.chart) {
    phrase.cues.forEach((offset,i) => {
      const pitches = game.index===0 ? [990,990,1240] :
        game.index===1 ? [490,820,1050] : [330,410,490,880,570,880,570];
      const pitch = game.index===2 && offset===4 ? 1200 : pitches[i];
      event(phrase.beat+offset,pitch,.18,game.index===1 && !i?'sawtooth':'triangle');
    });
    if (phrase.demo) phrase.notes.forEach(note => event(phrase.beat+note,360,.21));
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
    const poised = phrase ? Math.max(0,phrase.cues.filter(n=>n<=local).length) : pulse;
    const lift = poised*7;
    box(407,140-lift,52,53,'#f9e8c1',11);
    face(433,160-lift,hit);
    const scale = phrase?.name==='Stor sky' ? 1.45:1;
    const x = hit?326-120*lift/21:354;
    oval(x,124-lift,26*scale,12*scale,'#fff4de');
    oval(x+17,118-lift,15*scale,15*scale,'#fff4de');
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
    if (feedback==='complete' && phrase?.name==='Nordlys') {
      pen.save();
      pen.translate(385,105);
      pen.rotate(-.11);
      oval(0,0,265,22,'#68ffbc80');
      oval(22,-9,236,13,'#9dd8ff9a');
      pen.restore();
    }
    if (feedback==='complete' && phrase?.name!=='Nordlys') {
      for (let i=0;i<9;i++) {
        const x=360+i*29;
        const y=106+(i*17)%44;
        if (phrase.name==='Vind') oval(x,y,21,4,'#8ff4ffa0');
        else if (phrase.name==='Snø') oval(x,y,5,5,'#dceeff');
        else box(x,y,11,5,'#ffe18b',2);
      }
    }
    box(0,222,800,98,'#283758');
    oval(287,193,59,61,'#fb995e');
    box(249,166,77,42,'#b8e5ff',20);
    face(286,181,hit);
    box(405,236,168,30,'#101935',11);
    const recent = phrase?.cues.some(n=>local>=n && local<n+.15);
    box(439,hit || recent?225:208,100,25,miss?'#ff826f':'#ffbc6d',9);
    for (let i=0;i<3;i++) oval(437+i*51,170,8,8,
      phrase && local>=i*.5?'#84efff':'#586587');
    if (hit) oval(490,214,70,9,'#8ff4ffa0');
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
  const turn=phrase && local>=first-(game.index===2?.65:.40);
  setText(label,phrase?(phrase.demo?'Se og lytt':turn?'Din tur':phrase.name):'');
  const expired=game.targets.find(t=>!t.hit && !t.missed && elapsed>t.at+t.window);
  if (expired) {
    expired.missed=true;
    game.feedback='miss';
    game.feedbackUntil=elapsed+.22;
    tone(game.output,audio.currentTime,145,.08,.10,'triangle',80);
  }
  const demo=phrase?.demo && local>=first && local<first+.45;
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
  game.feedbackUntil=elapsed+(complete?.52:.18);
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
        p.notes.map(n=>({phrase:p,at:(p.beat+n)*seconds,window:index===2 && !['Lyn','Nordlys'].includes(p.name)?.095:level.window})))};
    const game=run;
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
