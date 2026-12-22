'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const BASE=Object.fromEntries((window.SONGS||[]).map((s,i)=>[s.id,{...s,n:i}]));
// Slovenska imena: B je znižani H. Vrstni red na kolesu: dur in mol z istim osnovnim tonom sta soseda.
const KEYS=[['C',0,0,'C D E F G A H'],['Des',1,5,'Des Es F Ges As B C'],['D',2,2,'D E Fis G A H Cis'],['Es',3,3,'Es F G As B C D'],['E',4,4,'E Fis Gis A H Cis Dis'],['F',5,1,'F G A B C D E'],['Ges',6,6,'Ges As B Ces Des Es F'],['G',7,1,'G A H C D E Fis'],['As',8,4,'As B C Des Es F G'],['A',9,3,'A H Cis D E Fis Gis'],['B',10,2,'B C D Es F G A'],['H',11,5,'H Cis Dis E Fis Gis Ais'],
['c',0,3,'C D Es F G As B'],['cis',1,4,'Cis Dis E Fis Gis A H'],['d',2,1,'D E F G A B C'],['es',3,6,'Es F Ges As B Ces Des'],['e',4,1,'E Fis G A H C D'],['f',5,4,'F G As B C Des Es'],['fis',6,3,'Fis Gis A H Cis D E'],['g',7,2,'G A B C D Es F'],['gis',8,5,'Gis Ais H Cis Dis E Fis'],['a',9,0,'A H C D E F G'],['b',10,5,'B C Des Es F Ges As'],['h',11,2,'H Cis D E Fis G A']]
 .map(([n,p,acc,s],i)=>({i,n,p,acc,mol:i>11,s:s.split(' '),full:n+(i>11?'-mol':'-dur')}));
const ORDER=KEYS.slice(0,12).flatMap((k,i)=>[k,KEYS[i+12]]);
const KOPT=ORDER.map(k=>`<option value="${k.i}">${k.full}</option>`).join('');
$('sk').innerHTML=KOPT;$('ek').innerHTML=$('mk').innerHTML='<option value="-1">Ne vem</option>'+KOPT;
function kidx(t){const m=String(t||'').trim().match(/^([a-h](?:is|es|s)?)[\s-]*(dur|mol)$/i);if(!m)return -1;const mol=/mol/i.test(m[2]);let n=m[1].toLowerCase();n=({cis:mol?'cis':'des',des:mol?'cis':'des',dis:'es',fis:mol?'fis':'ges',ges:mol?'fis':'ges',gis:mol?'gis':'as',as:mol?'gis':'as',ais:'b',ces:'h'})[n]||n;return KEYS.findIndex(k=>k.mol===mol&&k.n.toLowerCase()===n)}

// ---------- Shramba (samo ta naprava) ----------
const DEF={on:[],ed:{},own:{},vid:{},keys:null,both:false,norep:true,snd:true,auto:1,last:0,scan:'',bag:[],gkey:'',gmodel:'gemini-flash-latest',cs:null,ck:0,sug:{},heard:[],lsrc:'Nove',cid:'',ypl:'',ysince:0,ydone:[],ylast:'',bad:[]};
let S={...DEF};try{S={...DEF,...JSON.parse(localStorage.getItem('kolo-pesmi')||'{}')}}catch{}
if(S.sugv!==2){S.sug={};S.sugv=2}// stari, bolj umirjeni predlogi gredo stran
const save=()=>{try{localStorage.setItem('kolo-pesmi',JSON.stringify(S))}catch{toast('Shranjevanje na tej napravi ni uspelo.')}};
const song=id=>{const b=BASE[id]||S.own[id]||S.sug[id];return b?{...b,...S.ed[id],id}:null};
const songs=()=>[...Object.keys(BASE),...Object.keys(S.own)].map(song).filter(s=>s&&!s.del);
const onWheel=()=>S.on.map(song).filter(s=>s&&!s.del);
const okey=s=>s.k>=0?{k:s.k,z:s.ks}:S.vid[s.id]?.k>=0?{k:S.vid[s.id].k,z:'z'}:{k:-1};
const edit=(id,o)=>{S.ed[id]={...S.ed[id],...o};save()};
const Y=i=>'https://www.youtube.com/watch?v='+i,find=s=>'https://www.youtube.com/results?search_query='+encodeURIComponent(s.t+' '+(s.b||'')+' piano improvisation');
function yid(u){u=String(u||'').trim();const m=u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})(?![\w-])/)||u.match(/^([\w-]{11})$/);return m?m[1]:''}
function vids(s){const v=S.vid[s.id]||{},no=new Set(v.hid||[]),L=[...(v.L||[]),...(s.p||[]).map(([i,t,c])=>({i,t,c})),...(s.o||[]).map(([i,t,c])=>({i,t,c,o:1}))].filter(x=>yid(x.i)&&!no.has(x.i)&&no.add(x.i));return L.sort((a,b)=>(b.i===v.best)-(a.i===v.best))}
let tt;function toast(m,undo){const T=$('toast');T.textContent=m;if(undo){const b=document.createElement('button');b.textContent='Razveljavi';b.onclick=()=>{T.hidden=true;undo()};T.append(b)}T.hidden=false;clearTimeout(tt);tt=setTimeout(()=>T.hidden=true,undo?6000:3200)}
// Odstranjena pesem ostane zabeležena, da je Gemini ne predlaga znova in da jo je mogoče vrniti
const gone=()=>Object.keys(S.ed).filter(i=>S.ed[i].del).map(song).filter(Boolean);
function restore(id,on){edit(id,{del:false});if(on&&!S.on.includes(id))S.on=[...S.on,id];save()}
function remove(id,after,why='s'){const s=song(id),on=S.on.includes(id);if(S.sug[id]){S.own[id]=S.sug[id];delete S.sug[id]}S.on=S.on.filter(x=>x!==id);S.bag=S.bag.filter(x=>x!==id);if(S.cs===id)S.cs=null;edit(id,{del:true,why});sigS='';toast('Odstranjeno: '+s.t,()=>{restore(id,on);sigS='';wheels();after?.()})}
const NOPE=()=>{const G=gone(),t=w=>G.filter(s=>(s.why||'s')===w).slice(-40).map(s=>s.t).join('; '),a=t('s'),k=t('k'),p=t('p');return(a?`Te mu niso všeč, zato ne predlagaj ne njih ne podobnih: ${a}.\n`:'')+(k?`Te se mu ne zdijo dobre za klavir (slog mu je lahko všeč), izogibaj se pesmim, ki na klavirju podobno ne delujejo: ${k}.\n`:'')+(p?`Te že predobro pozna, zato jih ne predlagaj, podobne so v redu: ${p}.\n`:'')};
// Slaba izvedba: skrije se samo posnetek, pesem ostane; Gemini izve, kakšnih izvedb ne mara
function badVid(id,i){const v=vids(song(id)).find(x=>x.i===i),o=S.vid[id]||{};S.vid[id]={...o,hid:[...new Set([...(o.hid||[]),i])],best:o.best===i?'':o.best};if(v?.t)S.bad=[...S.bad.filter(x=>x.i!==i),{i,t:v.t,c:v.c||''}].slice(-25);save();return()=>{S.vid[id]={...S.vid[id],hid:(S.vid[id].hid||[]).filter(x=>x!==i),best:o.best};S.bad=S.bad.filter(x=>x.i!==i);save()}}
const BADV=()=>S.bad.length?` Te izvedbe mu niso bile všeč, izogibaj se podobnim: ${S.bad.map(x=>x.t+' ('+x.c+')').join('; ')}.`:'';
const pick=a=>a[Math.floor(Math.random()*a.length)],mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

// ---------- Zvok ----------
let ac,lt=0;const audio=()=>{try{ac??=new(window.AudioContext||window.webkitAudioContext)();if(ac.state!=='running')ac.resume()}catch{}};
function tick(f){const t=performance.now();if(!S.snd||t-lt<30)return;const slow=t-lt>70;lt=t;if(slow)try{navigator.vibrate?.(5)}catch{}
 if(!ac||ac.state!=='running')return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.type='triangle';o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(220,n+.03);g.gain.setValueAtTime(.12,n);g.gain.exponentialRampToValueAtTime(.0005,n+.045);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+.05)}
function note(m,t,d,v){const f=440*2**((m-69)/12);[1,2,3].forEach((h,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=i?'sine':'triangle';o.frequency.value=f*h;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v/(1+i*2.5),t+.008);g.gain.exponentialRampToValueAtTime(.0005,t+d/(1+i*.4));o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.05)})}

