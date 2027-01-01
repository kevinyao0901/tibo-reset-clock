import {postSignal,postTime} from './signals.mjs';
import { pacificDay, parsePost } from './parse.mjs';

// Data: codex-reset.com — https://codex-reset.com/developers
export const MIRROR_SOURCE = 'https://codex-reset.com/';
export const MIRROR_URL = MIRROR_SOURCE + 'api/feed';

function iso(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value)) return null;
  return Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
}

function postId(row) {
  const match = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/thsottiaux\/status\/(\d{18,19})\/?(?:\?[^#]*)?$/i.exec(row?.url);
  return match && match[1] === row.id ? match[1] : null;
}

function observedTime(row) {
  if (row?.announcement_state !== 'announced' || row.preview) return null;
  if (row.source === 'operator-observed' && row.observation_result === 'reset_observed') return iso(row.observed_at);
  // Only accept archives that explicitly give a measured time, not those
  // merely providing the publication date or a later confirmation.
  const match = row.source === 'archive' && /(?:landed|arrived) (?:at|around) (\d\d:\d\d) UTC,? (?:on our checks|seen in usage meters)/i.exec(row.summary);
  return match && iso(row.date + 'T' + match[1] + ':00Z');
}

function fromRow(id, tweet, row) {
  const postedAt = iso(tweet?.at) || postTime(id);
  const verifiedAt = observedTime(row);
  // This archived summary cuts off before the deadline. The original post is
  // also indexed at https://recodex.lol/zh/timeline under 2026-12-11 21:00 UTC.
  const text = tweet?.text || (id === '2131494304573215049' ? 'Reset by 8pm PST' : row?.summary);
  // An archive summary may discuss several dates or quote a monitoring time.
  // It is not the original text of a Tibo post.
  const [event] = !tweet && row.source === 'archive' ? [] :
    parsePost({ id, created_at: postedAt, text, resetContext: row?.announcement_state === 'announced' });
  if (event?.at) return verifiedAt ? { ...event, verifiedAt } : event;
  if (verifiedAt) {
    return { id: 'x-' + id, postedAt, tweetUrl: 'https://x.com/thsottiaux/status/' + id,
      source: 'mirror', type: 'confirmed', precision: 'observed', at: verifiedAt, verifiedAt,
      title: '监测到 Codex 重置', detail: '镜像站在此时观察到额度更新，个人账户到账时间可能不同。' };
  }
  return event;
}

// Archive dates are source calendar days. Never manufacture midnight timestamps.
export function archiveDay(id,date) {
  if (!/^\d{18,19}$/.test(id) || !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date) return;
  return {id:'x-'+id, date, type:'archive', source:'mirror', title:'Codex 重置归档',
    tweetUrl:'https://x.com/thsottiaux/status/'+id};
}

export function parseMirror(feed) {
  const fetchedAt = iso(feed?.fetched_at);
  if (!fetchedAt || !Array.isArray(feed.tweets) || !Array.isArray(feed.events)
      || (feed.profile && feed.profile.handle !== 'thsottiaux')) throw new Error('镜像数据格式已变化');
  const tweets = new Map();
  const records = new Map();
  const archive = new Map();
  for (const tweet of feed.tweets) {
    const id = postId(tweet);
    if (id && typeof tweet.text === 'string') tweets.set(id, tweet);
  }
  // Follow the newest valid post even if it is a reply or has no reset keywords.
  const recentPosts=[...tweets.keys()].filter(id=>postTime(id)<=fetchedAt)
    .sort((a,b)=>b.length-a.length||b.localeCompare(a)).slice(0,6)
    .map(id=>({id,at:postTime(id),text:tweets.get(id).text.trim().slice(0,240)}));
  const latestPost=recentPosts[0]?.id??null;
  const signals=[...tweets.values()].map(postSignal).filter(s=>s&&s.at<=fetchedAt);
  for (const row of feed.events) {
    const id = postId(row);
    if (!id) continue;
    if (row.group !== 'reset') {
      tweets.delete(id);
      continue;
    }
    if (row.announcement_state === 'announced') records.set(id, row);
    if (row.source === 'archive' && row.type === 'reset' && row.scope === 'global' && !row.preview &&
        !row.banked_grant && row.confirmed !== false && (!row.announcement_state || row.announcement_state === 'announced')) {
      const day = archiveDay(id,row.date);
      if (day && day.date <= fetchedAt.slice(0,10)) archive.set(id,day);
    }
  }
  const byId = new Set([...tweets.keys(), ...records.keys()]);
  const all = [...byId].map(id => fromRow(id, tweets.get(id), records.get(id))).filter(Boolean);
  if (!all.length && !archive.size) throw new Error('镜像暂未返回可识别的重置时间');
  // A day-only heads-up is superseded when a later post pins down the time
  // on that same Pacific day. The initial post is retained as a source.
  const events = all.filter(event => {
    if (event.type !== 'day') return true;
    const update = all.find(other => other.at && other.postedAt > event.postedAt && pacificDay(other.at) === event.date);
    if (update) {
      update.previewUrl = event.tweetUrl;
      // An operator measurement may be attached to the earlier heads-up.
      // Only associate it with one unambiguous, same-scope announcement
      // whose actual post-to-deadline interval contains the measurement.
      const preview = records.get(event.id.slice(2));
      const observedAt = iso(preview?.observed_at);
      if (preview?.preview && preview.source === 'operator-observed' &&
          preview.observation_result === 'reset_observed' && observedAt &&
          preview.scope === 'global' && observedAt <= fetchedAt && !update.verifiedAt) {
        const candidates = all.filter(e => e.precision === 'before' && e.postedAt > event.postedAt &&
          e.postedAt <= observedAt && e.at >= observedAt && pacificDay(e.at) === event.date &&
          records.get(e.id.slice(2))?.scope === preview.scope);
        if (candidates.length === 1 && candidates[0] === update) {
          update.verifiedAt = observedAt;
          update.observedVia = 'preview';
        }
      }
    }
    return !update;
  }).sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  return { source: MIRROR_SOURCE, events, latestPost, recentPosts, signals, archive:[...archive.values()], fetchedAt, stale: feed.stale === true };
}

export async function readMirror(url,{ fetcher = globalThis.fetch, signal, projectUrl = 'https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/' } = {}) {
  const headers = {};
  if (typeof process !== 'undefined' && process.versions?.node) {
    headers['User-Agent'] = 'TiboResetClock/2.0 (+' + new URL(projectUrl).origin + ')';
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetcher(url, { headers, credentials: 'omit', signal: signal || controller.signal });
    if (!response.ok) {
      const error = new Error('镜像请求失败 HTTP ' + response.status);
      error.status = response.status;
      const value = response.headers.get('Retry-After');
      const delay = /^\d+$/.test(value) ? +value * 1000 : Date.parse(value) - Date.now();
      error.retryAfter = Number.isFinite(delay) ? Math.max(60000, delay) : 300000;
      throw error;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMirror(options) {
  const raw = await readMirror(MIRROR_URL,options);
  // Native alert readers validate the raw feed separately. They can show a
  // possible reset even when the calendar cannot infer a single event.
  if(raw&&!raw.stale&&Array.isArray(raw.tweets)&&Array.isArray(raw.events)&&
     (!raw.profile||raw.profile.handle==='thsottiaux')&&iso(raw.fetched_at))options?.onFeed?.(raw);
  const parsed = parseMirror(raw);
  return { ...parsed, lastChecked: new Date().toISOString() };
}
