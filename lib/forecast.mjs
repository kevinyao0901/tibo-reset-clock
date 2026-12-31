import { sourceScore } from './performance.mjs';
import { MIRROR_SOURCE, readMirror } from './mirror.mjs';

const maxAge=30*60000;
const percent=n=>Number.isFinite(n)&&n>=0&&n<=100;
const sourceLink=url=>typeof url==='string'&&/^https:\/\/x\.com\/thsottiaux\/status\/\d{18,19}$/.test(url)?url:null;

function windowEstimate(data,hours){
  const number=data['rounded_'+hours+'h'];
  if(!percent(number))throw new Error('Invalid forecast percentage');
  const range=data['range_'+hours+'h'];
  let bounds=null;
  if(Number.isFinite(range?.lower)&&Number.isFinite(range?.upper)&&range.lower>=0&&range.upper<=1&&
    range.lower<=range.upper&&Math.round(100*range.lower)<=number&&Math.round(100*range.upper)>=number){
    bounds=[Math.round(100*range.lower),Math.round(100*range.upper)];
  }
  const baseline=data['model_'+hours+'h'];
  return {hours,number:Math.round(number),bounds,baseline:percent(baseline)?Math.round(baseline):null};
}

// Only top-level odds refer to the next reset. reset_outlook also includes
// banked grants, which are outside the scope of this calendar.
export function parseForecast(raw){
  const stamp=Date.parse(raw?.updated_at);
  if(!Number.isFinite(stamp)||!raw?.probabilities||raw.stale===true)throw new Error('Missing forecast');
  const windows=[24,48].map(h=>windowEstimate(raw.probabilities,h));
  if(windows[1].number<windows[0].number)throw new Error('Inconsistent forecast');
  const official=raw.official_signal;
  const hint=raw.tease_signal;
  const live=signal=>!!signal&&signal.active!==false;
  const signal=live(official)?'commitment':live(hint)?'hint':
    windows.some(w=>w.baseline!==null&&w.baseline!==w.number)?'adjusted':'history';
  const evidence=signal==='commitment'?official:signal==='hint'?hint:null;
  const url=sourceLink(evidence?.url)||sourceLink(evidence?.tweet_url)||sourceLink(evidence?.post?.url);
  const confidence=['low','medium','high'].includes(raw.confidence)?raw.confidence:null;
  const sample=raw.wait_comparison?.sample;
  return {stamp,windows,confidence,signal,url,backtest:sourceScore(raw),
    intervals:Number.isInteger(sample)&&sample>0&&sample<=500?sample:null};
}

export function currentForecast(forecast,now,lastEvent){
  if(!forecast||!Number.isFinite(forecast.stamp)||now-forecast.stamp>maxAge||forecast.stamp-now>120000)return false;
  // If the feed knows about an announcement or completion the model hasn't
  // ingested yet, avoid presenting old odds as a new prediction.
  return !(lastEvent>forecast.stamp);
}

export async function fetchForecast(options){
  return parseForecast(await readMirror(MIRROR_SOURCE+'api/forecast',options));
}
