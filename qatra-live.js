/* Qatra Live: connects the "Sensors" tab to a real ESP32 over MQTT (WebSocket, public broker).
   Add to index.html just before </body>:  <script src="qatra-live.js"></script> */
(()=>{
const B=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'];
let ws,LV=null,ST=0,bi=0,rt,pg,lk='';
S.dev=S.dev||('q'+Math.random().toString(36).slice(2,10));
window.qLive=()=>LV&&Date.now()-LV.t<6000?LV:null;
const enc=s=>{const b=new TextEncoder().encode(s);return[b.length>>8,b.length&255,...b]};
const rl=n=>{const o=[];do{let d=n%128;n=Math.floor(n/128);if(n)d|=128;o.push(d)}while(n);return o};
const pk=(h,b)=>new Uint8Array([h,...rl(b.length),...b]);
const pub=m=>{if(ws&&ws.readyState==1)ws.send(pk(0x30,[...enc('qatra/'+S.dev+'/cmd'),...new TextEncoder().encode(m)]))};
const drop=()=>{clearTimeout(rt);clearInterval(pg);if(ws){ws.onclose=null;try{ws.close()}catch(x){}}ST=0};
function gs(j){const n=x=>Math.round((+x||0)*10)/10,w=j.wet||[];
 LV={t:Date.now(),q:!!+j.quiet,L:+j.L_total||0,cl:/clos/i.test(String(j.valve))||j.valve===false,
  O:{m:n(j.main),k:n(j.kitchen),b:n(j.bath),l:n(j.wash),w:+w[0]?'k':+w[1]?'b':+w[2]?'l':''}};ui()}
function mq(){if(!S.on||!S.dev)return;drop();
 try{ws=new WebSocket(B[bi],'mqtt')}catch(x){return}
 ws.binaryType='arraybuffer';
 ws.onopen=()=>ws.send(pk(0x10,[...enc('MQTT'),4,2,0,60,...enc('qa'+Math.random().toString(16).slice(2,10))]));
 ws.onmessage=m=>{const u=new Uint8Array(m.data);let i=0;
  while(i<u.length){const ty=u[i]>>4;let n=0,mu=1,j=i+1,b;do{b=u[j++];n+=(b&127)*mu;mu*=128}while(b&128);const p=u.slice(j,j+n);i=j+n;
   if(ty==2){ST=1;ws.send(pk(0x82,[0,1,...enc('qatra/'+S.dev+'/state'),0]));pg=setInterval(()=>{if(ws&&ws.readyState==1)ws.send(new Uint8Array([0xC0,0]))},30000);ui()}
   if(ty==3){const tl=p[0]*256+p[1];try{gs(JSON.parse(new TextDecoder().decode(p.slice(2+tl))))}catch(x){}}}};
 ws.onclose=()=>{ST=0;clearInterval(pg);if(S.on){bi=1-bi;rt=setTimeout(mq,3000)}ui()};
 ws.onerror=()=>{try{ws.close()}catch(x){}}}
function ui(){if(S.tab!='s'||GD||(document.activeElement&&document.activeElement.tagName=='INPUT'))return;
 const l=qLive(),k=ST+'|'+S.on+'|'+(l?JSON.stringify([l.q,l.L,l.cl,l.O]):0);if(k==lk)return;lk=k;R()}
const card=()=>{const lv=qLive(),a=I()==0;
 const st=lv?(a?'🟢 متصل: قراءات حقيقية من الجهاز':'🟢 Live data from the device'):ST?(a?'🟡 متصل بالسيرفر، مستني الجهاز':'🟡 Connected, waiting for the device'):S.on?(a?'🔴 بيحاول يتصل...':'🔴 Connecting...'):(a?'⚪ مش متصل: بتشوف محاكاة':'⚪ Not connected: showing the simulation');
 return`<div class="c"><h2>📡 ${a?'الجهاز الحقيقي (ESP32)':'Real device (ESP32)'}</h2><p class="m" style="margin:0">${st}${lv?` · ${a?'إجمالي':'Total'} ${Math.round(lv.L*10)/10} ${t('L')}`:''}</p>
 <label>${a?'كود الجهاز (نفسه في كود اللوحة، خليه سري)':'Device code (same as in the board code, keep it secret)'}</label>
 <div class="r"><input id="dc" value="${S.dev}" dir="ltr" style="text-align:left"><button class="go" data-a="dev">${a?'اتصل':'Connect'}</button>${S.on?`<button class="a" data-a="off">${a?'افصل':'Off'}</button>`:''}</div></div>`};
let src=V.s.toString().replace(/^s\s*\(\)/,'function()');
const rp=(a,b)=>{if(!src.includes(a))console.warn('qatra-live: patch miss:',a);src=src.replace(a,b)};
rp("const c=S.zc,cl=S.zv,O=[","const lv=qLive(),c=S.zc,cl=lv?lv.cl:S.zv,O=lv?lv.O:[");
rp("else if(!O.m)d=","else if(!O.m&&!O.w)d=");
rp("else if(O.w)d=","else if(lv&&!O.w&&!lv.q&&O.k+O.b+O.l>0)d={c:'ok',h:(I()?'✔ Normal use':'✔ استخدام عادي'),rows:[[z('e'),(I()?'Branch flow while the family is awake and no wetness.':'تدفق في فرع والأسرة صاحية ومفيش بلل.')]]};else if(O.w)d=");
rp("const k=['k','b','l'].find(x=>O[x]>0);","const k=(!lv||lv.q)?['k','b','l'].find(x=>O[x]>0):0;");
const base=(0,eval)('('+src+')');
V.s=function(){return card()+base()};
A.dev=()=>{const v=$('#dc').value.trim().replace(/[^\w-]/g,'');if(v.length<4)return;S.dev=v;S.on=1;sv();LV=null;bi=0;mq();R()};
A.off=()=>{S.on=0;sv();drop();LV=null;R()};
const oz=A.zv;A.zv=()=>{const l=qLive();l?pub(l.cl?'open':'close'):oz()};
if(S.on)mq();setInterval(ui,2000);
})();
