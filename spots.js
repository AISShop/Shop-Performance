// วางภาพเคลื่อนไหวลงทุกหน้า : แตะเฉพาะที่ว่าง ไม่ยุ่งกับตัวเลขหรือปุ่ม
(function(){'use strict';
const M=window.Motion,PR=['TRADEIN','CARE','FINANCE','ACC','SAVE','TABLET','WATCH','QUICKPAY','LINKUP'];
const st=document.createElement('style');st.textContent=M.CSS+`
.mos{position:absolute!important;pointer-events:none;overflow:hidden;margin:0;z-index:1}.mosh{position:relative}
.mos.hd{width:164px;height:82px;top:-6px}.mos.mf{right:18px;top:7px;width:226px;height:113px}.mos.fxm{inset:12px}.card.fx.mof{background-image:none!important}
.mos.lg{right:18px;top:12px;width:140px;height:70px}.mos.und{left:50%;top:calc(100% + 18px);width:min(420px,90%);height:200px;transform:translateX(-50%)}
.mos.ch{background:#f1f9e2;border-radius:14px;padding:2px 4px;z-index:3}.mos.cd{width:92px;height:46px}.mos.hb{right:14px;top:8px;width:72px;height:36px}.mos.dzs{width:116px;height:58px;right:10px;top:18px}.mos.mid{width:92px;height:46px;left:50%;top:50%;transform:translate(-62%,-50%)}
.hsv>.mos{inset:6px}.hsv{position:relative}`+``;document.head.append(st);
const cur=()=>{const b=document.querySelector('nav [aria-current]');return b?b.dataset.go:document.querySelector('.login')?'login':'';};
const prod=()=>{const b=document.querySelector('#m .pcp[aria-pressed=true][data-p]')||document.querySelector('#m [data-p][aria-pressed=true]');if(b&&PR.includes(b.dataset.p))return b.dataset.p;const s=[...document.querySelectorAll('#m select')].find(x=>PR.includes(x.value));return s?s.value:'';};
const mk=(cls,key)=>{const d=document.createElement('div');d.className='mos '+cls;d.dataset.k=key;d.setAttribute('aria-hidden','true');d.innerHTML='<div class="mo"></div>';return d;};
// สุ่มแบบถุง : ครบทุก Product ก่อนจึงวนใหม่
const bags={},rnd=(k,L)=>{if(L.length<2)return L[0];const b=bags[k]||(bags[k]=[]);if(!b.length)b.push(...[...L].sort(()=>Math.random()-.5));return b.pop();};
const paint=(d)=>{const k=d.dataset.k,L=k==='*'?PR:k.split('|'),q=rnd(k,L);if(!M.A[q])return;d.firstChild.innerHTML=M.svg(q,M.next(q));};
const io=new IntersectionObserver((e)=>e.forEach((x)=>x.target.firstChild.classList.toggle('off',!x.isIntersecting)));
// วางซ้อนบน host : absolute เสมอ จึงไม่ดันอะไรบนหน้า
const lay=(h,id,cls,key,css)=>{if(!h)return;let d=h.querySelector(`:scope > .mos[data-sp=${id}]`);if(!d||d.dataset.k!==key){if(d)d.remove();d=mk(cls,key);d.dataset.sp=id;if(getComputedStyle(h).position==='static')h.classList.add('mosh');h.append(d);paint(d);io.observe(d);}if(css)Object.entries(css).forEach(([a,b])=>{if(d.style[a]!==b)d.style[a]=b;});return d;};
const box=(e)=>{const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect();};
// ภาพใต้รายการ : สูงเท่าที่ว่างจริงบนจอ ไม่พอก็ไม่แสดง หน้าจึงไม่ยาวขึ้น
const under=(h,key,dock)=>{const v=Math.min(200,Math.floor(innerHeight-dock-34-h.getBoundingClientRect().bottom-scrollY)),o=h.querySelector(':scope>[data-sp=un]');if(v<70){if(o)o.remove();return;}lay(h,'un','und',key,{height:v+'px'});};
function put(){const pg=cur();if(!pg)return;if(pg==='login'){lay(document.querySelector('.login form'),'lg','lg','*');return;}
 const m=document.querySelector('#m'),a=document.querySelector('.ahd');if(!m)return;const app=a&&a.offsetParent,p=['dash','report','product','target'].includes(pg)&&prod(),key=M.A[pg]?pg:p||'*';
 m.querySelectorAll('.grid>.fx:not(.svs)').forEach((f)=>{f.classList.add('mof');lay(f,'fx','fxm',p||'*');});
 // ทุกการ์ด : ช่องว่างในแถวหัวการ์ด ระหว่างชื่อกับป้ายสถานะ ถ้าแคบกว่า 60px ไม่วาง
 m.querySelectorAll('.card[data-k],.card.total').forEach((c)=>{const h=c.querySelector('.hd');if(!h||!h.offsetParent)return;const n=h.querySelector('.name'),q=h.querySelector('.pill'),H=h.getBoundingClientRect(),l=n?box(n).right-H.left:0,r=q?q.getBoundingClientRect().left-H.left:H.width,w=Math.min(108,r-l-16);const o=h.querySelector(':scope>.mos');if(w<48){if(o)o.remove();return;}const k=PR.includes(c.dataset.k)?c.dataset.k:p;if(!k)return;const dk=c.classList.contains('total');lay(h,'cd','cd'+(dk?' ch':''),k,{width:w+'px',height:w/2+'px',left:Math.round((l+r-w)/2)+'px',top:Math.round((H.height-w/2)/2)+'px'});});
 if(app){
  const v=m.querySelector('.hsv');if(v&&!v.querySelector('.mos')){v.innerHTML='';lay(v,'hs','',"*");}
  if(pg==='home')m.querySelectorAll('.hbx').forEach((c,i)=>{const K=['TRADEIN|CARE|FINANCE|ACC|SAVE','TABLET|WATCH','QUICKPAY|LINKUP'][i];if(K&&c.querySelector('.hbt'))lay(c,'hb','hb',K);});
  if(['branch','product','staff','target','teams','user','sec'].includes(pg))lay(a,'hd','ch',key,{right:'18px',bottom:'-14px',width:'92px',height:'46px'});
  if(pg==='load')lay(document.querySelector('#dz'),'dz','dzs',key);
  if(pg==='report'){const x=[...m.querySelectorAll('button')].find((b)=>/Export Excel/.test(b.textContent));if(x)lay(x.parentElement,'mi','mid',key);}
  if(pg==='person'){const g=[...m.children].filter((x)=>x.offsetHeight>200&&!x.classList.contains('mos')).pop();if(g&&g.nextElementSibling==null&&!m.querySelector('.total'))under(g,key,84);}
 }else{
  if(pg==='home')lay(m.querySelector('.mnu.hf'),'mf','mf','*');else{const h=m.querySelector('header');if(h){const H=h.getBoundingClientRect(),z=h.classList.contains('row')?[...h.children].slice(1).filter((x)=>!x.classList.contains('mos')&&x.offsetWidth):[],L=z.length?Math.min(...z.map((x)=>x.getBoundingClientRect().left)):H.right+14;lay(h,'hd','hd',key,{right:Math.round(H.right-L+14)+'px'});}}
  if(pg==='person'){const w=[...m.querySelectorAll('.card')].find((x)=>/เลือก Area แล้ว/.test(x.textContent));if(w)under(w,key,0);}
 }}
let t=0;const safe=()=>{t=0;try{put();}catch(e){}},soon=()=>{if(!t)t=requestAnimationFrame(safe);};   // ภาพพลาดได้ แต่ห้ามทำให้หน้าเว็บสะดุด
new MutationObserver(soon).observe(document.body,{childList:true,subtree:true});addEventListener('resize',soon);soon();
// สลับภาพทุก 10 วินาที เฉพาะภาพที่อยู่บนจอ
setInterval(()=>{if(document.hidden)return;document.querySelectorAll('.mos>.mo:not(.off)').forEach((o,i)=>setTimeout(()=>{o.classList.add('sw');setTimeout(()=>{if(o.isConnected)paint(o.parentElement);o.classList.remove('sw');},350);},i*120));},10000);
window.Spots={put};
})();
