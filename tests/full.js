const L=require('./lib');const {sleep,admin,click}=L;
(async()=>{await L.start();const mode=process.argv[2];const G=await L.createGame(mode,['Ana','Bob','Cyd','Dan']);await L.startGame(G);
 const t0=Date.now();let g,liars=0,flips=0,last=-1;
 const pick=async(p,sel)=>{const els=await p.$$(sel);if(!els.length)return false;const e=els[Math.floor(Math.random()*els.length)];try{await e.click({timeout:700,force:/py-card/.test(sel)});return true}catch{return false}};
 while(Date.now()-t0<280000){g=await admin(`games/${G.gameId}`);if(!g||g.phase==='end')break;
   const n=mode==='oral'?g.oralIndex:g.nextCardIndex;if(n!==undefined&&n!==last){last=n;flips++;}
   for(const p of G.P){
     for(const s of ['.modal-overlay.show #mem-confirm-btn:not([disabled])','.modal-overlay.show .target-btn','.modal-overlay.show .mem-val-btn','#reopen-give','.pred-btn','#btn-ready:not([disabled])','.ph-card-back.clickable','#action-sips .action-btn','#action-card .action-btn.give, #action-card .action-btn.pass','.mem-card-back','#mem-btn-done:not([disabled])',mode==='oral'?'#btn-flip':'#action-card .host-flip','.py-card.next-card']){
       if(s==='.py-card.next-card'&&g.lastRevealedCardId&&Object.values(g.players).some(x=>x.actedOnCard!==g.lastRevealedCardId||x.sipsQueue||x.isAccused))continue;
       if(s==='#btn-flip'&&Math.random()<0.5)continue;
       if(await p.isVisible(s).catch(()=>false)){if(await pick(p,s)){if(s==='#action-sips .action-btn')liars++;await sleep(120);break;}}
     }
   }
   await sleep(150);}
 await sleep(2500);g=await admin(`games/${G.gameId}`);
 const fin=await Promise.all(G.P.map(p=>p.isVisible('#btn-home')));
 console.log(mode,'phase finale:',g?.phase,'| écrans de fin:',fin.filter(Boolean).length+'/4','| durée',((Date.now()-t0)/1000|0)+'s','| cartes pyramide',g?.pyramidOrder?.length,'| pas',flips,'| réponses aux gorgées',liars,'| menteurs jugés',Object.values(g?.eventLog||{}).filter(e=>e.type==='menteur_resolved').length,'| gorgées',Object.values(g?.players||{}).map(p=>p.sipsToDrink).join('/'));
 if(g?.phase!=='end'){console.log(JSON.stringify(g,(k,v)=>['deck','pyramid','eventLog','avatar','cards'].includes(k)?undefined:v).slice(0,900));for(const p of G.P)await p.screenshot({path:`full-${mode}-${p.name}.png`});}
 console.log('erreurs JS:',L.errors.filter(e=>!/vibrate/.test(e)).slice(0,5));await L.stop();process.exit();})();
