import {writeFileSync} from 'node:fs';
const now=Date.parse('2026-12-30T02:02:00.000Z');
const ago=now-3600000;
const id='2138086935554113935',old='2137714741552595054';
const tweet=(id,text)=>({id,url:'https://x.com/thsottiaux/status/'+id,text});
const row=(id,fields)=>({...tweet(id,''),source:'live',group:'reset',scope:'global',announcement_state:'announced',...fields});
const measured={source:'operator-observed',observation_result:'reset_observed',observed_at:'2026-12-30T01:48:51.000Z'};
const feed=(events=[],tweets=[])=>({events,tweets,profile:{handle:'thsottiaux'},fetched_at:new Date(now).toISOString(),stale:false});
const announce=feed([row(id)]),confirmed=feed([row(id,measured)]);
const cases=[];
function check(name,data,expected,seen=[],ann=ago,obs=ago){
  cases.push(JSON.stringify({name,now,ann,obs,expected,seen,data:JSON.stringify(data)}));
}
check('announcement',announce,'a'+id);
// Post age is measured from the X timestamp. Ten minutes is a delivery
// goal, never a hold-off or a cut-off for a newly detected announcement.
for(const seconds of [0,1,299,599,600,601,901]){
  const freshId=String((BigInt(now-seconds*1000)-1288834974657n)<<22n);
  check('first detection at '+seconds+' seconds',feed([],[tweet(freshId,'Codex limits will reset today by 6pm PST')]),'a'+freshId);
}
check('a local forecast alone is not an announcement',{...feed(),forecasts:[{at:new Date(now).toISOString(),p:.92}]},'');
check('no second alert after a post has already been detected',feed([],[tweet(id,'Codex reset tomorrow')]),'',['a'+id]);
check('repeat announcement',announce,'',['a'+id]);
check('expired deadline without observation',announce,'',['a'+id]);
check('confirmation after alert',confirmed,'c'+id,['a'+id]);
check('delayed sync sends only the observed state',confirmed,'c'+id);
check('confirmation repeated',confirmed,'',['c'+id]);
check('no replay on opt in',confirmed,'',[],now,now);
check('announcements disabled',announce,'',[],0);
check('observations disabled',confirmed,'',[],ago,0);
check('confirmation on preview',feed([row(old,{...measured,preview:true})]),'c'+old);
check('confirmation also assigned to final post',confirmed,'',['t'+Date.parse(measured.observed_at)]);
check('out of order snapshot',announce,'',['a'+id,'c'+id]);
check('date-only original post',feed([],[tweet(id,'Tomorrow = Reset')]),'a'+id);
check('other author',feed([],[{...tweet(id,'Tomorrow = Reset'),url:'https://x.com/others/status/'+id}]),'');
check('question',feed([],[tweet(id,'Reset tomorrow?')]),'');
check('ordinary post',feed([],[tweet(id,'Thanks for watching!')]),'');
check('old announcement',feed([row(old)]),'');
check('future observation',feed([row(id,{...measured,observed_at:'2027-01-01T04:00:00Z'})]),'');
check('archive',feed([row(id,{source:'archive'})]),'');
check('banked',feed([row(id,{banked_grant:true})]),'');
check('non-global',feed([row(id,{scope:'team'})]),'');
check('stale feed',{...announce,stale:true},'reject');
check('expired snapshot',{...announce,fetched_at:new Date(ago).toISOString()},'reject');
check('wrong feed',{...announce,profile:{handle:'unrelated'}},'reject');
writeFileSync(process.argv[2],cases.join('\n')+'\n');
