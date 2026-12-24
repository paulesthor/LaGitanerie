const L=require('./lib');const {sleep,admin,click}=L;
const get=G=>admin(`games/${G.gameId}`), put=(G,p,v)=>admin(`games/${G.gameId}/${p}`,'PUT',v);
const P=(G,n)=>G.P.find(p=>p.name===n);
const fsDoc=async uid=>{const d=await fetch(`http://127.0.0.1:8080/v1/projects/la-gitanerie/databases/(default)/documents/users/${uid}`,{headers:{authorization:'Bearer owner'}}).then(r=>r.json());return Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,v.integerValue!==undefined?+v.integerValue:v.stringValue??v.arrayValue]));};
async function xpGame(mode){const G=await L.createGame(mode,['Ana','Bob'],true);await L.startGame(G);
  for(let i=0;i<8;i++){if((await get(G)).phase!=='distribution')break;await L.predict(G,false);}
  await sleep(800);for(const p of G.P)await click(p,'#btn-ready');await sleep(2000);return G;}
async function close(G){for(const p of G.P)await p.ctx.close().catch(()=>{});}
async function toPyramid(mode,names){const G=await L.createGame(mode,names);await L.startGame(G);
  for(let i=0;i<names.length*4;i++){const g=await get(G);if(g.phase!=='distribution')break;await L.predict(G,false);}
  await sleep(800);for(const p of G.P)await click(p,'#btn-ready');await sleep(2000);return G;}
