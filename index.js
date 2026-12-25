'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';');
const defaults=[
 ['Surat','India',21.17,72.83],['Ahmedabad','India',23.03,72.58],['Mumbai','India',19.08,72.88],
 ['New Delhi','India',28.61,77.21],['London','United Kingdom',51.51,-.13],['Dubai','UAE',25.2,55.27]
].map(([name,country,latitude,longitude])=>({name,country,latitude,longitude}));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('sky.'+key))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem('sky.'+key,JSON.stringify(value))}catch{}};
let recent=read('cities',[]),fahrenheit=read('f',false),tab=0,place,weather,aq,request=0,lookup=0,timer;
const present=v=>typeof v==='number'&&Number.isFinite(v);
const num=(v,n=0)=>present(v)?v.toFixed(n):'–';
const temp=v=>present(v)?num(fahrenheit?v*1.8+32:v)+'°':'–';
const shortTime=t=>{if(!t)return '–';const [h,m]=t.slice(11,16).split(':');return (+h%12||12)+(m==='00'?'':':'+m)+' '+(+h<12?'AM':'PM')};
const dateText=(t,options)=>new Date(t.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-GB',{...options,timeZone:'UTC'});
const direction=d=>present(d)?['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(d/22.5)%16]:'–';
const condition=(c,day=true)=>{
 if(!present(c))return ['Unavailable','cloud'];
 if(!c)return [day?'Clear sky':'Clear night',day?'sun':'moon'];
 if(c<3)return [c===1?'Mostly clear':'Partly cloudy',day?'partly-cloudy':'cloud'];
 if(c===3)return ['Overcast','cloud'];
 if(c<50)return ['Fog','cloud'];
 if(c<60)return ['Drizzle','rain'];
 if(c<70)return [c>=66?'Freezing rain':c===61?'Light rain':c===65?'Heavy rain':'Rain','rain'];
 if(c<80||c===85||c===86)return ['Snow','snow'];
 if(c<85)return ['Rain showers','rain'];
 return ['Thunderstorm','storm'];
};
const icon=(c,day)=>{const [label,file]=condition(c,day);return '<img src="icons/'+file+'.svg" alt="'+label+'" title="'+label+'">'};
const glyph=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
const pin=glyph('M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0');
const coords=p=>[p.latitude,p.longitude].map(v=>Number(v).toFixed(2)).join(',');
function cities(){
 const seen=new Set();$('cities').replaceChildren();
 for(const p of [place,...recent,...defaults].filter(Boolean)){
  if(seen.has(coords(p)))continue;
  seen.add(coords(p));const b=document.createElement('button');
  if(p===place){b.className='active';b.innerHTML=pin;b.setAttribute('aria-current','true')}
  b.append(p.name);b.title=[p.name,p.admin1,p.country].filter(Boolean).join(', ');
  b.onclick=()=>load(p);$('cities').append(b);
 }
}
async function get(endpoint,params){
 const res=await fetch(endpoint+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(14000)});
 if(!res.ok)throw Error('Request failed');return res.json();
}
function clearSearch(){clearTimeout(timer);lookup++;$('results').hidden=true}
async function search(submit){
 clearSearch();const id=lookup,q=$('search').value.trim();
 if(q.length<2){if(submit)$('notice').textContent='Enter at least two letters.';return}
 const box=$('results');
 try{
  if(submit)$('notice').textContent='Searching…';
  const {results=[]}=await get('https://geocoding-api.open-meteo.com/v1/search',{name:q,count:6,language:'en'});
  if(id!==lookup)return;
  $('notice').textContent='';
  if(!results.length){box.textContent='No matching city. Try another spelling.';box.hidden=false;return}
  if(submit)return load(results[0]);
  box.replaceChildren();
  for(const p of results){const b=document.createElement('button');b.type='button';b.textContent=[p.name,p.admin1,p.country].filter(Boolean).join(', ');b.onclick=()=>load(p);box.append(b)}
  box.hidden=false;
 }catch{if(id===lookup)$('notice').textContent='City search unavailable. Try again or choose a city above.'}
}
$('search').oninput=()=>{clearSearch();timer=setTimeout(()=>search(false),360)};
$('weather-form').onsubmit=e=>{e.preventDefault();search(true)};
document.addEventListener('click',e=>{if(!e.target.closest('form'))clearSearch()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')clearSearch()});
$('locate').onclick=()=>{
 if(!navigator.geolocation){$('notice').textContent='Location unavailable. Search for your city.';return}
 const id=++request;$('notice').textContent='Finding your location…';$('refresh').disabled=false;
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
  if(id===request)load({name:'My location',latitude:+c.latitude.toFixed(2),longitude:+c.longitude.toFixed(2),private:true});
 },()=>{if(id===request)$('notice').textContent='Could not access location. Search for a city instead.'},{timeout:12000,maximumAge:60000});
};
$('refresh').onclick=()=>load(place||defaults[0]);
const current='temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,pressure_msl';
const hourly='temperature_2m,weather_code,is_day,precipitation_probability,wind_speed_10m,visibility,dew_point_2m,uv_index';
const daily='temperature_2m_min,temperature_2m_max,weather_code,sunrise,sunset,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,uv_index_max,daylight_duration';
async function load(p){
 const id=++request;clearSearch();$('search').value='';$('notice').textContent='Updating '+p.name+'…';$('refresh').disabled=true;
 const query={latitude:p.latitude,longitude:p.longitude,timezone:'auto'};
 const air=get('https://air-quality-api.open-meteo.com/v1/air-quality',{...query,current:'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone'}).catch(()=>null);
 try{
  const data=await get('https://api.open-meteo.com/v1/forecast',{...query,current,hourly,daily,forecast_days:7});
  if(id!==request)return;
  if(!data.current||!data.daily||!data.hourly)throw Error('Missing data');
  weather=data;place=p;aq=undefined;
  if(!p.private){recent=[p,...recent.filter(x=>coords(x)!==coords(p))].slice(0,4);save('cities',recent)}
  $('notice').textContent='';$('dashboard').hidden=false;
  $('chart').scrollLeft=0;render();cities();
  air.then(a=>{if(id===request){aq=a?.current??null;airPanel()}});
 }catch{
  if(id===request){$('notice').textContent='Could not update '+p.name+'. '+(place?'Still showing '+place.name+'. ':'')+'Check your connection and retry.';if(aq===undefined&&weather){aq=null;airPanel()}}
 }finally{if(id===request)$('refresh').disabled=false}
}
// Layered lake landscape. Palette and sky follow the selected city's conditions.
function scene(c){
 const night=!c.is_day,grey=c.weather_code>=3;
 const colors=night?['#11183d','#524889','#a693d6']:grey?['#36476d','#7487b2','#c4bfda']:['#4944a2','#ad89e1','#ffc68d'];
 const stars=Array.from({length:48},(_,i)=>'<circle cx="'+(i*137%800)+'" cy="'+(i*71%169)+'" r="'+(.6+i%3*.45)+'" fill="white" opacity=".6"/>').join('');
 const trees=Array.from({length:54},(_,i)=>{const x=535+i*5,y=353-(x-535)*.28+Math.sin(i*.32)*5,f=.18+(i*17%11)*.043+(i>41?.32:0);return '<use href="#pine" transform="translate('+x+' '+y+') scale('+f+')"/>'}).join('');
 const rain=Array.from({length:65},(_,i)=>'<path d="M'+(i*117%800)+' '+(i*63%290)+'l-5 14" stroke="#d5e8ff" opacity=".34"/>').join('');
 return `<svg class="scene" viewBox="0 0 800 350" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${colors[0]}"/><stop offset=".55" stop-color="${colors[1]}"/><stop offset=".76" stop-color="${colors[2]}"/><stop offset="1" stop-color="#4e5695"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#fff0bd" stop-opacity=".65"/><stop offset="1" stop-color="#ffd5b5" stop-opacity="0"/></radialGradient>
 <linearGradient id="water" x2="0" y2="1"><stop stop-color="${colors[2]}"/><stop offset="1" stop-color="#343779"/></linearGradient>
 <path id="pine" d="M0 0v-90L-12-58l6-3-13 28 9-4-16 29H26L10-37l9 4L6-61l6 3L0-90Z" fill="#101936"/></defs>
 <path fill="url(#sky)" d="M0 0h800v350H0z"/>${night?stars:''}
 <g id="celestial">
 <circle cx="615" cy="126" r="148" fill="url(#halo)"/>
 ${night?'<path d="M618 74a45 45 0 1 0 43 63 48 48 0 0 1-43-63" fill="#f6f2ff"/>':'<circle cx="615" cy="132" r="52" fill="#fff0c6" opacity="'+(grey ? .44 : 1)+'"/>'}
 </g><g fill="#ffeaff" opacity="${grey ? .42 : .19}"><path d="M315 118q83-12 126-5 41-16 77 1l77 5Z"/><path d="M548 156q46-13 84-6 40-17 95-6l73-13v27Z"/><path d="M684 64l116-19v21Z"/></g>
 <path fill="#695c9e" d="M110 250L407 145 489 186 520 169 634 217 712 161 800 129V280H0Z"/>
 <path fill="#454881" d="M0 215L295 167 449 212 495 199 578 233 652 222 776 166 800 167V274H0Z"/>
 <path fill="#303664" d="M0 240L246 194 387 223 426 218 537 249 663 235 800 185V283H0Z"/>
 <path fill="url(#water)" d="M0 251H800V350H0Z"/>
 <path d="M590 255h63m-85 6h78m-49 6h61m-85 7h58m-43 8h64m-105 8h73m-38 8h48" stroke="#fff0c7" opacity=".55" stroke-width="2"/>
 <path fill="#202953" d="M0 200L360 251 490 277 324 290 0 331ZM800 219l-52 8-105 40 157 14Z"/>
 <path fill="#101936" d="M800 271Q722 278 520 350H800Z"/>${trees}${c.weather_code>=51?rain:''}</svg>`;
}
function hourIndex(){
 const i=weather.hourly.time.findIndex(t=>t.slice(0,13)===weather.current.time.slice(0,13));return Math.max(i,0);
}
function fitScene(){
 const {width,height}=$('now').getBoundingClientRect();
 const ratio=800*height/(350*width);
 $('celestial').setAttribute('transform','translate(615 126) scale('+Math.sqrt(ratio)+' '+(1/Math.sqrt(ratio))+') translate(-615 -126)');
}
function render(){
 const {current:c,daily:d}=weather;
 const region=[...new Set([place.admin1,place.country].filter(x=>x&&x!==place.name))].join(', ');
 const stamp=dateText(c.time,{weekday:'long',day:'numeric',month:'short'});
 $('now').innerHTML=scene(c)+`<div><h1>${esc(place.name)}</h1><p>${region?esc(region)+' · ':''}${stamp}</p></div>
 <div><div class="temp">${temp(c.temperature_2m)}<sup>${fahrenheit?'F':'C'}</sup></div><div class="condition">${icon(c.weather_code,c.is_day)}${condition(c.weather_code,c.is_day)[0]}</div></div>
 <div class="line"><div>Feels like ${temp(c.apparent_temperature)}　 ↑ ${temp(d.temperature_2m_max[0])}　 ↓ ${temp(d.temperature_2m_min[0])}</div><small>Updated ${shortTime(c.time)} local time</small></div>`;
 fitScene();chart();week();metrics();airPanel();sunPanel();document.title=place.name+' '+temp(c.temperature_2m)+' | Skyline Weather';
}
function toggle(id,i){[...$(id).children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)))}
toggle('units',+fahrenheit);
[...$('units').children].forEach((b,i)=>b.onclick=()=>{fahrenheit=!!i;save('f',fahrenheit);toggle('units',i);if(weather)render()});
[...$('tabs').children].forEach((b,i)=>b.onclick=()=>{tab=i;toggle('tabs',i);chart()});

