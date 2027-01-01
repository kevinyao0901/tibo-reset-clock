const paths = {
  share:'<path d="M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2"/>',
  chain:'<path d="M10 13a5 5 0 0 0 7.4.5l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7m2.4 5.9a5 5 0 0 0-7.4-.5l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/>',
  tiles:'<path d="M3 3h7v7H3zM3 14h7v7H3zM14 14h7v7h-7z"/><path d="M14 3h7v7h-7z" fill="currentColor"/>',
  pulse:'<path d="M2 12h5l3.5-9 4 18 3-9H22"/>',
  play:'<path d="M6 4.7q0-2 2-1l12 7.3q1.5 1 0 2L8 20.3q-2 1-2-1Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="3.5"/>',
  map:'<path d="m2 5 6.5-2 7 3L22 4v15l-6.5 2-7-3L2 20zm6.5-2v15m7-12v15"/>' ,
  phone:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18.6h2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2.5"/>',
  digital:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M8 10v4m8-4v4M12 10v.2m0 3.6v.2"/>',
  pin:'<path d="M19.6 10c0 5.4-7.6 12-7.6 12S4.4 15.4 4.4 10a7.6 7.6 0 1 1 15.2 0Z"/><circle cx="12" cy="10" r="2.65"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  left:'<path d="m15 6-6 6 6 6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  repeat:'<path d="M3.4 11A8.6 8.6 0 0 1 18.9 7L21 10m0-6v6h-6M20.6 13A8.6 8.6 0 0 1 5.1 17L3 14m0 6v-6h6"/>',
  refresh:'<path d="M20 5v5h-5M20 10a8 8 0 1 0-.8 6"/>',
  broadcast:'<circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M8 8a5.6 5.6 0 0 0 0 8m8-8a5.6 5.6 0 0 1 0 8M5 5a9.8 9.8 0 0 0 0 14m14-14a9.8 9.8 0 0 1 0 14"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3 10h18m-13 5h.3m3.7 0h.3m3.7 0h.3"/>',
  search:'<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  expand:'<path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5"/>',
  collapse:'<path d="M4 9h5V4m11 5h-5V4m0 16v-5h5M4 15h5v5"/>',
  check:'<path d="m5 12 4.5 4.5 9.5-10"/>',
  x:'<path d="M3 3h5.6L21 21h-5.6ZM3 21l7.65-8.2m2.8-3L20 3"/>',
  source:'<path d="M9 15l6-6m-4-2 2-2a4.25 4.25 0 1 1 6 6l-2 2m-4 4-2 2a4.25 4.25 0 1 1-6-6l2-2"/>',
  globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>'
};
export function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}
export const $ = selector => document.querySelector(selector);
export const pad = n => String(n).padStart(2,'0');
const formatters = new Map();
export function parts(date, zone) {
  if (!formatters.has(zone)) formatters.set(zone,new Intl.DateTimeFormat('en-CA',{
    timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit',hourCycle:'h23'
  }));
  return Object.fromEntries(formatters.get(zone).formatToParts(new Date(date)).map(p=>[p.type,p.value]));
}
export function dayKey(date, zone) {
  const {year,month,day} = parts(date, zone);
  return `${year}-${month}-${day}`;
}
export function hm(date, zone) {
  const p=parts(date,zone);
  return p.hour+':'+p.minute;
}
export function offset(date, zone) {
  const {year,month,day,hour,minute,second}=parts(date,zone);
  return (Date.UTC(year,month-1,day,hour,minute,second)-Math.floor(+new Date(date)/1000)*1000)/60000;
}
export function offsetLabel(zone, date=Date.now()) {
  const n=offset(date,zone),abs=Math.abs(n);
  return 'UTC'+(n<0?'-':'+')+Math.floor(abs/60)+(abs%60?':'+pad(abs%60):'');
}
export function toInstant(value, zone) {
  const nominal = Date.parse(value+'Z');
  if (!Number.isFinite(nominal)) return;
  // Try both sides of a daylight saving transition. Keep the earlier occurrence if repeated.
  const candidates = [-86400000,86400000].map(d=>nominal-offset(nominal+d,zone)*60000);
  const instant=candidates.sort((a,b)=>a-b).find(t=>dayKey(t,zone)+'T'+hm(t,zone)===value);
  if (instant!==undefined) return new Date(instant).toISOString();
}
export function node(tag, cls='', text) {
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(text!==undefined) el.textContent=text;
  return el;
}
