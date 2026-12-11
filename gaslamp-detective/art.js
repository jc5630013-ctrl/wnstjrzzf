/* ===== 아트: 잉크 실루엣 SVG ===== */
const INK="#241a12",GLOW="#f4d98a";
function lamp(x,y,s=1){return `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="-30" r="17" fill="${GLOW}" opacity=".5"/><rect x="-1.4" y="-22" width="2.8" height="22" fill="${INK}"/><rect x="-4" y="-3" width="8" height="3" fill="${INK}"/><rect x="-5" y="-36" width="10" height="2.5" fill="${INK}"/><path d="M-4.5 -33.5 H4.5 L3.5 -23 H-3.5Z" fill="${GLOW}" stroke="${INK}" stroke-width="1.5"/><path d="M-6 -36 L0 -42 L6 -36Z" fill="${INK}"/><rect x="-5" y="-23" width="10" height="2.5" fill="${INK}"/></g>`}
function wins(x,y,cols,rows,w=5,h=7,gap=4,lit=.7,seed=1){let s="";for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const on=((c*7+r*13+seed)%10)/10<lit;s+=`<rect x="${x+c*(w+gap)}" y="${y+r*(h+gap)}" width="${w}" height="${h}" fill="${on?'#e9cf86':'#4a3d30'}"/>`}return s}
function crowd(y,n,seed=3){let s="";for(let i=0;i<n;i++){const x=8+i*(384/n)+((i*seed)%7),h=10+((i*5+seed)%5);s+=`<circle cx="${x}" cy="${y-h}" r="3.2" fill="${INK}"/><rect x="${x-3.5}" y="${y-h+3}" width="7" height="${h+2}" rx="2" fill="${INK}"/>`;if(i%4==1)s+=`<rect x="${x-5}" y="${y-h-3}" width="10" height="3" fill="${INK}"/>`}return s}
function fog(){return `<ellipse cx="80" cy="128" rx="110" ry="9" fill="#efe8d4" opacity=".35"/><ellipse cx="300" cy="120" rx="130" ry="10" fill="#efe8d4" opacity=".3"/>`}
function figure(x,y,k=1,hat="bowler",cuffs=false){const h=hat==="helmet"?`<path d="M${x-6} ${y-38*k} Q${x} ${y-52*k} ${x+6} ${y-38*k}Z" fill="${INK}"/><rect x="${x-7}" y="${y-39*k}" width="14" height="2.5" fill="${INK}"/>`:hat==="down"?`<rect x="${x-8}" y="${y-37*k}" width="16" height="3" fill="${INK}"/><path d="M${x-5} ${y-37*k} Q${x} ${y-46*k} ${x+5} ${y-37*k}Z" fill="${INK}"/>`:`<path d="M${x-5} ${y-37*k} Q${x} ${y-45*k} ${x+5} ${y-37*k}Z" fill="${INK}"/><rect x="${x-7}" y="${y-37*k}" width="14" height="2.5" fill="${INK}"/>`;
 return `<g fill="${INK}"><circle cx="${x}" cy="${y-33*k}" r="5.5"/><path d="M${x-9} ${y} L${x-7} ${y-28*k} Q${x} ${y-32*k} ${x+7} ${y-28*k} L${x+9} ${y}Z"/>${cuffs?`<rect x="${x-10}" y="${y-14*k}" width="20" height="3" fill="${GLOW}"/>`:""}</g>${h}`}