// ---------- Kolo ----------
const near=(a,b)=>a+((((b-a)%360)+540)%360-180),mod=(a,n)=>((a%n)+n)%n;
const P=(r,a)=>[(r*Math.cos(a)).toFixed(1),(r*Math.sin(a)).toFixed(1)];
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
class Wheel{
 constructor(svg,o){Object.assign(this,o);this.svg=svg;this.items=[];this.rot=0;this.flap=0;
  svg.innerHTML=`<circle r="303" fill="#05070a"/><g class="g"></g><circle class="rim" r="299" fill="none" stroke="#4a545c" stroke-width="5"/><circle r="${o.hub}" fill="#0e1012" stroke="#4a545c" stroke-width="4"/><g transform="translate(306 0)"><path class="fl" d="M-34 0L4 -17V17Z" fill="#fff" stroke="#05070a" stroke-width="3"/></g>`;
  this.g=svg.querySelector('.g');this.fl=svg.querySelector('.fl');this.bind()}
 get n(){return this.items.length||1}
 cell(){return Math.floor(this.rot/(360/this.n)+.5)}
 at(){return mod(Math.round(-this.rot/(360/this.n)),this.n)}
 set(items,idx=0){this.items=items;this.rot=-idx*360/this.n;this.draw();this.pose();this.lit(idx)}
 draw(){const n=this.n,w=2*Math.PI/n,R=296,r=this.hub-2;this.g.innerHTML=(this.items.length?this.items:Array(1)).map((x,i)=>{const a=i*w-w/2,b=a+w;if(!x)return`<circle r="${R}" fill="#171b1f"/>`;const[f,k]=this.color(x,i,n);
   return(n===1?`<circle r="${R}" fill="${f}"/>`:`<path d="M${P(r,a)}L${P(R,a)}A${R} ${R} 0 ${w>Math.PI?1:0} 1 ${P(R,b)}L${P(r,b)}Z" fill="${f}" stroke="#05070a" stroke-width="2"/>`)+`<text transform="rotate(${i*360/n})" x="${R-32}" text-anchor="end" font-size="${this.size(n)}" fill="${k}">${esc(this.label(x,n))}</text>`}).join('')}
 lit(i){this.g.querySelectorAll('[data-l]').forEach(e=>{e.setAttribute('fill',e.dataset.l);delete e.dataset.l});if(i==null||!this.items.length)return;const s=this.g.querySelectorAll('path,circle')[i],t=this.g.querySelectorAll('text')[i];for(const[e,c]of[[s,'#4b93ff'],[t,'#06142b']])if(e){e.dataset.l=e.getAttribute('fill');e.setAttribute('fill',c)}}
 pose(){this.g.setAttribute('transform',`rotate(${(this.rot%360).toFixed(2)})`)}
 flick(d){this.flap=-26*d;if(this.fr)return;const f=()=>{this.flap*=.83;this.fl.setAttribute('transform',`rotate(${this.flap.toFixed(1)} 4 0)`);this.fr=Math.abs(this.flap)>.4?requestAnimationFrame(f):0;if(!this.fr)this.fl.removeAttribute('transform')};this.fr=requestAnimationFrame(f)}
 step(){const c=this.cell();if(c!==this.pc){this.flick(Math.sign(c-this.pc)||1);tick(this.tone);this.pc=c}this.pose()}
 // Zavira kot pravo kolo: začetna hitrost je hitrost prsta, konec je točno na izbranem polju
 run(to,ms,done,spin){this.busy=spin;const me=this.an={},a=this.rot,t0=performance.now();this.pc=this.cell();if(still()||ms<20){this.rot=to;this.pose();this.busy=false;this.an=null;done?.();return}
  const f=t=>{if(this.an!==me)return;const x=Math.min(1,(t-t0)/ms);this.rot=a+(to-a)*(1-(1-x)**3);if(this.swap&&x>.07){this.swap();this.swap=null}this.step();if(x<1)requestAnimationFrame(f);else{this.an=null;this.busy=false;done?.()}};requestAnimationFrame(f)}
 go(idx,n,v,done){const d=v<0?-1:1;v=Math.min(2.6,Math.max(.7,Math.abs(v)));const w=360/n,T=2700+1450*v;let to=near(this.rot+d*v*T/3,-idx*w+(Math.random()-.5)*w*.7);if((to-this.rot)*d<240)to+=360*d;this.lit(null);this.run(to,3*Math.abs(to-this.rot)/v,()=>{this.lit(idx);done?.()},true)}
 show(idx){this.lit(null);this.run(near(this.rot,-idx*360/this.n),450,()=>this.lit(idx))}
 bind(){const s=this.svg,pos=e=>{const b=s.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;return{a:Math.atan2(y,x)*180/Math.PI,r:Math.hypot(x,y)*612/b.width}};let D=null;
  s.addEventListener('pointerdown',e=>{if(this.busy||e.button||!this.items.length)return;const p=pos(e);if(p.r>320)return;audio();this.an=null;s.setPointerCapture(e.pointerId);this.lit(null);D={id:e.pointerId,a:p.a,sum:0,q:[[e.timeStamp,0]]};this.pc=this.cell()});
  s.addEventListener('pointermove',e=>{if(!D||e.pointerId!==D.id)return;const p=pos(e);if(p.r<20)return;const d=mod(p.a-D.a+180,360)-180;D.a=p.a;D.sum+=d;D.q.push([e.timeStamp,D.sum]);while(D.q.length>2&&e.timeStamp-D.q[0][0]>90)D.q.shift();this.rot+=d;this.step()});
  const up=e=>{if(!D||e.pointerId!==D.id)return;const q=D.q,l=q[q.length-1],v=e.timeStamp-l[0]>80?0:(l[1]-q[0][1])/Math.max(8,l[0]-q[0][0]),m=Math.abs(D.sum);D=null;if(m>8&&Math.abs(v)>.17){this.spin(v);return}const i=this.at();this.show(i);if(m>3)this.chosen(i)};
  s.addEventListener('pointerup',up);s.addEventListener('pointercancel',up);
  s.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();audio();if(!this.busy&&this.items.length)this.spin(1.2+Math.random())}})}
}
const MAX=24;
const WS=new Wheel($('ws').firstChild,{hub:54,tone:1400,color:(x,i,n)=>n%2&&i===n-1&&n>1?['#333c43','#f1f3f4']:i%2?['#1b2025','#f1f3f4']:['#293037','#f1f3f4'],size:n=>Math.max(20,Math.min(27,620/n)),
 label:(x,n)=>{const t=x.t.replace(/\s*\(.*\)/,''),m=Math.floor(166/(Math.max(20,Math.min(27,620/n))*.545));return t.length>m?t.slice(0,m-1).trim()+'…':t},
 spin(v){const p=onWheel();let bag=S.bag,c=S.norep?p.filter(s=>!bag.includes(s.id)):p;if(!c.length){bag=[];c=p}if(c.length>1)c=c.filter(s=>s.id!==S.cs);const s=pick(c);let L=this.items;
  if(p.length>MAX){L=mix(p.filter(x=>x.id!==s.id)).slice(0,MAX-1);L.splice(Math.floor(Math.random()*MAX),0,s)}
  if(L!==this.items)this.swap=()=>{this.items=L;this.draw()};$('res').style.opacity=.25;
  this.go(L.findIndex(x=>x.id===s.id),L.length,v,()=>{S.cs=s.id;S.bag=[...bag,s.id];save();res()});if(S.both&&!WK.busy)WK.spin(-v*.85)},
 chosen(i){S.cs=this.items[i].id;save();res()}});
const WK=new Wheel($('wk').firstChild,{hub:96,tone:900,color:k=>k.mol?['#0b0d0f','#f1f3f4']:['#e9ecee','#111417'],size:n=>n>14?38:44,label:k=>k.n,
 spin(v){let c=this.items;if(c.length>1)c=c.filter(k=>k.i!==S.ck);const k=pick(c);$('res').style.opacity=.25;this.go(this.items.indexOf(k),this.n,v,()=>{S.ck=k.i;save();res()})},
 chosen(i){S.ck=this.items[i].i;save();res()}});
