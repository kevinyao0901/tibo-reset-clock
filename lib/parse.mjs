const PACIFIC = 'America/Los_Angeles';
const clocks = new Map();

function parts(date, zone) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-US', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }));
  return Object.fromEntries(clocks.get(zone).formatToParts(date)
    .filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
}

export function pacificDay(date) {
  const p = parts(new Date(date), PACIFIC);
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).toISOString().slice(0, 10);
}

function targetDay(postedAt, text, zone) {
  const p = parts(new Date(postedAt), zone);
  const day = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const weekday = text.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
  const date = text.match(/\b(\d{4})-(\d\d)-(\d\d)\b/);
  if (date) {
    const value = Date.parse(date[0] + 'T00:00:00Z');
    return Number.isFinite(value) && new Date(value).toISOString().startsWith(date[0]) ? date[0] : null;
  }
  // Do not silently assume the post's date when a different calendar date is specified.
  if (/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d|\b\d{1,2}\/\d{1,2}\b|\b(?:yesterday|next week|day after tomorrow)\b/i.test(text)) return null;
  if (/\btomorrow\b|明天/i.test(text)) day.setUTCDate(day.getUTCDate() + 1);
  else if (weekday) {
    const index = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(weekday[1].toLowerCase());
    const offset = (index - day.getUTCDay() + 7) % 7;
    day.setUTCDate(day.getUTCDate() + (offset || (/\bnext\b/i.test(text) ? 7 : 0)));
  }
  return day.toISOString().slice(0, 10);
}

function utcAt(day, hour, minute, label) {
  const wall = Date.parse(day + 'T00:00Z') + (hour * 60 + minute) * 60000;
  const offsets = { UTC: [0], GMT: [0], PST: [8], PDT: [7], PT: [7, 8] };
  const candidates = offsets[label].map(offset => wall + offset * 3600000).filter(time => {
    if (label !== 'PT') return true;
    const p = parts(new Date(time), PACIFIC);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) === wall;
  });
  // Avoid inventing a time in the missing or repeated hour on a DST boundary.
  return candidates.length === 1 ? new Date(candidates[0]).toISOString() : null;
}

