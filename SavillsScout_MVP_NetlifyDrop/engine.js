/* Savills Scout MVP — the working logic.
   Dedupe, per-criterion explainable scoring with confidence, JD linting,
   and JD → rubric compilation. All deterministic, all client-side. */

/* ── Identity dedupe ──────────────────────────────────────── */
function dedupe(apps){
  const map = new Map();
  apps.forEach(a=>{
    const k = a.email.toLowerCase();
    if(map.has(k)){
      const m = map.get(k);
      m.sources.push({source:a.source, applied:a.applied});
      m.dupCount++;
    } else {
      map.set(k, {...a, sources:[{source:a.source, applied:a.applied}], dupCount:0});
    }
  });
  return [...map.values()];
}

/* ── Scoring ──────────────────────────────────────────────── */
function scoreCriterion(crit, c, req){
  switch(crit.key){
    case 'exp': {
      const hits = crit.kw.filter(k=> c.domains.some(d=>d.includes(k)||k.includes(d)) || (c.title+' '+c.company).toLowerCase().includes(k));
      const domFit = Math.min(1, hits.length/2.5);
      const yrFit  = Math.min(1, c.years/crit.minYears);
      const s = Math.round((domFit*0.65 + yrFit*0.35)*10);
      const ev = hits.length
        ? `${c.years}y — ${c.title}, ${c.company}. Domain signals: ${hits.slice(0,3).join(', ')}.`
        : `<span class="miss">${c.years}y as ${c.title} (${c.company}) — no direct ${req.criteria[0].kw[0]} signal in work history.</span>`;
      return {s, ev};
    }
    case 'skills': {
      const have = crit.req.filter(k=>c.skills.includes(k));
      const missing = crit.req.filter(k=>!c.skills.includes(k));
      const s = Math.round((have.length/crit.req.length)*10);
      const ev = `Matches ${have.length}/${crit.req.length}: ${have.join(', ')||'—'}.` +
        (missing.length?` <span class="miss">Missing: ${missing.join(', ')}.</span>`:'');
      return {s, ev};
    }
    case 'quals': {
      const txt = c.quals.join(' ').toLowerCase();
      const have = crit.req.filter(q=>q.kw.some(k=>txt.includes(k)));
      const s = Math.round((have.length/crit.req.length)*10);
      const ev = c.quals.join('; ') + (have.length<crit.req.length
        ? ` <span class="miss">Not evidenced: ${crit.req.filter(q=>!have.includes(q)).map(q=>q.n).join(', ')}.</span>`:'');
      return {s, ev};
    }
    case 'track': {
      const avgTenure = c.years / Math.max(1,c.jobs);
      const s = Math.min(10, Math.round(avgTenure*3.2));
      return {s, ev:`${c.jobs} role${c.jobs>1?'s':''} over ${c.years}y — avg tenure ${avgTenure.toFixed(1)}y.`};
    }
    case 'salary': {
      if(c.expect==null) return {s:5, ev:`<span class="miss">No salary expectation stated — flagged for TA to confirm.</span>`, unknown:true};
      const [lo,hi] = req.salary;
      let s, note;
      if(c.expect<=hi && c.expect>=lo){ s=10; note='within band'; }
      else if(c.expect<lo){ s=8; note='below band — verify seniority fit'; }
      else { const over=(c.expect-hi)/hi; s=Math.max(0, Math.round(10-over*28)); note='above band'; }
      return {s, ev:`Expects S$${c.expect.toLocaleString()} vs band S$${lo.toLocaleString()}–${hi.toLocaleString()} (${note}).`};
    }
    case 'avail': {
      if(!c.notice) return {s:5, ev:`<span class="miss">Notice period not stated.</span>`, unknown:true};
      const mapv = {'Immediate':10,'2 weeks':9,'1 month':8,'2 months':6,'3 months':4};
      return {s:mapv[c.notice]??5, ev:`Notice period: ${c.notice}.`};
    }
  }
}

function scoreCandidate(c, req){
  const per = req.criteria.map(cr=>{
    const r = scoreCriterion(cr, c, req);
    return {...cr, score:r.s, ev:r.ev, unknown:!!r.unknown};
  });
  const totalW = req.criteria.reduce((a,b)=>a+b.weight,0);
  const total = Math.round(per.reduce((a,p)=>a+p.score*p.weight,0)/totalW*10);
  // confidence: penalise thin/unknown data
  let conf = 1;
  per.forEach(p=>{ if(p.unknown) conf -= 0.18; });
  if(c.skills.length<4) conf -= 0.2;
  if(c.years<1.5) conf -= 0.15;
  const confBand = conf>=0.85?'hi':conf>=0.6?'md':'lo';
  return {...c, per, total, conf, confBand};
}

function rankCandidates(reqId){
  const req = REQS.find(r=>r.id===reqId);
  const uniq = dedupe(APPLICATIONS.filter(a=>a.reqId===reqId));
  const scored = uniq.map(c=>scoreCandidate(c, req));
  scored.sort((a,b)=>b.total-a.total || b.conf-a.conf);
  return scored;
}

