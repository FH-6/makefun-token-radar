import {plan} from './plans.ts';

export type Protocol = {
  slug:string; name:string; category:string|null; chains:string[]; tvl_usd:number;
  listed_at:string|null; change_7d:number|null; gecko_id:string|null; symbol:string|null; mcap_usd:number|null;
};
type Snapshot = {protocols:Protocol[]; watchlist:string[]; floor_usd:number; as_of:string};
const excluded = new Set(['Bridge','Canonical Bridge','Liquid Staking','Liquid Restaking','Restaked BTC','CEX']);
const product = /\b(wrapped|staked|staking|bridged)\b|^(binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)|(?:v\d+(?:\.\d+)*|\s+\d+\.\d+)$/i;
const PEER_RATIO_CAP = 3;

function median(values:number[]) {
  const ordered = values.toSorted((left,right)=>left-right);
  return (ordered[Math.floor((ordered.length-1)/2)] + ordered[Math.floor(ordered.length/2)])/2;
}

export function evaluate({protocols,watchlist,floor_usd,as_of}:Snapshot) {
  const peers = protocols.flatMap(record=>{
    const {name,category,symbol,gecko_id,tvl_usd,mcap_usd,slug}=record;
    if (!(symbol || gecko_id) || !mcap_usd || mcap_usd<=0 || tvl_usd<=0) return [];
    const raw_ratio=mcap_usd/tvl_usd;
    return [{name,category,slug,symbol,mcap_usd,tvl_usd,raw_ratio,ratio:Math.min(PEER_RATIO_CAP,raw_ratio),winsorized:raw_ratio>PEER_RATIO_CAP}];
  }).sort((left,right)=>right.mcap_usd-left.mcap_usd);
  if (!peers.length) throw Error('No usable reference market');
  const globalMedian = median(peers.map(peer=>peer.ratio));
  const watched = new Set(watchlist);
  const candidates = protocols.filter(record=>watched.has(record.slug) || (
    record.gecko_id===null && record.symbol===null && record.tvl_usd<floor_usd &&
    !excluded.has(record.category ?? '') && !product.test(record.name)
  ));
  const categoryCalibration=new Map<string,{count:number;median:number;weight:number;multiple:number}>();
  for(const category of new Set(candidates.map(record=>record.category??'Other'))){
    const ratios=peers.filter(peer=>peer.category===category).map(peer=>peer.ratio);
    const count=ratios.length;
    const local=count?median(ratios):globalMedian;
    const weight=count/(count+6);
    const multiple=Math.min(1.5,Math.max(.04,globalMedian**(1-weight)*local**weight));
    categoryCalibration.set(category,{count,median:local,weight,multiple});
  }
  const rows = candidates.map(record=>{
    const {slug,name,chains,tvl_usd,change_7d,listed_at}=record;
    const category=record.category ?? 'Other';
    const {count,median:local,weight,multiple}=categoryCalibration.get(category)!;
    const age=listed_at ? Math.max(0,(Date.parse(as_of)-Date.parse(listed_at))/86400000) : null;
    const momentum=1+.22*Math.tanh((change_7d??0)/20);
    const maturity=age===null ? .94 : .82+.26*(1-Math.exp(-age/365));
    const breadth=1+Math.min(.12,.04*Math.log(Math.max(1,chains.length)));
    const value=Math.max(1,Math.round(tvl_usd*multiple*momentum*maturity*breadth));
    const spread=.24+.36*(1-weight)+.08*Number(change_7d===null)+.12*Number((age??0)<90)+.1*Math.abs(momentum-1)/.22;
    const farm=plan(record,age);
    const density=value/((farm.capital_usd+farm.fee_budget_usd)*farm.minutes);
    return {slug,name,category,chains,tvl_usd,change_7d,listed_at,age_days:age,watchlist:watched.has(slug),
      implied_value_usd:value,implied_low_usd:Math.round(value*Math.exp(-spread)),implied_high_usd:Math.round(value*Math.exp(spread)),
      peer_count:count,peer_multiple:multiple,category_median:count?local:null,factors:{momentum,maturity,breadth},
      confidence:spread<.42?'A':spread<.56?'B':'C',...farm,density,rank:0,farm_priority:0};
  }).sort((left,right)=>right.implied_value_usd-left.implied_value_usd || (left.slug<right.slug?-1:1));
  const densities=rows.map(row=>row.density);
  const minimumDensity=Math.min(...densities);
  const logSpan=Math.log(Math.max(...densities)/minimumDensity);
  rows.forEach((row,index)=>{
    row.rank=index+1;
    row.farm_priority=logSpan?Math.round(100*Math.log(row.density/minimumDensity)/logSpan):50;
  });
  if (rows.filter(row=>row.watchlist).length!==watched.size) throw Error('Watchlist mismatch');
  const representatives=peers.filter(peer=>peer.raw_ratio>=.02&&peer.raw_ratio<=PEER_RATIO_CAP).slice(0,4);
  return {rows,as_of,floor_usd,peers,representatives,peerRatioCap:PEER_RATIO_CAP,globalMedian,scanned:protocols.length,watchSize:watched.size,
    median:median(rows.map(row=>row.implied_value_usd)),total:rows.reduce((sum,row)=>sum+row.implied_value_usd,0)};
}