const enabled=()=>{const L=ORDER.filter(k=>!S.keys||S.keys.includes(k.i));return L.length?L:ORDER};
function setKey(i){S.ck=+i;save();let L=enabled();if(!L.some(k=>k.i===S.ck))L=ORDER.filter(k=>L.includes(k)||k.i===S.ck);if(L.length!==WK.items.length)WK.set(L,L.findIndex(k=>k.i===S.ck));else WK.show(L.findIndex(k=>k.i===S.ck));res()}
let sigS='',sigK='';
function wheels(){const p=onWheel(),a=JSON.stringify(p.map(s=>[s.id,s.t])),b=JSON.stringify(S.keys);$('empty').hidden=p.length>0;
 if(a!==sigS){sigS=a;if(p.length&&!p.some(s=>s.id===S.cs))S.cs=p[0].id;let L=p;if(p.length>MAX){L=mix(p.filter(s=>s.id!==S.cs)).slice(0,MAX-1);L.unshift(song(S.cs))}WS.set(L,Math.max(0,L.findIndex(s=>s.id===S.cs)));if(!p.length)S.cs=null}
 if(b!==sigK){sigK=b;const L=enabled();if(!L.some(k=>k.i===S.ck))S.ck=L[0].i;WK.set(L,L.findIndex(k=>k.i===S.ck))}res()}
function res(){const s=S.cs&&song(S.cs),k=KEYS[S.ck];if(!WS.busy&&!WK.busy)$('res').style.opacity=1;$('rt').textContent=s?s.t:'';const o=s?okey(s).k:-1;
 $('rk').innerHTML=s?`v <em>${k.full}u</em>${o>=0?`, original ${KEYS[o].full}`:''}`:`<em>${k.full}</em>`;$('res').disabled=!s}

// ---------- Stran pesmi ----------
const pol=n=>n===1?'1 polton':n===2?'2 poltona':n<5?n+' poltone':n+' poltonov';
function shift(o,k){const O=KEYS[o];if(o===k.i)return'Igraš v originalu.';const d=(k.p-O.p+12)%12,t=d?(d<=6?pol(d)+' višje':pol(12-d)+' nižje'):'';return O.mol===k.mol?`Igraš ${t} od originala.`:`Original je v ${O.mol?'molu':'duru'}, igraš v ${k.mol?'molu':'duru'}${t?', '+t:''}.`}
const NZ={z:' Zaznano samodejno, preveri po posluhu.',t:' Pogosta tonaliteta, enotnega originala ni.'};
function page(){const s=song(S.cs);if(!s)return;const k=KEYS[S.ck],o=okey(s),v=S.vid[s.id]||{};$('st').textContent=s.t;$('sb').textContent=s.b||'';$('fav').setAttribute('aria-pressed',!!s.fav);
 $('so').textContent=o.k>=0?'Original: '+KEYS[o.k].full:'Original še ni znan';$('sn').textContent=o.k>=0?shift(o.k,k)+(NZ[o.z]||''):'Gemini ga poišče skupaj s posnetki, lahko pa ga nastaviš s svinčnikom.';$('sk').value=k.i;$('to').disabled=o.k<0;$('ys').href=find(s);
 $('vids').innerHTML=vids(s).map(x=>`<div class="vi"><button class="t" data-play="${esc(x.i)}"><img src="https://i.ytimg.com/vi/${esc(x.i)}/mqdefault.jpg" alt="" loading="lazy"><span><b>${esc(x.t||'YouTube posnetek')}</b><span class="m">${x.nw?'<span class="nw">Novo</span> ':''}${esc([x.o?'izvirnik':'',x.c].filter(Boolean).join(' · '))}</span></span></button><button class="ic h" data-best="${esc(x.i)}" aria-pressed="${x.i===v.best}" aria-label="Najboljši posnetek"><svg class="i" viewBox="0 0 24 24"><path d="M12 4l2.5 5.2 5.7.7-4.2 3.9 1.1 5.7L12 16.7l-5.1 2.8L8 13.8 3.8 9.9l5.7-.7Z"/></svg></button><button class="ic" data-hid="${esc(x.i)}" aria-label="Odstrani posnetek"><svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg></button></div>`).join('')||'<p class="m">Posnetka še ni.</p>';
 $('ch').innerHTML=(k.mol?[[0,'m'],[3,'m'],[4,'7'],[5,''],[2,''],[6,'']]:[[0,''],[1,'m'],[2,'m'],[3,''],[4,'7'],[5,'m']]).map(([d,q])=>`<span>${k.s[d]}${q}</span>`).join('');
 const set=(k.mol?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(x=>(x+k.p)%12),dot=(x,y,on)=>on<0?'':`<circle cx="${x}" cy="${y}" r="13" fill="${on?'#5b6871':'#4b93ff'}"/><text x="${x}" y="${y+4}" font-size="11.5" font-weight="700" fill="${on?'#fff':'#06142b'}" text-anchor="middle">${k.s[on]}</text>`;let h='';
 for(let q=0;q<2;q++)[0,2,4,5,7,9,11].forEach((n,i)=>{const x=(q*7+i)*40;h+=`<rect x="${x+1}" y="1" width="38" height="117" rx="4" fill="#e9ecee"/>`+dot(x+20,96,set.indexOf(n))});
 for(let q=0;q<2;q++)[[1,1],[3,2],[6,4],[8,5],[10,6]].forEach(([n,p])=>{const x=(q*7+p)*40-14;h+=`<rect x="${x}" y="1" width="28" height="74" rx="3" fill="#0b0d0f"/>`+dot(x+14,58,set.indexOf(n))});$('kb').innerHTML=h}
// Predvajalnik je vsakič nov element: menjava naslova v istem bi dodala korak v zgodovino in pokvarila gumb nazaj
const player=src=>{const o=$('pl'),n=o.cloneNode();n.removeAttribute('src');n.hidden=!src;if(src)n.src=src;o.replaceWith(n)};
const stop=()=>player('');
function newVid(id,L,k){const v=S.vid[id]={...S.vid[id]},have=new Set([...vids(song(id)).map(x=>x.i),...(v.hid||[])]),N=L.filter(x=>!have.has(x.i));if(N.length)v.L=[...N,...(v.L||[])].slice(0,12);if(k>=0&&okey(song(id)).k<0)v.k=k;v.at=Date.now();save();return N.length}

// ---------- Gemini ----------
const ERR={key:'Gemini ključa ne sprejme. Preveri ga v Nastavitvah.',no:'Najprej vpiši Gemini ključ v Nastavitvah.',lim:'Gemini omejitev je dosežena. Poskusi kasneje.',net:'Ni povezave do interneta.',bad:'Gemini je vrnil nerazumljiv odgovor. Poskusi znova.'};
const fail=(c,m)=>Object.assign(new Error(m||ERR[c]),{code:c});
async function gemini(prompt,search,key=S.gkey){if(!key)throw fail('no');const models=[...new Set([S.gmodel,'gemini-flash-latest','gemini-3.5-flash','gemini-3.5-flash-lite'].filter(Boolean))];let last;
 for(const m of models){let r;try{r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],...(search?{tools:[{google_search:{}}]}:{})})})}catch{throw fail('net')}
  if(r.ok){const j=await r.json(),t=(j.candidates?.[0]?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');if(!t)throw fail('bad');return t}
  let w='';try{w=(await r.json()).error?.message||''}catch{}
  if(r.status===404){last=fail('bad','Gemini modela '+m+' ni. '+w);continue}
  if(r.status===429||r.status===503){last=fail('lim',ERR.lim+(w?' ('+w.slice(0,140)+')':''));continue}
  if(r.status===401||r.status===403||/api key/i.test(w))throw fail('key');throw fail('bad','Gemini napaka '+r.status+': '+w.slice(0,160))}
 throw last}