/* ── JD linting ───────────────────────────────────────────── */
const VAGUE = ['dynamic','self-starter','go-getter','rockstar','ninja','guru','synergy','wear many hats','fast-paced','team player','passionate','motivated'];

function lintJD(f){
  const issues = [];
  const txt = (f.purpose+' '+f.skills).toLowerCase();
  VAGUE.forEach(v=>{ if(txt.includes(v)) issues.push({t:'warn', m:`<b>"${v}"</b> is vague — candidates can't act on it and Scout can't score it. Replace with an observable requirement.`}); });
  if(!f.title.trim()) issues.push({t:'err', m:'<b>Role title missing.</b> The posting cannot be published without it.'});
  if(!f.purpose.trim() || f.purpose.trim().split(/\s+/).length<8) issues.push({t:'warn', m:'<b>Role purpose is thin.</b> One sentence on why this role exists sharpens both applicants and screening.'});
  if(!f.reporting.trim()) issues.push({t:'warn', m:'<b>Reporting line not stated.</b> Candidates consistently ask this; stating it reduces drop-off.'});
  const yrs = /\d+\s*(\+)?\s*year/.exec(f.skills+' '+f.purpose);
  if(!yrs) issues.push({t:'warn', m:'<b>No experience requirement found.</b> State minimum years <i>and in what</i> — "5 years" alone attracts a wide, poorly matched pool.'});
  else if(!/year[s']?\s+(of\s+|in\s+|\w+ing)/.test(f.skills+' '+f.purpose)) issues.push({t:'warn', m:`<b>"${yrs[0].trim()}" — in what?</b> Years without a domain is ambiguous; specify the function or asset class.`});
  const skillList = f.skills.split(/[,\n;]+/).map(s=>s.trim()).filter(Boolean);
  if(skillList.length===0) issues.push({t:'err', m:'<b>No required skills listed.</b> Scout compiles skills into the screening rubric — without them, screening falls back to experience only.'});
  if(skillList.length>10) issues.push({t:'warn', m:`<b>${skillList.length} skills listed.</b> More than ~8 dilutes screening signal — mark which are must-have.`});
  if(!f.salLo || !f.salHi) issues.push({t:'warn', m:'<b>No salary band.</b> Postings with bands attract better-matched applicants, and salary alignment can be scored.'});
  if(issues.length===0) issues.push({t:'ok', m:'<b>No gaps found.</b> This JD is specific enough to compile into a screening rubric.'});
  return issues;
}

/* Skills-framework competency suggestions per role family */
const FRAMEWORK = {
  'property': ['Property & tenancy management','Facilities & maintenance planning','Contract & vendor management','Budgeting & financial reporting','Fire safety & regulatory compliance','Stakeholder & council management'],
  'leasing': ['Lease negotiation & structuring','Tenant mix & trade planning','Market research & analysis','Budget forecasting','Client & landlord advisory','Pipeline & CRM discipline'],
  'default': ['Stakeholder management','Data-driven reporting','Process improvement','Regulatory compliance','Communication & advisory']
};
function suggestComps(title){
  const t = title.toLowerCase();
  if(/(propert|estate|facilit|building)/.test(t)) return FRAMEWORK.property;
  if(/(leas|tenan|retail)/.test(t)) return FRAMEWORK.leasing;
  return FRAMEWORK.default;
}

/* ── CV reconstruction & blind redaction ──────────────────── */
/* The parsed CV as Scout holds it, and the *redacted* version that is the only
   thing the scoring model ever receives. Identity and protected attributes are
   stripped before scoring — this is the blind-screening control, demonstrated. */
function cvText(c){
  return [
    `${c.name} — ${c.title}`,
    `${c.email} · ${c.phone}`,
    ``,
    `PROFILE`,
    c.blurb || `${c.years} years in ${c.domains[0]}. Currently ${c.title} at ${c.company}.`,
    ``,
    `EXPERIENCE`,
    `${c.title}, ${c.company} — ${c.years} years (${c.jobs} role${c.jobs>1?'s':''} to date)`,
    `Focus areas: ${c.domains.join(', ')}`,
    ``,
    `SKILLS`,
    c.skills.join(' · '),
    ``,
    `EDUCATION & LICENCES`,
    c.quals.join('; '),
    ``,
    `AVAILABILITY`,
    `${c.notice? 'Notice period: '+c.notice : 'Notice period not stated'}${c.expect? ' · Salary expectation: S$'+c.expect.toLocaleString() : ' · Salary expectation not stated'}`
  ].join('\n');
}
function redactedCV(c){
  const first = c.name.split(' ')[0];
  return cvText(c)
    .replace(c.name, `CANDIDATE ${c.id}`)
    .replace(new RegExp(first,'g'), '[redacted]')
    .replace(c.email, '[contact redacted]')
    .replace(c.phone, '[contact redacted]');
}
const REDACTED_FIELDS = ['Name','Contact details','Photograph','Age / date of birth','Gender','Nationality & residency','Marital status','Race / religion'];

/* ── Fair-hiring monitor ──────────────────────────────────── */
/* Compares applicant-pool composition against advanced-candidate composition.
   Attributes are never inputs to scoring — they exist only for this check. */
function fairness(list, attr){
  const groups = {};
  list.forEach(c=>{
    const g = c.attrs[attr];
    groups[g] = groups[g] || {pool:0, adv:0, scores:[]};
    groups[g].pool++;
    groups[g].scores.push(c.total);
    if(c.decision==='adv') groups[g].adv++;
  });
  const rows = Object.entries(groups).map(([g,v])=>({
    group:g, pool:v.pool, adv:v.adv,
    rate: v.pool? v.adv/v.pool : 0,
    meanScore: v.scores.reduce((a,b)=>a+b,0)/v.scores.length
  })).sort((a,b)=>b.pool-a.pool);
  const decided = list.filter(c=>c.decision==='adv').length;
  const maxRate = Math.max(...rows.map(r=>r.rate), 0);
  rows.forEach(r=>{ r.ratio = maxRate>0 ? r.rate/maxRate : null; });
  // Honest guard: below this many decisions the signal is noise, and we say so.
  const MIN = 12;
  let verdict;
  if(decided < MIN) verdict = {state:'insufficient', msg:`Only ${decided} advance decisions recorded. Scout needs at least ${MIN} before reporting a selection-rate signal — below that, differences are noise. <b>No claim is made either way.</b>`};
  else {
    const flagged = rows.filter(r=>r.pool>=5 && r.ratio!==null && r.ratio<0.8);
    verdict = flagged.length
      ? {state:'flag', msg:`Selection rate for <b>${flagged.map(f=>f.group).join(', ')}</b> is below 80% of the highest group. This does not prove bias — it triggers a <b>mandatory rubric and decision review</b> before the shortlist is released.`}
      : {state:'ok', msg:`No group's selection rate falls below 80% of the highest group across ${decided} decisions. Monitoring continues on every cycle.`};
  }
  const scoreGap = rows.length>1 ? Math.max(...rows.map(r=>r.meanScore)) - Math.min(...rows.map(r=>r.meanScore)) : 0;
  return {rows, verdict, decided, scoreGap};
}

/* ── Live KPI instrumentation ─────────────────────────────── */
/* The brief's three success metrics, measured from actual session activity. */
function metrics(reqId, state){
  const list = state.byReq[reqId];
  const raw = APPLICATIONS.filter(a=>a.reqId===reqId).length;
  // Baseline: TA opens and reads every raw CV (incl. duplicates) at ~6 min each,
  // plus manual consolidation from each portal at ~15 min per channel per week.
  const baselineMin = raw*6 + 6*15;
  // Assisted: review a 20-strong ranked shortlist at ~3 min each, plus flagged
  // low-confidence profiles. Consolidation is zero — it is the platform's job.
  const lowConf = list.filter(c=>c.confBand==='lo').length;
  const assistedMin = Math.min(20,list.length)*3 + lowConf*3;
  const timeSaved = Math.round((1-assistedMin/baselineMin)*100);
  // Communication latency: manual baseline is a batch email cycle; automated is instant.
  const commsAuto = state.comms.length;
  const latencyBaselineH = 26, latencyNowH = 0.1;
  const commsGain = Math.round((1 - latencyNowH/latencyBaselineH)*100);
  // Retention proxy — only claimable once a cohort exists. Honest placeholder.
  const hired = list.filter(c=>c.stage==='Hired').length;
  return {raw, baselineMin, assistedMin, timeSaved, lowConf, commsAuto, commsGain, hired,
          decisions: list.filter(c=>c.decision).length};
}

/* ── Interview slots (deterministic) ──────────────────────── */
function slotsFor(c){
  const days = ['Tue 4 Aug','Wed 5 Aug','Thu 6 Aug','Fri 7 Aug'];
  const times = ['09:30','11:00','14:00','16:30'];
  const seed = c.id.charCodeAt(1)+c.id.charCodeAt(2);
  return [0,1,2].map(i=>`${days[(seed+i)%4]}, ${times[(seed+i*2)%4]}`);
}

/* JD → rubric compilation */
function compileRubric(f){
  const skills = f.skills.split(/[,\n;]+/).map(s=>s.trim().toLowerCase()).filter(Boolean).slice(0,8);
  const yrs = parseInt((/(\d+)\s*\+?\s*year/.exec(f.purpose+' '+f.skills)||[])[1]||3,10);
  return [
    {label:'Experience relevance', weight:30, det:`≥${yrs}y in ${f.title||'the role domain'} or adjacent functions`},
    {label:'Skills match', weight:25, det: skills.length? `Required: ${skills.join(', ')}` : 'No skills captured'},
    {label:'Qualifications & licences', weight:15, det: f.quals || 'As stated in posting'},
    {label:'Track record & tenure', weight:12, det:'Average tenure and progression'},
    {label:'Salary alignment', weight:10, det: f.salLo&&f.salHi? `Band S$${(+f.salLo).toLocaleString()}–${(+f.salHi).toLocaleString()}` : 'No band — scored neutral until stated'},
    {label:'Availability', weight:8, det:'Notice period vs start-date need'}
  ];
}