const clock = /\b(?:(by|before|around|about|at|approximately|no later than)\s+)?(?:(\d{1,2})(?::(\d\d))?\s*(am|pm)?|(midnight|noon))\s*(PST|PDT|PT|UTC|GMT)\b/gi;
const excluded = /\b(?:banked|banking|reset cards?|password|factory reset|reset button|reset link|maybe|perhaps|might|could|wish|would|what if|how about|should we|cancel(?:led|ed)?|postponed|unlikely|rumou?r|no reset|not resetting|not going to|no plans|won['’]t|will not|didn['’]t|cannot|can['’]t|not until|not a reset|isn['’]t|wasn['’]t)\b|\?/i;

// Relative offsets are elapsed time from the X post, including across DST.
const duration=/\b(?:(?:in|within|over)\s+(?:the\s+next\s+)?(?:about\s+|roughly\s+|around\s+|approximately\s+|~\s*)?(\d{1,4}(?:\.\d+)?)\s*(minutes?|mins?|m|hours?|hrs?|h|days?|d)\b|(\d{1,4}(?:\.\d+)?)\s*(minutes?|mins?|m|hours?|hrs?|h|days?|d)\s+(?:from now|later)\b)/gi;
function relativeTime(text,postedAt) {
  const matches=[...text.matchAll(duration)];
  if(matches.length!==1||/\b(?:every|each|ago|last reset|already|landed|completed|done)\b/i.test(text))return;
  const [phrase,a,u,b,v]=matches[0],unit=(u||v)[0].toLowerCase();
  const ms=Math.round(Number(a||b)*({d:86400000,h:3600000,m:60000})[unit]);
  if(!(ms>0&&ms<=31*86400000))return;
  const precision=/^(within|over)/i.test(phrase)?'before':/about|roughly|around|approximately|~/i.test(phrase)?'around':'at';
  return {at:new Date(Date.parse(postedAt)+ms).toISOString(),precision,phrase};
}

export function parsePost(post) {
  if (!/^\d{1,20}$/.test(post?.id) || typeof post.text !== 'string' || !Number.isFinite(Date.parse(post.created_at))) return [];
  const text = post.text.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (/\b(?:potential(?:ly)?|possibly|probably|tentative(?:ly)?|considering|unsure|hope(?:fully)?|planning to|not sure|uncertain|unconfirmed|speculating|maybe later|may(?!\s+\d)|thinking about|if|unless|or\s+(?:in\s+)?\d+[a-z]*|or tomorrow|or today)\b|\b\d+\s*[-–]\s*\d+\s*(?:hours?|hrs?|h|days?|minutes?)\b|\b\d+\s*(?:days?|d|hours?|hrs?|h)\s*(?:and\s+)?\d+\s*(?:hours?|hrs?|h|minutes?|min|m)\b|可能|也许|？/i.test(text)) return [];
  if (excluded.test(text) || (!post.resetContext && !/\bresets?\b|重置|\b(?:will|should) be propagated by\b/i.test(text))) return [];
  const base = {
    id: 'x-' + post.id, postedAt: new Date(post.created_at).toISOString(),
    tweetUrl: 'https://x.com/thsottiaux/status/' + post.id, source: 'mirror'
  };
  const matches = [...text.matchAll(clock)];
  if (matches.length > 1) return [];
  const relative=relativeTime(text,base.postedAt);
  if (!matches.length) {
    if(relative){
      const {at,precision,phrase}=relative;
      return [{...base,type:'deadline',at,precision,dateBasis:'relative',relative:phrase,
        title:precision==='before'?'Codex 重置截止时间':precision==='around'?'Codex 预计重置时间':'Codex 重置预告',
        detail:'从原帖发布时间按“'+phrase+'”推算。'}];
    }
    if (!/\b(?:tomorrow|today|tonight|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b|明天|今天/i.test(text)) return [];
    if (/\b\d{1,2}(?::\d{2}|\s*(?:am|pm))\b/i.test(text)) return [];
    if (/\b(?:done|landed|completed|already)\b/i.test(text) && !/\btomorrow\b/i.test(text)) return [];
    const date = targetDay(base.postedAt, text, PACIFIC);
    return date ? [{ ...base, type: 'day', date, eventZone: PACIFIC, precision: 'day',
      title: 'Codex 重置预告', detail: 'Tibo 只公布了太平洋时间的日期，具体时刻待定。' }] : [];
  }
  const [raw, prefix, hours, minutes, period, word, zone] = matches[0];
  const label = zone.toUpperCase();
  if (!word && !period && !minutes) return [];
  if (period && (+hours < 1 || +hours > 12) || +hours > 23 || +minutes > 59) return [];
  let hour = Number(hours);
  if (word) hour = word.toLowerCase() === 'midnight' ? 24 : 12;
  if (period) hour = hour % 12 + (period.toLowerCase() === 'pm' ? 12 : 0);
  const explicitDay=/\b(?:tomorrow|today|tonight|sunday|monday|tuesday|wednesday|thursday|friday|saturday|\d{4}-\d\d-\d\d)\b|今天|明天/i.test(text);
  const reference=relative&&!explicitDay?relative.at:base.postedAt;
  const day = targetDay(reference, text, /UTC|GMT/.test(label) ? 'UTC' : PACIFIC);
  if (!day) return [];
  const at = utcAt(day, hour, Number(minutes || 0), label);
  if (!at) return [];
  const precision = /^(by|before|no later than)$/i.test(prefix) ? 'before'
    : /^(around|about|approximately)$/i.test(prefix) ? 'around' : 'at';
  const title = { before: 'Codex 重置截止时间', around: 'Codex 预计重置时间', at: 'Codex 重置预告' }[precision];
  const detail = 'Tibo 在推文中给出的时间为 ' + day + ' ' + raw.replace(/^(by|before|around|about|at|approximately|no later than)\s+/i, '')
    + { before: ' 前，实际到账可能更早。', around: ' 左右，实际时间可能有偏差。', at: '。' }[precision];
  const inferred=!/\b(?:tomorrow|today|tonight|sunday|monday|tuesday|wednesday|thursday|friday|saturday|\d{4}-\d\d-\d\d)\b|今天|明天/i.test(text);
  if(inferred&&relative)return [{ ...base, type:'deadline', at, precision, title, detail, dateBasis:'relative-day' }];
  if(inferred)return [{ ...base, type: 'deadline', at, precision, title, dateBasis:'post-day',
    detail:'原推写了“'+raw+'”，没有注明日期。按发推时所在的'+(/UTC|GMT/.test(label)?' UTC ':'美西')+'日期 '+day+' 推算。' }];
  return [{ ...base, type: 'deadline', at, precision, title, detail }];
}