function scene(kind){
 const sky=`<defs><linearGradient id="sk${kind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f695e"/><stop offset="1" stop-color="#cfc5ab"/></linearGradient></defs><rect width="400" height="140" fill="url(#sk${kind})"/>`;
 let b="";
 const moon=`<circle cx="330" cy="30" r="13" fill="#f2ead2"/>`;
 if(kind==="city"){
  b+=moon+`<rect x="0" y="85" width="400" height="55" fill="#2f251b" opacity=".35"/><g fill="#3d3228">${[[10,70,40],[52,80,30],[300,66,46],[350,76,40],[120,76,30],[260,84,30]].map(a=>`<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${130-a[1]}"/>`).join("")}</g>
  <g fill="${INK}"><rect x="188" y="30" width="24" height="95"/><path d="M186 30 L200 6 L214 30Z"/><rect x="62" y="68" width="62" height="62"/><rect x="278" y="68" width="62" height="62"/><rect x="72" y="52" width="7" height="22"/><rect x="326" y="50" width="7" height="22"/></g>
  <circle cx="200" cy="44" r="7" fill="#e9dfc6"/><path d="M200 44V39M200 44H204" stroke="${INK}" stroke-width="1.3"/>`+wins(68,76,6,4,5,6,5,.6,2)+wins(284,76,6,4,5,6,5,.6,5)+crowd(130,30);
 }else if(kind==="mansion"){
  b+=moon+`<g fill="${INK}"><rect x="70" y="60" width="260" height="70"/><path d="M60 62 L200 22 L340 62Z"/><rect x="170" y="38" width="60" height="30"/><path d="M165 40 L200 14 L235 40Z"/><rect x="100" y="38" width="8" height="24"/><rect x="292" y="38" width="8" height="24"/></g>`+wins(86,70,10,2,8,12,10,.45,4)+`<rect x="190" y="100" width="20" height="30" fill="#e9cf86"/><path d="M0 130 H400" stroke="${INK}" stroke-width="3"/><g fill="${INK}"><path d="M20 130 q10 -40 20 0Z"/><path d="M360 130 q10 -50 20 0Z"/></g>`+lamp(150,130)+lamp(250,130);
 }else if(kind==="shop"){
  b+=moon+`<g fill="${INK}"><rect x="20" y="52" width="130" height="78"/><rect x="250" y="44" width="130" height="86"/><rect x="156" y="62" width="88" height="68"/><path d="M150 62 H250 L244 52 H156Z"/></g><rect x="164" y="74" width="72" height="30" fill="#e9cf86"/><g fill="${INK}"><rect x="170" y="78" width="6" height="22"/><circle cx="192" cy="92" r="6"/><rect x="189" y="80" width="6" height="6"/><rect x="206" y="84" width="8" height="16"/><rect x="218" y="88" width="10" height="12"/></g><rect x="174" y="108" width="52" height="16" fill="#e9cf86"/><path d="M180 116 H220" stroke="${INK}" stroke-width="2"/>`+wins(30,60,5,3,10,9,6,.6,7)+wins(260,54,5,3,10,10,6,.5,9)+lamp(130,130)+lamp(270,130,1)+crowd(130,8,5);
 }else if(kind==="station"){
  b+=`<path d="M0 130 V50 Q200 -20 400 50 V130Z" fill="#3d3228" opacity=".55"/><path d="M0 130 V60 Q200 -10 400 60" fill="none" stroke="${INK}" stroke-width="4"/><g stroke="${INK}" stroke-width="2.5">${[40,100,160,240,300,360].map(x=>`<path d="M${x} 130 V${58-Math.abs(200-x)*0.05}"/>`).join("")}</g><circle cx="200" cy="30" r="14" fill="#e9dfc6" stroke="${INK}" stroke-width="2"/><path d="M200 30V21M200 30H207" stroke="${INK}" stroke-width="1.6"/>
  <g fill="${INK}"><rect x="30" y="88" width="170" height="30"/><rect x="22" y="76" width="20" height="42"/><rect x="26" y="66" width="12" height="12"/><circle cx="52" cy="122" r="6"/><circle cx="82" cy="122" r="6"/><circle cx="112" cy="122" r="6"/><circle cx="188" cy="122" r="6"/><rect x="210" y="94" width="70" height="24"/><rect x="284" y="94" width="70" height="24"/></g>`+wins(216,98,5,1,8,10,5,.8,3)+wins(290,98,5,1,8,10,5,.8,3)+`<rect x="0" y="118" width="400" height="22" fill="${INK}"/>`+lamp(120,118)+lamp(360,118)+crowd(118,5,9);
 }else if(kind==="lamps"){
  b+=moon+`<g fill="#3d3228" opacity=".8">${[[20,70,50],[62,86,34],[96,60,52],[148,78,40],[196,92,30],[230,70,50],[282,84,36],[320,62,46],[366,80,40]].map(a=>`<path d="M${a[0]} 130 V${a[1]} L${a[0]+a[2]/2} ${a[1]-14} L${a[0]+a[2]} ${a[1]} V130Z"/>`).join("")}</g>`+[40,120,200,280,360].map(x=>lamp(x,130,1.1)).join("")+`<rect y="130" width="400" height="10" fill="${INK}"/>`+figure(330,130,1,"bowler");
 }else if(kind==="interior"){
  b+=`<rect width="400" height="140" fill="#4a3f33"/><rect y="118" width="400" height="22" fill="#2c231a"/>
  <rect x="34" y="18" width="64" height="78" fill="#8f897b" stroke="${INK}" stroke-width="4"/><circle cx="76" cy="40" r="9" fill="#f2ead2"/><path d="M66 18V96M34 57H98" stroke="${INK}" stroke-width="3"/>
  <rect x="290" y="14" width="92" height="104" fill="${INK}"/>${[0,1,2].map(r=>`<path d="M296 ${40+r*30}H376" stroke="#6b5a45" stroke-width="2"/>`).join("")}${[0,1,2].map(r=>[0,1,2,3,4,5,6,7].map(c=>`<rect x="${298+c*10}" y="${20+r*30+(c%3)*2}" width="7" height="${18-(c%3)*2}" fill="${['#7a2d1f','#23455c','#58483a','#3f5a35'][(c+r)%4]}"/>`).join("")).join("")}
  <rect x="130" y="88" width="150" height="10" fill="${INK}"/><rect x="138" y="98" width="8" height="22" fill="${INK}"/><rect x="264" y="98" width="8" height="22" fill="${INK}"/>
  <rect x="160" y="54" width="42" height="34" fill="#2c231a" stroke="#6b5a45" stroke-width="2"/><circle cx="181" cy="71" r="8" fill="none" stroke="#c8b98f" stroke-width="2"/><path d="M181 71V65" stroke="#c8b98f" stroke-width="2"/>
  <path d="M215 0V22" stroke="${INK}" stroke-width="2"/><circle cx="215" cy="30" r="22" fill="${GLOW}" opacity=".35"/><path d="M207 22H223L226 34H204Z" fill="${INK}"/><rect x="210" y="34" width="10" height="4" fill="${GLOW}"/>`;
 }else if(kind==="cellar"){
  b+=`<rect width="400" height="140" fill="#3c3228"/><g fill="#2a2018">${[0,1,2,3].map(i=>`<path d="M${i*110-10} 140 V60 Q${i*110+45} 0 ${i*110+100} 60 V140Z"/>`).join("")}</g>
  <g>${[[60,112],[130,116],[260,112],[330,116]].map(a=>`<ellipse cx="${a[0]}" cy="${a[1]}" rx="24" ry="22" fill="#6a5238" stroke="${INK}" stroke-width="3"/><path d="M${a[0]-24} ${a[1]-8}Q${a[0]} ${a[1]-3} ${a[0]+24} ${a[1]-8}M${a[0]-24} ${a[1]+8}Q${a[0]} ${a[1]+13} ${a[0]+24} ${a[1]+8}" stroke="${INK}" stroke-width="2" fill="none"/>`).join("")}</g>
  <g fill="#23455c" stroke="${INK}" stroke-width="1.5">${[190,200,210].map((x,i)=>`<path d="M${x} 128 V${100-i} h6 V128Z"/>`).join("")}</g><circle cx="200" cy="40" r="20" fill="${GLOW}" opacity=".3"/><path d="M200 0V28" stroke="${INK}" stroke-width="2"/><circle cx="200" cy="32" r="4" fill="${GLOW}"/><rect y="128" width="400" height="12" fill="${INK}"/>`;
 }else if(kind==="garden"){
  b+=moon+`<g fill="#2c231a">${[[0,90],[70,80],[330,84],[380,92]].map(a=>`<circle cx="${a[0]+20}" cy="${a[1]}" r="34"/>`).join("")}<rect x="0" y="98" width="400" height="32"/></g>
  <g stroke="${INK}" stroke-width="3">${Array.from({length:14},(_,i)=>`<path d="M${120+i*12} 128V70L${126+i*12} 62L${132+i*12} 70V128"/>`).join("")}<path d="M114 80H290M114 108H290"/></g><path d="M200 128V84" stroke="#4a3f33" stroke-width="2" opacity=".0"/>
  <g fill="#3d3228"><path d="M0 130Q30 90 60 130Z"/><path d="M340 130Q370 90 400 130Z"/></g><g fill="${INK}"><path d="M150 134q6-8 12 0M170 138q6-8 12 0M230 134q6-8 12 0" stroke="${INK}" fill="none"/><ellipse cx="156" cy="133" rx="4" ry="2"/><ellipse cx="176" cy="137" rx="4" ry="2"/></g>`+lamp(100,130)+lamp(310,130)+`<rect y="130" width="400" height="10" fill="${INK}"/>`+fog();
 }else if(kind==="street"){
  b+=moon+`<g fill="${INK}">${[[0,70,70],[75,58,80],[160,76,60],[225,62,76],[306,70,94]].map(a=>`<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${130-a[1]}"/>`).join("")}</g>`+wins(8,80,5,3,7,8,6,.5,3)+wins(84,68,6,3,7,8,5,.5,5)+wins(232,72,6,3,7,8,5,.4,7)+wins(312,80,7,3,7,8,6,.5,2)+lamp(150,130,1.1)+lamp(290,130,1.1)+`<rect y="130" width="400" height="10" fill="${INK}"/>`+fog()+figure(210,130,1.05,"bowler");
 }else if(kind==="solved"){
  b+=`<rect width="400" height="140" fill="url(#sksolved)"/><circle cx="200" cy="120" r="46" fill="#f2ead2" opacity=".7"/><g fill="#3d3228" opacity=".7">${[[10,80],[60,70],[300,72],[350,84]].map(a=>`<rect x="${a[0]}" y="${a[1]}" width="44" height="${130-a[1]}"/>`).join("")}</g>`+lamp(60,130,1.2)+lamp(340,130,1.2)+`<rect y="130" width="400" height="10" fill="${INK}"/>`+figure(160,130,1.6,"helmet")+figure(240,130,1.5,"down",true)+`<path d="M196 112 Q200 118 204 112" stroke="${INK}" stroke-width="2" fill="none"/>`;
 }else if(kind==="failed"){
  b+=`<g stroke="#2c231a" stroke-width="1" opacity=".5">${Array.from({length:40},(_,i)=>`<path d="M${i*10+(i%3)*3} ${(i*13)%90} l-6 16"/>`).join("")}</g><g fill="#3d3228" opacity=".7">${[[0,70],[320,64]].map(a=>`<rect x="${a[0]}" y="${a[1]}" width="80" height="${130-a[1]}"/>`).join("")}</g>`+lamp(130,130,1.2)+`<rect y="130" width="400" height="10" fill="${INK}"/><path d="M0 134H400" stroke="#8f897b" stroke-width="2" opacity=".6"/>`+figure(230,130,1.3,"down")+`<path d="M205 82 Q230 62 255 82Z" fill="${INK}"/><path d="M230 82V100" stroke="${INK}" stroke-width="2"/>`;
 }else{ // office
  b+=moon+`<g fill="#3d3228"><rect x="0" y="72" width="140" height="58"/><rect x="260" y="64" width="140" height="66"/></g><g fill="${INK}"><rect x="140" y="50" width="120" height="80"/><path d="M134 50 H266 L200 22Z"/></g><rect x="176" y="62" width="48" height="26" fill="#e9cf86"/><path d="M200 62V88M176 75H224" stroke="${INK}" stroke-width="2"/><text x="200" y="110" text-anchor="middle" font-size="8" fill="#e9cf86" font-family="serif" font-weight="800">DETECTIVE</text>`+wins(10,80,8,3,8,8,6,.55,2)+wins(270,72,9,3,7,9,5,.55,6)+lamp(116,130)+lamp(284,130)+crowd(130,6,4);
 }
 return `<svg class="scene" viewBox="0 0 400 140" role="img" aria-label="일러스트">${sky}${b}</svg>`;
}
function locKind(n){
 if(/저장고/.test(n))return"cellar";
 if(/정원|쪽문/.test(n))return"garden";
 if(/역|승강장|개찰구|차장|열차/.test(n))return"station";
 if(/약국|상점|보석|가판대|경매|극장/.test(n))return"shop";
 if(/현관|문지기|부두|창고|출입구|클럽|거리/.test(n))return"street";
 return"interior";
}
function portrait(l={}){
 let h="",hair=l.hair||"short";const skin="#d9c7a0";
 if(hair==="long")h+=`<path d="M17 36 Q18 8 32 8 Q46 8 47 36 V60 H17Z" fill="${INK}"/>`;
 if(hair==="bun")h+=`<circle cx="32" cy="9" r="6" fill="${INK}"/>`;
 h+=`<path d="M6 80 Q8 56 32 54 Q56 56 58 80Z" fill="${INK}"/><path d="M26 54 L32 64 L38 54Z" fill="#e9dfc6"/>`;
 h+=`<rect x="28" y="44" width="8" height="12" fill="${skin}"/><ellipse cx="32" cy="32" rx="12" ry="14" fill="${skin}"/>`;
 if(hair==="short"||hair==="bun")h+=`<path d="M20 30 Q20 15 32 15 Q44 15 44 30 Q40 22 32 22 Q24 22 20 30Z" fill="${INK}"/>`;
 if(hair==="long")h+=`<path d="M20 30 Q22 17 32 17 Q42 17 44 30 Q38 22 32 22 Q26 22 20 30Z" fill="${INK}"/>`;
 if(hair==="bald")h+=`<path d="M20 28 Q18 28 18 34 M44 28 Q46 28 46 34" stroke="${INK}" stroke-width="3" fill="none"/>`;
 if(l.hat==="top")h+=`<rect x="22" y="2" width="20" height="18" fill="${INK}"/><rect x="16" y="18" width="32" height="4" fill="${INK}"/>`;
 if(l.hat==="bowler")h+=`<path d="M20 20 Q20 7 32 7 Q44 7 44 20Z" fill="${INK}"/><rect x="15" y="18" width="34" height="3.5" fill="${INK}"/>`;
 if(l.hat==="cap")h+=`<path d="M20 22 Q20 9 32 9 Q44 9 44 22Z" fill="${INK}"/><rect x="30" y="19" width="20" height="3.5" fill="${INK}"/>`;
 h+=`<circle cx="27" cy="32" r="1.4" fill="${INK}"/><circle cx="37" cy="32" r="1.4" fill="${INK}"/>`;
 if(l.glasses)h+=`<g stroke="${INK}" stroke-width="1.2" fill="none"><circle cx="27" cy="32" r="4"/><circle cx="37" cy="32" r="4"/><path d="M31 32H33"/></g>`;
 if(l.stache)h+=`<path d="M25 39 Q32 35 39 39 Q32 42 25 39Z" fill="${INK}"/>`;
 return `<svg viewBox="0 0 64 80" aria-hidden="true">${h}</svg>`;
}
/* 단서 아이콘 (제목 키워드로 자동 선택) */
function clueKind(t){
 if(/열쇠|금고|잠금/.test(t))return"key";
 if(/발자국|부츠|구두/.test(t))return"foot";
 if(/시계|시각/.test(t))return"clock";
 if(/문진|흉기|둔기/.test(t))return"weapon";
 if(/병|잔|비소|브랜디|독|시약|향수|침전/.test(t))return"bottle";
 if(/증언|귀띔/.test(t))return"voice";
 if(/빚|돈|보험|£|파운드|연체|어음/.test(t))return"coin";
 if(/쪽지|장부|독촉|증서|기록|차용|수첩|사본|편지|영수|메모|명부/.test(t))return"paper";
 return"eye";
}
function icon(k,c=""){
 const p={key:`<circle cx="7" cy="9" r="4"/><path d="M11 9H21M18 9V13M21 9V12"/>`,
 foot:`<ellipse cx="9" cy="9" rx="3.2" ry="5"/><ellipse cx="17" cy="14" rx="3.2" ry="5"/>`,
 clock:`<circle cx="12" cy="12" r="8"/><path d="M12 7V12L15 14"/>`,
 weapon:`<path d="M5 19L17 7M14 4L20 10L17 13L11 7Z"/>`,
 bottle:`<path d="M10 3H14V8L17 12V20H7V12L10 8Z"/><path d="M7 15H17"/>`,
 voice:`<path d="M4 5H20V15H12L7 20V15H4Z"/><path d="M8 9H16M8 12H13"/>`,
 coin:`<circle cx="12" cy="12" r="8"/><path d="M12 7V17M9.5 9.5Q12 7.5 14.5 9.5M9.5 14.5Q12 16.5 14.5 14.5"/>`,
 paper:`<path d="M6 3H15L19 7V21H6Z"/><path d="M9 11H16M9 14H16M9 17H14"/>`,
 star:`<path d="M12 3L14.8 9L21 9.8L16.5 14.2L17.7 21L12 17.8L6.3 21L7.5 14.2L3 9.8L9.2 9Z"/>`,
 bolt:`<path d="M13 2L5 14H11L10 22L19 9H13Z"/>`,
 person:`<circle cx="12" cy="8" r="4"/><path d="M4 21Q4 14 12 14Q20 14 20 21"/>`,
 home:`<path d="M3 11L12 3L21 11V21H3Z"/><path d="M10 21V14H14V21"/>`,
 calendar:`<rect x="4" y="5" width="16" height="16"/><path d="M4 10H20M8 3V7M16 3V7"/>`,
 search:`<circle cx="10" cy="10" r="6"/><path d="M15 15L21 21"/>`,
 notebook:`<rect x="5" y="3" width="14" height="18"/><path d="M9 3V21M12 8H16M12 12H16"/>`,
 scroll:`<path d="M6 4H18V18Q18 21 15 21H6Q9 21 9 18V6Q9 4 6 4Z"/><path d="M12 9H15M12 13H15"/>`,
 lock:`<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7Q8 3 12 3Q16 3 16 7V11"/>`,
 check:`<path d="M4 12L10 18L20 6"/>`,
 cross:`<path d="M5 5L19 19M19 5L5 19"/>`,
 moon:`<path d="M20 14A8 8 0 1 1 10 4A6 6 0 0 0 20 14Z"/>`,
 carriage:`<rect x="3" y="7" width="14" height="9"/><path d="M17 10H21V16H17"/><circle cx="7" cy="18" r="2.2"/><circle cx="15" cy="18" r="2.2"/>`,
 flask:`<path d="M9 3H15M10 3V9L4 20H20L14 9V3"/><path d="M7 15H17"/>`,
 book:`<path d="M4 5Q8 3 12 6Q16 3 20 5V19Q16 17 12 20Q8 17 4 19Z"/><path d="M12 6V20"/>`,
 bulb:`<path d="M9 18H15M10 21H14M12 3A6 6 0 0 0 8 13Q9 15 9 18H15Q15 15 16 13A6 6 0 0 0 12 3Z"/>`,
 gavel:`<path d="M4 21H14M8 7L14 13M5 10L11 4L16 9L10 15Z M13 14L20 21"/>`,
 hourglass:`<path d="M6 3H18M6 21H18M7 3Q7 10 12 12Q7 14 7 21M17 3Q17 10 12 12Q17 14 17 21"/>`,
 case:`<rect x="3" y="8" width="18" height="12"/><path d="M9 8V5H15V8M3 13H21"/>`,
 play:`<path d="M8 4L19 12L8 20Z"/>`,
 plus:`<path d="M12 5V19M5 12H19"/>`,
 foot2:`<path d="M12 3Q7 3 7 9Q7 13 9 15L9 20H15L15 15Q17 13 17 9Q17 3 12 3Z"/>`,
 eye:`<path d="M2 12Q12 3 22 12Q12 21 2 12Z"/><circle cx="12" cy="12" r="3"/>`}[k]||"";
 return `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

function thumb(kind){return scene(kind).replace('class="scene"','class="thumb" preserveAspectRatio="xMidYMid slice"')}
