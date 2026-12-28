{
const $=s=>document.querySelector(s),NS='http://www.w3.org/2000/svg',fmt=n=>Math.round(n).toLocaleString('en-ZA').replace(/[\u00a0\s]/g,',');
$('#menu').onclick=()=>{const o=$('#nav').classList.toggle('open');$('#menu').setAttribute('aria-expanded',o)};
$('#nav').onclick=()=>{$('#nav').classList.remove('open');$('#menu').setAttribute('aria-expanded',false)};
const watch=(el,draw)=>new ResizeObserver(draw).observe(el);

if($('#day')){
// Example building, half-hourly average kW
const N=48,H=.5,bump=(t,a,b,s)=>1/(1+Math.exp(-(t-a)/s))-1/(1+Math.exp(-(t-b)/s));
const T=[...Array(N)].map((_,i)=>i*H+.25);
const base=T.map(t=>26+66*bump(t,6.6,18.8,.7)+9*Math.exp(-(((t-13.5)/3)**2)));
const peak=Math.max(...base);const load=base.map(v=>v*100/peak);
const on={pv:true,bat:true};
function calc(){
  const need=load;
  const sun=T.map(t=>on.pv&&t>5.8&&t<18.2?Math.min(150,180*.86*Math.sin(Math.PI*(t-5.8)/12.4)**1.35):0);
  const pv=need.map((v,i)=>Math.min(v,sun[i])),bat=Array(N).fill(0),extra=Array(N).fill(0);
  if(on.bat){let soc=0;
    sun.forEach((v,i)=>{const c=Math.min(v-pv[i],(240-soc)/H);if(c>0)soc+=c*H});
    soc*=.9;
    for(let i=32;i<46&&soc>0;i++){const d=Math.min(need[i]-pv[i],20*(i-31),70,soc/H);bat[i]=d;soc-=d*H}}
  return{need,pv,bat,extra,grid:need.map((v,i)=>v-pv[i]-bat[i]+extra[i])};
}
let cur=calc(),raf;
const keys=['need','pv','bat','extra','grid'];
function draw(){
  const s=$('#day'),w=s.clientWidth,h=s.clientHeight,b=32,x=i=>i/(N-1)*w,y=v=>h-b-v/114*(h-b);
  const area=(lo,hi)=>'M'+hi.map((v,i)=>x(i).toFixed(1)+' '+y(v).toFixed(1)).join('L')+'L'+lo.map((v,i)=>x(i).toFixed(1)+' '+y(v).toFixed(1)).reverse().join('L')+'Z';
  const z=Array(N).fill(0),g=cur.grid,gb=g.map((v,i)=>v+cur.bat[i]),all=gb.map((v,i)=>v+cur.pv[i]);
  const line='M'+load.map((v,i)=>x(i).toFixed(1)+' '+y(v).toFixed(1)).join('L');
  const small=w<620,ticks=small?[6,12,18]:[3,6,9,12,15,18,21];
  let o=`<path d="${area(z,load)}" fill="#dfe6e1"/><path d="${area(z,g)}" fill="#12271c"/><path d="${area(g,gb)}" fill="#86cc45"/><path d="${area(gb,all)}" fill="#ffd21f"/><path d="${line}" fill="none" stroke="#12271c" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>`;
  o+=ticks.map(t=>`<text x="${t/24*w}" y="${h-9}" text-anchor="middle">${String(t).padStart(2,'0')}:00</text>`).join('');
  const lab=(t,v,s,f,c='')=>`<text class="big ${c}" x="${t/24*w}" y="${v}" text-anchor="middle" style="fill:${f}">${s}</text>`;
  o+=lab(small?12:9.3,y(load[small?24:18])-12,'Your demand','#12271c');
  if(cur.pv[24]>30)o+=lab(12.2,y(g[24]+cur.pv[24]*.45),'Solar','#12271c');
  o+=lab(small?3.2:2.6,y(g[5]/2)+5,'Grid','#fff');
  const p=cur.bat.indexOf(Math.max(...cur.bat));
  if(!small&&cur.bat[p]>15)o+=lab(T[p],y(g[p]+cur.bat[p]/2)+5,'Battery','#12271c');
  s.innerHTML=o;
  const sum=a=>a.reduce((p,c)=>p+c,0)*H,k=sum(cur.pv)+sum(cur.bat);
  $('#kwh').textContent=Math.round(k/sum(load)*100)+'%';$('#pct').textContent=k>1?`of the day’s energy at our lower rate (${fmt(k)} kWh)`:'at our lower rate. Everything comes from the grid.';
}
function go(){const from=cur,to=calc(),t0=performance.now(),ms=matchMedia('(prefers-reduced-motion:reduce)').matches?1:450;cancelAnimationFrame(raf);
  const f=t=>{const p=Math.min(1,Math.max(0,(t-t0)/ms)),e=1-(1-p)**3;cur=Object.fromEntries(keys.map(k=>[k,to[k].map((v,i)=>from[k][i]+(v-from[k][i])*e)]));draw();if(p<1)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)}
// the battery stores solar energy, so it needs the panels
const press=k=>{on[k]=!on[k];if(k==='pv'&&!on.pv)on.bat=false;if(k==='bat'&&on.bat)on.pv=true;for(const b of['pv','bat'])$('#s-'+b).setAttribute('aria-pressed',on[b]);go()};
$('#s-pv').onclick=()=>press('pv');$('#s-bat').onclick=()=>press('bat');
watch($('#day'),draw);
}

if($('#chk')){
function check(){const u=$('#use').value,a=+$('#area').value,min=+$('input[name=own]:checked').value,old=$('input[name=old]:checked').value==='1';let r;
  if(!a)r=['Enter the floor area','Net floor area decides whether the rule applies.'];
  else if(u==='shop')r=['Probably not for the shops themselves','Retail is not one of the listed classes, but offices, cinemas or public assembly areas in the same centre may count. We can check your building’s classification.'];
  else if(u==='n')r=['Probably not required','The rule covers offices, places of instruction, theatres and indoor sport, and entertainment and public assembly. Mixed-use buildings deserve a closer look.'];
  else if(a<min)r=['Not required at this size',`The threshold is ${fmt(min)} m² for this type of owner.`];
  else if(!old)r=['Not yet','You need two years in use without a major renovation. Installing meters now means your data is ready.'];
  else r=['Yes, this building needs an EPC','The 7 December 2025 deadline has passed. Start by registering the building and gathering 12 months of energy data. We can help with both.'];
  const s=document.createElement('strong');s.textContent=r[0];$('#ans').replaceChildren(s,r[1])}
$('#chk').oninput=check;$('#chk').onsubmit=e=>e.preventDefault();check();
}

// Savings: 8 to 15% of monthly spend. The page already holds the result for R100,000.
if($('#spend'))$('#spend').oninput=e=>{
  const n=+e.target.value.replace(/\D/g,''),r=v=>fmt(n>=10000?Math.round(v/100)*100:v);
  e.target.value=n?fmt(n):'';
  $('#saves').innerHTML=n?`You could save about <b>R${r(n*.08)} to R${r(n*.15)}</b> a month`:'Enter your monthly spend to see a typical saving';
};

// Call form. Without JavaScript it posts normally and lands on /thanks/.
if($('#msg')){
// South African numbers read 083-307-3073. Numbers from other countries stay as typed.
const sa=v=>{let d=v.replace(/\D/g,'');if(/^\s*(\+|00)?27/.test(v)&&d.replace(/^0*27\D?0?/,'').length===9)d='0'+d.replace(/^0*270?/,'');
  return d[0]==='0'&&d[1]!=='0'&&d.length<=10?[d.slice(0,3),d.slice(3,6),d.slice(6)].filter(Boolean).join('-'):v};
const tidy=e=>{const f=e.target,v=f.value,at=f.selectionStart,n=sa(v);if(n===v)return;
  const digits=v.slice(0,at).replace(/\D/g,'').length,end=at===v.length;f.value=n;
  if(!end&&document.activeElement===f){let i=0,c=0;while(c<digits&&i<n.length)if(/\d/.test(n[i++]))c++;f.setSelectionRange(i,i)}};
for(const t of['input','change'])$('#ph').addEventListener(t,tidy);
document.querySelectorAll('a[href="#call"]').forEach(a=>a.addEventListener('click',()=>setTimeout(()=>$('#nm').focus({preventScroll:true}),50)));
$('#msg').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,b=f.querySelector('button'),say=t=>$('#sent').textContent=t,number=f.phone.value.trim();
  b.disabled=true;say('Sending…');
  try{
    const {redirect,...data}=Object.fromEntries(new FormData(f)); // redirect is only for browsers without JavaScript
    data.subject=`Please call ${data.name}, ${number}`;
    const r=await fetch(f.action,{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json',Accept:'application/json'}}),d=await r.json();
    if(!r.ok||!d.success)throw new Error(d.message);
    f.reset();say(`Thank you. Ross will call you on ${number} within one working day.`);
  }catch{say('Your number could not be sent. Please call us on +27 (0)11 312 5430.')}
  b.disabled=false};
}
}
