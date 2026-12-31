import {dayKey} from './ui.js';

const DAY=86400000;
const dateKey=ms=>new Date(ms).toISOString().slice(0,10);

// Join on the post, never on the day. Multiple resets in one day are possible.
export function historyEntries(events,archive,zone,now){
  const seen=new Set(),byDay=new Map();
  const today=dayKey(now,zone);
  function put(item,day){
    if(!day||day>today||seen.has(item.id))return;
    seen.add(item.id);
    if(!byDay.has(day))byDay.set(day,[]);
    byDay.get(day).push(item);
  }
  for(const e of events){
    if(e.source!=='mirror'||!e.verifiedAt||!(Date.parse(e.verifiedAt)<=now))continue;
    put(e,dayKey(e.verifiedAt,zone));
    if(e.previewUrl)seen.add('x-'+e.previewUrl.split('/').pop());
  }
  for(const e of archive){
    if(e.source==='mirror'&&e.type==='archive')put(e,e.date);
  }
  return byDay;
}

export function historyGrid(byDay,today,period){
  // Generate ISO calendar days in UTC so the viewer's DST cannot create or skip a tile.
  const rolling=period==='365'||period==='90';
  const until=rolling?Date.parse(today):Date.UTC(Number(period),11,31);
  const start=rolling?until-(Number(period)-1)*DAY:Date.UTC(Number(period),0,1);
  const monday=start-((new Date(start).getUTCDay()+6)%7)*DAY;
  const weeks=Math.ceil(((until-monday)/DAY+1)/7);
  const cells=[],months=[];
  let total=0,measured=0;
  const first=[...byDay.keys()].sort()[0];
  for(let i=0;i<weeks*7;i++){
    const ts=monday+i*DAY;
    const day=dateKey(ts);
    const pad=ts<start||ts>until;
    if(!pad&&(ts===start||day.endsWith('-01'))){
      const col=Math.floor(i/7);
      const last=months.at(-1);
      if(last&&col-last.col<(rolling&&period==='90'?2:3))months.pop();
      if(col<weeks-1)months.push({col,month:Number(day.slice(5,7))});
    }
    const items=pad||day>today?[]:byDay.get(day)||[];
    const exact=items.filter(e=>e.verifiedAt).length;
    total+=items.length;measured+=exact;
    const kind=pad?'pad':day>today?'future':(!first||day<first)?'unknown':
      items.length>1?'multi':exact?'measured':items.length?'archived':'empty';
    cells.push({day,kind,items});
  }
  return {months,cells,total,measured,weeks,from:dateKey(start),to:dateKey(until)};
}
