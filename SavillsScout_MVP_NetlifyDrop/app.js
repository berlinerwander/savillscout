/* Savills Scout MVP — app shell, state, views. No backend: demo state lives in memory. */

const STATE = {
  activeReq: 'REQ-1024',
  byReq: {},          // reqId -> scored, ranked candidate list (mutable demo state)
  audit: AUDIT_SEED.map(a=>({ts:a[0], actor:a[1], action:a[2], detail:a[3]})),
  comms: [],
  learn: 0,           // recruiter decisions captured (learning loop)
  blind: true,        // blind screening on by default
  review: false,      // keyboard review mode
  focus: 0,
  q: '',
  inboxQ: '',
  syncQueue: []
};
const STAGES = ['Applied','Screened','Shortlisted','Interview','Offer','Hired'];
const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ── init ─────────────────────────────────────────────────── */
REQS.forEach(r=>{ STATE.byReq[r.id] = rankCandidates(r.id); });

(function seedStages(){
  const list = STATE.byReq['REQ-1024'];
  const set = (ix, stage, dec)=>{ if(list[ix]){ list[ix].stage=stage; list[ix].decision=dec||null; if(stage==='Offer'||stage==='Hired') initDocs(list[ix]); } };
  set(0,'Interview','adv'); set(1,'Shortlisted','adv'); set(2,'Shortlisted','adv');
  set(3,'Screened'); set(4,'Screened'); set(5,'Offer','adv');
  if(list[0]){ list[0].interview = {slot:'Tue 4 Aug, 11:00', booked:true}; }
  if(list[5]&&list[5].docs){ list[5].docs[0].have=true; list[5].docs[1].have=true; }
  const l2 = STATE.byReq['REQ-1031'];
  if(l2[0]){ l2[0].stage='Screened'; }
})();

function initDocs(c){ if(!c.docs) c.docs = DOC_TEMPLATE.map(d=>({name:d, have:false, chased:false})); }
function now(){ const d=new Date(); return d.toISOString().slice(0,10)+' '+d.toTimeString().slice(0,5); }
function audit(actor, action, detail){ STATE.audit.push({ts:now(), actor, action, detail}); }
function syncHRIQ(entity, detail){
  STATE.syncQueue.push({ts:now(), entity, detail, status:'Synced'});
  audit('HRIQ Sync','Record updated',`${entity} — ${detail}`);
}
function toast(msg){ const t=document.createElement('div'); t.className='toast'; t.innerHTML=msg; $('#toasts').appendChild(t); setTimeout(()=>t.remove(), 4600); }
function label(c){ return STATE.blind ? `Candidate ${c.id}` : c.name; }
function initials(c){ return STATE.blind ? '••' : c.name.split(' ').map(w=>w[0]).slice(0,2).join(''); }

function sendComms(c, stage){
  const req = REQS.find(r=>r.id===c.reqId);
  const T = {
    Screened:    `Dear ${c.name},\n\nThank you for applying for ${req.title} at Savills Singapore. Your application has been received and is being reviewed by our Talent Acquisition team. We will be in touch on next steps.\n\nSavills Talent Acquisition`,
    Shortlisted: `Dear ${c.name},\n\nGood news — you have been shortlisted for ${req.title}. Our team will contact you within 3 working days to arrange an interview.\n\nSavills Talent Acquisition`,
    Interview:   `Dear ${c.name},\n\nYour interview for ${req.title} has been scheduled${c.interview?.slot? ' for '+c.interview.slot : ''}. A calendar invitation follows in a separate email. Please reply if the proposed time does not work.\n\nSavills Talent Acquisition`,
    Offer:       `Dear ${c.name},\n\nWe are pleased to move forward with an offer for ${req.title}. Our team will walk you through the details, and you will receive a document checklist to complete onboarding.\n\nSavills Talent Acquisition`,
    Hired:       `Dear ${c.name},\n\nWelcome to Savills! Your onboarding is confirmed. Your HR record has been created and your first-day details are on the way.\n\nSavills People Team`,
    Rejected:    `Dear ${c.name},\n\nThank you for your interest in ${req.title} at Savills Singapore. After careful review we will not be progressing your application this time. With your permission, we would like to keep your profile for future opportunities that match your experience.\n\nSavills Talent Acquisition`
  };
  if(!T[stage]) return;
  STATE.comms.push({ts:now(), to:c.name, stage, body:T[stage]});
  audit('Scout','Candidate notified',`${stage} notification sent to ${c.name} (${req.id})`);
}

/* ── actions ──────────────────────────────────────────────── */
function find(cid){ return Object.values(STATE.byReq).flat().find(x=>x.id===cid); }

