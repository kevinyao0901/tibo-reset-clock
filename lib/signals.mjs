import {parsePost,pacificDay} from './parse.mjs';

const HOUR=3600000;
export function postTime(id){
  return new Date(Number(BigInt(id)>>22n)+1288834974657).toISOString();
}

// Classify original text alone. No labels, engagement or hindsight from event summaries.
export function postSignal(post){
  if(!/^\d{18,19}$/.test(post?.id)||typeof post.text!=='string')return null;
  const text=post.text.replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim();
  if(!/\bresets?\b|\bwill be propagated by\b/i.test(text)||/\bbanked\b|\bbanking\b|\breset cards?\b/i.test(text))return null;
  const at=postTime(post.id);
  const signal={id:post.id,at};
  if(!/\b(?:tomorrow|tonight|landing|lands|will|going to|by|before|around|at \d|next (?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i.test(text))return signal;
  if(/\b(?:landed|done|completed|already|was reset|has been reset)\b/i.test(text)&&!/\btomorrow\b/i.test(text))return signal;
  const [target]=parsePost({id:post.id,text,created_at:at});
  if(target?.at&&target.at>at)signal.until=target.at;
  if(target?.date)signal.day=target.date;
  return signal;
}

export function collectPosts(items){
  const posts=new Map();
  for(const row of items){
    if(row.source_channel!=='x'||row.post_verification!=='agent_direct_view'||row.revision_count!==0||
      !/^\d{18,19}$/.test(row.id)||row.url!=='https://x.com/thsottiaux/status/'+row.id||
      typeof row.text!=='string'||!row.text.trim())continue;
    const at=Date.parse(postTime(row.id)),seen=Date.parse(row.first_seen_at);
    if(!(Math.abs(Date.parse(row.published_at)-at)<60000)||!Number.isFinite(seen))continue;
    const cue=postSignal(row);
    posts.set(row.id,{at,signal:cue&&{...cue,seen:new Date(Math.max(at,seen)).toISOString()}});
  }
  const sorted=[...posts.values()].sort((a,b)=>a.at-b.at);
  if(!sorted.length)throw new Error('No verified X posts');
  return {source:'https://www.codexreset-news.com/tibo?lang=en',scanned:items.length,count:sorted.length,
    first:new Date(sorted[0].at).toISOString(),last:new Date(sorted.at(-1).at).toISOString(),
    signals:sorted.map(p=>p.signal).filter(Boolean)};
}

export function activePosts(signals,now,instant=false,lastVerified=0){
  let mention=null,advance=null;
  for(const s of signals){
    const posted=Date.parse(s.at);
    if(!(posted<now&&posted>now-36*HOUR&&(instant||Date.parse(s.seen)<now)))continue;
    if(!mention||s.at>mention.at)mention=s;
    if(posted<=lastVerified||advance&&s.at<=advance.at)continue;
    if(Date.parse(s.until)>now||s.day&&s.day>=pacificDay(now)&&s.day<=pacificDay(now+24*HOUR))advance=s;
  }
  return {mention,advance};
}
