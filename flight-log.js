/* Static schedule shared by the public site and the editor. No runtime fields in exports. */
const FlightLog = (() => {
  'use strict';
  const statuses = ['Planned', 'Static Burn', 'LIVE', 'Success', 'RUD', 'SCRUB', 'Cancelled'];
  const phases = ['maxq','cutoff','sep','boostback','entry','land'];
  const fields = ['label','height','mass','deltaV','twr','firstFlight'];
  const stage = ['engines','thrust','burn','prop','recovery','reusable'];
  const storageKey = 'inspace.flight-editor.v1';
  const prefix = 'const flightRecords = ';
  const preview = typeof location !== 'undefined' && new URLSearchParams(location.search).has('preview');

  function flightId(l) {
    const key=[l.date,l.nameId,l.rocket.trim()].join('-').toLowerCase();
    return encodeURIComponent(key.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/-$/,''));
  }
  function withDates(record) {
    const dateObj = new Date(record.date.replace(' ','T') + ':00+05:00');
    return {...record, dateObj, endObj:new Date(+dateObj + record.durationMin * 60000)};
  }

  function watchable(l, now=Date.now()) {
    return Boolean(l.watchUrl && (!['Planned','Static Burn'].includes(l.status) ||
      now >= +l.dateObj - l.showWatchMin * 60000));
  }

  function link(value) {
    if (!value) return '';
    const src = value.match(/^<iframe\b[^>]*\ssrc=["']([^"']+)["']/i)?.[1] || value;
    let url;
    try { url = new URL(src); } catch { throw Error('watchUrl'); }
    if (url.protocol !== 'https:' || url.username || url.password || /[<>"\s]/.test(src)) throw Error('watchUrl');
    return url.href;
  }

  function checkShape(obj, allowed) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj) ||
        Object.keys(obj).some(k => !allowed.includes(k))) throw Error('format');
  }

  function validate(rows) {
    if (!Array.isArray(rows) || !rows.length) throw Error('format');
    const seen = new Set();
    for (const l of rows) {
      checkShape(l,['rocket','vehicle','nameId','date','status','durationMin','site','target','type','desc',
        'watchUrl','showWatchMin','landing','attempt','versionSpecs','phases']);
      const checkText = (value, key) => {
        if (typeof value !== 'string' || /[<>\u0000]/.test(value)) throw Error(key);
      };
      for (const key of ['rocket','vehicle','site','target','type','desc','nameId','date','watchUrl','attempt']) checkText(l[key],key);
      if (!l.rocket.trim() || !l.vehicle.trim()) throw Error('rocket');
      if (!/^[a-z][a-z0-9_-]*$/.test(l.nameId) || l.nameId in Object.prototype) throw Error('nameId');
      if (!statuses.includes(l.status)) throw Error('status');
      const time = withDates(l).dateObj;
      if (!/^[1-9]\d{3}-\d\d-\d\d \d\d:\d\d$/.test(l.date) || !Number.isFinite(+time) ||
          new Date(+time+5*3600000).toISOString().slice(0,16).replace('T',' ')!==l.date) throw Error('date');
      if (!Number.isFinite(l.durationMin) || l.durationMin<=0 || !Number.isFinite(+withDates(l).endObj)) throw Error('durationMin');
      if (!Number.isSafeInteger(l.showWatchMin) || l.showWatchMin<0) throw Error('showWatchMin');
      if (![true,false,null].includes(l.landing) || !/^\d*$/.test(l.attempt)) throw Error('landing');
      if (l.watchUrl && link(l.watchUrl)!==l.watchUrl) throw Error('watchUrl');
      if (l.phases) {
        checkShape(l.phases,phases);
        for (const [k,v] of Object.entries(l.phases)) {
          if (v !== true && !(Number.isFinite(v) && v>=0) &&
              !(typeof v==='string' && /^(?:\d+:[0-5]\d|H|F)$/.test(v))) throw Error(k);
        }
      }
      const spec = l.versionSpecs;
      if (spec) {
        checkShape(spec,[...fields,'s1','s2','current']);
        if (!spec.label || ('current' in spec && typeof spec.current!=='boolean')) throw Error('label');
        for (const k of fields) checkText(spec[k], k);
        for (const key of ['s1','s2']) {
          checkShape(spec[key],stage);
          for (const k of stage) checkText(spec[key][k],k);
        }
      }
      const key = flightId(l);
      if (seen.has(key)) throw Error('duplicate');
      seen.add(key);
    }
    return rows;
  }

  function serialize(rows) {
    return prefix + JSON.stringify(validate(rows), null, 2) + ';\n';
  }

  function parse(text) {
    const body = text.trim();
    if (!body.startsWith(prefix) || !body.endsWith(';')) throw Error('format');
    return validate(JSON.parse(body.slice(prefix.length,-1)));
  }

  function forPage(base) {
    if (preview) {
      try {
        const draft = JSON.parse(localStorage.getItem(storageKey));
        if (draft && draft.base === JSON.stringify(base)) return validate(draft.rows);
      } catch { /* Missing or invalid local storage must never change published content. */ }
      document.documentElement.dataset.previewError='true';
    }
    return validate(base);
  }
  return {flightId,withDates,watchable,link,statuses,phases,fields,stage,validate,serialize,parse,storageKey,preview,forPage};
})();
if (typeof module!=='undefined') module.exports=FlightLog;