// valeurs imposées pour la pyramide et les mains (cartes distinctes, sans ambiguïté)
async function rig(G){const g=await get(G);const deck=g.deck.map((c,i)=>({suit:'spades',value:['2','3','4','5','6','7','8','9','10','J','Q','K','A'][i%13]}));await put(G,'deck',deck);}
const flip=async G=>{await G.h.click('.py-card.next-card',{force:true});await sleep(900);};
const act=async(p,fn)=>{await p.click(fn,{timeout:5000});await sleep(500);};
async function give(G,from,to){await click(P(G,from),'.action-btn.give');await sleep(300);await P(G,from).click(`.target-btn:has-text("${to}")`);await sleep(600);}
const S={
 async xp_soiree(){const G=await xpGame('oral');const g=await get(G);await put(G,'oralIndex',g.pyramidOrder.length-1);await sleep(900);await G.h.click("#btn-flip");await sleep(6000);
  const d=await Promise.all(G.P.map(p=>fsDoc(p.uid)));const shown=await G.g[0].isVisible('#xp-section');
  await G.g[0].click('#btn-home');await close(G);return [d.every(x=>x.xp>=10&&x.totalGames===1)&&shown,`Soirée connectés : XP ${d.map(x=>x.xp)} parties ${d.map(x=>x.totalGames)}, écran XP visible ${shown}`];},
 async xp_classique_tap_rapide(){const G=await xpGame('classic');await put(G,'phase','end');await G.h.waitForSelector('#btn-home');await G.g[0].waitForSelector('#btn-home');for(const p of G.P){await p.click('#btn-home',{timeout:5000}).catch(async e=>{console.log(p.name,e.message.split('\n').slice(0,8).join(' | '));await p.screenshot({path:'end-'+p.name+'.png'})})}await sleep(6000);
  const d=await Promise.all(G.P.map(p=>fsDoc(p.uid)));await close(G);return [d.every(x=>x.xp>=10&&x.totalGames===1),`Classique, « Fin » tapé tout de suite : XP ${d.map(x=>x.xp)}`];},
 async telephone_coupe_pendant_son_tour(){const G=await L.createGame('classic',['Ana','Bob','Cyd']);await L.startGame(G);let g=await get(G);let p=G.P.find(x=>x.pid===g.currentTurn);
  if(p===G.h){await L.predict(G,false);g=await get(G);p=G.P.find(x=>x.pid===g.currentTurn);}await p.ctx.close();await sleep(25000);
  const o=G.g.find(x=>x!==p);const c=await click(o,'#stall-bar button');await sleep(1500);const n=await get(G);await close(G);return [c&&n.currentTurn!==p.pid,'téléphone coupé pendant son tour : bouton « Passer son tour » et le jeu repart'];},
 async hote_telephone_coupe(){const G=await toPyramid('oral',['Ana','Bob','Cyd']);await G.h.ctx.close();await sleep(25000);
  const c=await click(G.g[0],'#stall-bar button');await sleep(2500);const f=await click(G.g[0],'#btn-flip');await sleep(1000);const g=await get(G);await close(G);return [c&&f&&g.oralIndex===0&&g.hostId===G.g[0].pid,'hôte coupé : « Prendre la main » puis retourner'];},
 async aide_de_jeu(){const G=await L.createGame('oral',['Ana','Bob']);await sleep(500);const n=await G.g[0].$$eval('#how-body li',e=>e.length);await G.g[0].screenshot({path:'salon-aide.png',fullPage:true});
  await L.startGame(G);for(let i=0;i<8;i++){if((await get(G)).phase!=='distribution')break;await L.predict(G,false);}await sleep(800);for(const p of G.P)await click(p,'#btn-ready');await sleep(2000);
  await G.g[0].click('#btn-help');const open=await G.g[0].isVisible('#oral-how .card');await G.g[0].screenshot({path:'soiree-aide.png'});await G.g[0].click('#btn-how-close');const closed=!(await G.g[0].isVisible('#oral-how .card'));await close(G);return [n===4&&open&&closed,'aide dans le salon (4 étapes) et bouton « ? » en Soirée'];},
 async rappel_gorgees(){const G=await L.createGame('classic',['Ana','Bob','Cyd']);await L.startGame(G);const p=await L.predict(G,true);
  await p.mouse.click(10,60);await sleep(800);const ok=(await p.$('#reopen-give'))!==null;await close(G);return [ok,'fenêtre fermée sans donner : rappel affiché'];},
 async quitte_pendant_son_tour(){const G=await L.createGame('classic',['Ana','Bob','Cyd']);await L.startGame(G);let g=await get(G);
  let p=G.P.find(x=>x.pid===g.currentTurn);if(p===G.h){await L.predict(G,false);g=await get(G);p=G.P.find(x=>x.pid===g.currentTurn);}
  await p.click('#btn-menu');await p.click('#btn-leave');await sleep(2500);g=await get(G);const ok=!!g.players[g.currentTurn]?.name;const gh=Object.values(g.players).filter(x=>!x.name);await close(G);return [ok&&!gh.length,'fantômes '+JSON.stringify(gh)+' ; '+'le joueur dont c\'est le tour quitte : le tour passe'];},
 async hote_quitte_distribution_puis_pyramide(){const G=await toPyramid('classic',['Ana','Bob','Cyd']);
  await G.h.click('#btn-menu');await G.h.click('#btn-leave');await sleep(3000);let g=await get(G);const host=G.g.find(x=>x.pid===g.hostId);
  let ok=false;if(host){const c=await click(host,'.py-card.next-card');await sleep(900);ok=c&&(await get(G)).nextCardIndex===1;}
  await close(G);return [ok,'l\'hôte quitte en pleine pyramide : un autre peut retourner'];},
 async hote_quitte_soiree(){const G=await toPyramid('oral',['Ana','Bob','Cyd']);await G.h.click('.oral-leave');await sleep(3500);const g=await get(G);const host=G.g.find(x=>x.pid===g.hostId);
  let ok=false;if(host){ok=await click(host,'#btn-flip');await sleep(800);ok=ok&&(await get(G)).oralIndex===0;}
  await close(G);return [ok,'Soirée : l\'hôte quitte, la partie continue'];},
 async une_seule_carte(){const G=await toPyramid('classic',['Ana','Bob','Cyd']);await rig(G);await flip(G);
  for(const p of G.g)await act(p,'.action-btn.pass');
  await G.h.click('.action-btn.pass');for(let i=0;i<4;i++){await put(G,'bruit',i);await sleep(40);}await sleep(1800);
  const n=(await get(G)).nextCardIndex;await close(G);return [n===2,`tout le monde a passé : une seule carte retournée (index ${n}, attendu 2)`];},
 async spam_hote(){const G=await toPyramid('classic',['Ana','Bob']);await rig(G);
  for(let i=0;i<6;i++){await G.h.click('.py-card.next-card',{timeout:300,force:true}).catch(()=>{});await G.h.click('.action-btn.host-flip',{timeout:100}).catch(()=>{});}
  await sleep(1200);const n=(await get(G)).nextCardIndex;
  await G.h.evaluate(()=>{window.__pyr_hostFlip?.();window.__pyr_hostFlip?.();});await sleep(900);
  const cards=await G.h.$$eval('.py-card',els=>els.filter(e=>e.onclick).length);await close(G);return [n===1&&cards<=1,`l'hôte martèle : 1 seule carte (index ${n}), 1 seule carte cliquable`];},
 async menteur_apres_nouvelle_carte(){const G=await toPyramid('classic',['Ana','Bob','Cyd']);await rig(G);await flip(G);let g=await get(G);
  const [r,c]=g.lastRevealedCardId.split('-');const v1=g.pyramid[r][c].value;
  await give(G,'Bob','Cyd');await put(G,'turnStartedAt',1);await sleep(63000);await G.h.click('.py-card.next-card',{force:true});await sleep(900);if((await get(G)).nextCardIndex!==2)throw new Error('pas retournée');
  await P(G,'Cyd').click('.action-btn.liar');await sleep(900);g=await get(G);const bob=Object.values(g.players).find(p=>p.name==='Bob');
  await close(G);return [bob.accusedOfCard===v1,`« Menteur » après changement de carte : vérifie la carte d'origine (${v1}), obtenu ${bob.accusedOfCard}`];},
 async carte_bloquee_pendant_menteur(){const G=await toPyramid('classic',['Ana','Bob','Cyd']);await rig(G);await flip(G);
  await give(G,'Bob','Cyd');await put(G,'turnStartedAt',1);await sleep(1500);
  const tap=async()=>{await G.h.click('.py-card.next-card',{force:true});await sleep(700);return (await get(G)).nextCardIndex;};
  const a=await tap();const msg=await G.h.textContent('#liar-wait'),vis=await G.g[1].isVisible('#liar-wait');await G.h.screenshot({path:'attente-menteur.png'});
  await act(P(G,'Cyd'),'.action-btn.liar');const b=await tap();
  await P(G,'Bob').click('.ph-card-back.clickable >> nth=0');await sleep(1500);const gone=!(await G.h.isVisible('#liar-wait'));
  let c=(await get(G)).nextCardIndex;if(c===1)c=await tap();await close(G);
  return [a===1&&b===1&&c===2&&vis&&gone,`bloquée pendant la réponse puis l'accusation (${a},${b}), libérée après (${c}) — « ${msg} »`];},
 async une_minute_maximum(){const G=await toPyramid('classic',['Ana','Bob','Cyd']);await rig(G);await flip(G);
  await give(G,'Bob','Cyd');await put(G,'turnStartedAt',1);const tap=async()=>{await G.h.click('.py-card.next-card',{force:true});await sleep(900);return (await get(G)).nextCardIndex;};
  await sleep(45000);const a=await tap();await sleep(19000);const b=(await get(G)).nextCardIndex;const c=await tap();await close(G);
  return [a===1&&b===1&&c===2,`sans réponse : bloquée à 45 s (${a}), rien ne part seul après 60 s (${b}), l'hôte peut alors retourner (${c})`];},
 async chrono_fini_sans_retournement(){const G=await toPyramid('classic',['Ana','Bob','Cyd']);await rig(G);await flip(G);
  await act(P(G,'Bob'),'.action-btn.pass');await put(G,'turnStartedAt',Date.now()-57000);await sleep(9000);const a=(await get(G)).nextCardIndex;
  const msg=await G.h.textContent('#action-card'),btn=await G.h.isVisible('#action-card .host-flip');await G.h.click('#action-card .host-flip');await sleep(900);const b=(await get(G)).nextCardIndex;await close(G);
  return [a===1&&btn&&b===2,`chrono fini, des joueurs n'ont pas joué : pas de retournement seul (${a}), bouton hôte affiché (${btn}), puis ${b}`];},
 async deux_accusateurs(){const G=await toPyramid('classic',['Ana','Bob','Cyd']);await rig(G);await flip(G);
  await give(G,'Bob','Cyd');await act(P(G,'Ana'),'.action-btn.pass');
  await give(G,'Ana','Cyd').catch(()=>{});let g=await get(G);const ids={};G.P.forEach(p=>ids[p.name]=p.pid);
  // Bob distribue à Ana et à Cyd (deux cartes), les deux crient « Menteur »
  await put(G,`players/${ids.Ana}/sipsQueue/1`,{fromId:ids.Bob,amount:1,timestamp:1,cardValue:'2',isCulSec:false});await sleep(500);
  await act(P(G,'Cyd'),'.action-btn.liar');await act(P(G,'Ana'),'.action-btn.liar');await sleep(900);
  g=await get(G);const stillAna=!!g.players[ids.Ana].sipsQueue, by=g.players[ids.Bob].accusedBy;await close(G);
  return [by===ids.Cyd&&stillAna,'deux « Menteur » sur le même joueur : la 2e accusation attend son tour au lieu d\'écraser la 1re'];},
 async accusateur_parti(){const G=await toPyramid('classic',['Ana','Bob','Cyd']);await rig(G);await flip(G);await give(G,'Bob','Cyd');
  await click(P(G,'Cyd'),'.action-btn.liar');await sleep(700);const cyd=P(G,'Cyd');await cyd.click('#btn-menu');await cyd.click('#btn-leave');await sleep(1200);
  await click(P(G,'Bob'),'.ph-card-back.clickable');await sleep(1200);const g=await get(G);const ghost=Object.values(g.players).some(p=>!p.name);
  await close(G);return [!ghost&&Object.keys(g.players).length===2,'l\'accusateur quitte avant la preuve : pas de joueur fantôme'];},
 async recharge_phase_memoire(){const G=await toPyramid('classic',['Ana','Bob']);await put(G,'phase','memoryReveal');await sleep(1500);const bob=P(G,'Bob');
  await bob.click('.mem-card-wrap');await bob.click('.mem-val-btn:text-is("2")');await bob.click('#mem-confirm-btn');await sleep(900);
  await bob.reload();await sleep(2500);const done=await bob.$$eval('.mem-card-wrap.done',e=>e.length);await close(G);return [done===1,`rechargement en phase mémoire : la carte déjà jouée le reste (${done}/1)`];},
};
(async()=>{await L.start();const only=process.argv.slice(2);
 for(const [k,f] of Object.entries(S)){if(only.length&&!only.includes(k))continue;
  try{const [ok,msg]=await f();console.log(ok?'OK   ':'ÉCHEC',k,'—',msg);}catch(e){console.log('ERREUR',k,e.message.split('\n')[0]);}}
 console.log('erreurs JS:',[...new Set(L.errors.map(x=>x.replace(/^\[\w+\] /,'').slice(0,120)))].slice(0,8));await L.stop();process.exit();})();