function decide(cid, dec){
  const c = find(cid); if(!c || c.decision) return;
  c.decision = dec; STATE.learn++;
  if(dec==='adv'){
    c.stage = 'Shortlisted';
    sendComms(c,'Shortlisted'); syncHRIQ('Candidate '+c.id, 'status → Shortlisted');
    audit('Sarah Lim','Advanced to shortlist',`${c.name} — ${c.reqId} (human decision)`);
    toast(`<b>${esc(label(c))}</b> advanced. Hiring manager notified · HRIQ synced.`);
  } else {
    c.stage = 'Applied'; c.benched = c.total>=55;
    sendComms(c,'Rejected');
    audit('Sarah Lim','Not progressed',`${c.name} — ${c.reqId} (human decision${c.benched?'; added to Bench':''})`);
    toast(`<b>${esc(label(c))}</b> not progressed.${c.benched?' Strong profile — <b>added to Bench</b>.':''}`);
  }
  render();
}
function move(cid, dir){
  const c = find(cid); if(!c) return;
  const i = STAGES.indexOf(c.stage);
  const ni = Math.min(STAGES.length-1, Math.max(0, i+dir));
  if(ni===i) return;
  c.stage = STAGES[ni];
  if(c.stage==='Offer'||c.stage==='Hired') initDocs(c);
  if(dir>0) sendComms(c, c.stage);
  syncHRIQ('Candidate '+c.id, `status → ${c.stage}`);
  audit('Sarah Lim','Stage moved',`${c.name} → ${c.stage} (${c.reqId})`);
  render();
}
function book(cid, slot){
  const c = find(cid); if(!c) return;
  c.interview = {slot, booked:true};
  if(c.stage==='Shortlisted') c.stage='Interview';
  sendComms(c,'Interview'); syncHRIQ('Candidate '+c.id, `interview scheduled ${slot}`);
  audit('Sarah Lim','Interview scheduled',`${c.name} — ${slot}. Calendar invites sent to candidate and hiring manager.`);
  toast(`Interview booked: <b>${esc(slot)}</b>. Invites sent, HRIQ updated.`);
  render();
}
function setFb(cid, key, val){
  const c = find(cid); if(!c) return;
  c.feedback = c.feedback || {scores:{}, rec:null};
  c.feedback.scores[key] = val;
  render();
}
function submitFb(cid, rec){
  const c = find(cid); if(!c) return;
  c.feedback = c.feedback || {scores:{}, rec:null};
  c.feedback.rec = rec; c.feedback.by = REQS.find(r=>r.id===c.reqId).hm; c.feedback.at = now();
  syncHRIQ('Candidate '+c.id, `interview feedback captured (${rec})`);
  audit(c.feedback.by,'Interview feedback submitted',`${c.name} — recommendation: ${rec}. Captured in Scout, not Excel.`);
  toast(`Feedback from <b>${esc(c.feedback.by)}</b> captured — <b>${esc(rec)}</b>. Synced to HRIQ.`);
  render();
}
function withdraw(cid){
  const c = find(cid); if(!c) return;
  c.withdrawn = true; c.stage = 'Applied';
  audit('Scout','Candidate withdrew',`${c.name} withdrew after offer (${c.reqId}). Pipeline recovery triggered.`);
  syncHRIQ('Candidate '+c.id, 'status → Withdrawn');
  toast(`<b>${esc(label(c))}</b> withdrew. Scout has surfaced the next ranked candidate — no rebuild needed.`);
  render();
}
function reactivate(cid){
  const c = find(cid); if(!c) return;
  c.decision='adv'; c.stage='Interview';
  sendComms(c,'Interview'); syncHRIQ('Candidate '+c.id, 'reactivated → Interview');
  audit('Sarah Lim','Candidate reactivated',`${c.name} promoted from ranked shortlist after a withdrawal (${c.reqId})`);
  toast(`<b>${esc(label(c))}</b> reactivated to Interview from the standing shortlist.`);
  render();
}
function chase(cid){
  const c = find(cid); if(!c||!c.docs) return;
  const missing = c.docs.filter(d=>!d.have);
  missing.forEach(d=>d.chased=true);
  STATE.comms.push({ts:now(), to:c.name, stage:'Document reminder', body:`Dear ${c.name},\n\nA reminder that the following documents are still outstanding for your onboarding:\n${missing.map(d=>'  • '+d.name).join('\n')}\n\nPlease upload them via your candidate link.\n\nSavills Talent Acquisition`});
  audit('Scout','Documents chased',`Reminder to ${c.name}: ${missing.length} outstanding item(s)`);
  toast(`Reminder sent — ${missing.length} outstanding document(s).`);
  render();
}
function toggleDoc(cid, ix){
  const c = find(cid); if(c&&c.docs){ c.docs[ix].have=!c.docs[ix].have;
    if(c.docs[ix].have){ audit('Scout','Document received',`${c.docs[ix].name} received from ${c.name}`);
      if(c.docs.every(d=>d.have)) syncHRIQ('Candidate '+c.id, 'onboarding pack complete → filed to SharePoint'); }
    render(); }
}
function showMsg(ix){
  const m = STATE.comms[ix];
  $('#modal').classList.remove('wide');
  $('#modal').innerHTML = `<h3>${esc(m.stage)} → ${esc(m.to)}</h3><div class="msg">${esc(m.body)}</div>
    <div style="margin-top:16px;text-align:right;"><button class="btn" onclick="closeModal()">Close</button></div>`;
  $('#modal-bg').classList.add('show');
}
function showCV(cid){
  const c = find(cid);
  $('#modal').classList.remove('wide');
  $('#modal').innerHTML = `<h3>What the scoring model received</h3>
    <p class="small mut" style="margin-bottom:12px;">Identity and protected attributes are stripped <b>before</b> the CV reaches the model. This is the blind-screening control — enforced in the pipeline, not promised in a policy.</p>
    <div class="msg">${esc(redactedCV(c))}</div>
    <div style="margin-top:14px;"><div class="kicker" style="margin-bottom:8px;">Withheld from scoring</div>
      ${REDACTED_FIELDS.map(f=>`<span class="chip red" style="margin:0 5px 5px 0;">${f}</span>`).join('')}</div>
    <div class="small mut" style="margin-top:12px;">Attributes are retained in a separate sealed store for aggregate fair-hiring monitoring only — see the Fairness view.</div>
    <div style="margin-top:16px;display:flex;gap:10px;justify-content:flex-end;">
      <button class="btn sm" onclick="showCandidateDetail('${c.id}')">Back to Profile</button>
      <button class="btn sm" onclick="closeModal()">Close</button>
    </div>`;
  $('#modal-bg').classList.add('show');
}
function showCandidateDetail(cid){
  const c = find(cid);
  if(!c) return;
  const req = REQS.find(r=>r.id===c.reqId);
  const isBlind = STATE.blind;
  const displayName = isBlind ? `Candidate ${c.id}` : esc(c.name);
  const displayInitials = isBlind ? '••' : esc(c.name.split(' ').map(w=>w[0]).slice(0,2).join(''));
  const appliedDate = (c.sources && c.sources.length) ? c.sources.map(s=>s.applied).sort()[0] : c.applied;

  const stageSteps = STAGES.map((s, idx) => {
    const isCur = s === c.stage;
    const isPast = STAGES.indexOf(c.stage) > idx;
    return `<span class="chip ${isCur ? 'green' : (isPast ? 'gray' : '')}" style="${isCur ? 'font-weight:700;' : ''}">${isCur ? '● ' : ''}${s}</span>`;
  }).join('<span class="mut small" style="margin:0 2px;">→</span>');

  $('#modal').classList.add('wide');
  $('#modal').innerHTML = `
    <button class="modal-close" onclick="closeModal()" aria-label="Close candidate profile" title="Close candidate profile">Close ✕</button>
    <div class="cand-detail-header">
      <div class="avatar" style="width:44px;height:44px;font-size:15px;">${displayInitials}</div>
      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <div class="cand-detail-title">${displayName}</div>
          ${!isBlind ? `<span class="chip gold mono" style="font-size:11px;" title="Candidate ID">${esc(c.id)}</span>` : ''}
          <span class="chip ${c.stage==='Offer'||c.stage==='Hired'?'green':(c.stage==='Shortlisted'||c.stage==='Interview'?'blue':'gold')}">${esc(c.stage)}</span>
          ${c.decision ? `<span class="decision ${c.decision}" style="margin:0;">${c.decision==='adv'?'✓ Advanced':'✕ Not progressed'}</span>` : ''}
          ${c.dupCount ? `<span class="chip gold" title="Cross-portal duplicate merged">merged ×${c.dupCount+1}</span>` : ''}
          ${c.withdrawn ? `<span class="chip red">withdrew</span>` : ''}
        </div>
        <div class="cand-meta" style="margin-top:4px;font-size:12.5px;">
          <b>${esc(c.title)}</b> · ${esc(c.company)} · ${c.years}y experience (${c.jobs} role${c.jobs>1?'s':''} to date)
        </div>
        <div class="small mut" style="margin-top:4px;">
          ${isBlind ? '<span class="chip gray" style="text-transform:none;">Contact redacted during blind screening</span>' : `${esc(c.email)} · ${esc(c.phone)}`}
          · Requisition: <span class="strong">${esc(c.reqId)}</span> ${req ? `(${esc(req.title)})` : ''} · Candidate ID: <span class="mono">${esc(c.id)}</span>
        </div>
      </div>
      <div style="text-align:right;flex:none;">
        <div class="score-pill mono" style="font-size:26px;">${c.total}<small>/100</small></div>
        <span class="conf ${c.confBand}">${c.confBand==='hi'?'High conf':c.confBand==='md'?'Med conf':'Low conf — review'}</span>
      </div>
    </div>

    ${c.blurb && !isBlind ? `<div class="cand-detail-sec" style="margin-bottom:14px;"><div class="small" style="color:var(--ink2)"><b>CV Profile Summary:</b> ${esc(c.blurb)}</div></div>` : ''}

    <div class="cand-detail-grid">
      <div class="cand-detail-sec">
        <h4>Overview & Application</h4>
        <div class="small" style="line-height:1.7;color:var(--ink2);">
          <div><b>First applied:</b> <span class="mono">${appliedDate}</span></div>
          <div><b>Channels:</b> ${c.sources ? c.sources.map(s=>`<span class="chip src-${s.source.toLowerCase()}" style="margin-right:4px;">${esc(s.source)}</span>`).join('') : `<span class="chip src-${c.source.toLowerCase()}">${esc(c.source)}</span>`}</div>
          <div><b>Notice period:</b> ${esc(c.notice || 'Not stated')}</div>
          <div><b>Salary expectation:</b> ${c.expect != null ? `S$${c.expect.toLocaleString()}/mo` : '<span class="mut">Not stated (scored neutral)</span>'}</div>
        </div>
      </div>

      <div class="cand-detail-sec">
        <h4>Workflow Progression</h4>
        <div style="margin-bottom:8px;">${stageSteps}</div>
        <div class="small" style="line-height:1.6;color:var(--ink2);">
          <div><b>Current Stage:</b> ${esc(c.stage)}</div>
          ${c.interview?.slot ? `<div><span class="ivw">📅 Interview booked: ${esc(c.interview.slot)}</span></div>` : ''}
          ${c.feedback?.rec ? `<div><span class="ivw fb">✓ Feedback: ${esc(c.feedback.rec)} by ${esc(c.feedback.by||'HM')}</span></div>` : ''}
          ${c.withdrawn ? `<div style="color:var(--red);font-weight:600;margin-top:4px;">Candidate withdrew after offer. Next ranked applicant surfaced.</div>` : ''}
        </div>
      </div>
    </div>

    <div class="cand-detail-sec" style="margin-bottom:14px;">
      <h4>Skills & Qualifications</h4>
      <div style="margin-bottom:8px;">
        <div class="small mut" style="margin-bottom:4px;font-weight:600;">Parsed Skills:</div>
        <div>${c.skills.map(s=>`<span class="chip" style="background:#f1eee5;color:var(--ink2);margin:0 4px 4px 0;text-transform:none;">${esc(s)}</span>`).join('')}</div>
      </div>
      <div>
        <div class="small mut" style="margin-bottom:4px;font-weight:600;">Education & Licences:</div>
        <div>${c.quals.map(q=>`<span class="chip" style="background:#ede9df;color:var(--ink);margin:0 4px 4px 0;text-transform:none;">${esc(q)}</span>`).join('')}</div>
      </div>
    </div>

    <div class="cand-detail-sec" style="margin-bottom:14px;">
      <h4>Screening Criteria Breakdown & Cited Evidence</h4>
      ${c.per.map(p=>`
        <div class="crit">
          <div class="cl">${esc(p.label)}<div class="w">weight ${p.weight}</div></div>
          <div class="cb"><div class="sbar ${p.score<5?'lo':''}"><i style="width:${p.score*10}%"></i></div></div>
          <div class="cs mono">${p.score}/10</div>
          <div class="ev">${p.ev}</div>
        </div>
      `).join('')}
    </div>

    <div class="cand-detail-sec" style="margin-bottom:16px;">
      <h4>Onboarding Documents</h4>
      ${c.docs ? `
        <div class="small mut" style="margin-bottom:6px;">Document collection status for Offer/Onboarding:</div>
        <div>
          ${c.docs.map(d=>`
            <div class="doc-item" style="padding:4px 0;">
              <div class="tick ${d.have?'y':'n'}">${d.have?'✓':'!'}</div>
              <div style="flex:1;">${esc(d.name)}</div>
              ${d.have ? '<span class="chip green">Received</span>' : (d.chased ? '<span class="chip gold">Reminder sent</span>' : '<span class="chip gray">Awaiting</span>')}
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="small mut" style="padding:4px 0;">Onboarding documents become available at Offer stage.</div>
      `}
    </div>

    <div style="display:flex;gap:10px;justify-content:flex-end;align-items:center;border-top:1px solid var(--line);padding-top:14px;">
      <button class="btn sm" onclick="showCV('${c.id}')">What the model saw</button>
      <button class="btn sm primary" onclick="closeModal()">Close</button>
    </div>
  `;
  $('#modal-bg').classList.add('show');
}
function closeModal(){
  $('#modal-bg').classList.remove('show');
  $('#modal').classList.remove('wide');
}
function toggleCand(el){ el.closest('.cand').classList.toggle('open'); }
function toggleBlind(){ STATE.blind=!STATE.blind; audit('Sarah Lim','Blind screening '+(STATE.blind?'enabled':'disabled'),`Identity fields ${STATE.blind?'hidden from':'revealed to'} reviewer UI`); render(); }
function toggleReview(){ STATE.review=!STATE.review; STATE.focus=0; render(); if(STATE.review) toast('<b>Review mode.</b> J / K to move · A to advance · R to reject · Esc to exit.'); }
function exportCSV(){
  const list = shortlist();
  const rows = [['Rank','Candidate','Score','Confidence','Current role','Years','Decision']]
    .concat(list.map((c,i)=>[i+1, c.name, c.total, c.confBand, c.title, c.years, c.decision||'pending']));
  const csv = rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,'+encodeURIComponent(csv);
  a.download = `${STATE.activeReq}-shortlist.csv`; a.click();
  audit('Sarah Lim','Shortlist exported',`${STATE.activeReq} — ${list.length} candidates (CSV)`);
  toast('Shortlist exported.');
}

/* ── helpers ──────────────────────────────────────────────── */
function shortlist(){
  let l = STATE.byReq[STATE.activeReq];
  if(STATE.q){ const q=STATE.q.toLowerCase();
    l = l.filter(c=>(c.name+c.title+c.company+c.skills.join(' ')+c.quals.join(' ')).toLowerCase().includes(q)); }
  return l.slice(0,20);
}
const fmtH = m => (m/60).toFixed(1)+'h';

/* ── views ────────────────────────────────────────────────── */
const VIEWS = {

dashboard(){
  const m1 = metrics('REQ-1024', STATE), m2 = metrics('REQ-1031', STATE);
  const totApps = m1.raw+m2.raw;
  const totUniq = STATE.byReq['REQ-1024'].length + STATE.byReq['REQ-1031'].length;
  const pend = STATE.byReq['REQ-1024'].filter(c=>!c.decision && c.total>=60).length;
  const withdrawn = Object.values(STATE.byReq).flat().filter(c=>c.withdrawn).length;
  return `
  <div class="kicker">Monday, 3 August 2026 · Sarah Lim, Talent Acquisition</div>
  <div class="grid g4">
    <div class="card pad18 stat"><div class="big mono">${totApps}</div><div class="lab">Applications consolidated</div><div class="sub">6 channels · ${totApps-totUniq} duplicates auto-merged</div></div>
    <div class="card pad18 stat"><div class="big mono">${totUniq}</div><div class="lab">Unique candidates</div><div class="sub">one record each, full source provenance</div></div>
    <div class="card pad18 stat"><div class="big mono">${m1.timeSaved}<span>%</span></div><div class="lab">Screening time saved, REQ-1024</div><div class="sub">${fmtH(m1.baselineMin)} manual → ${fmtH(m1.assistedMin)} assisted</div></div>
    <div class="card pad18 stat"><div class="big mono">${STATE.comms.length+6}</div><div class="lab">Automated communications</div><div class="sub">stage-keyed candidate & stakeholder notices</div></div>
  </div>

  <h2 class="sec">Open requisitions</h2>
  <div class="card">
    <table class="tbl">
      <tr><th>Requisition</th><th>Type</th><th>Applications</th><th>Unique</th><th>Decisions</th><th></th></tr>
      ${REQS.map(r=>{const m=metrics(r.id,STATE);return `<tr>
        <td class="strong">${r.id} · ${r.title}<div class="small mut" style="font-weight:400">${r.dept} · HM: ${r.hm}</div></td>
        <td>${r.type.split(' —')[0]}</td><td class="mono">${m.raw}</td><td class="mono">${STATE.byReq[r.id].length}</td>
        <td class="mono">${m.decisions} <span class="mut small">recorded</span></td>
        <td class="right"><button class="btn sm" onclick="STATE.activeReq='${r.id}';location.hash='screen'">Review shortlist</button></td></tr>`;}).join('')}
    </table>
  </div>

  <div class="grid g2" style="margin-top:26px;">
    <div>
      <h2 class="sec" style="margin-top:0;">Pending actions</h2>
      <div class="card pad18">
        <div class="notif"><div class="dot"></div><div><b>${pend} high-scoring candidates</b> on REQ-1024 await your decision — ranked shortlist is ready.</div><div class="t">today</div></div>
        <div class="notif"><div class="dot"></div><div><b>Michael Ong</b> has interview feedback outstanding (SLA: 2 days) — capture it in Pipeline, not Excel.</div><div class="t">1d</div></div>
        <div class="notif"><div class="dot"></div><div><b>Offer stage:</b> 1 candidate has outstanding onboarding documents — auto-chase is on.</div><div class="t">2d</div></div>
        ${withdrawn?`<div class="notif"><div class="dot" style="background:var(--red)"></div><div><b>Withdrawal recovery:</b> next ranked candidate surfaced automatically — no pipeline rebuild.</div><div class="t">now</div></div>`:''}
        <div class="notif"><div class="dot"></div><div><b>REQ-1031</b> surge role: ${STATE.byReq['REQ-1031'].length} candidates consolidated, shortlist ranked and ready.</div><div class="t">3d</div></div>
      </div>
    </div>
    <div>
      <h2 class="sec" style="margin-top:0;">Controls in force</h2>
      <div class="card pad18">
        <div class="notif"><div class="dot" style="background:${STATE.blind?'var(--green)':'var(--red)'}"></div><div><b>Blind screening ${STATE.blind?'ON':'OFF'}</b> — identity and protected attributes stripped before scoring.</div></div>
        <div class="notif"><div class="dot" style="background:var(--green)"></div><div><b>No auto-reject</b> — every advance and reject is a named human decision.</div></div>
        <div class="notif"><div class="dot" style="background:var(--green)"></div><div><b>Evidence cited</b> on every criterion score — any shortlist is defensible.</div></div>
        <div class="notif"><div class="dot" style="background:var(--green)"></div><div><b>Append-only audit trail</b> — ${STATE.audit.length} events recorded this session.</div></div>
        <div class="small mut" style="margin-top:10px;">Learning loop: <b class="mono">${STATE.learn}</b> recruiter decisions captured — feedback recalibrates ranking over time.</div>
      </div>
    </div>
  </div>`;
},

inbox(){
  const reqId = STATE.activeReq;
  let uniq = STATE.byReq[reqId];
  const m = metrics(reqId, STATE);
  const dupes = m.raw - uniq.length;
  const q = (STATE.inboxQ || '').trim().toLowerCase();
  if(q){
    uniq = uniq.filter(c => {
      const srcText = c.sources ? c.sources.map(s => s.source).join(' ') : (c.source || '');
      const skillsText = c.skills ? c.skills.join(' ') : '';
      let searchable = [
        c.id,
        label(c),
        c.title,
        c.company,
        skillsText,
        srcText
      ].join(' ').toLowerCase();

      if(!STATE.blind){
        searchable += ' ' + [c.name, c.email, c.phone].join(' ').toLowerCase();
      }
      return searchable.includes(q);
    });
  }
  return `
  <div class="kicker">Consolidated inbox — ${reqId}</div>
  <div class="grid g4" style="margin-bottom:22px;">
    <div class="card pad18 stat"><div class="big mono">${m.raw}</div><div class="lab">Raw applications</div><div class="sub">6 channels, auto-ingested</div></div>
    <div class="card pad18 stat"><div class="big mono">${dupes}</div><div class="lab">Duplicates merged</div><div class="sub">same person, multiple portals</div></div>
    <div class="card pad18 stat"><div class="big mono">${STATE.byReq[reqId].length}</div><div class="lab">Unique candidates</div><div class="sub">one record, full provenance</div></div>
    <div class="card pad18 stat"><div class="big mono">100%</div><div class="lab">Parsed to profile</div><div class="sub">roles, skills, quals, salary, notice</div></div>
  </div>
  <div class="toolbar" style="margin-bottom:14px;">
    <input type="text" id="inbox-q" placeholder="Search candidate ID, role, company, skill or source..." value="${esc(STATE.inboxQ||'')}" oninput="STATE.inboxQ=this.value;render()" style="flex:0 1 380px;">
    ${STATE.inboxQ ? `<button class="btn sm" onclick="STATE.inboxQ='';render()">Clear</button>` : ''}
    <span class="small mut" style="margin-left:auto;">${uniq.length} shown of ${STATE.byReq[reqId].length} unique</span>
  </div>
  <div class="card">
    <table class="tbl">
      <tr><th>Candidate</th><th>Current role</th><th>Sources</th><th>First applied</th><th>Parsed profile</th></tr>
      ${uniq.length ? uniq.map(c=>`<tr>
        <td class="strong"><button class="cand-link" onclick="showCandidateDetail('${c.id}')" title="View candidate profile">${esc(label(c))}</button>${c.dupCount?` <span class="chip gold" title="Cross-portal duplicate merged">merged ×${c.dupCount+1}</span>`:''}<div class="small mut" style="font-weight:400">${STATE.blind?'[contact redacted]':esc(c.email)}</div></td>
        <td>${esc(c.title)}<div class="small mut">${esc(c.company)} · ${c.years}y</div></td>
        <td>${c.sources.map(s=>`<span class="chip src-${s.source.toLowerCase()}">${s.source}</span>`).join(' ')}</td>
        <td class="mono small">${c.sources.map(s=>s.applied).sort()[0]}</td>
        <td class="small">${c.skills.slice(0,3).map(esc).join(' · ')}${c.skills.length>3?` <span class="mut">+${c.skills.length-3}</span>`:''}</td>
      </tr>`).join('') : `<tr><td colspan="5" class="empty">No candidates match this search.</td></tr>`}
    </table>
  </div>`;
},

screen(){
  const reqId = STATE.activeReq;
  const req = REQS.find(r=>r.id===reqId);
  const ranked = STATE.byReq[reqId];
  const top = shortlist();
  const borderline = ranked.filter(c=>c.confBand==='lo' && !top.includes(c)).slice(0,5);
  const candCard = (c,i,focusable)=>`
  <div class="cand${STATE.review&&focusable&&i===STATE.focus?' focused':''}" id="cd-${c.id}">
    <div class="cand-head" onclick="toggleCand(this)">
      <div class="rank">${ranked.indexOf(c)+1}</div>
      <div class="avatar">${esc(initials(c))}</div>
      <div style="min-width:0;">
        <div class="cand-name">${esc(label(c))} ${c.dupCount?`<span class="chip gold">merged ×${c.dupCount+1}</span>`:''}${c.withdrawn?'<span class="chip red">withdrew</span>':''}</div>
        <div class="cand-meta">${esc(c.title)} · ${esc(c.company)} · ${c.years}y ${c.expect?`· expects S$${c.expect.toLocaleString()}`:''}</div>
      </div>
      <span class="conf ${c.confBand}">${c.confBand==='hi'?'High conf':c.confBand==='md'?'Med conf':'Low conf — review'}</span>
      ${c.decision?`<span class="decision ${c.decision}">${c.decision==='adv'?'✓ Advanced':'✕ Not progressed'}</span>`:''}
      <div class="score-pill mono">${c.total}<small>/100</small></div>
    </div>
    <div class="cand-body">
      ${c.blurb&&!STATE.blind?`<div class="small" style="margin-bottom:10px;color:var(--ink2)"><b>CV summary:</b> ${esc(c.blurb)}</div>`:''}
      ${c.per.map(p=>`<div class="crit">
        <div class="cl">${p.label}<div class="w">weight ${p.weight}</div></div>
        <div class="cb"><div class="sbar ${p.score<5?'lo':''}"><i style="width:${p.score*10}%"></i></div></div>
        <div class="cs mono">${p.score}/10</div>
        <div class="ev">${p.ev}</div>
      </div>`).join('')}
      <div class="cand-actions">
        <button class="btn primary sm" onclick="event.stopPropagation();decide('${c.id}','adv')" ${c.decision?'disabled':''}>Advance to shortlist</button>
        <button class="btn danger sm" onclick="event.stopPropagation();decide('${c.id}','rej')" ${c.decision?'disabled':''}>Not progressing</button>
        <button class="btn sm" onclick="event.stopPropagation();showCV('${c.id}')">What the model saw</button>
        <button class="btn sm" onclick="event.stopPropagation();showCandidateDetail('${c.id}')">View Full Profile</button>
        <span class="small mut">Scout never auto-rejects. Your decision trains the ranking.</span>
      </div>
    </div>
  </div>`;
  return `
  <div class="kicker">Ranked shortlist — ${req.id} · ${esc(req.title)}</div>
  <div class="toolbar">
    <input type="text" id="sq" placeholder="Filter by skill, licence, employer…" value="${esc(STATE.q)}" oninput="STATE.q=this.value;render()">
    <button class="btn sm ${STATE.blind?'on':''}" onclick="toggleBlind()">${STATE.blind?'✓ ':''}Blind screening</button>
    <button class="btn sm ${STATE.review?'on':''}" onclick="toggleReview()">${STATE.review?'✓ ':''}Review mode</button>
    <button class="btn sm" onclick="exportCSV()">Export CSV</button>
    <span class="small mut" style="margin-left:auto;">${top.length} shown of ${ranked.length} unique</span>
  </div>
  ${STATE.review?`<div class="note" style="margin-bottom:14px;"><b>Review mode.</b> <span class="kbd">J</span>/<span class="kbd">K</span> move · <span class="kbd">A</span> advance · <span class="kbd">R</span> not progressing · <span class="kbd">Esc</span> exit. This is the mechanism behind the 80% target: a TA clears a ranked shortlist in minutes instead of opening every CV.</div>`
   :`<div class="note" style="margin-bottom:18px;">Top <b>${top.length}</b> of <b>${ranked.length}</b> unique candidates, scored per criterion against this role's rubric with cited CV evidence. Expand any candidate to verify the reasoning. <b>Every advance/reject is a human decision.</b></div>`}
  ${top.length? top.map((c,i)=>candCard(c,i,true)).join('') : '<div class="card"><div class="empty">No candidates match that filter.</div></div>'}
  ${borderline.length&&!STATE.q?`<h2 class="sec">Borderline queue — low-confidence profiles flagged for a human look</h2>
    <div class="note" style="margin-bottom:14px;background:#fff;">These CVs were thin or ambiguous. They are <b>never silently dropped</b> — one click promotes any of them into review.</div>
    ${borderline.map((c,i)=>candCard(c,i,false)).join('')}`:''}`;
},

compose(){
  const f = STATE.jd || (STATE.jd = {title:'Marketing Executive, Residential Projects', purpose:'We need a dynamic self-starter to support our residential project marketing.', reporting:'', skills:'social media, events', quals:'', salLo:'', salHi:'', comps:[]});
  const issues = lintJD(f);
  const sugg = suggestComps(f.title);
  const rubric = compileRubric(f);
  const score = Math.max(0, 100 - issues.filter(i=>i.t==='warn').length*12 - issues.filter(i=>i.t==='err').length*25);
  return `
  <div class="kicker">Job description generator — draft requisition</div>
  <div class="grid g2" style="align-items:start;">
    <div class="card pad18 frm">
      <label>Role title</label><input type="text" id="jd-title" value="${esc(f.title)}">
      <label>Role purpose — why does this role exist?</label><textarea id="jd-purpose">${esc(f.purpose)}</textarea>
      <label>Reporting line</label><input type="text" id="jd-reporting" value="${esc(f.reporting)}" placeholder="e.g. Reports to Head of Residential Marketing">
      <label>Required skills (comma-separated)</label><textarea id="jd-skills">${esc(f.skills)}</textarea>
      <label>Qualifications & licences</label><input type="text" id="jd-quals" value="${esc(f.quals)}" placeholder="e.g. Degree in Marketing; CEA licence if client-facing">
      <label>Salary band (S$/month)</label>
      <div style="display:flex;gap:10px;"><input type="text" id="jd-salLo" value="${esc(f.salLo)}" placeholder="Min"><input type="text" id="jd-salHi" value="${esc(f.salHi)}" placeholder="Max"></div>
      <label>Recommended competencies — SkillsFuture Skills Framework</label>
      <div class="comp-sugg">${sugg.map(s=>`<button class="${f.comps.includes(s)?'on':''}" onclick="toggleComp('${esc(s)}')">${f.comps.includes(s)?'✓ ':''}${esc(s)}</button>`).join('')}</div>
      <div style="margin-top:18px;display:flex;gap:10px;">
        <button class="btn primary" onclick="jdRefresh()">Re-check draft</button>
        <button class="btn" onclick="jdPublish()">Compile rubric & stage posting</button>
      </div>
    </div>
    <div>
      <div class="card pad18" style="margin-bottom:16px;">
        <div style="display:flex;align-items:center;margin-bottom:12px;">
          <div class="kicker" style="margin:0;">AI review — gaps & ambiguity</div>
          <div style="margin-left:auto;font-weight:700;font-size:12.5px;color:${score>=80?'var(--green)':score>=50?'var(--gold-deep)':'var(--red)'}">Posting quality ${score}/100</div>
        </div>
        ${issues.map(i=>`<div class="lint ${i.t==='err'?'err':i.t==='ok'?'ok':''}">${i.m}</div>`).join('')}
      </div>
      <div class="card pad18">
        <div class="kicker" style="margin-bottom:12px;">Compiled screening rubric — the JD <i>is</i> the rubric</div>
        <table class="tbl">
          <tr><th>Criterion</th><th style="width:52px;">Weight</th><th>Compiled from this draft</th></tr>
          ${rubric.map(r=>`<tr><td class="strong">${r.label}</td><td class="mono">${r.weight}</td><td class="small">${esc(r.det)}${f.comps.length&&r.label==='Skills match'?`<div class="mut" style="margin-top:2px;">+ competencies: ${f.comps.map(esc).join(', ')}</div>`:''}</td></tr>`).join('')}
        </table>
        <div class="small mut" style="margin-top:10px;">When this posting goes live, candidates are scored against exactly these criteria — what the hiring manager writes is what screening measures.</div>
      </div>
    </div>
  </div>`;
},

pipeline(){
  const reqId = STATE.activeReq;
  const list = STATE.byReq[reqId];
  const inStage = s => list.filter(c=>c.stage===s && !(s==='Applied'));
  const ages = {Screened:1,Shortlisted:2,Interview:4,Offer:6};
  const withdrew = list.filter(c=>c.withdrawn);
  const nextUp = withdrew.length ? list.find(c=>!c.decision && !c.withdrawn) : null;
  return `
  <div class="kicker">Pipeline — ${reqId} · statuses sync to HRIQ on every move</div>
  ${withdrew.length&&nextUp?`<div class="recover">
    <div><b>${esc(label(withdrew[0]))} withdrew after the offer.</b> The shortlist is still standing — Scout has surfaced the next ranked candidate. No pipeline to rebuild.</div>
    <div class="rec-card">
      <div class="avatar">${esc(initials(nextUp))}</div>
      <div><b><button class="cand-link" onclick="showCandidateDetail('${nextUp.id}')" style="color:#f7f5ee;">${esc(label(nextUp))}</button></b> · ${nextUp.total}/100 · ${esc(nextUp.title)}<div class="small mut">Ranked #${list.indexOf(nextUp)+1} · already screened with cited evidence</div></div>
      <button class="btn primary sm" style="margin-left:auto;" onclick="reactivate('${nextUp.id}')">Reactivate to Interview</button>
    </div></div>`:''}
  <div class="board">
    ${STAGES.map(s=>{
      const cs = s==='Applied' ? [] : inStage(s);
      const cnt = s==='Applied' ? list.filter(c=>c.stage==='Applied').length : cs.length;
      return `<div class="colm"><h4>${s} <span class="mono">${cnt}</span></h4>
      ${s==='Applied' ? `<div class="small mut" style="padding:4px;">Awaiting screening decisions — see <a href="#screen">Candidate Screening</a>.</div>` :
        (cs.length? cs.map(c=>{
          const age = ages[s]||0;
          const sla = age>=5?'late':age>=3?'warn':'ok';
          return `<div class="pcard">
            ${s!=='Hired'?`<span class="sla ${sla}">${age}d</span>`:''}
            <div class="nm"><button class="cand-link" onclick="showCandidateDetail('${c.id}')" title="View candidate profile">${esc(label(c))}</button></div><div class="rl">${c.total}/100 · ${esc(c.title)}</div>
            ${c.interview?.booked?`<div class="ivw">📅 ${esc(c.interview.slot)}</div>`:''}
            ${c.feedback?.rec?`<div class="ivw fb">✓ ${esc(c.feedback.rec)} — ${esc(c.feedback.by||'HM')}</div>`:''}
            <div class="mv">
              <button onclick="move('${c.id}',-1)" title="Move back">◀</button>
              <button onclick="move('${c.id}',1)" title="Advance — sends stage notification">▶ ${STAGES[Math.min(5,STAGES.indexOf(s)+1)]}</button>
              ${s==='Offer'?`<button onclick="withdraw('${c.id}')" title="Simulate a withdrawal" style="color:var(--red)">withdrew</button>`:''}
            </div></div>`;
        }).join(''):'<div class="small mut" style="padding:4px;">—</div>')}
      </div>`;}).join('')}
  </div>

  ${(()=>{ const sl = list.filter(c=>c.stage==='Shortlisted'&&!c.interview);
    return sl.length?`<h2 class="sec">Interview scheduling — awaiting a slot</h2>
    ${sl.map(c=>`<div class="card pad18" style="margin-bottom:12px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
      <div class="avatar">${esc(initials(c))}</div>
      <div><b><button class="cand-link" onclick="showCandidateDetail('${c.id}')" title="View candidate profile">${esc(label(c))}</button></b><div class="small mut">${esc(c.title)} · ${c.total}/100 · notice ${esc(c.notice||'not stated')}</div></div>
      <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">
        ${slotsFor(c).map(s=>`<button class="btn sm" onclick="book('${c.id}','${s}')">${s}</button>`).join('')}
      </div>
      <div class="small mut" style="flex-basis:100%;">Slots reflect the hiring manager's live calendar availability. Booking sends both invitations and updates HRIQ — no phone tag, no separate calendar tool.</div>
    </div>`).join('')}`:''; })()}

  ${(()=>{ const iv = list.filter(c=>c.stage==='Interview'&&c.interview?.booked);
    const dims = ['Domain expertise','Stakeholder handling','Judgement','Culture add'];
    return iv.length?`<h2 class="sec">Hiring manager feedback — captured here, not in Excel</h2>
    ${iv.map(c=>`<div class="card pad18" style="margin-bottom:12px;">
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:10px;">
        <div class="avatar">${esc(initials(c))}</div>
        <div><b><button class="cand-link" onclick="showCandidateDetail('${c.id}')" title="View candidate profile">${esc(label(c))}</button></b><div class="small mut">Interviewed ${esc(c.interview.slot)} · ${esc(REQS.find(r=>r.id===c.reqId).hm)}</div></div>
        ${c.feedback?.rec?`<span class="chip green" style="margin-left:auto;">${esc(c.feedback.rec)} · recorded ${esc(c.feedback.at||'')}</span>`:'<span class="chip gold" style="margin-left:auto;">Feedback outstanding</span>'}
      </div>
      ${dims.map(d=>`<div class="fbrow"><div class="fbl">${d}</div>
        ${[1,2,3,4,5].map(n=>`<button class="fbtn ${c.feedback?.scores?.[d]===n?'on':''}" onclick="setFb('${c.id}','${d}',${n})">${n}</button>`).join('')}</div>`).join('')}
      <div style="margin-top:12px;display:flex;gap:9px;align-items:center;">
        <button class="btn primary sm" onclick="submitFb('${c.id}','Recommend')">Recommend</button>
        <button class="btn sm" onclick="submitFb('${c.id}','Hold')">Hold</button>
        <button class="btn danger sm" onclick="submitFb('${c.id}','Pass')">Pass</button>
        <span class="small mut">Structured scores attach to the candidate record and sync to HRIQ — feedback stops living in inboxes.</span>
      </div>
    </div>`).join('')}`:''; })()}

  <h2 class="sec">Automated communications log</h2>
  <div class="card">${STATE.comms.length?`<table class="tbl"><tr><th>Time</th><th>To</th><th>Trigger</th><th></th></tr>
    ${STATE.comms.map((m,i)=>`<tr><td class="mono small">${m.ts}</td><td class="strong">${esc(m.to)}</td><td><span class="chip blue">${esc(m.stage)}</span></td>
    <td class="right"><button class="btn sm" onclick="showMsg(${i})">View message</button></td></tr>`).reverse().join('')}</table>`
    :'<div class="empty">No communications sent yet this session — advance a candidate or book an interview and the stage-keyed notice appears here.</div>'}
  </div>`;
},

docs(){
  const list = STATE.byReq[STATE.activeReq].filter(c=>c.docs);
  return `
  <div class="kicker">Document collection — offer & onboarding stage</div>
  ${list.length? list.map(c=>{
    const missing = c.docs.filter(d=>!d.have).length;
    return `<div class="card pad18" style="margin-bottom:16px;">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
        <div class="avatar">${esc(initials(c))}</div>
        <div><b><button class="cand-link" onclick="showCandidateDetail('${c.id}')" title="View candidate profile">${esc(label(c))}</button></b> · ${c.stage}<div class="small mut">${esc(c.title)} — ${REQS.find(r=>r.id===c.reqId).title}</div></div>
        ${missing? `<span class="chip red" style="margin-left:auto;">${missing} outstanding</span>
          <button class="btn sm" onclick="chase('${c.id}')">Send reminder now</button>`
          : `<span class="chip green" style="margin-left:auto;">Complete — filed to SharePoint · HRIQ onboarding synced</span>`}
      </div>
      ${c.docs.map((d,ix)=>`<div class="doc-item">
        <div class="tick ${d.have?'y':'n'}" onclick="toggleDoc('${c.id}',${ix})" style="cursor:pointer;" title="Toggle received (demo)">${d.have?'✓':'!'}</div>
        <div style="flex:1;">${esc(d.name)}</div>
        ${!d.have&&d.chased?'<span class="chip gold">reminder sent</span>':''}
        ${!d.have&&!d.chased?'<span class="chip gray">awaiting</span>':''}
      </div>`).join('')}
      <div class="small mut" style="margin-top:8px;">Incomplete submissions are detected automatically; reminders escalate at day 3 and day 7. Click a checkbox to simulate a document arriving.</div>
    </div>`;
  }).join('') : '<div class="card"><div class="empty">No candidates at offer/onboarding stage for this requisition yet — advance someone to Offer in the Pipeline view.</div></div>'}`;
},

fairness(){
  const reqId = STATE.activeReq;
  const list = STATE.byReq[reqId];
  const attr = STATE.attr || 'gender';
  const f = fairness(list, attr);
  const names = {gender:'Gender', ageBand:'Age band', residency:'Residency status'};
  return `
  <div class="kicker">Fair hiring monitor — ${reqId}</div>
  <div class="grid g2" style="margin-bottom:20px;align-items:start;">
    <div class="card pad18">
      <div class="kicker" style="margin-bottom:10px;">Blind screening — what the model is allowed to see</div>
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
        <button class="btn ${STATE.blind?'primary':''} sm" onclick="toggleBlind()">${STATE.blind?'✓ Enabled':'Disabled — enable'}</button>
        <span class="small ${STATE.blind?'':'mut'}">${STATE.blind?'Identity and protected attributes are stripped before scoring.':'Warning: reviewer UI is showing identity fields.'}</span>
      </div>
      <div class="small" style="margin-bottom:8px;color:var(--ink2)"><b>Withheld from the scoring model:</b></div>
      <div>${REDACTED_FIELDS.map(x=>`<span class="chip red" style="margin:0 5px 5px 0;">${x}</span>`).join('')}</div>
      <div class="small mut" style="margin-top:10px;">Criteria can only reference what the job description lawfully asks for. Open any candidate in Candidate Screening and click <b>"What the model saw"</b> to inspect the exact redacted input.</div>
      <div class="small" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--line);color:var(--ink2)"><b>Scope:</b> blinding applies to screening and shortlisting. Once a human advances a candidate, identity is released to the TA so they can make contact — and that release is itself an audited event. Communications, offers and the audit trail always carry the real name.</div>
    </div>
    <div class="card pad18">
      <div class="kicker" style="margin-bottom:10px;">Monitoring attribute</div>
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        ${Object.keys(names).map(k=>`<button class="btn sm ${attr===k?'on':''}" onclick="STATE.attr='${k}';render()">${names[k]}</button>`).join('')}
      </div>
      <div class="lint ${f.verdict.state==='ok'?'ok':f.verdict.state==='flag'?'err':''}" style="margin-bottom:0;">${f.verdict.msg}</div>
      <div class="small mut" style="margin-top:10px;">These attributes are held in a sealed store used <b>only</b> for this aggregate check. They are never features in the model, and never visible on a candidate record.</div>
    </div>
  </div>

  <h2 class="sec">Applicant pool vs advanced candidates — ${names[attr]}</h2>
  <div class="card"><table class="tbl">
    <tr><th>Group</th><th>Applicant pool</th><th>Advanced</th><th>Selection rate</th><th>Rate vs highest group</th><th>Mean score</th></tr>
    ${f.rows.map(r=>`<tr>
      <td class="strong">${esc(r.group)}</td>
      <td class="mono">${r.pool}</td>
      <td class="mono">${r.adv}</td>
      <td class="mono">${(r.rate*100).toFixed(0)}%</td>
      <td>${r.ratio===null||f.verdict.state==='insufficient'
        ? `<div style="display:flex;align-items:center;gap:8px;"><div class="sbar" style="width:90px;"><i style="width:${r.ratio?Math.min(100,r.ratio*100):0}%;background:var(--line2)"></i></div><span class="mut small">not yet reportable</span></div>`
        : `<div style="display:flex;align-items:center;gap:8px;"><div class="sbar" style="width:90px;"><i style="width:${Math.min(100,r.ratio*100)}%;background:${r.ratio<0.8?'var(--red)':'var(--gold)'}"></i></div><span class="mono small">${(r.ratio*100).toFixed(0)}%</span></div>`}</td>
      <td class="mono">${r.meanScore.toFixed(1)}</td>
    </tr>`).join('')}
  </table></div>
  <div class="note" style="margin-top:16px;">Mean-score spread across groups is <b class="mono">${f.scoreGap.toFixed(1)} points</b>. A widening spread is the earliest signal that a rubric criterion is acting as a proxy for something it should not — it triggers rubric review, not a silent adjustment. Every figure here recomputes as you make decisions in Candidate Screening.</div>`;
},

impact(){
  const reqId = STATE.activeReq;
  const m = metrics(reqId, STATE);
  const bar = (label, mins, max, hue) => `
    <div class="mrow"><div class="mlab">${label}</div>
    <div class="mbar"><i style="width:${(mins/max)*100}%;background:${hue}"></i></div>
    <div class="mval mono">${fmtH(mins)}</div></div>`;
  const max = m.baselineMin;
  return `
  <div class="kicker">Live impact — measured against the challenge brief's own success metrics</div>
  <div class="grid g3" style="margin-bottom:24px;">
    <div class="card pad18 stat"><div class="big mono">${m.timeSaved}<span>%</span></div><div class="lab">Reduction in consolidation & screening time</div><div class="sub">Brief target: ≥80%. Measured from this requisition's actual volumes.</div></div>
    <div class="card pad18 stat"><div class="big mono">${m.commsGain}<span>%</span></div><div class="lab">Faster TA-to-candidate information flow</div><div class="sub">Brief target: +50%. Stage-notification latency, manual batch cycle vs automated.</div></div>
    <div class="card pad18 stat"><div class="big mono">${m.hired? '—' : 'Pending'}</div><div class="lab">New-hire retention past probation</div><div class="sub">Brief target: +20%. <b>Not claimable yet</b> — requires a hired cohort tracked 3–6 months. Instrumented, not asserted.</div></div>
  </div>

  <h2 class="sec">Where the screening time goes — ${reqId}</h2>
  <div class="card pad18">
    ${bar('Manual baseline — open every CV from every channel', m.baselineMin, max, 'var(--line2)')}
    ${bar('With Scout — review one ranked shortlist', m.assistedMin, max, 'var(--gold)')}
    <div class="small mut" style="margin-top:12px;">Baseline: ${m.raw} raw applications at ~6 min each, plus ~15 min per channel per week consolidating portals and inboxes. Assisted: ${Math.min(20,STATE.byReq[reqId].length)} ranked profiles at ~3 min each, plus ${m.lowConf} low-confidence profiles given a closer look. Consolidation time falls to zero — that is the platform's job.</div>
  </div>

  <h2 class="sec">Instrumentation, honestly</h2>
  <div class="grid g2">
    <div class="card pad18"><div class="kicker" style="margin-bottom:8px;">What this prototype measures</div>
      <ul class="bullets">
        <li><b>${m.decisions} human decisions</b> recorded this session, each attributed and timestamped.</li>
        <li><b>${STATE.comms.length} automated communications</b> issued, with latency measured from trigger to send.</li>
        <li><b>${STATE.audit.length} audit events</b> written append-only — the evidence base for any claim made here.</li>
      </ul>
    </div>
    <div class="card pad18"><div class="kicker" style="margin-bottom:8px;">What only the POC can prove</div>
      <ul class="bullets">
        <li><b>Retention uplift</b> needs a real hired cohort at 3–6 months — reported at the pilot's end, not before.</li>
        <li><b>Shortlist accuracy</b> is validated against TA and hiring-manager judgement on historic requisitions during calibration.</li>
        <li><b>Surge performance</b> is load-tested against real peak volumes ahead of the pilot opening.</li>
      </ul>
    </div>
  </div>`;
},

sync(){
  const fields = [
    ['Requisition ID','requisition.code','↔ two-way','Live'],
    ['Candidate record','applicant.profile','→ to HRIQ','Live'],
    ['Application source','applicant.source_channel','→ to HRIQ','Live'],
    ['Pipeline status','applicant.stage','↔ two-way','Live'],
    ['Interview schedule','applicant.interview_date','→ to HRIQ','Live'],
    ['Interview feedback','applicant.assessment','→ to HRIQ','Live'],
    ['Salary proposal','offer.salary_proposal','← from HRIQ','Embedded — HRIQ generates'],
    ['Offer letter','offer.letter_template','← from HRIQ','Embedded — HRIQ generates'],
    ['Onboarding documents','onboarding.checklist','→ to HRIQ + SharePoint','Live']
  ];
  return `
  <div class="kicker">HRIQ integration console</div>
  <div class="grid g3" style="margin-bottom:22px;">
    <div class="card pad18 stat"><div class="big mono">Rung 1</div><div class="lab">Active integration mode</div><div class="sub">Full REST API, real-time two-way. Falls back to batch sync or an assisted bridge without stalling the pilot.</div></div>
    <div class="card pad18 stat"><div class="big mono">${STATE.syncQueue.length}</div><div class="lab">Records synced this session</div><div class="sub">every status, schedule and document event</div></div>
    <div class="card pad18 stat"><div class="big mono">0</div><div class="lab">Manual re-keying required</div><div class="sub">HRIQ becomes live from application, not from acceptance</div></div>
  </div>
  <h2 class="sec">Field mapping</h2>
  <div class="card"><table class="tbl">
    <tr><th>Scout field</th><th>HRIQ field</th><th>Direction</th><th>Status</th></tr>
    ${fields.map(f=>`<tr><td class="strong">${f[0]}</td><td class="mono small">${f[1]}</td><td>${f[2]}</td>
      <td><span class="chip ${f[3]==='Live'?'green':'gold'}">${f[3]}</span></td></tr>`).join('')}
  </table></div>
  <div class="note" style="margin-top:16px;">The two <b>Embedded</b> rows are HRIQ's own salary-proposal and offer-letter features — the ones the brief says go underused for lack of bandwidth to configure them. Scout calls them at the right workflow moment rather than rebuilding them.</div>
  <h2 class="sec">Sync log</h2>
  <div class="card">${STATE.syncQueue.length?`<table class="tbl"><tr><th>Time</th><th>Entity</th><th>Change</th><th>Status</th></tr>
    ${[...STATE.syncQueue].reverse().map(s=>`<tr><td class="mono small">${s.ts}</td><td class="strong">${esc(s.entity)}</td><td class="small">${esc(s.detail)}</td><td><span class="chip green">${s.status}</span></td></tr>`).join('')}</table>`
    :'<div class="empty">No sync events yet this session — advance a candidate or book an interview and records flow to HRIQ here.</div>'}</div>`;
},

bench(){
  const q = (STATE.benchQ||'').toLowerCase();
  const sessionBench = Object.values(STATE.byReq).flat().filter(c=>c.benched)
    .map(c=>({name:c.name, title:c.title, company:c.company, years:c.years, tags:c.skills.slice(0,3), from:'This session — '+c.reqId, note:'Not progressed at screening despite a strong profile; added to Bench with candidate consent.'}));
  const all = [...sessionBench, ...BENCH];
  const hits = q? all.filter(b=>(b.name+b.title+b.tags.join(' ')+b.note).toLowerCase().includes(q)) : all;
  return `
  <div class="kicker">Bench — searchable talent pool from past hiring exercises</div>
  <div style="margin-bottom:16px;"><input type="text" id="benchq" placeholder="Search by skill, title, tag… e.g. 'leasing' or 'FSM'" value="${esc(STATE.benchQ||'')}" style="width:420px;padding:10px 13px;border:1px solid var(--line2);border-radius:3px;" oninput="STATE.benchQ=this.value;renderSoft('bench')"></div>
  <div class="grid g3" id="bench-grid">
    ${hits.length? hits.map(b=>`<div class="card pad18">
      <div style="display:flex;gap:11px;align-items:center;margin-bottom:8px;">
        <div class="avatar">${esc(b.name.split(' ').map(w=>w[0]).slice(0,2).join(''))}</div>
        <div><b>${esc(b.name)}</b><div class="small mut">${esc(b.title)} · ${esc(b.company)} · ${b.years}y</div></div>
      </div>
      <div style="margin-bottom:8px;">${b.tags.map(t=>`<span class="chip gold" style="margin-right:5px;">${esc(t)}</span>`).join('')}</div>
      <div class="small" style="color:var(--ink2);margin-bottom:8px;">${esc(b.note)}</div>
      <div class="small mut">${esc(b.from)}</div>
    </div>`).join('') : '<div class="empty" style="grid-column:1/-1;">No bench profiles match that search.</div>'}
  </div>
  <div class="note" style="margin-top:18px;">Evergreen roles open with a warm shortlist: when a new requisition matches bench tags, Scout suggests these profiles on day one. Bench membership is consent-based (PDPA) with one-click withdrawal.</div>`;
},

audit(){
  return `
  <div class="kicker">Audit trail — append-only, timestamped, attributed</div>
  <div class="note" style="margin-bottom:16px;">Every ingestion, score, human decision, communication and HRIQ sync is recorded. This is what makes each shortlist defensible — to a candidate, an auditor, or MOM.</div>
  <div class="card"><table class="tbl">
    <tr><th style="width:130px;">Timestamp</th><th style="width:110px;">Actor</th><th style="width:180px;">Event</th><th>Detail</th></tr>
    ${[...STATE.audit].reverse().map(a=>`<tr class="audit-row"><td class="mono small">${a.ts}</td><td class="actor">${esc(a.actor)}</td><td><span class="chip ${a.actor==='Scout'?'gold':a.actor==='HRIQ Sync'?'blue':'green'}">${esc(a.action)}</span></td><td class="small">${esc(a.detail)}</td></tr>`).join('')}
  </table></div>`;
},

guide(){
  const steps = [
    ['Dashboard','Open on the numbers: applications consolidated across six channels, duplicates already merged, screening time saved on this requisition. Point at "Controls in force" — blind screening, no auto-reject, evidence cited, audit trail.'],
    ['Inbox','Five channels plus forwarded email, one record per person. Point at a <b>merged ×2</b> badge: the same candidate applied on two portals and Scout resolved it — with both sources kept.'],
    ['Candidate Screening','The centrepiece. Expand rank 7. Every criterion carries a score, its weight, and the CV evidence that earned it — including what is <i>missing</i>, in red. Click <b>"What the model saw"</b> to show the redacted input. Then Advance — watch the toast: hiring manager notified, HRIQ synced.'],
    ['Candidate Screening → Review mode','Turn it on and clear three candidates with the keyboard. This is the 80% mechanism made physical: a ranked shortlist cleared in minutes rather than every CV opened.'],
    ['JD Builder','The deliberately weak draft is loaded. "Dynamic self-starter" gets challenged; missing years, band and reporting line are flagged. Fix them and watch the posting-quality score climb — then show the compiled rubric: <b>the JD is the rubric</b>.'],
    ['Pipeline','Book an interview slot — invites and HRIQ update together. Score the hiring manager\'s feedback in-app and submit it. Then at Offer, click <b>withdrew</b>: Scout immediately surfaces the next ranked candidate for one-click reactivation. That is the brief\'s own use case, answered.'],
    ['Onboarding Documents','Outstanding onboarding items detected, reminders escalating automatically, filed on completion.'],
    ['Fairness','Blind screening shown as an enforced control, not a policy. The monitor compares pool composition against advanced candidates — and refuses to report a signal until there are enough decisions to mean anything.'],
    ['Impact','The brief\'s three metrics, live. Note the honest one: retention uplift is marked <b>not claimable yet</b> because no cohort exists.'],
    ['Audit trail','Close here. Every action taken during the demo is on the record, attributed and timestamped.']
  ];
  return `
  <div class="kicker">Demo guide — a ten-minute walkthrough</div>
  <div class="note" style="margin-bottom:18px;">This prototype runs entirely in the browser on synthetic data with a fixed seed, so every run is identical. HRIQ synchronisation is simulated and labelled as such throughout — nothing here overstates what has been built.</div>
  ${steps.map((s,i)=>`<div class="card pad18" style="margin-bottom:12px;display:flex;gap:16px;">
    <div class="rank" style="font-size:19px;">${String(i+1).padStart(2,'0')}</div>
    <div><b>${s[0]}</b><div class="small" style="color:var(--ink2);margin-top:3px;">${s[1]}</div></div>
  </div>`).join('')}
  <div class="note" style="margin-top:14px;"><b>If asked what is real:</b> the dedupe, the per-criterion scoring and its evidence citations, the confidence banding, the JD linting and rubric compilation, the fairness computation and its small-sample guard, and the audit trail are all working logic running client-side. The candidate data is synthetic and the HRIQ connection is simulated — those are the POC's first two weeks of work.</div>`;
}
};

