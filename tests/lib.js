const http=require('http'),fs=require('fs'),path=require('path');
const {chromium,devices}=require('playwright');
const ROOT=path.join(__dirname,'../v2/public');
const SDK=path.join(__dirname,'node_modules/firebase');
const TYPES={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png'};
let server,browser;const PORT=+process.env.PORT||5055;
const EMU=`
import { connectDatabaseEmulator as _d } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { connectAuthEmulator as _a } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
`;
function config(){
  let s=fs.readFileSync(ROOT+'/js/firebase-config.js','utf8');
  s=EMU+s.replace('export const auth = getAuth(app);','export const auth = getAuth(app);\n_a(auth,"http://127.0.0.1:9099",{disableWarnings:true});')
   .replace('export const db = getDatabase(app);','export const db = getDatabase(app);\n_d(db,"127.0.0.1",9000);')
   .replace(/\.then\(\(\{ initializeFirestore, persistentLocalCache, persistentMultipleTabManager \}\) =>\s*initializeFirestore\(app, \{[\s\S]*?\}\)\)/,
   '.then(({ initializeFirestore, connectFirestoreEmulator }) => { const f = initializeFirestore(app, { experimentalForceLongPolling: true }); connectFirestoreEmulator(f,"127.0.0.1",8080); return f; })');
  return s;
}
async function start(){
  server=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';
    let f=path.join(ROOT,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory())f=ROOT+'/index.html';
    r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});
    r.end(p==='/js/firebase-config.js'?config():fs.readFileSync(f));}).listen(PORT);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-proxy-server']});
}
const errors=[];
async function player(name){
  const ctx=await browser.newContext({...devices['Pixel 5'],serviceWorkers:'block',locale:'fr-FR'});
  await ctx.addInitScript(()=>{localStorage.setItem('gita_age_year','1995');window.confirm=()=>true;});
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,route=>{
    const m=route.request().url().match(/gstatic\.com\/firebasejs\/10\.12\.0\/(firebase-[a-z-]+\.js)/);
    if(m)return route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:fs.readFileSync(path.join(SDK,m[1]))});
    return route.abort();});
  const page=await ctx.newPage();page.name=name;page.ctx=ctx;
  page.on("pageerror",e=>{errors.push(`[${name}] ${e.message}`);if(process.env.STACK)console.log(e.stack)});page.on("console",m=>{if(process.env.STACK&&m.type()!=="log")console.log(name,m.type(),m.text().slice(0,250))});
  page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_FAILED/.test(m.text()))errors.push(`[${name}] console: ${m.text().slice(0,300)}`);});
  return page;
}
const URL='http://localhost:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function createGame(mode,names,login){
  const P=[];for(const n of names)P.push(await player(n));
  if(login)for(const p of P){await p.goto(`${URL}/lobbypyramide.html`);await sleep(2500);p.uid=await p.evaluate(async n=>{const {auth}=await import('/js/firebase-config.js');const a=await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');return (await a.createUserWithEmailAndPassword(auth,n+Math.random().toString(36).slice(2)+'@t.fr','secret123')).user.uid;},p.name);await sleep(400);}
  const [h,...g]=P;
  await h.goto(`${URL}/lobbypyramide.html?mode=${mode}`);await h.fill('#input-name',h.name);await h.click('#btn-create');
  await h.waitForFunction(()=>/^[A-Z0-9]{4}$/.test(document.querySelector('#game-code')?.textContent),null,{timeout:20000});
  const code=await h.textContent('#game-code');
  for(const p of g){await p.goto(`${URL}/lobbypyramide.html`);await p.fill('#input-name',p.name);await p.click('#tab-join');await p.fill('#input-code',code);await p.click('#btn-join');await p.waitForSelector('#btn-ready',{timeout:20000});}
  return {P,h,g,code,gameId:await h.evaluate(()=>JSON.parse(localStorage.gameSession).gameId)};
}
const admin=(p,method='GET',body)=>fetch(`http://127.0.0.1:9000/${p}.json?ns=la-gitanerie-default-rtdb`,{method,headers:{authorization:'Bearer owner'},body:body&&JSON.stringify(body)}).then(r=>r.json());
const click=async(p,sel)=>{const el=await p.$(sel);if(!el||!(await el.isVisible())||!(await el.isEnabled()))return false;try{await el.click({timeout:1500});return true}catch{return false}};
module.exports={start,player,createGame,admin,click,sleep,errors,URL,stop:async()=>{await browser.close();server.close();}};
const ids=async P=>{for(const p of P)p.pid=await p.evaluate(()=>JSON.parse(localStorage.gameSession).playerId);};
const V={J:11,Q:12,K:13,A:14},num=v=>V[v]??+v;
function goodChoice(cards,i,good=true){const c=cards[i],v=num(c.value);let r;
 if(i===0){const red=['hearts','diamonds'].includes(c.suit);r=(red===good)?'red':'black';}
 else if(i===1){const f=num(cards[0].value);r=((v>f)===good)?'higher':'lower';}
 else if(i===2){const a=num(cards[0].value),b=num(cards[1].value);const inside=v>Math.min(a,b)&&v<Math.max(a,b);r=(inside===good)?'inside':'outside';}
 else r=good?c.suit:['hearts','diamonds','clubs','spades'].find(s=>s!==c.suit);
 return r;}
async function beginGame(G){await ids(G.P);for(const p of G.g)await p.click('#btn-ready');await sleep(600);await G.h.click('#btn-start');await sleep(1500);}
async function predict(G,good){const g=await admin(`games/${G.gameId}`);const p=G.P.find(p=>p.pid===g.currentTurn);const cards=g.players[p.pid].cards,i=cards.findIndex(c=>!c.revealed);
 await p.click(`.pred-btn[data-pred="${goodChoice(cards,i,good)}"]`);await sleep(1300);return p;}
Object.assign(module.exports,{ids,startGame:beginGame,predict});