function json(t){const c=[t.replace(/```(?:json)?/g,'')];const a=c[0].search(/[[{]/),b=Math.max(c[0].lastIndexOf(']'),c[0].lastIndexOf('}'));try{return JSON.parse(c[0].slice(a,b+1))}catch{throw fail('bad')}}
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
// AI si povezave rad izmisli, zato vsako preveri YouTube: obstajati mora in naslov se mora ujemati s pesmijo
async function check(id,s){try{const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(Y(id)));if(!r.ok)return null;const j=await r.json(),T=' '+norm(j.title)+' ',W=norm(s.t.replace(/\(.*?\)/g,'')).split(' ').filter(w=>w.length>2);if(W.length&&W.filter(w=>T.includes(w)).length<Math.ceil(W.length*.6))return null;return{i:id,t:j.title,c:j.author_name,nw:1}}catch{return null}}
// Pravo iskanje po YouTubu, če ima isti ključ vklopljen YouTube Data API
async function yt(q){if(S.ytoff>Date.now())return null;try{const r=await fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=15&q='+encodeURIComponent(q)+'&key='+encodeURIComponent(S.gkey));if(!r.ok){S.ytoff=Date.now()+864e5*3;save();return null}return(await r.json()).items.map(x=>({i:x.id.videoId,t:x.snippet.title.replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&'),c:x.snippet.channelTitle}))}catch{return null}}
const TASTE='Iščem prave pianiste, ki pesem igrajo po svoje: improvizacija, bogata leva roka, stride, ragtime, jazz, gospel, lepa balada. Izvedba naj ima energijo, ritem in vau učinek, ne uspavanke. Vzor je Dawson Hull (@hullnotes). Ne želim vadnic z notami, Synthesie, karaok, otroških in poenostavljenih izvedb.';
const BANG='Hoče BENGERJE: komade, ki jih vsi prepoznajo v prvih treh sekundah, z močnim refrenom ali rifom, energijo in zagonom, ob katerih ljudje v sobi dvignejo glavo in zapojejo zraven, in ki na klavirju z močno levo roko zvenijo hudo. Izogibaj se dolgočasnim, počasnim in povprečnim pesmim, manj znanim B-stranem in glasbi za ozadje. Balada je v redu samo, če je res legendarna z velikim vrhuncem.';
const KQ='"key": izvirna tonaliteta najbolj znanega posnetka, slovensko zapisana, npr. "As-dur" ali "fis-mol" (slovenski B je angleški Bb, slovenski H je angleški B). Če nisi prepričan, "".';
async function better(s){const have=vids(s).map(v=>v.i),C=await yt(`${s.t} ${s.b||''} piano improvisation`);let L=[],k=-1;
 if(C?.length){const c=C.filter(x=>!have.includes(x.i)),r=json(await gemini(`Pesem: "${s.t}" (${s.b||'neznan izvajalec'}). ${TASTE}${BADV()}\nYouTube zadetki:\n${c.map(x=>`${x.i} | ${x.t} | ${x.c}`).join('\n')}\nIzberi največ 3 najboljše, ki so res ta pesem na klavirju. Vrni SAMO JSON {"ids":["..."],"key":"..."}. ${KQ}`,okey(s).k<0));L=(r.ids||[]).map(i=>c.find(x=>x.i===i)).filter(Boolean).slice(0,3).map(x=>({...x,nw:1}));k=kidx(r.key)}
 else{const r=json(await gemini(`S Googlovim iskanjem najdi na YouTubu najboljše klavirske izvedbe pesmi "${s.t}" (${s.b||'neznan izvajalec'}). ${TASTE}${BADV()}\nTeh ne vrni: ${have.join(', ')||'-'}.\nVrni SAMO JSON {"urls":["https://www.youtube.com/watch?v=..."],"key":"..."}, največ 6 povezav, samo take, ki si jih res videl med zadetki. ${KQ}`,true));L=(await Promise.all([...new Set((r.urls||[]).map(yid).filter(Boolean))].slice(0,6).map(i=>check(i,s)))).filter(Boolean).slice(0,3);k=kidx(r.key)}
 return newVid(s.id,L,k)}
let job=false;
async function auto(force){const T=S.auto*864e5;if(job||!S.gkey||!navigator.onLine||!force&&(!S.auto||Date.now()-S.last<T))return;const L=onWheel().sort((a,b)=>(S.vid[a.id]?.at||0)-(S.vid[b.id]?.at||0)).slice(0,3);if(adding)return;if(!L.length){if(force)$('scan').textContent='Na kolesu še ni pesmi.';return}
 job=true;$('now').disabled=true;$('scan').textContent='Iščem …';let n=0,d=0,err='';for(const s of L){try{n+=await better(s);d++}catch(e){err=e.message;if(['key','lim','net','no'].includes(e.code))break}}
 S.last=err&&!d?Date.now()-T+36e5:Date.now();S.scan=err&&!d?err:`Nazadnje ${new Date().toLocaleString('sl-SI',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}: pregledane pesmi ${d}, novi posnetki ${n}.`;save();job=false;$('now').disabled=false;$('scan').textContent=S.scan;res();if($('songp').classList.contains('on'))page();if(n&&!force)toast('Gemini je našel nove posnetke: '+n)}

// ---------- Meni ----------
let cat='Vse';const CK='<span class="ck"><svg class="i" viewBox="0 0 24 24"><path d="M5 13l4.5 4.5L19 7"/></svg></span>';
const shown=()=>{const q=norm($('q').value);return songs().filter(s=>(q||cat==='Vse'||cat==='Na kolesu'&&S.on.includes(s.id)||cat==='Priljubljene'&&s.fav||s.c===cat)&&(!q||norm(s.t+' '+s.b).includes(q)))};
function list(){const C=['Vse','Na kolesu','Priljubljene',...new Set(songs().map(s=>s.c))];if(!C.includes(cat))cat='Vse';const x=$('cats').scrollLeft;$('cats').innerHTML=C.map(c=>`<button data-cat="${esc(c)}" aria-pressed="${c===cat}">${esc(c)}</button>`).join('');$('cats').scrollLeft=x;const L=shown(),all=L.length&&L.every(s=>S.on.includes(s.id));
 $('rmm').setAttribute('aria-pressed',rmm);$('rmm').textContent=rmm?'Končano':'Odstrani';$('allb').hidden=rmm;$('cnt').textContent='Na kolesu: '+onWheel().length;$('allb').textContent=all?'Odznači vse':'Označi vse';$('allb').disabled=!L.length;
 $('list').innerHTML=L.map(s=>`<div class="so"><button class="t" data-on="${esc(s.id)}" aria-pressed="${S.on.includes(s.id)}">${CK}<span><b>${esc(s.t)}</b><span class="m">${esc(s.b)}</span></span></button><span class="kk">${okey(s).k>=0?KEYS[okey(s).k].n:''}</span>${rmm?`<button class="ic" data-rm="${esc(s.id)}" aria-label="Odstrani pesem" style="color:var(--bad)"><svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg></button>`:`<button class="ic" data-open="${esc(s.id)}" aria-label="Odpri pesem"><svg class="i" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>`}</div>`).join('')||'<p class="m" style="padding:20px 0">Tu ni pesmi.</p>'}
const keys=()=>$('keys').innerHTML=ORDER.map(k=>`<button class="${k.mol?'mo':''}" data-key="${k.i}" aria-pressed="${!S.keys||S.keys.includes(k.i)}">${k.full}</button>`).join('');
function other(){const g=(k,f)=>{try{return f(localStorage.getItem(k))||''}catch{return''}};const J=x=>JSON.parse(x||'{}')||{};for(const[n,v]of[['Šaha 2000',g('sah2000',x=>J(x).gemKey)],['Pesmi za mašo',g('jub-gemini',x=>J(x).key)],['Ustnega trenerja',g('ustniTrener.geminiApiKey',x=>x)]])if(v&&v!==S.gkey)return[n,v];return null}
function sett(){$('gk').value='';$('gk').placeholder=S.gkey?'Ključ je shranjen':'Prilepi ključ';$('gdel').hidden=!S.gkey;const o=other();$('guse').hidden=!o;if(o)$('guse').textContent='Uporabi ključ iz '+o[0];$('auto').value=S.auto;$('gm').value=S.gmodel;for(const i of['both','norep','snd'])$(i).checked=S[i];const G=gone();$('gone').hidden=!G.length;$('gone').firstElementChild.textContent='Odstranjene pesmi: '+G.length;$('gone').lastElementChild.innerHTML=G.map(s=>`<div class="so"><span style="flex:1;padding:10px 0">${esc(s.t)}</span><button class="b" data-back2="${esc(s.id)}">Vrni</button></div>`).join('');$('cid').value=S.cid;$('cidb').hidden=!!CID;$('ypl').hidden=!S.ypl;$('ypl').href='https://music.youtube.com/playlist?list='+S.ypl;$('ysm').textContent=S.ylast;gsi()?.catch(()=>{});$('scan').textContent=S.gkey?S.scan:'Za iskanje najprej vpiši ključ.'}
const TN={pesmi:'Pesmi',dodaj:'Dodaj',duri:'Tonalitete',nast:'Nastavitve'};
function tab(t){for(const i in TN)$(i).hidden=i!==t;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===t));$('mh').textContent=TN[t];({pesmi:list,duri:keys,nast:sett,dodaj(){if(!S.gkey)$('as').textContent=ERR.no}})[t]();$('more').scrollTop=0}
// Nazaj (puščica ali gumb na telefonu) od kjerkoli pelje naravnost na prvo stran, zato je v zgodovini vedno največ en korak
const open=id=>{const first=!document.querySelector('.pg.on');$(id).classList.add('on');$(id).scrollTop=0;if(first)history.pushState({pg:1},'')};
addEventListener('popstate',()=>{document.querySelectorAll('.pg.on').forEach(p=>p.classList.remove('on'));stop();lstop();$('ed').hidden=true;wheels()});
$('plus').onclick=()=>{if(!adding){added=[];cands();$('as').textContent=''}tab('dodaj');open('more');setTimeout(()=>$('ask').focus(),280)};
$('menu').onclick=()=>{rmm=false;tab('pesmi');open('more')};$('pick').onclick=()=>{rmm=false;cat='Vse';tab('pesmi');open('more')};
$('res').onclick=()=>{if(WS.busy||WK.busy)return;$('vs').textContent='';tipReset();page();open('songp')};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if('back'in d)history.back();else if(d.tab)tab(d.tab);else if(d.cat){cat=d.cat;list()}
 else if(d.on){S.on=S.on.includes(d.on)?S.on.filter(x=>x!==d.on):[...S.on,d.on];save();list()}
 else if(d.rm){remove(d.rm,list);list()}
 else if(d.back2){restore(d.back2);sigS='';sett();toast('Pesem je spet v seznamu.')}
 else if(d.open){S.cs=d.open;save();sigS='';$('vs').textContent='';tipReset();page();open('songp')}
 else if(d.key){const c=new Set(S.keys||KEYS.map(k=>k.i));c.has(+d.key)?c.delete(+d.key):c.add(+d.key);if(!c.size){toast('Vsaj ena mora ostati.');return}S.keys=c.size===24?null:[...c];save();keys()}
 else if(d.kp){const L=KEYS.filter(k=>d.kp==='all'||(d.kp==='dur'?!k.mol:d.kp==='mol'?k.mol:k.acc<4)).map(k=>k.i);S.keys=L.length===24?null:L;save();keys()}
 else if(d.play){player(`https://www.youtube-nocookie.com/embed/${d.play}?autoplay=1&playsinline=1&rel=0`);$('pl').scrollIntoView({block:'center',behavior:'smooth'});const v=S.vid[S.cs];const x=v?.L?.find(x=>x.i===d.play);if(x?.nw){delete x.nw;save();page()}}
 else if(d.best){const v=S.vid[S.cs]={...S.vid[S.cs]};v.best=v.best===d.best?'':d.best;save();page()}
 else if(d.hid){const v=S.vid[S.cs]={...S.vid[S.cs]};v.hid=[...(v.hid||[]),d.hid];save();page();toast('Posnetek odstranjen.')}});
$('allb').onclick=()=>{const L=shown().map(s=>s.id),all=L.every(i=>S.on.includes(i));S.on=all?S.on.filter(i=>!L.includes(i)):[...new Set([...S.on,...L])];save();list()};
$('q').oninput=list;$('fav').onclick=()=>{edit(S.cs,{fav:!song(S.cs).fav});page()};
$('edb').onclick=()=>{const s=song(S.cs);$('ed').hidden=!$('ed').hidden;$('et').value=s.t;$('eb').value=s.b||'';$('ek').value=okey(s).k};
$('ed').onsubmit=e=>{e.preventDefault();const k=+$('ek').value,o={t:$('et').value.trim(),b:$('eb').value.trim()};if(k!==okey(song(S.cs)).k){o.k=k;o.ks='m'}edit(S.cs,o);$('ed').hidden=true;sigS='';page()};
$('rm').onclick=()=>{const id=S.cs;remove(id);history.back()};
let rmm=false;$('rmm').onclick=()=>{rmm=!rmm;list()};
$('sk').onchange=e=>{setKey(e.target.value);tipReset();page()};$('to').onclick=()=>{setKey(okey(song(S.cs)).k);tipReset();page()};
$('vf').onsubmit=async e=>{e.preventDefault();const y=yid($('vu').value);if(!y){$('vs').textContent='To ni povezava do YouTube posnetka.';return}const id=S.cs,v=S.vid[id]={...S.vid[id]};let j={};try{j=await(await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(Y(y)))).json()}catch{}v.L=[{i:y,t:j.title||'Moj posnetek',c:j.author_name||''},...(v.L||[]).filter(x=>x.i!==y)];v.hid=(v.hid||[]).filter(x=>x!==y);v.best=y;save();$('vu').value='';$('vs').textContent='Dodano na prvo mesto.';page()};
$('better').onclick=async()=>{const s=song(S.cs);$('better').disabled=true;$('vs').textContent='Gemini išče …';let m;try{const n=await better(s);m=n?'Novi posnetki: '+n+'. Najboljšega označi z zvezdico.':'Nič boljšega nisem našel.'}catch(e){m=e.message}$('better').disabled=false;if(S.cs===s.id){$('vs').textContent=m;page()}};
$('cad').onclick=async()=>{audio();try{await ac.resume();const k=KEYS[S.ck],r=(k.p>6?48:60)+k.p,t=ac.currentTime+.05,m=k.mol?3:4;[[0,m,7],[0,5,k.mol?8:9],[-1,5,7],[0,m,7]].forEach((c,i)=>{note(r-12+[0,5,7,0][i]-(i%3?12:0),t+i*.75,1.1,.2);c.forEach(x=>note(r+x,t+i*.75,i==3?2:1,.14))})}catch{}};
function tipReset(){$('tip').textContent='Gemini predlaga akorde v tej tonaliteti in vzorec za levo roko.'}
$('tipb').onclick=async()=>{const s=song(S.cs),k=KEYS[S.ck],g=s.id+k.i;$('tipb').disabled=true;$('tip').textContent='Razmišljam …';let m;try{m=(await gemini(`Pianist igra po posluhu in improvizira. Pesem "${s.t}" (${s.b}), tonaliteta ${k.full}. V slovenščini, brez markdowna, največ 110 besed: 1) akordi kitice in refrena v tej tonaliteti (B je znižani H, mol piši z m), 2) začetni ton melodije, 3) konkreten vzorec za levo roko in ena ideja za improvizacijo. Ne navajaj besedila pesmi. Če česa ne veš zanesljivo, to povej.`)).trim()+'\n\nAkorde preveri po posluhu.'}catch(e){m=e.message}$('tipb').disabled=false;if(g===S.cs+S.ck)$('tip').textContent=m};
function addSong(o){const id='m'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);S.own[id]={t:'',b:'',c:'Moje',k:-1,ks:'z',...o};S.on=[...S.on,id];save();return id}
// Dodajanje z Gemini: količina in vrsta ("10 popevk") ali točni naslovi. Pesmi gredo takoj na kolo, z dotikom jih odstraniš.
const same=(t,L=songs())=>{const n=norm(t.replace(/\(.*?\)/g,''));return L.find(s=>norm(s.t.replace(/\(.*?\)/g,''))===n||norm(s.t)===norm(t))};
const putOn=id=>{if(!S.on.includes(id))S.on=[...S.on,id];save()};
let added=[],adding=false;
const cands=()=>$('cands').innerHTML=added.map(id=>{const s=song(id);return s?`<div class="so"><button class="t" data-on2="${esc(id)}" aria-pressed="${S.on.includes(id)}">${CK}<span><b>${esc(s.t)}</b><span class="m">${esc(s.b)}</span></span></button><span class="kk">${okey(s).k>=0?KEYS[okey(s).k].n:''}</span></div>`:''}).join('');
$('cands').onclick=e=>{const b=e.target.closest('[data-on2]');if(!b)return;const i=b.dataset.on2;if(S.on.includes(i)){S.on=S.on.filter(x=>x!==i);save()}else putOn(i);cands()};
$('find').onclick=async()=>{const q=$('ask').value.trim();if(adding)return;if(!q){$('as').textContent='Napiši ali povej, kaj naj dodam.';$('ask').focus();return}
 if(!S.gkey){const P=q.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean),F=P.map(t=>same(t)||same(t,gone()));if(F.some(Boolean)){added=[...new Set(F.filter(Boolean).map(s=>s.id))];added.forEach(i=>{if(song(i).del)edit(i,{del:false});putOn(i)});cands();const no=P.filter((_,i)=>!F[i]);$('ask').value=no.join(', ');$('as').textContent=no.length?'Dodano iz zbirke. Za ostale najprej vpiši Gemini ključ v Nastavitvah.':'Dodano na kolo.'}else $('as').textContent=ERR.no;return}
 adding=true;$('find').disabled=true;added=[];cands();$('as').textContent='Gemini išče pesmi …';
 try{const r=json(await gemini(`Slovenski pianist, ki igra po posluhu, želi na svoj seznam dodati: """${q}""".\nČe je naštel naslove, vrni točno te pesmi (popravi tipkarske napake). Če je navedel količino, vrni natanko toliko pesmi. Če količine ni, jih vrni 5. Največ 40.\n${onWheel().length?'Na seznamu že ima, teh pri opisnih željah ne predlagaj: '+onWheel().map(s=>s.t).join('; ')+'.\n':''}${NOPE()}Vrni SAMO JSON seznam predmetov {"title","by","cat","key"}. Samo resnične pesmi. Kjer izbiraš ti in ni zahteval drugače: ${BANG} by: izvajalec ali avtor. cat: ena beseda, če se da ena od: ${[...new Set(songs().map(s=>s.c))].join(', ')}. ${KQ}`,true));
  const L=(Array.isArray(r)?r:r.songs||[]).filter(x=>x?.title).slice(0,40),fresh=[];
  for(const x of L){const t=String(x.title).trim(),h=same(t)||same(t,gone());if(h){if(h.del)edit(h.id,{del:false});putOn(h.id)};const id=h?h.id:addSong({t,b:String(x.by||''),c:String(x.cat||'Moje'),k:kidx(x.key)});if(!h)fresh.push(id);if(!added.includes(id))added.push(id)}
  cands();$('find').disabled=false;adding=false;if(!added.length){$('as').textContent='Nič nisem našel. Poskusi drugače povedati.';return}
  $('ask').value='';const n0=added.length,head=`Na kolesu, dodane pesmi: ${n0}. `;let n=0;$('as').textContent=head+'Z dotikom odstraniš, česar nočeš.';
  for(const[i,id]of fresh.entries()){if(adding)return;const s=song(id);if(!s||!S.on.includes(id))continue;$('as').textContent=head+`Iščem posnetke: ${i+1} od ${fresh.length} …`;try{n+=await better(s)}catch(e){if(!adding)$('as').textContent=head+'Posnetki kasneje: '+e.message;return}if(adding)return;cands()}
  if(fresh.length)$('as').textContent=head+`Najdeni posnetki: ${n}.`}
 catch(e){$('as').textContent=e.message;$('find').disabled=false;adding=false}};
