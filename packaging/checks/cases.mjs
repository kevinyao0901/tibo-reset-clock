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
check('question',feed([],[tweet(id,'Reset tomorrow?')]),'u'+id);
check('ordinary post',feed([],[tweet(id,'Thanks for watching!')]),'');
check('old announcement',feed([row(old)]),'');
check('future observation',feed([row(id,{...measured,observed_at:'2027-01-01T04:00:00Z'})]),'');
check('archive',feed([row(id,{source:'archive'})]),'');
check('banked',feed([row(id,{banked_grant:true})]),'');
check('non-global',feed([row(id,{scope:'team'})]),'');
check('stale feed',{...announce,stale:true},'reject');
check('expired snapshot',{...announce,fetched_at:new Date(ago).toISOString()},'reject');
check('wrong feed',{...announce,profile:{handle:'unrelated'}},'reject');
for(const text of ['Reset will come in 24hours','Reset will come in 24 hours','Codex will reset in 24h','Reset within the next 90 minutes','Another reset 24 hours from now']){
  check(text,feed([],[tweet(id,text)]),'a'+id);
}
for(const text of ['Reset in 24h or 48h','Reset in 2 hours and 30 minutes','Reset in 24 hours or 48 hours','Potential reset in 24h','We may reset tomorrow','Hopefully a reset in 24h','Maybe a reset tomorrow?','Reset soon 👀','What if we reset in 24 hours?','Codex limits 👀','Reset in 24h if capacity allows','Should we reset tomorrow?']){
  check(text,feed([],[tweet(id,text)]),'u'+id);
}
for(const text of ['Refresh the page','Reset your password in 24h','No reset tomorrow','Password reset tomorrow','Reset already completed','Banked reset tomorrow','Reset cancelled','Good morning']){
  check(text,feed([],[tweet(id,text)]),'');
}
check('vague original takes priority over a mirror classification',feed([row(id)],[tweet(id,'Reset soon 👀')]),'u'+id);
check('uncertain ignored without opting in',feed([],[tweet(id,'Reset soon?')]),'',[],0);
check('uncertain once per post',feed([],[tweet(id,'Reset soon?')]),'',['a'+id]);
check('unknown author cannot trigger a review',feed([],[{...tweet(id,'Reset soon?'),url:'https://x.com/other/status/'+id}]),'');
check('ambiguous row never uses a summary as an original',feed([row(id,{summary:'Maybe a reset tomorrow?'})]),'');
check('device announcement off, next day observation on',confirmed,'c'+id,[],0,ago);
// Replay consecutive polls with persistent seen keys, including across a full day.
const start=Date.parse('2027-01-07T10:37:00+09:00');
const signal=String((BigInt(start)-1288834974657n)<<22n);
for(const [series,text,kind] of [['precise','Reset will come in 24hours','a'],['review','Potential reset in 24h?','u'],['deadline','Codex reset tomorrow by 6pm PST','a']]){
  for(const [minutes,expected] of [[3,kind+signal],[6,''],[10,''],[1440,''],[1451,'c'+signal],[1463,'']]){
    const instant=start+minutes*60000;
    const events=minutes>=1451?[row(signal,{...measured,observed_at:new Date(start+1451*60000).toISOString()})]:[];
    const data={...feed(events,[tweet(signal,text)]),fetched_at:new Date(instant).toISOString()};
    cases.push(JSON.stringify({name:series+' +'+minutes+' min',series,now:instant,ann:start-60000,obs:start-60000,
      seen:[],data:JSON.stringify(data),expected}));
  }
}
writeFileSync(process.argv[2],cases.join('\n')+'\n');