function chart(){
 const h=weather.hourly,start=hourIndex(),box=$('chart'),offset=box.scrollLeft;
 const values=[h.temperature_2m,h.precipitation_probability,h.wind_speed_10m][tab].slice(start,start+24);
 const fmt=v=>tab===0?temp(v):num(v)+(tab===1?'%':'');
 const high=Math.max(...values),low=Math.min(...values);
 const width=box.clientWidth/Math.max(4,Math.min(9,Math.floor(box.clientWidth/74)));
 const pts=values.map((v,i)=>[(i+.5)*width,46-36*(v-low)/(high-low||1)]);
 const line='M'+pts.map(p=>p.join(' ')).join(' L');
 const color=['#b7aeff','#73d7ff','#75dfca'][tab];
 box.innerHTML='<div class="plot" style="width:'+width*values.length+'px">'+values.map((v,i)=>`<div class="hour" style="width:${width}px" title="${shortTime(h.time[start+i])} · ${condition(h.weather_code[start+i],h.is_day[start+i])[0]}"><span>${i?shortTime(h.time[start+i]):'Now'}</span>${icon(h.weather_code[start+i],h.is_day[start+i])}<b>${fmt(v)}</b></div>`).join('')+
 `<svg aria-hidden="true"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".32"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line}V56H${width/2}Z" fill="url(#fade)"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>${pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" stroke="'+color+'" stroke-width="2" fill="#17192a"/>').join('')}</svg></div>`;
 $('summary').textContent=['High ','Peak rain chance ','Peak wind '][tab]+fmt(high)+(tab===2?' km/h':'')+' · '+shortTime(h.time[start+values.indexOf(high)]);
 box.scrollLeft=offset;
 box.onscroll=()=>{$('prev').disabled=box.scrollLeft<2;$('next').disabled=box.scrollLeft+box.clientWidth>=box.scrollWidth-2};
 box.onscroll();
}
for(const [id,n] of [['prev',-1],['next',1]])$(id).onclick=()=>$('chart').scrollBy({left:$('chart').clientWidth*n,behavior:'smooth'});
let resizing;window.onresize=()=>{clearTimeout(resizing);resizing=setTimeout(()=>{if(weather){fitScene();chart()}},150)};
function week(){
 const d=weather.daily;
 $('days').innerHTML=d.time.map((t,i)=>`<details><summary><div>${i===0?'Today':dateText(t,{weekday:'short',day:'numeric'})}<small>${num(d.precipitation_probability_max[i])}% rain</small></div>${icon(d.weather_code[i])}<div class="range">${temp(d.temperature_2m_max[i])}<span>${temp(d.temperature_2m_min[i])}</span></div></summary>
 <div class="detail"><b>${condition(d.weather_code[i])[0]}</b><div>Precipitation ${num(d.precipitation_sum[i],1)} mm · UV max ${num(d.uv_index_max[i],1)}</div><div>Max wind ${num(d.wind_speed_10m_max[i])} km/h</div><div>Sunrise ${shortTime(d.sunrise[i])} · Sunset ${shortTime(d.sunset[i])}</div></div></details>`).join('');
}
function metrics(){
 const {current:c,hourly:h,daily:d}=weather,i=hourIndex();
 const cards=[
 ['Humidity','M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0C19 10 15 7 12 2ZM8 14q0 3 3 4',num(c.relative_humidity_2m),'%','Dew point '+temp(h.dew_point_2m[i])],
 ['Wind','M2 8h11a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M3 16h10a3 3 0 1 1-3 3',num(c.wind_speed_10m),'km/h',direction(c.wind_direction_10m)+' · Gusts '+num(c.wind_gusts_10m)+' km/h'],
 ['UV index','M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',num(h.uv_index[i],1),'','Today’s max '+num(d.uv_index_max[0],1)],
 ['Visibility','M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',present(h.visibility[i])?num(h.visibility[i]/1000,1):'–','km','Horizontal distance'],
 ['Pressure','M4 18a10 10 0 1 1 16 0M12 14l5-6M4 14h2m12 0h2M12 4v2',num(c.pressure_msl),'hPa','Mean sea level'],
 ['Cloud cover','M6 18a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 1 1 0 8Z',num(c.cloud_cover),'%',condition(c.weather_code,c.is_day)[0]],
 ['Rain chance','M2 13a10 10 0 0 1 20 0Q17 10 12 13 7 10 2 13ZM12 13v6a2 2 0 0 0 4 0M12 2v1',num(h.precipitation_probability[i]),'%','Today’s peak '+num(d.precipitation_probability_max[0])+'%'],
 ['Precipitation','M6 13a4 4 0 0 1 0-8 6 6 0 0 1 11 2 3 3 0 1 1 1 6ZM7 17l-2 4m8-4-2 4m8-4-2 4',num(d.precipitation_sum[0],1),'mm','Forecast total today'],
 ['Elevation','M2 20 10 4l6 10 3-5 4 11ZM6 12l4 2 4-3',num(weather.elevation),'m','Above sea level']
 ];
 $('metrics').innerHTML=cards.map(([label,path,value,unit,note])=>`<section class="metric"><h3>${glyph(path)}${label}</h3><strong>${value} <span>${unit}</span></strong><p>${note}</p></section>`).join('');
}
function airPanel(){
 const panel=$('air');
 panel.innerHTML='<h2>Air quality</h2>';
 if(!present(aq?.us_aqi)){panel.innerHTML+='<p class="sub">'+(aq===undefined?'Loading air data…':'Air data unavailable. Try refreshing.')+'</p>';return}
 const v=Math.round(aq.us_aqi);
 const label=v<=50?'Good':v<=100?'Moderate':v<=150?'Unhealthy for sensitive groups':v<=200?'Unhealthy':v<=300?'Very unhealthy':'Hazardous';
 panel.innerHTML+=`<div class="line"><strong class="aqi">${v} <small>US AQI</small></strong><b>${label}</b></div>
 <div class="scale"><i style="left:${Math.min(100,v/3)}%"></i></div>
 <div class="pollution">${[['PM2.5',aq.pm2_5],['PM10',aq.pm10],['NO₂',aq.nitrogen_dioxide],['O₃',aq.ozone]].map(([k,x])=>'<span><small>'+k+'</small>'+num(x,1)+'</span>').join('')}</div>
 <small>Modelled at ${shortTime(aq.time)} · Concentrations in µg/m³</small>`;
}
function sunPanel(){
 const d=weather.daily,r=d.sunrise[0],s=d.sunset[0],duration=Math.round(d.daylight_duration[0]/60);
 const minutes=t=>Number(t.slice(11,13))*60+Number(t.slice(14,16));
 if(!r||!s){$('sun').innerHTML='<h2>Daylight</h2><p>Sunrise or sunset unavailable today.</p>';return}
 const f=Math.min(1,Math.max(0,(minutes(weather.current.time)-minutes(r))/(minutes(s)-minutes(r)||1)));
 $('sun').innerHTML=`<div class="head"><h2>Daylight</h2><small>${Math.floor(duration/60)}h ${duration%60}m</small></div>
 <svg viewBox="0 0 320 100" aria-hidden="true"><path d="M10 88Q160 -60 310 88" fill="none" stroke="#626786" stroke-dasharray="4 5" stroke-width="2"/>
 <path d="M10 88Q160 -60 310 88" fill="none" stroke="#ffcf87" stroke-width="2.5" pathLength="100" stroke-dasharray="${100*f} 101"/>
 <path d="M0 88H320" stroke="#4c526f"/>${weather.current.is_day?'<circle cx="'+(10+300*f)+'" cy="'+(88-296*f*(1-f))+'" r="9" fill="#ffd281" stroke="#ffe6b437" stroke-width="8"/>':''}</svg>
 <div class="line"><span><small>Sunrise</small><strong>${shortTime(r)}</strong></span><span><small>Sunset</small><strong>${shortTime(s)}</strong></span></div>`;
}
cities();load(recent[0]||defaults[0]);
