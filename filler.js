// การ์ดภาพเติมช่องว่างท้ายแถว : แสดงเฉพาะแถวสุดท้ายที่การ์ดไม่เต็ม ขยายเท่าช่องที่เหลือ เต็มแถวเมื่อไหร่ก็หายไปเอง
// ภาพวาดเองทั้งหมด viewBox 720x320 จุดเด่นอยู่กลาง ช่องแคบจะตัดข้าง ช่องกว้างเห็นครบ
(()=>{
'use strict';
const S=(d,b)=>`<svg viewBox="0 0 720 320" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>${d}</defs>${b}</svg>`;
const lg=(i,a,b,x2=0,y2=1)=>`<linearGradient id="${i}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const cloud=(x,y,s,o=.9)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"><circle cx="0" cy="0" r="16"/><circle cx="20" cy="-9" r="20"/><circle cx="44" cy="-2" r="16"/><rect x="-16" y="-2" width="76" height="18" rx="9"/></g>`;
const ring=(x,y,r,w,p,c,t)=>{const L=2*Math.PI*r;return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${t}" stroke-width="${w}"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${L*p} ${L}" transform="rotate(-90 ${x} ${y})"/>`;};
const tree=(x,y,s,c1,c2)=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="-26" width="6" height="28" rx="3" fill="#7a5a36"/><ellipse cx="0" cy="-46" rx="21" ry="28" fill="${c1}"/><path d="M0-74a21 28 0 0 1 0 56a30 40 0 0 0 0-56" fill="${c2}" opacity=".55"/></g>`;
// ---------- 1 หน้าร้าน
function shop(){
 let aw='';const n=8,w=272/n;for(let i=0;i<n;i++){const x=224+i*w;aw+=`<path d="M${x} 126h${w}v26a${w/2} ${w/2} 0 0 1-${w} 0z" fill="${i%2?'#fff':'#8fd400'}"/>`;}
 return S(lg('sA','#f3fae3','#cfeaa3')+lg('sB','#dff3f0','#b9e2d4')+lg('sC','#2a4a1c','#1c3012')+lg('sP','#a6e022','#5aa800'),
 `<rect width="720" height="320" fill="url(#sA)"/><circle cx="545" cy="78" r="58" fill="#fff" opacity=".45"/><circle cx="545" cy="78" r="36" fill="#ffd56a"/>
 ${cloud(96,72,1.1)}${cloud(610,58,.8)}${cloud(196,44,.6,.7)}
 <path d="M0 236Q90 170 190 214T400 196T600 206T720 180V320H0z" fill="#b4dc78"/><path d="M0 256Q130 214 270 240T540 232T720 236V320H0z" fill="#93c94e"/><rect y="268" width="720" height="52" fill="#e9e2cf"/><rect y="268" width="720" height="5" fill="#d5ccb3"/>
 ${tree(70,270,1.15,'#6cae2c','#4a8a16')}${tree(118,270,.8,'#85c43f','#5c9d22')}${tree(646,270,1.2,'#6cae2c','#4a8a16')}${tree(600,270,.78,'#85c43f','#5c9d22')}
 <ellipse cx="360" cy="272" rx="160" ry="7" fill="#1c3012" opacity=".13"/>
 <rect x="236" y="104" width="248" height="166" rx="6" fill="#fbfdf6"/><rect x="224" y="76" width="272" height="52" rx="12" fill="url(#sC)"/>
 ${ring(262,102,11,6,.72,'#a6e022','#47663a')}<rect x="286" y="92" width="92" height="8" rx="4" fill="#fff"/><rect x="286" y="106" width="58" height="6" rx="3" fill="#a6e022"/>
 <rect x="252" y="146" width="140" height="106" rx="6" fill="url(#sB)" stroke="#1c3012" stroke-width="4"/><path d="M262 250l54-102h24l-54 102zM352 250l40-76v30l-24 46z" fill="#fff" opacity=".35"/>
 <rect x="256" y="226" width="132" height="24" fill="#c99a5b"/><rect x="256" y="226" width="132" height="5" fill="#e0b478"/>
 <g><rect x="270" y="180" width="25" height="46" rx="5" fill="#1c3012"/><rect x="273" y="184" width="19" height="38" rx="2.5" fill="url(#sP)"/><path d="M276 214v-7M281 214v-13M286 214v-20" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>
 <g><rect x="304" y="186" width="42" height="40" rx="5" fill="#1c3012"/><rect x="308" y="190" width="34" height="32" rx="2.5" fill="#fff"/>${ring(325,206,9,5,.65,'#f2a516','#e6eddc')}</g>
 <g><rect x="360" y="190" width="12" height="36" rx="5" fill="#5c9d22"/><rect x="355" y="198" width="22" height="22" rx="7" fill="#1c3012"/>${ring(366,209,6,3,.7,'#a6e022','#47663a')}</g>
 <rect x="408" y="160" width="60" height="110" rx="5" fill="#1c3012"/><rect x="414" y="166" width="48" height="104" rx="3" fill="url(#sB)"/><path d="M420 262l30-92h10l-30 92z" fill="#fff" opacity=".4"/><rect x="452" y="212" width="4" height="20" rx="2" fill="#1c3012"/>
 <rect x="224" y="122" width="272" height="6" fill="#16260e"/>${aw}
 <g transform="translate(206 270)"><path d="M-13-24h26l-4 24h-18z" fill="#f2a516"/><path d="M0-24q-22-10-16-32q16 6 16 32q0-30 16-34q6 24-16 34" fill="#5c9d22"/><path d="M0-24q-3-26 2-42q9 20-2 42" fill="#85c43f"/></g>
 <g transform="translate(514 270)"><path d="M-13-24h26l-4 24h-18z" fill="#f2a516"/><path d="M0-24q-22-10-16-32q16 6 16 32q0-30 16-34q6 24-16 34" fill="#5c9d22"/><path d="M0-24q-3-26 2-42q9 20-2 42" fill="#85c43f"/></g>
 <g transform="translate(148 292)"><path d="M-15-34h30l4 38h-38z" fill="#8fd400"/><path d="M15-34l4 38h-10l-3-38z" fill="#5aa800" opacity=".6"/><path d="M-8-28v-8a8 8 0 0 1 16 0v8" fill="none" stroke="#1c3012" stroke-width="3" stroke-linecap="round"/></g>
 <g transform="translate(562 296)"><path d="M-12-28h24l3 31h-30z" fill="#fff"/><path d="M-6-23v-7a6 6 0 0 1 12 0v7" fill="none" stroke="#1c3012" stroke-width="2.6" stroke-linecap="round"/>${ring(0,-9,5.5,3,.7,'#8fd400','#e6eddc')}</g>`);
}
// ---------- 2 อุปกรณ์ลอยบนพื้นเขียวเข้ม
function dev(){
 let dots='';[[60,60,3],[128,250,4],[214,36,2.5],[652,70,4],[600,262,3],[520,30,3],[38,190,2.5],[690,190,3],[250,286,3],[470,292,2.5]].forEach(([x,y,r],i)=>dots+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${i%3?'#a6e022':'#f2a516'}" opacity=".75"/>`);
 return S(lg('dA','#1c3012','#35601f',1,1)+lg('dL','#b6ec3a','#5fae00')+lg('dW','#ffffff','#e7f1d8')+lg('dO','#ffc65a','#ee8f00')+`<filter id="dS" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="9" stdDeviation="9" flood-color="#0b1606" flood-opacity=".45"/></filter>`,
 `<rect width="720" height="320" fill="url(#dA)"/><g fill="none" stroke="#a6e022"><circle cx="360" cy="164" r="128" stroke-opacity=".13" stroke-width="26"/><circle cx="360" cy="164" r="205" stroke-opacity=".07" stroke-width="30"/><circle cx="360" cy="164" r="292" stroke-opacity=".045" stroke-width="34"/></g>
 <path d="M360 36a128 128 0 0 1 121 86" fill="none" stroke="#a6e022" stroke-width="26" stroke-linecap="round" opacity=".55"/>${dots}
 <g filter="url(#dS)">
 <g transform="translate(168 168) rotate(-10)"><rect x="-68" y="-50" width="136" height="100" rx="13" fill="#0f1c08"/><rect x="-60" y="-42" width="120" height="84" rx="7" fill="url(#dW)"/><rect x="-50" y="-32" width="46" height="7" rx="3.5" fill="#1c3012"/><path d="M-50 26L-28 6L-8 14L16-14L48-26" fill="none" stroke="#5fae00" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M-50 26L-28 6L-8 14L16-14L48-26V32H-50z" fill="#8fd400" opacity=".25"/><circle cx="48" cy="-26" r="6" fill="#f2a516"/></g>
 <g transform="translate(560 158) rotate(10)"><path d="M-19-74h38l5 40h-48zM-19 74h38l5-40h-48z" fill="#8fd400"/><path d="M8-74h11l5 40H8zM8 74h11l5-40H8z" fill="#5fae00" opacity=".6"/><rect x="-36" y="-40" width="72" height="80" rx="22" fill="#0f1c08"/><rect x="36" y="-12" width="6" height="20" rx="3" fill="#0f1c08"/>${ring(0,0,21,9,.74,'#a6e022','#35521f')}<circle r="5" fill="#f2a516"/></g>
 <g transform="translate(360 162)"><rect x="-58" y="-112" width="116" height="224" rx="23" fill="#0f1c08"/><rect x="-50" y="-104" width="100" height="208" rx="16" fill="url(#dW)"/><rect x="-15" y="-97" width="30" height="7" rx="3.5" fill="#0f1c08"/>${ring(0,-42,27,11,.72,'#5fae00','#dbe7c8')}
  <g fill="url(#dL)"><rect x="-36" y="34" width="11" height="22" rx="4"/><rect x="-19" y="22" width="11" height="34" rx="4"/><rect x="-2" y="29" width="11" height="27" rx="4"/><rect x="15" y="10" width="11" height="46" rx="4"/></g><rect x="32" y="0" width="8" height="56" rx="4" fill="#f2a516"/><rect x="-36" y="68" width="76" height="8" rx="4" fill="#d5e3c0"/><rect x="-36" y="83" width="48" height="8" rx="4" fill="#d5e3c0"/></g>
 <g transform="translate(262 82)"><path d="M0-27L24-18V4C24 20 12 28 0 33C-12 28-24 20-24 4V-18z" fill="url(#dL)"/><path d="M-10 2l7 8l14-16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>
 <g transform="translate(456 238)"><circle r="27" fill="url(#dO)"/><path d="M-12-5a13 13 0 0 1 22-5M12 5a13 13 0 0 1-22 5" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M13-17v10h-10zM-13 17V7h10z" fill="#fff"/></g>
 <g transform="translate(280 254) rotate(-7)"><rect x="-32" y="-20" width="64" height="40" rx="8" fill="#fff"/><rect x="-32" y="-11" width="64" height="9" fill="#1c3012"/><rect x="-24" y="6" width="22" height="6" rx="3" fill="#8fd400"/><circle cx="20" cy="9" r="5" fill="#f2a516"/></g>
 <g transform="translate(652 252) rotate(8)"><rect x="-26" y="-18" width="52" height="38" rx="15" fill="#fff"/><path d="M-26-1h52" stroke="#cfdcbc" stroke-width="2.5"/><circle cy="8" r="2.6" fill="#5fae00"/></g>
 <g transform="translate(66 262) rotate(12)"><path d="M-20-16h40l3 36h-46z" fill="url(#dL)"/><path d="M-9-10v-7a9 9 0 0 1 18 0v7" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></g></g>`);
}
// ---------- 3 เนินเขากราฟเติบโต
function hill(){
 const bar=(x,h,c,t)=>`<g><rect x="${x}" y="${252-h}" width="30" height="${h+30}" rx="7" fill="${c}"/><rect x="${x+18}" y="${252-h}" width="12" height="${h+30}" rx="6" fill="#1c3012" opacity=".1"/>${[...Array(Math.floor((h-14)/18))].map((_,i)=>`<rect x="${x+7}" y="${262-h+i*18}" width="6" height="8" rx="2" fill="#fff" opacity=".65"/><rect x="${x+17}" y="${262-h+i*18}" width="6" height="8" rx="2" fill="#fff" opacity=".4"/>`).join('')}${t||''}</g>`;
 return S(lg('hA','#e2f4f1','#f7fbe6')+lg('hB','#a9d96a','#79b937')+lg('hC','#5b9f22','#356f10')+lg('hF','#ffc65a','#ee8f00'),
 `<rect width="720" height="320" fill="url(#hA)"/><g>${ring(360,112,58,17,.74,'#ffc241','#fdeec2')}<circle cx="360" cy="112" r="37" fill="#ffdf8c"/></g>${cloud(120,66,1)}${cloud(560,92,1.05)}${cloud(250,46,.6,.8)}
 <path d="M0 226Q120 150 250 204T470 172T720 130V320H0z" fill="#cfe9a0"/><path d="M0 250Q160 196 330 226T720 178V320H0z" fill="#b4dc78"/>
 ${bar(236,34,'#b9dd86')}${bar(276,56,'#9ccf57')}${bar(316,80,'#83c22d')}${bar(356,102,'#6bb010')}${bar(396,128,'#4c9200')}
 <path d="M222 214L291 184L331 160L371 138L408 108" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/><path d="M222 214L291 184L331 160L371 138L408 108" fill="none" stroke="#f2a516" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 8"/>
 <g transform="translate(411 124)"><rect x="-2" y="-62" width="4" height="62" rx="2" fill="#1c3012"/><path d="M2-60q17-9 32 0t0 25q-16 6-32 0z" fill="url(#hF)"/></g>
 <path d="M0 268Q150 236 340 258T720 226V320H0z" fill="url(#hB)"/><path d="M0 292Q220 262 430 284T720 262V320H0z" fill="url(#hC)"/>
 ${tree(56,266,.85,'#6cae2c','#4a8a16')}${tree(100,264,.6,'#85c43f','#5c9d22')}${tree(180,262,.7,'#6cae2c','#4a8a16')}${tree(500,256,.75,'#6cae2c','#4a8a16')}${tree(650,240,.95,'#6cae2c','#4a8a16')}${tree(606,246,.6,'#85c43f','#5c9d22')}
 <g transform="translate(590 74)"><path d="M0-42c25 0 38 18 38 36c0 20-20 32-28 46h-20c-8-14-28-26-28-46c0-18 13-36 38-36z" fill="#8fd400"/><path d="M0-42c10 0 15 18 15 36c0 20-6 32-8 46h-14c-2-14-8-26-8-46c0-18 5-36 15-36z" fill="#fff"/><path d="M-9 40l2 14M9 40l-2 14" stroke="#1c3012" stroke-width="1.6"/><rect x="-9" y="53" width="18" height="13" rx="4" fill="#a8703a"/></g>
 <g fill="none" stroke="#4c6040" stroke-width="2.4" stroke-linecap="round"><path d="M176 112q7-7 12 0q6-7 12 0M210 130q5-5 9 0q5-5 9 0M476 66q6-6 11 0q5-6 11 0"/></g>`);
}
// ---------- 4 เมืองกลางคืน
function night(){
 let st='';for(let i=0;i<46;i++){const x=(i*157+40)%720,y=(i*83+11)%150;st+=`<circle cx="${x}" cy="${y}" r="${i%5?1.3:2.3}" fill="#fff" opacity="${.35+(i%4)*.18}"/>`;}
 const bd=(x,w,h,c)=>{let o=`<rect x="${x}" y="${262-h}" width="${w}" height="${h}" rx="5" fill="${c}"/>`;for(let a=x+9,i=0;a<x+w-10;a+=15,i++)for(let b=262-h+12,j=0;b<248;b+=18,j++)o+=`<rect x="${a}" y="${b}" width="7" height="9" rx="1.5" fill="${(i*3+j*5+w)%4?'#ffd56a':'#5d8a45'}" opacity="${(i+j)%3?.9:.45}"/>`;return o;};
 return S(lg('nA','#0e2418','#2f6a35')+lg('nB','#fff3c4','#ffd56a')+lg('nC','#2b5a26','#17330f'),
 `<rect width="720" height="320" fill="url(#nA)"/>${st}<circle cx="470" cy="70" r="52" fill="#fff3c4" opacity=".1"/><path d="M474 38A33 33 0 1 0 502 82A29 29 0 0 1 474 38z" fill="#fff0bd"/>
 <g opacity=".55">${bd(20,56,96,'#1f4a2a')}${bd(150,50,132,'#1f4a2a')}${bd(560,58,124,'#1f4a2a')}${bd(664,50,86,'#1f4a2a')}</g>${bd(78,64,140,'#17361f')}${bd(616,56,150,'#17361f')}${bd(204,46,98,'#17361f')}${bd(478,52,110,'#17361f')}
 <rect y="258" width="720" height="62" fill="#12240c"/><rect y="258" width="720" height="4" fill="#35601f"/><ellipse cx="360" cy="288" rx="170" ry="17" fill="#ffd56a" opacity=".2"/>
 <rect x="262" y="130" width="196" height="130" rx="6" fill="#f6fbe9"/><rect x="250" y="104" width="220" height="46" rx="11" fill="url(#nC)" stroke="#a6e022" stroke-width="2.5"/>${ring(280,124,10,5,.72,'#a6e022','#47663a')}<rect x="300" y="115" width="86" height="7" rx="3.5" fill="#fff"/><rect x="300" y="128" width="54" height="5" rx="2.5" fill="#a6e022"/>
 <path d="M250 148h220l-12 24H262z" fill="#8fd400"/><path d="M250 148h220l-3 6H253z" fill="#5fae00"/>
 <rect x="276" y="182" width="104" height="62" rx="5" fill="url(#nB)" stroke="#1c3012" stroke-width="4"/><rect x="394" y="182" width="48" height="78" rx="4" fill="url(#nB)" stroke="#1c3012" stroke-width="4"/>
 <rect x="290" y="202" width="19" height="34" rx="4" fill="#1c3012"/><rect x="293" y="206" width="13" height="26" rx="2" fill="#8fd400"/><rect x="318" y="208" width="30" height="28" rx="4" fill="#1c3012"/><rect x="321" y="211" width="24" height="22" rx="2" fill="#fff"/>${ring(333,222,6,3.6,.7,'#5fae00','#dbe7c8')}<rect x="357" y="212" width="16" height="17" rx="5" fill="#1c3012"/><circle cx="365" cy="220" r="4" fill="none" stroke="#a6e022" stroke-width="2.2"/><rect x="432" y="218" width="4" height="14" rx="2" fill="#1c3012"/>
 ${[214,506].map((x)=>`<g><path d="M${x} 152L${x-26} 276h52z" fill="#ffe08a" opacity=".17"/><rect x="${x-2}" y="150" width="4" height="124" rx="2" fill="#0b1606"/><path d="M${x-12} 152a12 12 0 0 1 24 0z" fill="#0b1606"/><circle cx="${x}" cy="154" r="5" fill="#ffe9a8"/></g>`).join('')}`);
}
// ---------- 5 ทะเลใต้
function sea(){
 const palm=(x,y,s,f=1)=>`<g transform="translate(${x} ${y}) scale(${s*f} ${s})"><path d="M-4 0Q2-50 18-92l8 3Q12-48 8 0z" fill="#a8703a"/><path d="M-1-20l9 1M4-42l9 2M11-64l9 3" stroke="#865425" stroke-width="2.5"/>${[[-62,-6],[-46,-36],[-6,-48],[38,-38],[58,-4],[40,24],[-34,26]].map(([a,b],i)=>`<path d="M22-92Q${22+a*.5-b*.22} ${-92+b*.95-10} ${22+a} ${-92+b+16}Q${22+a*.5} ${-92+b*.5+12} 22-92" fill="${i%2?'#5c9d22':'#7cc234'}"/>`).join('')}<circle cx="18" cy="-88" r="5" fill="#865425"/><circle cx="27" cy="-86" r="5" fill="#6b421b"/></g>`;
 const isl=(x,y,w,h,c1,c2)=>`<g transform="translate(${x} ${y})"><path d="M0 0Q${w*.04} ${-h*.55} ${w*.2} ${-h*.72}Q${w*.32} ${-h*1.06} ${w*.52} ${-h}Q${w*.74} ${-h*.94} ${w*.82} ${-h*.5}Q${w*.98} ${-h*.36} ${w} 0z" fill="${c1}"/><path d="M${w*.2} ${-h*.72}Q${w*.32} ${-h*1.06} ${w*.52} ${-h}Q${w*.74} ${-h*.94} ${w*.8} ${-h*.62}Q${w*.62} ${-h*.7} ${w*.5} ${-h*.55}Q${w*.36} ${-h*.72} ${w*.2} ${-h*.72}" fill="${c2}"/><path d="M${w*.3} ${-h*.5}v${h*.3}M${w*.66} ${-h*.5}v${h*.26}" stroke="#fff" stroke-width="3" opacity=".3" stroke-linecap="round"/></g>`;
 return S(lg('eA','#cdeff0','#fff6d9')+lg('eB','#3fb9b0','#9fe3d0')+lg('eC','#ffe9b8','#f5d38a')+lg('eD','#a6e022','#5fae00'),
 `<rect width="720" height="320" fill="url(#eA)"/><circle cx="360" cy="92" r="62" fill="#fff" opacity=".4"/><circle cx="360" cy="92" r="40" fill="#ffcf5a"/>${cloud(150,54,1)}${cloud(530,48,.85)}
 ${isl(196,178,86,84,'#8aa86a','#7cc234')}${isl(430,178,120,122,'#7d9c5e','#5fae00')}${isl(520,178,64,58,'#9ab87a','#8fd400')}${isl(150,178,58,44,'#a5c287','#a0d85a')}
 <rect y="176" width="720" height="110" fill="url(#eB)"/><g stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".6"><path d="M330 192h60M344 204h32M80 208h44M600 200h52M210 224h34M500 228h46M420 206h26"/></g>
 <g transform="translate(352 238)"><path d="M-74-16Q-64 14-30 14H34Q62 12 82-32Q60-10 34-10H-40Q-62-10-74-16z" fill="#a8703a"/><path d="M-70-10Q-40-2 34-4Q62-6 80-28L77-20Q58 4 34 4H-34Q-62 2-70-10z" fill="#8fd400"/><path d="M-36-10v-26M14-10v-26" stroke="#6b421b" stroke-width="3.4"/><path d="M-46-34Q-10-52 26-34z" fill="url(#eD)"/><path d="M76-28q9 2 7 13M79-30q10 3 9 15" stroke="#f2a516" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M-86 24h40M-20 26h70M62 22h26" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".75"/></g>
 <path d="M0 276Q170 250 360 270T720 262V320H0z" fill="#fff" opacity=".65"/><path d="M0 284Q170 258 360 278T720 270V320H0z" fill="url(#eC)"/>${palm(64,292,1.45)}${palm(664,288,1.5,-1)}${palm(116,296,.9)}
 <g transform="translate(276 291) rotate(-14)"><rect x="-11" y="-20" width="22" height="38" rx="5" fill="#1c3012"/><rect x="-8" y="-16" width="16" height="30" rx="2.5" fill="url(#eD)"/></g><g transform="translate(470 300)"><path d="M-30-6a30 26 0 0 1 60 0z" fill="#fff"/><path d="M-30-6a30 26 0 0 1 14-22q-3 10-2 22zM-6-6q-2-18 6-26q8 8 6 26zM18-6q1-12-2-22a30 26 0 0 1 14 22z" fill="#8fd400"/><path d="M0-6v20" stroke="#6b421b" stroke-width="3"/></g>`);
}
// ---------- 6 ทีมงานหน้าร้าน
function team(){
 const man=(x,y,s,skin,hair,shirt,o='',bk='')=>`<g transform="translate(${x} ${y}) scale(${s})">${bk}<path d="M-34 96v-40q0-30 34-30t34 30v40z" fill="${shirt}"/><path d="M-11 27l11 15l11-15z" fill="#fff"/><rect x="-8" y="12" width="16" height="20" rx="7" fill="${skin}"/><path d="M-8 22q8 7 16 0v4q-8 7-16 0z" fill="#000" opacity=".1"/><rect x="-20" y="-24" width="40" height="42" rx="19" fill="${skin}"/>${hair}<circle cx="-7" cy="0" r="2.3" fill="#1c3012"/><circle cx="7" cy="0" r="2.3" fill="#1c3012"/><path d="M-6 8q6 6 12 0" fill="none" stroke="#1c3012" stroke-width="2.2" stroke-linecap="round"/><circle cx="-12" cy="6" r="3.4" fill="#f08a6a" opacity=".35"/><circle cx="12" cy="6" r="3.4" fill="#f08a6a" opacity=".35"/>${o}</g>`;
 const h1='<path d="M-21-4q-3-28 21-28t21 28q-5-12-14-14q-16 6-28 14z" fill="#2b1d12"/>',h2='<path d="M-20-6q4-16 20-16t20 16q-10-8-20-8t-20 8" fill="#4a2d18"/>',h3='<path d="M-21-2q-4-30 21-30t21 30q-3-10-8-14H-13q-5 4-8 14z" fill="#1c1410"/><circle cx="0" cy="-35" r="10" fill="#1c1410"/>';
 const badge='<rect x="12" y="50" width="15" height="9" rx="2.5" fill="#fff"/>';
 return S(lg('tA','#f1f9df','#cfe9a0')+lg('tB','#7ac51c','#4c9200')+lg('tC','#fbfdf6','#e2edd2'),
 `<rect width="720" height="320" fill="url(#tA)"/><g fill="#fff" opacity=".6"><rect x="40" y="44" width="170" height="10" rx="5"/><rect x="40" y="116" width="170" height="10" rx="5"/><rect x="510" y="44" width="170" height="10" rx="5"/><rect x="510" y="116" width="170" height="10" rx="5"/></g>
 ${[[58,18,'#8fd400'],[92,18,'#1c3012'],[126,18,'#f2a516'],[166,18,'#5fae00'],[530,18,'#5fae00'],[566,18,'#1c3012'],[602,18,'#8fd400'],[640,18,'#f2a516']].map(([x,y,c])=>`<rect x="${x}" y="${y-6}" width="17" height="32" rx="4" fill="${c}"/><rect x="${x+3}" y="${y-2}" width="11" height="24" rx="2" fill="#fff" opacity=".55"/>`).join('')}
 ${[[60,84,'#1c3012'],[116,84,'#8fd400'],[168,84,'#1c3012'],[528,84,'#8fd400'],[584,84,'#1c3012'],[640,84,'#f2a516']].map(([x,y,c],i)=>i%2?`<path d="M${x} ${y+8}h26l3 24h-32z" fill="${c}"/><path d="M${x+7} ${y+12}v-7a6 6 0 0 1 12 0v7" fill="none" stroke="#4c6040" stroke-width="2.4"/>`:`<rect x="${x-3}" y="${y+4}" width="36" height="28" rx="4" fill="${c}"/><rect x="${x}" y="${y+7}" width="30" height="22" rx="2" fill="#fff" opacity=".7"/>`).join('')}
 <circle cx="360" cy="128" r="112" fill="#fff" opacity=".5"/><path d="M360 24a104 104 0 1 1-99 72" fill="none" stroke="#8fd400" stroke-width="13" stroke-linecap="round"/>
 ${man(266,158,1.06,'#f0c39a',h2,'url(#tB)',badge,'<path d="M-27 30q-5-22-3-38q3-30 30-30t30 30q2 16-3 38q-27 10-54 0z" fill="#4a2d18"/>')}${man(454,158,1.06,'#d99f70',h1,'url(#tB)',badge)}${man(360,136,1.22,'#f5cda6',h3,'#1c3012',badge+'<path d="M34 62q20-16 18-44" fill="none" stroke="#1c3012" stroke-width="15" stroke-linecap="round"/><circle cx="52" cy="10" r="9" fill="#f5cda6"/><path d="M52 4v-13" stroke="#f5cda6" stroke-width="7" stroke-linecap="round"/>')}
 <rect x="120" y="244" width="480" height="76" rx="12" fill="url(#tC)"/><rect x="104" y="232" width="512" height="20" rx="10" fill="#1c3012"/>${ring(360,286,17,8,.72,'#8fd400','#dbe7c8')}<rect x="172" y="280" width="96" height="9" rx="4.5" fill="#b4dc78"/><rect x="452" y="280" width="96" height="9" rx="4.5" fill="#b4dc78"/>
 <g transform="translate(208 214) rotate(-6)"><rect x="-16" y="-34" width="32" height="54" rx="6" fill="#0f1c08"/><rect x="-12" y="-29" width="24" height="44" rx="3" fill="#a6e022"/></g><g transform="translate(522 212)"><rect x="-32" y="-24" width="64" height="44" rx="6" fill="#0f1c08"/><rect x="-27" y="-19" width="54" height="34" rx="3" fill="#fff"/><path d="M-18 8l12-12l9 6l15-16" stroke="#5fae00" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`);
}
// ---------- 7 ถ้วยรางวัล
const conf=(n,h,c)=>{let o='';for(let i=0;i<n;i++){const x=(i*131+27)%710,y=(i*71+13)%h;o+=i%3?`<rect x="${x}" y="${y}" width="11" height="5.5" rx="2" fill="${c[i%c.length]}" transform="rotate(${(i*47)%180} ${x+5} ${y+3})"/>`:`<circle cx="${x}" cy="${y}" r="3.4" fill="${c[i%c.length]}"/>`;}return o;};
function trophy(){
 const star=(x,y,r,c)=>{let p='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;p+=(i?'L':'M')+(x+Math.cos(a)*q).toFixed(1)+' '+(y+Math.sin(a)*q).toFixed(1);}return `<path d="${p}z" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`;};
 let ray='';for(let i=0;i<16;i+=2){const a=i*Math.PI/8,b=(i+1)*Math.PI/8;ray+=`<path d="M360 140L${360+Math.cos(a)*520} ${140+Math.sin(a)*520}L${360+Math.cos(b)*520} ${140+Math.sin(b)*520}z"/>`;}
 return S(lg('pA','#c9ec7f','#8fd400')+lg('pB','#ffe08a','#f2a516')+lg('pC','#2f5220','#1c3012')+lg('pD','#ffffff','#e2edd2'),
 `<rect width="720" height="320" fill="url(#pA)"/><g fill="#fff" opacity=".2">${ray}</g>${conf(52,236,['#fff','#1c3012','#f2a516','#5fae00'])}<circle cx="360" cy="138" r="104" fill="#fff" opacity=".35"/>
 <rect x="188" y="238" width="112" height="82" fill="url(#pD)"/><rect x="420" y="254" width="112" height="66" fill="url(#pD)"/><rect x="298" y="212" width="124" height="108" rx="6" fill="url(#pC)"/><rect x="184" y="232" width="118" height="12" rx="6" fill="#fff"/><rect x="418" y="248" width="118" height="12" rx="6" fill="#fff"/><rect x="292" y="206" width="136" height="13" rx="6.5" fill="#46732f"/>
 <g font-family="Prompt,Tahoma,sans-serif" font-weight="700" text-anchor="middle"><text x="360" y="278" font-size="44" fill="#a6e022">1</text><text x="243" y="290" font-size="32" fill="#5fae00">2</text><text x="477" y="299" font-size="28" fill="#5fae00">3</text></g>
 <path d="M314 72h-26q-8 44 38 56M406 72h26q8 44-38 56" fill="none" stroke="#ee9a08" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M308 52h104q2 92-52 104q-54-12-52-104z" fill="url(#pB)"/><path d="M320 60h15q0 56 16 82q-32-22-31-82z" fill="#fff" opacity=".45"/><rect x="301" y="44" width="118" height="15" rx="7.5" fill="#ffd56a"/><path d="M351 154h18l5 30h-28z" fill="#e08d00"/><rect x="326" y="182" width="68" height="25" rx="6" fill="#1c3012"/><rect x="342" y="191" width="36" height="7" rx="3.5" fill="#a6e022"/>${star(360,98,21,'#fff')}
 <g transform="translate(243 206)"><rect x="-13" y="-27" width="26" height="50" rx="6" fill="#0f1c08"/><rect x="-9" y="-22" width="18" height="40" rx="3" fill="#a6e022"/></g><g transform="translate(477 224)"><rect x="-8" y="-28" width="16" height="50" rx="6" fill="#5fae00"/><rect x="-15" y="-17" width="30" height="30" rx="9" fill="#0f1c08"/>${ring(0,-2,8,4,.7,'#a6e022','#35521f')}</g>${star(130,120,17,'#fff')}${star(598,96,21,'#fff')}${star(84,214,11,'#ffd56a')}${star(644,204,13,'#ffd56a')}`);
}
// ---------- 8 เทศกาลฉลอง
function party(){
 const fw=(x,y,r,c)=>{let o='';for(let i=0;i<14;i++){const a=i*Math.PI/7,q=i%2?.72:1;o+=`<path d="M${x+Math.cos(a)*r*.3} ${y+Math.sin(a)*r*.3}L${x+Math.cos(a)*r*q*.84} ${y+Math.sin(a)*r*q*.84}"/><circle cx="${x+Math.cos(a)*r*q}" cy="${y+Math.sin(a)*r*q}" r="2.2" fill="${c}"/>`;}return `<g stroke="${c}" stroke-width="3" stroke-linecap="round">${o}</g>`;};
 const gift=(x,y,w,h,c,d,r)=>`<g transform="translate(${x} ${y})"><rect x="${-w/2}" y="${-h}" width="${w}" height="${h}" rx="6" fill="${c}"/><rect x="${w*.18}" y="${-h}" width="${w*.32}" height="${h}" rx="6" fill="#000" opacity=".08"/><rect x="${-w/2-6}" y="${-h-15}" width="${w+12}" height="20" rx="6" fill="${d}"/><rect x="${-w*.09}" y="${-h-15}" width="${w*.18}" height="${h+15}" fill="${r}"/><path d="M0 ${-h-15}q-34-2-28-22q14-12 28 22q14-34 28-22q6 20-28 22" fill="none" stroke="${r}" stroke-width="7" stroke-linejoin="round"/></g>`;
 const bal=(x,y,c)=>`<g><path d="M${x} ${y+26}q-9 40 5 84" fill="none" stroke="#dff0c8" stroke-width="1.6" opacity=".6"/><ellipse cx="${x}" cy="${y}" rx="21" ry="26" fill="${c}"/><ellipse cx="${x-7}" cy="${y-9}" rx="5" ry="8" fill="#fff" opacity=".45"/><path d="M${x-4} ${y+30}l4-6l4 6z" fill="${c}"/></g>`;
 return S(lg('fA','#12240c','#3f7a22')+lg('fB','#ffd56a','#f2a516'),
 `<rect width="720" height="320" fill="url(#fA)"/>${conf(40,220,['#a6e022','#ffd56a','#fff'])}${fw(258,76,52,'#ffd56a')}${fw(452,66,56,'#a6e022')}${fw(96,96,46,'#fff')}${fw(628,100,50,'#ffd56a')}${fw(360,46,30,'#fff')}
 <path d="M0 262Q180 238 360 254T720 248V320H0z" fill="#8fd400"/><path d="M0 284Q200 260 420 278T720 272V320H0z" fill="#5fae00"/>
 ${bal(196,142,'#8fd400')}${bal(226,164,'#f2a516')}${bal(520,136,'#fff')}${bal(550,160,'#a6e022')}${bal(150,170,'#fff')}${bal(588,176,'#f2a516')}
 ${gift(290,284,82,62,'#fff','#e2edd2','#5fae00')}${gift(440,286,76,54,'url(#fB)','#ffe08a','#1c3012')}${gift(150,292,62,44,'url(#fB)','#ffe08a','#1c3012')}${gift(590,290,68,50,'#fff','#e2edd2','#f2a516')}
 <g transform="translate(364 214)"><rect x="-38" y="-72" width="76" height="146" rx="16" fill="#0b1606"/><rect x="-32" y="-66" width="64" height="134" rx="11" fill="#f6fbe9"/><rect x="-10" y="-61" width="20" height="5" rx="2.5" fill="#0b1606"/>${ring(0,-22,17,8,.8,'#5fae00','#dbe7c8')}<path d="M-20 42v-14M-7 42v-24M6 42v-18M19 42v-32" stroke="#8fd400" stroke-width="8" stroke-linecap="round"/><path d="M-33-72L0-112L33-72z" fill="#f2a516"/><path d="M-20-88l27 16M-9-101l35 21" stroke="#fff" stroke-width="5" opacity=".7"/><circle cy="-114" r="8" fill="#fff"/></g>`);
}
const ART=[['SHOP','หน้าร้าน',shop],['DEVICE','อุปกรณ์',dev],['CITY','เมืองเติบโต',hill],['NIGHT','หน้าร้านกลางคืน',night],['SEA','ทะเลใต้',sea],['TEAM','ทีมงาน',team],['TROPHY','ถ้วยรางวัล',trophy],['PARTY','เทศกาล',party]];
const url={},src=(k)=>url[k]||(url[k]='data:image/svg+xml,'+encodeURIComponent((ART.find((x)=>x[0]===k)||ART[0])[2]()));
let mode='SHOP',busy=0;
const today=()=>Math.floor((Date.now()+252e5)/864e5);
// AUTO : เปลี่ยนทุกวัน และแต่ละช่องในหน้าเดียวกันไม่ซ้ำกัน
const pick=(i)=>mode==='AUTO'?ART[(today()+i)%ART.length][0]:mode;
function fit(){
 busy=0;let i=0;
 document.querySelectorAll('#m .grid').forEach((g)=>{
  const old=g.querySelector(':scope > .fx'),n=g.querySelectorAll(':scope > .card[data-k]').length,c=n&&g.offsetParent?getComputedStyle(g).gridTemplateColumns.split(' ').filter((x)=>parseFloat(x)>1).length:0,r=c>1?(c-n%c)%c:0;
  if(!r||mode==='NONE'){if(old)old.remove();return;}
  if(document.querySelector('#m .svr')){const k='SV'+(i++),d=old||document.createElement('div');if(d.dataset.fx===k+r)return;d.className='card fx svs';d.dataset.fx=k+r;d.setAttribute('aria-hidden','true');d.style.gridColumn='span '+r;d.innerHTML=window.SaveTeam.any(i+1);if(!old)g.append(d);return;}   // หน้า Save team ใช้ภาพเคลื่อนไหวของตัวเอง
  const k=pick(i++),d=old||document.createElement('div');if(d.dataset.fx===k+r)return;
  d.className='card fx';d.dataset.fx=k+r;d.setAttribute('aria-hidden','true');d.style.gridColumn='span '+r;d.style.backgroundImage=`url("${src(k)}")`;if(!old)g.append(d);
 });
}
const soon=()=>{if(!busy)busy=requestAnimationFrame(fit);};
new MutationObserver(soon).observe(document.body,{childList:true,subtree:true});addEventListener('resize',soon);document.addEventListener('toggle',soon,true);
// หน้า Login : สีฟ้าด้านบนของแต่ละภาพ และสีตัวหนังสือที่อ่านออก
const SKY={SHOP:['#f3fae3'],DEVICE:['#1c3012',1],CITY:['#e2f4f1'],NIGHT:['#0e2418',1],SEA:['#cdeff0'],TEAM:['#f1f9df'],TROPHY:['#c9ec7f'],PARTY:['#12240c',1]};
const look=(k)=>{if(k==='NONE')return null;const q=k==='AUTO'?ART[today()%ART.length][0]:SKY[k]?k:'SHOP';return {src:src(q),bg:SKY[q][0],fg:SKY[q][1]?'#fff':'#1c3012'};};
// ภาพสำหรับรูป Capture : ขนาดใหญ่พอให้คมเมื่อขยาย (ปิดภาพเติมช่องว่างไว้ = ไม่ใส่)
const pic=()=>mode==='NONE'?'':src(pick(0)).replace(encodeURIComponent('<svg viewBox'),encodeURIComponent('<svg width="2880" height="1280" viewBox'));
window.Filler={look,pic,list:ART.map((x)=>[x[0],x[1]]),src,set:(k)=>{mode=k==='AUTO'||k==='NONE'||ART.some((x)=>x[0]===k)?k:'SHOP';soon();}};
})();
