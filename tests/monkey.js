const L=require('./lib');
const SEL='button, .py-card, .ph-card-back.clickable, .mem-card-wrap, .oral-card, .modal-overlay.show, [role=button], .btn';
async function act(p,rnd){
  if(rnd()<0.008){await p.reload().catch(()=>{});return 'reload';}
  const els=await p.$$(SEL).catch(()=>[]);const ok=[];
  for(const e of els){const info=await e.evaluate(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);
      return {v:r.width>0&&r.height>0&&s.visibility!=='hidden'&&!n.disabled, id:n.id, cls:String(n.className)};}).catch(()=>null);
    if(!info||!info.v)continue;
    if(/^(btn-leave|btn-replay|btn-home|btn-copy-code|btn-share-code)$/.test(info.id)||/oral-leave/.test(info.cls))continue;
    ok.push([e,info]);}
  if(!ok.length)return;
  const [e,i]=ok[Math.floor(rnd()*ok.length)];
  try{
    if(/modal-overlay/.test(i.cls)) await p.mouse.click(10,60);
    else if(rnd()<0.15) await e.dblclick({timeout:400,force:/py-card/.test(i.cls)}); else await e.click({timeout:400,force:/py-card/.test(i.cls)});
  }catch{}
  return i.id||i.cls;
}
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
(async()=>{
  const [mode,n,seed,maxS]=[process.argv[2],+process.argv[3],+process.argv[4],+process.argv[5]||200];
  const rnd=mulberry(seed);await L.start();
  const names=['Ana','Bob','Cyd','Dan','Eve','Fay','Gus','Hal'].slice(0,n);
  const G=await L.createGame(mode,names);
  for(const p of G.g)await p.click('#btn-ready');await L.sleep(500);await G.h.click('#btn-start');await L.sleep(1500);
  // observateur : journalise chaque retournement avec l'état juste avant
  let prev=null,last='',same=Date.now(),phase='';const issues=[];const T0=Date.now();let flips=0;
  let watching=true;
  const obs=await L.player('obs');await obs.goto(`${L.URL}/conditions.html`);
  await obs.exposeFunction('seen',g=>{if(!g)return;g.players=Object.fromEntries(Object.entries(g.players||{}).filter(([,p])=>p.name));
    if(prev&&g.nextCardIndex!==undefined&&prev.nextCardIndex!==undefined&&g.nextCardIndex!==prev.nextCardIndex){
      flips++;const d=g.nextCardIndex-prev.nextCardIndex,id=prev.lastRevealedCardId;
      const notActed=id?Object.values(prev.players).filter(p=>p.actedOnCard!==id||p.sipsQueue||p.isAccused).map(p=>p.name+(p.sipsQueue?':gorgées en attente':'')+(p.isAccused?':accusé':'')):[];
      const age=(g.turnStartedAt-(prev.turnStartedAt||g.turnStartedAt))/1000;
      if(d!==1)issues.push(`SAUT de ${d} cartes`);
      if(notActed.length&&age<29.5)issues.push(`carte ${g.nextCardIndex} retournée après ${age.toFixed(1)}s alors que: ${notActed.join(', ')}`);
    }
    prev=g;});
  await obs.evaluate(async id=>{const {auth,db}=await import('/js/firebase-config.js');const a=await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');const d=await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js');await a.signInAnonymously(auth);d.onValue(d.ref(db,'games/'+id),s=>window.seen(s.val()));},G.gameId);
  while((Date.now()-T0)/1000<maxS){
    const g=prev;if(!g){await L.sleep(300);continue;}
    phase=g.phase;if(phase==='end')break;
    const key=JSON.stringify(g,(k,v)=>k==='online'?undefined:v);
    if(key!==last){last=key;same=Date.now();}
    if(Date.now()-same>75000){issues.push(`PARTIE FIGÉE en phase ${phase}`);
      console.log(JSON.stringify({currentTurn:g.currentTurn,next:g.nextCardIndex,idx:g.oralIndex,players:Object.entries(g.players).map(([id,p])=>({id:id.slice(0,4),n:p.name,pend:p.pendingSips,acted:p.actedOnCard,acc:p.isAccused,q:p.sipsQueue&&Object.keys(p.sipsQueue).length,mem:p.memoryDone,cards:p.cards?.filter(c=>c.revealed).length}))}));
      for(const p of G.P)console.log('    ',p.name,p.url().replace(L.URL,'').slice(0,30),await p.evaluate(()=>{const e=document.elementFromPoint(10,60);return (e?.id||e?.className)+' | modales:'+[...document.querySelectorAll('.modal-overlay.show')].map(m=>m.id)+' | action:'+(document.querySelector('#action-area')?.innerText||'').slice(0,60)}).catch(e=>e.message));
      for(const p of G.P)await p.screenshot({path:`stuck-${mode}-${seed}-${p.name}.png`});break;}
    await Promise.all(G.P.map(async p=>{if(rnd()<0.7)await act(p,rnd).catch(()=>{});}));
    await L.sleep(250);
  }
  await L.sleep(1500);
  console.log(mode,n,'joueurs, graine',seed,'-> phase finale',(prev&&prev.phase),'en',((Date.now()-T0)/1000|0)+'s,',flips,'retournements');
  const c={};for(const i of issues){c[i.replace(/[\d.]+s?/g,'#')]??=[0,i];c[i.replace(/[\d.]+s?/g,'#')][0]++;}
  Object.values(c).slice(0,12).forEach(([k,i])=>console.log('  ',k,'x',i));
  const e={};for(const x of L.errors.filter(x=>!/attemptAutoJoin|navigator.vibrate/.test(x))){const k=x.replace(/^\[\w+\] /,'').slice(0,160);e[k]=(e[k]||0)+1;}
  console.log('  erreurs JS:',Object.entries(e).slice(0,8));
  await L.stop();process.exit();
})();