// Narekovanje, kjer ga brskalnik podpira
{const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(R){const m=$('mic');let r=null;m.hidden=false;m.onclick=()=>{if(r){r.stop();return}const b=$('ask').value.trim();r=new R();r.lang='sl-SI';r.interimResults=true;r.onresult=e=>{$('ask').value=(b?b+', ':'')+[...e.results].map(x=>x[0].transcript).join('')};r.onerror=e=>{$('as').textContent=e.error==='not-allowed'?'Mikrofon ni dovoljen. Uporabi mikrofon na tipkovnici.':'Nisem te slišal. Poskusi znova.'};r.onend=()=>{r=null;m.textContent='Povej'};m.textContent='Ustavi';$('as').textContent='Poslušam …';try{r.start()}catch{r=null;m.textContent='Povej'}}}}
$('man').onsubmit=e=>{e.preventDefault();const y=yid($('mu').value);if($('mu').value.trim()&&!y){toast('To ni povezava do YouTube posnetka.');return}const id=addSong({t:$('mt').value.trim(),b:$('mb').value.trim(),k:+$('mk').value,ks:'m'});if(y){S.vid[id]={L:[{i:y,t:'Moj posnetek',c:''}],best:y};save()}e.target.reset();toast('Dodano na kolo.')};
async function setKeyG(k){$('gs').textContent='Preverjam …';$('gsave').disabled=true;try{await gemini('Odgovori z eno besedo: deluje',false,k);S.gkey=k;S.ytoff=0;S.scan='';save();sett();$('gs').textContent='Ključ deluje.'}catch(e){if(e.code==='lim'||e.code==='net'){S.gkey=k;save();sett();$('gs').textContent='Ključ je shranjen, preveriti ga nisem mogel. '+e.message}else $('gs').textContent=e.message}$('gsave').disabled=false}
$('gsave').onclick=()=>{const k=$('gk').value.trim()||S.gkey;S.gmodel=$('gm').value.trim()||DEF.gmodel;if(!k){$('gs').textContent='Prilepi ključ.';return}setKeyG(k)};
$('guse').onclick=()=>{const o=other();if(o)setKeyG(o[1])};$('gdel').onclick=()=>{S.gkey='';save();sett();$('gs').textContent='Ključ je izbrisan s te naprave.'};
$('gm').onchange=e=>{S.gmodel=e.target.value.trim()||DEF.gmodel;save()};$('auto').onchange=e=>{S.auto=+e.target.value;save()};$('now').onclick=()=>{if(!S.gkey){$('scan').textContent=ERR.no;return}auto(true)};
for(const i of['both','norep','snd'])$(i).onchange=e=>{S[i]=e.target.checked;if(i==='norep')S.bag=[];save()};
$('exp').onclick=async()=>{const{on,ed,own,vid,keys}=S,t=JSON.stringify({kolo:1,on,ed,own,vid,keys});try{await navigator.clipboard.writeText(t);toast('Kopirano.')}catch{$('impt').value=t;$('impt').select();toast('Označeno, kopiraj ročno.')}};
$('imp').onclick=()=>{try{const j=JSON.parse($('impt').value);if(j.kolo!==1||!Array.isArray(j.on))throw 0;const o={on:j.on.map(String),ed:j.ed||{},own:j.own||{},vid:j.vid||{},keys:Array.isArray(j.keys)?j.keys.filter(k=>k>=0&&k<24):null};S={...S,...o};sigS=sigK='';save();$('impt').value='';toast('Uvoženo.')}catch{toast('Podatki niso pravi. Kopiraj jih v celoti.')}};

