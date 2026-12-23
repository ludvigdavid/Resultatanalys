/** Påhittat återvinningsbolag. Samma siffror varje gång. */
import { p2 } from './dates.js';
/** @returns {import("./calc.js").Data} */
export function sample(){let s=20261;const R=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296},j=(x,p)=>x*(1+(R()-.5)*2*p);
  const P={Järnskrot:[3300,2230,210],Aluminium:[19400,16300,640],Koppar:[83000,76100,950],Rostfritt:[14800,12300,520],Kabelskrot:[31500,26700,2100],Elektronik:[9400,5700,1750]},F={Väst:190,Syd:235,Öst:265,Norr:430};
  const K=/** @type {[string,string,number,Record<string,number>][]} */([['Bergslags Gjuteri','Öst',2,{Järnskrot:780,Rostfritt:60}],['Norrfors Stålverk','Norr',3,{Järnskrot:1450}],['Hamnens Smältverk','Väst',2,{Koppar:22,Kabelskrot:38}],['Lättmetall Syd','Syd',2,{Aluminium:135}],['Kustverken','Väst',3,{Järnskrot:900,Rostfritt:85}],['Elslöjan Kretslopp','Öst',2,{Elektronik:120,Kabelskrot:18}],['Mälarprofil','Öst',2,{Aluminium:88}],['Småverkstäder i samverkan','Syd',9,{Järnskrot:95,Aluminium:9}],['Fjällmetall','Norr',2,{Aluminium:40,Rostfritt:48}],['Göta Rör','Väst',2,{Koppar:14,Rostfritt:40}],['Skånes Pressgjuteri','Syd',2,{Aluminium:70}],['Tråd & Kabel Nord','Norr',1,{Kabelskrot:14}]]);
  const rows=[];let nr=1000;
  for(let i=0;i<23;i++){const y=2025+(i/12|0),mo=i%12+1,Y=i>=12,mm=`${y}-${p2(mo)}`,sea=1+.08*Math.sin((mo-2)/12*6.283),ix=1+.03*Math.sin(i/4)+i*.0016;
    for(const[k,r,n,ps]of K){if(k==='Skånes Pressgjuteri'&&i>14)continue;if(k==='Tråd & Kabel Nord'&&i<13)continue;
      for(const p in ps)for(let o=0;o<n;o++){const[pr,ma,be]=P[p];let q=ps[p]/n*sea,pf=1,ff=1,mf=1;
        if(k==='Norrfors Stålverk'&&Y){pf=.945;ff=1.24;q*=1.22}
        if(k==='Småverkstäder i samverkan')ff=1.7;
        if(k==='Lättmetall Syd'&&Y){mf=1.022;pf=.995}
        if(k==='Elslöjan Kretslopp'&&Y)q*=1.16;
        if(k==='Hamnens Smältverk'&&Y)q*=.86;
        if(r==='Norr'&&Y&&k!=='Norrfors Stålverk')ff=1.15;
        q=Math.round(j(q,.09)*10)/10;const b={d:`${mm}-${p2(2+Math.floor(R()*26))}`,v:'F '+(++nr),k,p,r},add=(a,x,q=0)=>rows.push({...b,a,q,x:Math.round(x)*100});
        add('3010',q*pr*ix*pf*j(1,.008),q);add('4010',-q*ma*ix*mf*j(1,.008));add('5710',-q*F[r]*ff*j(1,.05));add('4690',-q*be*(Y?1.025:1)*j(1,.03))}}
    /** @type {[string,number,number][]} */([['7210',860,1.034],['5010',390,1.02],['5420',165,1.19],['6310',74,1.05],['7832',340,1],['6550',95,1.4]]).forEach(([a,x,g])=>rows.push({d:mm+'-28',v:'L '+(++nr),a,k:'',p:'',r:'',q:0,x:-Math.round(j(x*1000*(Y?g:1),a==='6550'?.25:.02))*100}))}
  return{firm:'Skrotviken Återvinning',demo:true,unit:'ton',rows,map:{4690:'prod'},labels:{},names:{3010:'Försäljning återvunnet material',4010:'Inköp av material',5710:'Frakter och transporter',4690:'Bearbetning och sortering',7210:'Löner administration',5010:'Lokalhyra',5420:'IT och programvaror',6310:'Företagsförsäkringar',7832:'Avskrivningar maskiner',6550:'Konsulter'}}}