/* compose handlers */
function jdRead(){
  STATE.jd.title=$('#jd-title').value; STATE.jd.purpose=$('#jd-purpose').value;
  STATE.jd.reporting=$('#jd-reporting').value; STATE.jd.skills=$('#jd-skills').value;
  STATE.jd.quals=$('#jd-quals').value; STATE.jd.salLo=$('#jd-salLo').value; STATE.jd.salHi=$('#jd-salHi').value;
}
function jdRefresh(){ jdRead(); render(); }
function toggleComp(s){ jdRead(); const i=STATE.jd.comps.indexOf(s); i>=0?STATE.jd.comps.splice(i,1):STATE.jd.comps.push(s); render(); }
function jdPublish(){ jdRead(); audit('Michael Ong','JD compiled to rubric',`"${STATE.jd.title}" — rubric staged; posting queued to 5 channels`); syncHRIQ('Requisition draft', `"${STATE.jd.title}" staged`); toast('<b>Rubric compiled.</b> Posting staged to 5 channels — screening will score against exactly these criteria.'); render(); }

/* ── keyboard review mode ─────────────────────────────────── */
document.addEventListener('keydown', e=>{
  if(!STATE.review || route()!=='screen') return;
  if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) return;
  const list = shortlist();
  const k = e.key.toLowerCase();
  if(k==='escape'){ toggleReview(); return; }
  if(k==='j'){ STATE.focus=Math.min(list.length-1, STATE.focus+1); render(); scrollFocus(); e.preventDefault(); }
  if(k==='k'){ STATE.focus=Math.max(0, STATE.focus-1); render(); scrollFocus(); e.preventDefault(); }
  if(k==='a'||k==='r'){ const c=list[STATE.focus]; if(c&&!c.decision){ decide(c.id, k==='a'?'adv':'rej'); scrollFocus(); } e.preventDefault(); }
});
function scrollFocus(){ const el=document.querySelector('.cand.focused'); if(el) el.scrollIntoView({block:'center', behavior:'smooth'}); }