// ---------- Poslušaj: neprekinjeno predvajanje, všečki gredo na kolo ----------
let L={q:[],i:-1,v:0,pl:null,ready:false,busy:false,fails:0};
const lsong=()=>song(L.q[L.i]||''),LSET=()=>['Nove','Na kolesu',...new Set(songs().map(s=>s.c))];
const lvids=s=>{const v=vids(s);return[...v.filter(x=>!x.o),...v.filter(x=>x.o)]};
function lpool(){const on=new Set(S.on),f=S.lsrc;return(f==='Na kolesu'?onWheel():f==='Nove'?[...songs(),...Object.keys(S.sug).map(song)].filter(s=>s&&!on.has(s.id)):songs().filter(s=>s.c===f)).filter(s=>lvids(s).length)}
const HIT=new Set(['jingle-bells','all-i-want-for-christmas-is-you','last-christmas','feliz-navidad','santa-claus-is-coming-to-town','carol-of-the-bells','jingle-bell-rock','rockin-around-the-christmas-tree','let-it-go','a-whole-new-world','you-ve-got-a-friend-in-me','under-the-sea','circle-of-life','into-the-unknown','we-don-t-talk-about-bruno','be-our-guest','he-s-a-pirate','the-bare-necessities','hakuna-matata','na-golici','slovenija-od-kod-lepote-tvoje','dan-ljubezni','siva-pot','cebelar','hey-jude','let-it-be','bohemian-rhapsody','piano-man','dancing-queen','stand-by-me','my-heart-will-go-on','imagine','perfect']);
function lfill(old){const have=new Set(L.q.slice(Math.max(0,L.i)));let P=lpool().filter(s=>!have.has(s.id)),N=P.filter(s=>!S.heard.includes(s.id));if(!N.length&&(old||S.lsrc!=='Nove'||!S.gkey)){const ids=new Set(P.map(s=>s.id));S.heard=S.heard.filter(i=>!ids.has(i));N=P}
 const fresh=N.filter(s=>S.sug[s.id]);const R=N.filter(s=>!S.sug[s.id]);L.q.push(...mix(fresh),...[...mix(R.filter(s=>HIT.has(s.id))),...mix(R.filter(s=>!HIT.has(s.id)))].slice(0,25));L.q=L.q.map(x=>x.id||x)}
