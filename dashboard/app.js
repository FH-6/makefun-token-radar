'use strict';
const data=window.parallax;
function verifyCalibration(){
  const median=ratios=>{
    ratios.sort((left,right)=>left-right);
    return (ratios[Math.floor((ratios.length-1)/2)]+ratios[Math.floor(ratios.length/2)])/2;
  };
  const ratiosFor=peers=>peers.map(peer=>Math.min(data.peerRatioCap,peer.mcap_usd/peer.tvl_usd));
  if(data.peerRatioCap!==3)return false;
  const global=median(ratiosFor(data.peers));
  const live=new Set(data.peers.map(peer=>peer.slug));
  const categories=new Map();
  for(const row of data.rows){
    if(!categories.has(row.category)){
      const ratios=ratiosFor(data.peers.filter(peer=>peer.category===row.category));
      const weight=ratios.length/(ratios.length+6);
      const local=ratios.length?median(ratios):global;
      categories.set(row.category,Math.max(.04,Math.min(1.5,global**(1-weight)*local**weight)));
    }
    const days=row.listed_at?(Date.parse(data.as_of)-Date.parse(row.listed_at))/86400000:null;
    const maturity=days===null?.94:.82+.26*(1-Math.exp(-Math.max(0,days)/365));
    const momentum=1+.22*Math.tanh((row.change_7d??0)/20);
    const breadth=1+Math.min(.12,.04*Math.log(Math.max(1,row.chains.length)));
    const implied=row.tvl_usd*categories.get(row.category)*momentum*maturity*breadth;
    if(live.has(row.slug)||Math.abs(implied-row.implied_value_usd)>.501||Math.abs(categories.get(row.category)-row.peer_multiple)>.000001)return false;
  }
  return true;
}
if(!verifyCalibration()){
  document.querySelector('#home').textContent='Calibration mismatch. Rebuild the dashboard and data together.';
  throw Error('Inconsistent reference set or model');
}
const get=selector=>document.querySelector(selector);
const all=selector=>Array.from(document.querySelectorAll(selector));
const escapeText=value=>String(value).replace(/[&<>"']/g,char=>`&#${char.charCodeAt(0)};`);
const money=value=>'$'+new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(value);
const times=value=>value.toFixed(3)+'×';
const paths={
  search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  filter:'M3 6h18M6 12h12M9 18h6',sort:'M7 20V4L3 8M17 4v16l4-4',
  star:'M12 2l3 6.5 7 .9-5.1 5 1.2 7.1-6.1-3.4-6.2 3.4 1.2-7.1-5-5 7-.9z',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  next:'M9 5l7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M5 19L19 5',
  pulse:'M2 12h5l3-8 4 16 3-8h5',clock:'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  calendar:'M3 5h18v16H3zM3 10h18M7 3v4m10-4v4',check:'M4 12l5 5L20 6',
  target:'M12 1v5m0 12v5M1 12h5m12 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M11 12h2'
};
function icon(key){return `<svg aria-hidden="true" class="icon ${key==='sort'?'order':key}" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`}
all('[data-icon]').forEach(slot=>slot.outerHTML=icon(slot.dataset.icon));
const date=new Date(data.as_of).toLocaleDateString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'});
get('#date').innerHTML=`${icon('calendar')} Snapshot <strong>${date}</strong>`;
function summary(rows){
const ordered=rows.toSorted((left,right)=>left.rank-right.rank);
const total=rows.reduce((sum,row)=>sum+row.implied_value_usd,0);
const middle=Math.floor(rows.length/2);
const median=rows.length?(ordered[middle].implied_value_usd+ordered[rows.length-1-middle].implied_value_usd)/2:null;
const filtered=rows.length!==data.rows.length;
const metrics=filtered?[['Matches',rows.length],['On watchlist',rows.filter(row=>row.watchlist).length],['Below floor',rows.filter(row=>!row.watchlist).length],['Median implied',median?money(median):'—']]:[['Protocols scanned',data.scanned],['Watchlist covered',`${data.rows.filter(row=>row.watchlist).length}/${data.watchSize}`],['Board rows',data.rows.length],['Median implied',money(data.median)]];
get('#stats').innerHTML=`<div class="eyebrow">${icon('pulse')} ${filtered?'Filtered':'Total'} implied value</div><div class="total">${money(total)}</div>
  <div class="metrics">${metrics.map(([label,value])=>`<div><strong>${value}</strong>${label}</div>`).join('')}</div>
  <p>Each entry records no token. Implied cap assumes a launch at peer multiples, not a prediction.</p>`;
landscape(ordered);
}
get('#calibration').innerHTML=`<b>${icon('target')} Peer calibration</b><span>${data.peers.length} trading references</span><span>Median <strong>${times(data.globalMedian)}</strong> MCap/TVL</span>
  ${data.representatives.map(peer=>`<span title="${escapeText(peer.name)} · ${peer.winsorized?'winsorized at 3×':''}"><strong>${escapeText(peer.symbol||peer.name)}</strong> ${money(peer.mcap_usd)} <em>${times(peer.ratio)}</em></span>`).join('')}${icon('next')}`;

function landscape(ordered){
  const canvas=get('canvas');
  const context=canvas.getContext('2d');
  canvas.width=1640;canvas.height=460;context.scale(2,2);
  const peaks=[[470,154,78],[651,105,60],[294,66,87]];
  function altitude(horizontal,depth){
    const ridges=peaks.reduce((sum,[center,height,width],index)=>{
      const offset=depth-[.46,.32,.62][index];
      return sum+height*Math.exp(-(((horizontal-center+offset*117)/width)**2+(offset*4.5)**2));
    },0);
    return 116+depth*107-ridges*.86+10*Math.sin(horizontal/45+depth*9)+6*Math.sin(horizontal/24-depth*6)+3*Math.sin(horizontal/12+depth*10);
  }
  for(let line=0;line<59;line++){
    const depth=line/58;
    context.beginPath();
    for(let horizontal=0;horizontal<=820;horizontal+=2)context.lineTo(horizontal,altitude(horizontal,depth));
    context.strokeStyle=`rgba(255,${105+line},${57+line},${.27+.58*Math.sin(depth*Math.PI)})`;
    context.lineWidth=.85;context.stroke();context.lineTo(820,245);context.lineTo(0,245);context.fillStyle='rgba(23,20,24,.7)';context.fill();
  }
  for(let column=-15;column<100;column++){
    context.beginPath();
    for(let line=0;line<=58;line++){
      const depth=line/58,horizontal=column*10+(column-50)*depth*2-depth*36;
      context.lineTo(horizontal,altitude(horizontal,depth));
    }
    context.strokeStyle='rgba(255,132,80,.22)';context.lineWidth=.65;context.stroke();
  }
  peaks.forEach(([center],index)=>{
    if(!ordered[index])return;
    const top=altitude(center,[.46,.32,.62][index]);
    context.fillStyle='#ffbc95';context.font='bold 12px monospace';context.fillText(`#${ordered[index].rank}  ${money(ordered[index].implied_value_usd)}`,center+12,top-(index===2?28:8));
    context.beginPath();context.arc(center,top,4,0,Math.PI*2);context.shadowColor='#ff7136';context.shadowBlur=18;context.fill();context.shadowBlur=0;
    context.beginPath();context.arc(center,top,8,0,Math.PI*2);context.strokeStyle='#ff8654';context.stroke();
  });
}

const glyphs=[
  '<path d="M3 16L16 4l13 12-13 12zM9 16l7-6 7 6-7 6z" fill-rule="evenodd"/>',
  '<path d="M5 8l11-5v6l-6 3v8l6 3v6L5 24zm22 0-9-4v6l4 2v2h-8v5h8v1l-4 2v6l9-4z"/>',
  '<path d="M16 2l5 9 9 5-9 5-5 9-5-9-9-5 9-5z"/>',
  '<path d="M3 6h7l6 12 6-12h7L16 29z"/>',
  '<path d="M4 26V6h5l14 12V6h5v20h-5L9 14v12z"/>',
  '<path d="M3 24L15 4h7L10 24zm11 0 9-15 4 6-5 9z"/>',
  '<g fill="none" stroke="currentColor" stroke-width="3"><circle cx="12" cy="16" r="9"/><circle cx="20" cy="16" r="9"/></g>',
  '<path d="M16 2l4 9 10-2-7 8 5 9-10-4-6 8-1-10-10-3 10-5z"/>'
];
function emblem(row){
  const index=[...row.slug].reduce((sum,char)=>(sum*31+char.charCodeAt(0))>>>0,0);
  const variant=row.rank<=8?row.rank-1:index%8;
  const color=['#ff876b','#af9aff','#59e0b7','#77baff','#f6ce74','#ec92c8','#bbcada','#89d9fb'][variant];
  return `<span class="emblem" style="color:${color}"><svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${glyphs[variant]}</svg></span>`;
}
function growth(row){
  const change=row.change_7d;
  return change===null?'—':`<span class="${change<0?'down':'up'}">${change>0?'+':''}${change.toFixed(2)}%</span>`;
}
const fields=['q','cat','chain','min','sort'];
function options(id,values){
  [...new Set(values)].sort().forEach(value=>get('#'+id).add(new Option(value,value)));
}
options('cat',data.rows.map(row=>row.category));options('chain',data.rows.flatMap(row=>row.chains));
const sorts={rank:'implied_value_usd',value:'implied_value_usd',tvl:'tvl_usd',growth:'change_7d',priority:'farm_priority'};
let params=new URLSearchParams(location.search);
const url=query=>location.pathname+(query.size?'?'+query:'');
function selectRows(){
  const key=sorts[params.get('sort')]||sorts.rank;
  const query=(params.get('q')||'').trim().toLowerCase();
  return data.rows.filter(row=>(!params.has('cat')||row.category===params.get('cat'))&&
    (!params.has('chain')||row.chains.includes(params.get('chain')))&&
    (!params.has('watch')||row.watchlist)&&row.tvl_usd>=Number(params.get('min'))*1e6&&
    `${row.name} ${row.slug}`.toLowerCase().includes(query))
    .sort((left,right)=>(right[key]??-Infinity)-(left[key]??-Infinity)||left.rank-right.rank);
}
function renderBoard(){
  const rows=selectRows();
  summary(rows);
  get('#count').textContent=`${rows.length} of ${data.rows.length}`;
  get('#reset').hidden=!params.size;
  get('#empty').hidden=!!rows.length;
  all('[data-sort]').forEach(button=>{
    const active=button.dataset.sort===(params.get('sort')||'rank');
    button.classList.toggle('active',active);
    button.closest('th').setAttribute('aria-sort',active?button.dataset.sort==='rank'?'ascending':'descending':'none');
  });
  const ceiling=Math.max(...rows.map(row=>row.implied_high_usd));
  const floor=Math.min(...rows.map(row=>row.implied_low_usd));
  const position=value=>100*Math.log(value/floor)/Math.log(ceiling/floor);
  get('tbody').innerHTML=rows.map(row=>{
    const link=new URLSearchParams(params);link.set('slug',row.slug);
    const low=position(row.implied_low_usd),high=position(row.implied_high_usd);
    const range=money(row.implied_low_usd)+' – '+money(row.implied_high_usd);
    return `<tr><td><span class="rank ${row.rank<=3?'top':''}">${String(row.rank).padStart(2,'0')}</span></td>
      <td><a href="?${escapeText(link)}">${emblem(row)}<strong>${escapeText(row.name)}</strong>${row.watchlist?'<span title="Watchlist" aria-label="Watchlist">'+icon('star')+'</span>':''}</a></td>
      <td>${escapeText(row.category)}</td><td title="${escapeText(row.chains.join(', '))}">${row.chains.length}</td>
      <td>${money(row.tvl_usd)}</td><td>${growth(row)}</td><td title="${row.peer_count} category peers">${times(row.peer_multiple)}</td>
      <td><div class="estimate" title="${range}"><strong>${money(row.implied_value_usd)}</strong><span class="range" aria-label="${range}"><i style="left:${low}%;width:${high-low}%"></i></span></div></td>
      <td><div class="score"><span><i style="width:${row.farm_priority}%"></i></span>${row.farm_priority}</div></td>
      <td><span class="tier" title="$${row.capital_usd} ceiling">${row.capital_tier}</span></td><td>${icon('next')}</td></tr>`;
  }).join('');
}
function update(){
  params=new URLSearchParams();
  fields.forEach(key=>{const value=get('#'+key).value;if(value&&value!=='rank')params.set(key,value)});
  if(get('#watch').ariaPressed==='true')params.set('watch','1');
  history.replaceState(null,'',url(params));renderBoard();
}
function restore(){
  fields.forEach(key=>{const field=get('#'+key);field.value=params.get(key)||'';if(field.selectedIndex===-1)field.selectedIndex=0});
  get('#watch').ariaPressed=String(params.get('watch')==='1');update();
}
fields.forEach(key=>get('#'+key).oninput=update);
get('#watch').onclick=()=>{get('#watch').ariaPressed=String(get('#watch').ariaPressed!=='true');update()};
get('#reset').onclick=get('#empty button').onclick=()=>{params=new URLSearchParams();restore()};
all('[data-sort]').forEach(button=>button.onclick=()=>{get('#sort').value=button.dataset.sort;update()});
get('tbody').onclick=event=>{if(!event.target.closest('a'))event.target.closest('tr')?.querySelector('a').click()};

function audit(row){
  const {momentum,maturity,breadth}=row.factors;
  const entries=[['Peer multiple',row.peer_count+' category peers',row.peer_multiple,row.peer_multiple/data.globalMedian],
    ['Momentum',growth(row)+' over 7d',momentum,momentum],['Maturity',row.age_days===null?'Unknown age':row.age_days+' days tracked',maturity,maturity],
    ['Breadth',row.chains.length+' chains',breadth,breadth]];
  return entries.map(([name,reason,value,relative])=>{
    const extent=Math.min(50,Math.abs(relative-1)*115);
    return `<div class="factor"><strong>${name}</strong><span>${reason}</span><div class="axis"><i style="left:${relative<1?50-extent:50}%;width:${extent}%"></i></div><b>${times(value)}</b></div>`;
  }).join('').replace('1 category peers','1 category peer');
}
function detail(row){
  get('#home').hidden=true;get('#detail').hidden=false;
  document.title=row.name+' — Parallax';
  params.delete('slug');
  const peers=data.peers.filter(peer=>peer.category===row.category);
  const local=peers.length?`${times(row.category_median)} category median (${peers.length}): ${peers.slice(0,3).map(peer=>escapeText(peer.name)).join(', ')}${peers.length>3?'…':''}.`:'No category peers. Using the global median.';
  get('#detail').innerHTML=`<div class="line trail"><a href="${escapeText(url(params))}">${icon('back')} Launch board</a> / Rank #${row.rank}</div>
  <div class="line identity">${emblem(row)}<h1>${escapeText(row.name)}</h1><span>${escapeText(row.category)}</span>${row.watchlist?`<b>${icon('star')} Watchlist</b>`:''}<small>Snapshot records no token</small></div>
  <div class="columns"><div class="panel valuation">
    <div class="line"><span class="eyebrow">${icon('pulse')} Implied value</span><button class="grade">Confidence ${row.confidence}</button></div>
    <div class="total">${money(row.implied_value_usd)}</div>
    <div class="bounds"><span></span></div><div class="line limits">${money(row.implied_low_usd)}<span>Scenario range</span>${money(row.implied_high_usd)}</div>
    <div class="facts"><span>TVL<strong>${money(row.tvl_usd)}</strong></span><span>7d growth<strong>${growth(row)}</strong></span><span>Listed<strong>${escapeText(row.listed_at??'Unknown')}</strong></span></div>
    <h2>Value breakdown</h2><p>TVL × peer multiple × momentum × maturity × breadth</p>
    ${audit(row)}<div class="note">${local} Shrunk toward ${times(data.globalMedian)} across ${data.peers.length} trading references. <button class="explain">See model</button></div>
    <h3>Networks · ${row.chains.length}</h3><p>${row.chains.map(escapeText).join(' · ')}</p>
  </div><div class="panel plan">
    <div class="line"><h2>Farm plan</h2><span class="priority">${icon('target')} Priority ${row.farm_priority}/100</span></div>
    <div class="facts"><span>Capital cap<strong>$${row.capital_usd} · ${row.capital_tier}</strong></span><span>Gas & fees<strong>≤ $${row.fee_budget_usd}</strong></span><span>Duration<strong>${row.weeks} weeks</strong></span><span>Active time<strong>${row.minutes} min</strong></span></div>
    ${row.farm_steps.map((step,index)=>`<label class="task"><input type="checkbox"><span class="number">0${index+1}</span><span><span class="line"><strong>${escapeText(row.step_labels[index])}</strong><small>${escapeText(row.step_costs[index])}</small><small>${icon('clock')} ${escapeText(row.step_times[index])}</small></span><span class="copy">${escapeText(step)}</span></span></label>`).join('')}
    <div class="risk"><b>Risk check</b> ${escapeText(row.risk_note)}</div>
  </div></div>`;
  get('.grade').onclick=get('.explain').onclick=openGuide;
  all('.task input').forEach((box,index)=>{
    const key=`parallax:${data.as_of}:${row.slug}:${index}`;
    try{box.checked=localStorage.getItem(key)==='1'}catch{}
    box.onchange=()=>{try{localStorage.setItem(key,box.checked?'1':'0')}catch{}};
  });
}
function openGuide(){
  get('#guide').innerHTML=`<div class="line"><h2 id="modelTitle">How Parallax ranks launches</h2><button aria-label="Close">${icon('close')}</button></div>
  <p>DefiLlama · ${date} UTC. All ${data.watchSize} watchlist entries plus ${data.rows.length-data.watchSize} screened records below ${money(data.floor_usd)} TVL. The snapshot records no token for these rows; this is not proof of absence.</p>
  <div class="note">Implied market cap = TVL × peer multiple × momentum × maturity × breadth</div>
  <h3>Peer multiple · ${times(data.globalMedian)} global anchor</h3>
  <p>${data.peers.length} records with token identifiers, positive market cap and TVL supply MCap/TVL ratios. Cap each raw ratio at 3× before computing medians: ratios above 3× often come from tiny tracked TVL, so winsorizing them prevents a handful of denominator-driven outliers from steering a category. Blend category and global medians in log space with category weight n/(n+6), where n is the category peer count. Six peers give equal weight; no category peers means global only. Clamp the resulting multiple to 0.04–1.50×.</p>
  <h3>Adjustments</h3><p>Momentum = 1 + 0.22 tanh(7d % / 20); positive or negative flows move value modestly, and missing growth is neutral. Maturity = 0.82 + 0.26 (1 − exp(−days tracked / 365)); longer observable history earns a diminishing credibility premium, not higher launch odds. Unknown age gets 0.94×. Breadth = 1 + 4% × ln(chain count), capped at 1.12×. The bars show each multiplier relative to neutral (1×), or the global peer anchor for the category multiple.</p>
  <h3>Scenarios, not forecasts</h3><p>Multiply by exp(±s). Width s = 0.24 + 0.36 × global weight + 0.10 × absolute momentum adjustment / 0.22. Add 0.12 for less than 90 days or unknown age and 0.08 for missing growth. Confidence grades the input support: A below 0.42, B below 0.56, C otherwise. Not a statistical interval. Table ranges share a log scale within results.</p>
  <h3>Farm priority</h3><p>Log-scaled value density: implied cap ÷ ((capital ceiling + fee budget) × active minutes), rescaled from the board's lowest to highest density as 0–100. A nonlinear scale shows relative differences without saturating most large rows. Higher means more modeled value per dollar-minute, not expected return. Plans are illustrative, not verified offers. Check current availability and terms. Budgets are ceilings, not quotes.</p>
  <h3>Trading references · excluded from ranking</h3><p>Strip selects the largest-market-cap references with raw ratios from 0.02× through 3×. The full set below shows the raw ratio on hover and the winsorized value used for calibration.</p><table><thead><tr><th>Name</th><th>Category</th><th>Market cap</th><th>Ratio used</th></tr></thead><tbody>${data.peers.map(peer=>`<tr><td>${escapeText(peer.name)}</td><td>${escapeText(peer.category)}</td><td>${money(peer.mcap_usd)}</td><td title="Raw ratio: ${times(peer.raw_ratio)}">${times(peer.ratio)}${peer.winsorized?'<small class="cap-tag">capped</small>':''}</td></tr>`).join('')}</tbody></table>`;
  get('#guide button').onclick=()=>get('dialog').close();get('dialog').showModal();get('dialog').scrollTop=0;
}
get('#method').onclick=get('#calibration').onclick=openGuide;
const selected=data.rows.find(row=>row.slug===params.get('slug'));
if(selected)detail(selected);else restore();
document.onkeydown=event=>{
  if(get('dialog').open)return;
  if(event.key==='Escape'&&selected)get('.trail a').click();
  if(event.key==='/'&&!selected&&event.target!==get('#q')){event.preventDefault();get('#q').focus()}
};