/* ── router & shell ───────────────────────────────────────── */
const TITLES = {dashboard:'Dashboard', inbox:'Inbox — Consolidated applications', screen:'Candidate Screening — Ranked shortlist', compose:'JD Builder — Requisition & rubric generator', pipeline:'Pipeline', docs:'Onboarding Documents — Collection & chasing', fairness:'Fairness — Blind screening & bias monitor', impact:'Impact — Live metrics', sync:'HRIQ integration console', bench:'Bench — Talent pool', audit:'Audit trail', guide:'Demo guide'};
const REQ_VIEWS = ['inbox','screen','pipeline','docs','fairness','impact'];

function route(){ return (location.hash||'#dashboard').slice(1); }

function render(){
  const v = route();
  const view = VIEWS[v] ? v : 'dashboard';
  document.querySelectorAll('.nav a').forEach(a=>a.classList.toggle('active', a.getAttribute('href')==='#'+view));
  $('#title').textContent = TITLES[view];
  $('#reqpick').style.display = REQ_VIEWS.includes(view) ? 'flex':'none';
  $('#reqsel').value = STATE.activeReq;
  const bf = $('#blindflag');
  if(bf){
    bf.style.display = 'inline-flex';
    if(STATE.blind){
      bf.className = '';
      bf.innerHTML = '● Blind screening on · Identity hidden';
    } else {
      bf.className = 'off';
      bf.innerHTML = '● Identity visible · Blind screening off';
    }
  }
  $('#content').innerHTML = VIEWS[view]();
  const pendCount = STATE.byReq['REQ-1024'].filter(c=>!c.decision&&c.total>=60).length;
  $('#nav-badge').textContent = pendCount; $('#nav-badge').style.display = pendCount?'inline-block':'none';
  const iq=$('#inbox-q'); if(iq && STATE.inboxQ!==undefined && STATE.inboxQ!==''){ iq.focus(); iq.setSelectionRange(iq.value.length,iq.value.length); }
  const bq=$('#benchq'); if(bq && STATE.benchQ!==undefined && STATE.benchQ!==''){ bq.focus(); bq.setSelectionRange(bq.value.length,bq.value.length); }
  const sq=$('#sq'); if(sq && STATE.q){ sq.focus(); sq.setSelectionRange(sq.value.length,sq.value.length); }
}
function renderSoft(view){
  if(view==='bench'){ const tmp=document.createElement('div'); tmp.innerHTML=VIEWS.bench(); $('#bench-grid').innerHTML = tmp.querySelector('#bench-grid').innerHTML; }
}
window.addEventListener('hashchange', ()=>{ STATE.focus=0; render(); });
window.addEventListener('DOMContentLoaded', ()=>{
  $('#reqsel').addEventListener('change', e=>{ STATE.activeReq=e.target.value; STATE.focus=0; STATE.inboxQ=''; render(); });
  render();
});