// Ko novih zmanjka, Gemini po všečkih predlaga podobne in zanje poišče izvedbe
async function lmore(force){if(L.busy||!S.gkey||!force&&S.lsrc!=='Nove'||!navigator.onLine||L.wait>Date.now())return;L.busy=true;let n=0;try{const liked=onWheel().slice(-40).map(s=>s.t+' ('+s.b+')').join('; '),no=[...songs(),...Object.values(S.sug)].map(s=>s.t).join('; ');
  const r=json(await gemini(`Slovenski pianist, ki igra po posluhu, išče nove pesmi za svoj repertoar. Všeč so mu: ${liked||'znane spevne pesmi'}.\n${BANG}\nPredlagaj 8 takih bengerjev po njegovem okusu, iz različnih zvrsti in obdobij, ne 8 podobnih balad. Teh ne predlagaj: ${no}.\n${NOPE()}Vrni SAMO JSON seznam [{"title","by","cat","key"}]. cat: ena beseda, če se da ena od: ${[...new Set(songs().map(s=>s.c))].join(', ')}. ${KQ}`,true));
  for(const x of(Array.isArray(r)?r:r.songs||[]).filter(x=>x?.title).slice(0,8)){if(same(String(x.title))||same(String(x.title),gone()))continue;const id='g'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);S.sug[id]={t:String(x.title),b:String(x.by||''),c:String(x.cat||'Moje'),k:kidx(x.key),ks:'z'};try{await better(song(id))}catch(e){delete S.sug[id];delete S.vid[id];throw e}if(lvids(song(id)).length){n++;if(S.lsrc==='Nove'){L.q.splice(L.i+1+n,0,id);if(L.waiting)lnext()}}else{delete S.sug[id];delete S.vid[id]}save()}}
 catch(e){L.wait=Date.now()+6e5;if($('listen').classList.contains('on'))$('ls').textContent=e.message}L.busy=false;if(!n)L.wait=Date.now()+6e5;if(L.waiting)lnext();else lshow()}
function lshow(){const s=lsong();$('lsrc').innerHTML=LSET().map(c=>`<button data-ls="${esc(c)}" aria-pressed="${c===S.lsrc}">${esc(c)}</button>`).join('');for(const b of['lprev','llike','lnext','lalt','lrm'])$(b).disabled=!s;if(!s)why(false);$('lyt').hidden=$('lym').hidden=!s;
 if(!s){$('lt').textContent='Tu ni posnetkov';$('lb').textContent=S.lsrc==='Na kolesu'?'Najprej kaj všečkaj ali označi.':S.gkey?'Počakaj trenutek.':'Za nove predloge vpiši Gemini ključ v Nastavitvah.';return}
 const V=lvids(s),v=V[L.v]||V[0],o=okey(s).k;$('lt').textContent=s.t;$('lb').textContent=[s.b,o>=0?'original '+KEYS[o].full:'',v.c].filter(Boolean).join(' · ');$('llike').setAttribute('aria-pressed',S.on.includes(s.id));$('lalt').disabled=V.length<2;$('lprev').disabled=L.i<1;
 if(S.ypl){$('lyt').href='https://www.youtube.com/playlist?list='+S.ypl;$('lym').href='https://music.youtube.com/playlist?list='+S.ypl}else{$('lyt').href='https://www.youtube.com/watch_videos?video_ids='+[v.i,...L.q.slice(L.i+1,L.i+40).map(i=>lvids(song(i))[0]?.i).filter(Boolean)].join(',');$('lym').href='https://music.youtube.com/watch?v='+v.i}}
function lplay(){why(false);const s=lsong();lshow();if(!s)return;const V=lvids(s),v=V[L.v]||V[0];if(!v)return lnext();if(!S.heard.includes(s.id)){S.heard=[...S.heard,s.id].slice(-600);save()}if(L.ready)L.pl.loadVideoById(v.i)}
function lnext(){L.v=0;if(L.i>=L.q.length-3){lfill();lmore()}if(L.i>=L.q.length-1&&!L.busy)lfill(true);if(L.i<L.q.length-1){L.waiting=false;L.i++;lplay()}else{L.waiting=L.busy;lshow();if(L.busy)$('ls').textContent='Gemini išče nove …'}}
function lapi(){if(L.pl)return;const go=()=>{L.pl=new YT.Player('lpi',{width:'100%',height:'100%',playerVars:{playsinline:1,rel:0,autoplay:1,origin:location.origin},events:{onReady(){L.ready=true;if($('listen').classList.contains('on'))lplay()},
  onStateChange(e){if(e.data===1)L.fails=0;if(e.data===0)lnext()},
  // Posnetek ne dela ali ne dovoli vgradnje: poskusi drugo izvedbo, nato naslednjo pesem
  onError(){const s=lsong();if(++L.fails>8){$('ls').textContent='YouTube posnetkov trenutno ne predvaja. Odpri jih v YouTubu.';return}if(s&&L.v<lvids(s).length-1){L.v++;lplay()}else lnext()}}})};
 if(window.YT?.Player)return go();window.onYouTubeIframeAPIReady=go;const t=document.createElement('script');t.src='https://www.youtube.com/iframe_api';t.onerror=()=>{t.remove();$('ls').textContent='Ni povezave do YouTuba.'};document.head.append(t)}
function lstart(){L.q=[];L.i=-1;L.v=0;L.fails=0;L.waiting=false;lnext()}
function lstop(){L.waiting=false;if(L.ready)L.pl.pauseVideo()}
$('lis').onclick=()=>{open('listen');$('ls').textContent='Kar všečkaš, gre na kolo.';lapi();if(!LSET().includes(S.lsrc))S.lsrc='Nove';if(lsong()){lshow();if(L.ready)L.pl.playVideo()}else if(L.busy)L.waiting=true;else lstart()};
$('lsrc').onclick=e=>{const b=e.target.closest('[data-ls]');if(b){S.lsrc=b.dataset.ls;save();lstart()}};
$('lnext').onclick=()=>lnext();$('lprev').onclick=()=>{if(L.i>0){L.i--;L.v=0;lplay()}};
const why=x=>{$('lwhy').hidden=!x;$('lrm').setAttribute('aria-expanded',!!x);if(x)$('lwhy').scrollIntoView({block:'nearest',behavior:'smooth'})};
$('lrm').onclick=()=>why($('lwhy').hidden);$('lwx').onclick=()=>why(false);
$('lwhy').addEventListener('click',e=>{const w=e.target.closest('[data-why]')?.dataset.why;if(!w)return;const s=lsong();if(!s)return;why(false);
 if(w!=='v'){remove(s.id,lshow,w);L.q=L.q.filter(x=>x!==s.id);L.i=Math.min(L.i,L.q.length)-1;lnext();return}
 const V=lvids(s),i=(V[L.v]||V[0]).i,undo=badVid(s.id,i);toast('Izvedba odstranjena.',()=>{undo();lshow()});const N=lvids(s);
 if(N.some(x=>!x.o)){L.v=0;$('ls').textContent='Ista pesem, drug pianist.';lplay();return}
 // Druge klavirske izvedbe ni: poišče jo Gemini, medtem teče naslednja pesem
 lnext();if(!S.gkey){$('ls').textContent='Druge klavirske izvedbe nimam. Za iskanje vpiši Gemini ključ.';return}$('ls').textContent='Gemini išče drugo izvedbo: '+s.t+' …';better(song(s.id)).then(n=>{if(n){L.q=L.q.filter((x,j)=>x!==s.id||j<=L.i);L.q.splice(L.i+1,0,s.id)}$('ls').textContent=n?'Druga izvedba je naslednja na vrsti.':'Boljše izvedbe nisem našel: '+s.t},e=>$('ls').textContent=e.message)});
$('lalt').onclick=()=>{L.v=(L.v+1)%lvids(lsong()).length;lplay()};
$('llike').onclick=()=>{const s=lsong(),id=s.id,v=(lvids(s)[L.v]||lvids(s)[0]).i;if(S.on.includes(id)){S.on=S.on.filter(x=>x!==id);save();$('ls').textContent='Odstranjeno s kolesa.'}else{if(S.sug[id]){S.own[id]=S.sug[id];delete S.sug[id]}putOn(id);S.vid[id]={...S.vid[id],best:v};save();L.v=0;$('ls').textContent='Na kolesu, ta izvedba je označena kot najboljša.'}lshow()};

// ---------- Povezava z YouTubom (uradni API, žeton velja približno uro in se ne shrani) ----------
const CID='245396069089-efpgiqkh8ebftm66ikd7ac7fnmiimhvn.apps.googleusercontent.com';// javni Client ID aplikacije; ko je vpisan tu, ga na napravah ni treba vnašati
const cid=()=>CID||S.cid;let YT_={tok:'',exp:0,busy:false,gsi:null};
function gsi(){if(!cid()||YT_.gsi)return YT_.gsi;return YT_.gsi=new Promise((ok,no)=>{const t=document.createElement('script');t.src='https://accounts.google.com/gsi/client';t.onload=ok;t.onerror=()=>{YT_.gsi=null;t.remove();no(fail('net'))};document.head.append(t)}).catch(e=>{YT_.gsi=null;return Promise.reject(e)})}
async function token(){if(YT_.tok&&YT_.exp>Date.now())return YT_.tok;await gsi();return new Promise((ok,no)=>{const c=google.accounts.oauth2.initTokenClient({client_id:cid(),scope:'https://www.googleapis.com/auth/youtube',callback:r=>{if(!r.access_token||!google.accounts.oauth2.hasGrantedAllScopes(r,'https://www.googleapis.com/auth/youtube'))return no(fail('yt','Dovoljenje za YouTube ni bilo dano.'));YT_.tok=r.access_token;YT_.exp=Date.now()+(r.expires_in-120)*1000;ok(YT_.tok)},error_callback:e=>no(fail('yt',e.type==='popup_failed_to_open'?'Brskalnik je blokiral okno za prijavo. Dovoli pojavna okna za to stran.':'Prijava v Google ni bila dokončana.'))});c.requestAccessToken()})}
async function yapi(path,method='GET',body){let r;try{r=await fetch('https://www.googleapis.com/youtube/v3/'+path,{method,headers:{Authorization:'Bearer '+YT_.tok,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)})}catch{throw fail('net')}if(r.status===204)return{};const j=await r.json().catch(()=>({}));if(r.ok)return j;const w=j.error?.errors?.[0]?.reason||'';if(r.status===401)YT_.tok='';throw Object.assign(fail('yt',/quota/i.test(w)?'Dnevna omejitev YouTuba je porabljena. Nadaljuj jutri.':/accessNotConfigured|SERVICE_DISABLED/i.test(w)?'V Google projektu še ni vklopljen YouTube Data API.':'YouTube napaka '+r.status+(w?': '+w:'')),{status:r.status,quota:/quota/i.test(w)})}
function likeSong(id,v){if(S.sug[id]){S.own[id]=S.sug[id];delete S.sug[id]}putOn(id);S.vid[id]={...S.vid[id],best:v};save()}
async function ysync(say){if(YT_.busy)return;if(!cid()){say('Najprej vpiši Google Client ID v Nastavitvah.');return}YT_.busy=true;let plus=0,minus=0,put=0,note='';
 try{say('Prijava v Google …');await token();const first=!S.ysince;if(first)S.ysince=Date.now();say('Berem všečke …');
  const lib=new Map();for(const s of[...songs(),...Object.keys(S.sug).map(song)])for(const v of vids(s))lib.set(v.i,s.id);
  const done=new Set(S.ydone),mark=i=>{done.add(i);S.ydone=[...done].slice(-1500);save()};
  const likes=(await yapi('playlistItems?part=snippet&maxResults=50&playlistId=LL')).items||[],other=[];
  for(const x of likes){const i=x.snippet.resourceId?.videoId;if(!i||done.has(i))continue;const id=lib.get(i);if(id){if(!S.on.includes(id))plus++;likeSong(id,i);mark(i)}else if(Date.parse(x.snippet.publishedAt)>S.ysince-6e4)other.push({i,t:x.snippet.title,c:x.snippet.videoOwnerChannelTitle||''});else mark(i)}
  // Všeček pesmi, ki je aplikacija še ne pozna: Gemini iz naslova posnetka razbere pesem
  if(other.length)if(!S.gkey)note=' Novih všečkov brez Gemini ključa ne znam prepoznati.';else try{say('Prepoznavam nove všečke …');const r=json(await gemini(`Uporabnik je na YouTubu všečkal te posnetke:\n${other.map(x=>`${x.i} | ${x.t} | ${x.c}`).join('\n')}\nZa vsakega, ki je pesem ali skladba, vrni predmet {"i","title","by","cat","key"}; drugega (govor, šport, vadnice, miksi) izpusti. title: samo naslov pesmi. by: izvirni izvajalec. cat: ena beseda, če se da ena od: ${[...new Set(songs().map(s=>s.c))].join(', ')}. Vrni SAMO JSON seznam. ${KQ}`,true));
   for(const x of Array.isArray(r)?r:[]){const o=other.find(y=>y.i===x?.i);if(!o||!x.title)continue;const h=same(String(x.title));const id=h?h.id:addSong({t:String(x.title),b:String(x.by||''),c:String(x.cat||'Moje'),k:kidx(x.key)});S.vid[id]={...S.vid[id],L:[{...o},...(S.vid[id]?.L||[])]};if(!h||!S.on.includes(id))plus++;likeSong(id,o.i)}other.forEach(o=>mark(o.i))}catch(e){note=' '+e.message}
  for(const x of(await yapi('videos?part=id&myRating=dislike&maxResults=50')).items||[]){const id=lib.get(x.id);if(!id||done.has(x.id))continue;mark(x.id);if(song(id)&&!song(id).del){badVid(id,x.id);minus++}}
  if(S.gkey&&Object.keys(S.sug).length<10){say('Gemini išče nove pesmi …');L.wait=0;await lmore(true)}
  say('Pripravljam seznam …');if(S.ypl){const p=await yapi('playlists?part=id&id='+S.ypl);if(!p.items?.length)S.ypl=''}
  // Druga naprava je seznam morda že ustvarila: uporabi istega
  if(!S.ypl){let p='';do{const r=await yapi('playlists?part=snippet&mine=true&maxResults=50'+(p?'&pageToken='+p:''));S.ypl=(r.items||[]).find(x=>x.snippet?.title==='Kolo: nove za klavir')?.id||'';p=r.nextPageToken}while(p&&!S.ypl)}
  if(!S.ypl){S.ypl=(await yapi('playlists?part=snippet,status','POST',{snippet:{title:'Kolo: nove za klavir',description:'Seznam polni aplikacija Kolo pesmi.'},status:{privacyStatus:'private'}})).id;save()}
  let items=[],pt='';do{const p=await yapi('playlistItems?part=snippet&maxResults=50&playlistId='+S.ypl+(pt?'&pageToken='+pt:''));items.push(...p.items||[]);pt=p.nextPageToken}while(pt&&items.length<150);
  const inList=new Set();let del=0;for(const x of items){const i=x.snippet.resourceId.videoId,id=lib.get(i),s=id&&song(id);if(id&&(S.on.includes(id)||!s||s.del||S.vid[id]?.hid?.includes(i))&&del<20){await yapi('playlistItems?id='+encodeURIComponent(x.id),'DELETE');del++}else inList.add(i)}
  const on=new Set(S.on),pool=[...mix(Object.keys(S.sug)),...mix(songs().filter(s=>!on.has(s.id)&&HIT.has(s.id)).map(s=>s.id)),...mix(songs().filter(s=>!on.has(s.id)&&!HIT.has(s.id)).map(s=>s.id))].map(song).filter(s=>s&&!s.del&&!vids(s).some(v=>inList.has(v.i))).map(s=>lvids(s)[0]).filter(Boolean);
  for(const v of pool){if(inList.size>=30||put>=25)break;say(`Dodajam na seznam: ${put+1} …`);try{await yapi('playlistItems?part=snippet','POST',{snippet:{playlistId:S.ypl,resourceId:{kind:'youtube#video',videoId:v.i}}})}catch(e){if(e.quota||e.status===401)throw e;continue}inList.add(v.i);put++}
  S.ylast=`Usklajeno ${new Date().toLocaleString('sl-SI',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}. Na kolo: ${plus}, odstranjene izvedbe: ${minus}, novih na seznamu: ${put}.${note}`}
 catch(e){S.ylast=e.message+(plus?` Na kolo: ${plus}.`:'')}
 save();YT_.busy=false;say(S.ylast);sigS='';wheels()}
$('ysync').onclick=()=>{const v=$('cid').value.trim();if(!CID&&v!==S.cid){S.cid=v;save()}ysync(m=>$('ysm').textContent=m).then(()=>{$('ypl').hidden=!S.ypl;$('ypl').href='https://music.youtube.com/playlist?list='+S.ypl})};
$('lsync').onclick=()=>{if(!cid()){history.back();setTimeout(()=>{tab('nast');open('more');$('ysm').textContent='Najprej poveži YouTube.';$('ysync').scrollIntoView({block:'center'})},350);return}ysync(m=>$('ls').textContent=m).then(lshow)};
$('lis').addEventListener('click',()=>{gsi()?.catch(()=>{})});

wheels();history.replaceState({},'');
setTimeout(auto,4000);setInterval(auto,18e5);document.addEventListener('visibilitychange',()=>{if(!document.hidden)auto()});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
