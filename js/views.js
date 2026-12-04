/* Shared presentation helpers and citizen services. */
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const lines = value => esc(value).replace(/\r?\n/g,'<br>');
const india = new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
const date = value => Number.isFinite(value) ? india.format(value) + ' IST' : 'Unavailable';
const localTime = value => new Date(value + 330 * Portal.minute).toISOString().slice(0,16);
const opt = (value,label=value,selected) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
const opts = (values,selected) => values.map(value => opt(value,value,selected)).join('');
const tag = (text,tone='neutral') => `<span class="tag ${tone}">${esc(text)}</span>`;
const status = row => tag(row.status,({Held:'warning',Dismissed:'good',Disputed:'info','Evidence requested':'info','Late review requested':'warning'})[row.status]);
const deadlineTag = row => Portal.attention(row) ? tag(Portal.attention(row),Portal.attention(row) === 'Overdue' ? 'danger' : 'warning') : '';
const message = '<p class="message" data-message role="status"></p>';
const icon = name => {
  const paths={home:'M3 10 12 3l9 7v11h-6v-6H9v6H3z',track:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',help:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9 9a3 3 0 1 1 4 3v2m0 3h.01',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3',staff:'M3 8h18v12H3zm5 0V4h8v4M3 13h18',search:'M10 17a7 7 0 1 1 0-14 7 7 0 0 1 0 14Zm5-2 6 6',camera:'M3 6h14v12H3zm14 4 4-3v10l-4-3',doc:'M6 3h9l4 4v14H6ZM9 12h7m-7 4h7',shield:'M12 2 3 6v5c0 6 4 9 9 11 5-2 9-5 9-11V6zm-4 10 3 3 5-6',clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2'};
  paths.wallet='M3 6h18v13H3zm0 5h18M7 15h4';
  paths.upi='M12 2 5 13h6l-1 9 9-13h-6z';
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.doc}"></path></svg>`;
};
const tile = (name,soft=false) => `<span class="tile-icon ${soft?'soft':''}">${icon(name)}</span>`;
const intro = (section,title,body) => `<header class="page-intro"><p class="kicker">${section}</p><h1>${title}</h1><p>${body}</p></header>`;
const field = (id,label,name,attrs='') => `<label for="${id}">${label}</label><input id="${id}" name="${name}" ${attrs}>`;
const history = items => `<ol class="timeline">${items.map(item => `<li><strong>${esc(item.label)}</strong><small>${esc(item.actor)} · ${date(item.time)}</small></li>`).join('')}</ol>`;

function staffView() {
  return intro('Staff access','Staff portal','Choose the workspace for your role.') +
    `<div class="layout-two">${[
      ['officer','staff','Officer workspace','Review cases, compare evidence, and record decisions.'],
      ['supervisor','shield','Supervisor workspace','Manage escalations, officer availability, and camera repairs.']
    ].map(([role,glyph,title,text]) => `<section class="panel inset service-card">${tile(glyph)}<h2>${title}</h2><p>${text}</p>
      <a class="button primary" href="${role}-login.html">${role[0].toUpperCase()+role.slice(1)} sign-in</a></section>`).join('')}</div>`;
}

function helpView() {
  return intro('Public services','Help and privacy','Find the right option for your challan or dispute.') +
    `<div class="layout-two"><div class="panel inset help">
    <details open><summary>Where is my challan number?</summary><p>Look for the reference on the notice. Use your <a href="driver-login.html#mobile">registered-mobile sign-in</a> if you don’t have the notice.</p></details>
    <details><summary>What if I don’t have footage?</summary><p>Submit a written explanation. Attach a photo or video if it helps.</p></details>
    <details><summary>I missed a deadline or a notice</summary><p>Find the challan and explain the missed notification, lost connection, or upload failure in the request for late review.</p></details>
    <details><summary>How is evidence stored?</summary><p>Fictional records and attachments stay in this browser. Use sample evidence and avoid personal information.</p></details>
    </div><figure class="panel help-picture"><img src="../assets/officer-notice.jpg" alt="Traffic officer checking documents"><figcaption>Keep the reference on your notice or dispute receipt.</figcaption></figure></div>`;
}

function cameraView(row,data) {
  const camera=Portal.location(data,row.camera);
  return `<section class="panel inset camera-card"><div class="panel-heading">${tile('camera')}<div><h2>Traffic camera</h2>
    <p>${esc(camera.name)} · ${camera.id}</p></div></div>
    ${row.photo ? `<button type="button" class="camera-image" data-action="zoom" data-id="${row.id}"><img src="../assets/${esc(row.photo)}" alt="Illustrative traffic camera frame"><span>Enlarge capture</span></button>` : '<div class="no-capture">Camera capture unavailable</div>'}
    <div class="facts"><div><span>Camera capture</span><strong>${date(row.incident)}</strong></div>
    <div><span>Signal time</span><strong>${date(row.incident+(row.signalOffset||0)*1000)}</strong></div></div>
    ${row.signalOffset ? `<p class="notice warning">Camera and signal clocks differ by ${Math.abs(row.signalOffset)} seconds.</p>` : ''}
    <button type="button" class="plate-view" data-action="plate" data-id="${row.id}" ${row.photo?'':'disabled'}>
    ${row.photo ? plateCrop(row) : ''}<span><small>Camera plate reading</small><strong>${esc(row.readPlate||'Unavailable')}</strong></span></button>
    <div class="tags">${row.flags.map(item=>tag(Portal.flags[item])).join('')}</div></section>`;
}

function plateCrop(row) {
  const style = row.photo === 'capture-overlay.jpg' ? 'overlay-crop' : row.photo === 'rain-junction.jpg' ? 'rain-crop' : '';
  return `<span class="photo-crop ${style}"><img src="../assets/${esc(row.photo)}" alt=""></span>`;
}

function caseHeader(row,data,label='Challan details',action='') {
  return `<header class="case-header"><div><p class="kicker">${row.id}</p><h1>${label}</h1>
    <p><strong>${esc(row.plate)}</strong> · ${esc(Portal.location(data,row.camera).name)} · ${date(row.incident)}</p>
    <p>Alleged violation · Crossing the stop line on red</p></div><div class="tags">${status(row)}${action}</div></header>`;
}

function decisionView(row) {
  return row.decision ? `<section id="case-decision" tabindex="-1" class="notice ${row.status==='Dismissed'?'good':'info'}">
    <h3>Challan ${row.status.toLowerCase()}</h3><p>${lines(row.decision.reason)}</p><p class="small muted">${esc(row.decision.actor)} · ${date(row.decision.time)}</p></section>` : '';
}

/* Older records keep some milestones as fields and others in history. Match
   their event times so a historic payment or decision appears exactly once. */
function caseTimelineEvents(row) {
  const events=(row.history||[]).filter(item=>Number.isFinite(item.time)).map(item=>{
    const [label,...parts]=item.label.split(' · ');
    return {label,detail:item.reason||parts.join(' · '),deadline:item.deadline,actor:item.actor,time:item.time};
  });
  function include(match,time,label,detail,actor,deadline) {
    if (!Number.isFinite(time)) return;
    const logged=events.filter(item=>match.test(item.label)&&Math.abs(item.time-time)<1000)
      .sort((a,b)=>Math.abs(a.time-time)-Math.abs(b.time-time))[0];
    if (logged) {
      if (detail) logged.detail=detail;
      if (deadline) logged.deadline=deadline;
    } else events.push({label,detail,actor,time,deadline});
  }
  include(/^(Camera flag registered|Capture queued for verification)/,row.incident,'Camera flag registered','','Camera intake');
  include(/^Notice recorded/,row.notified,'Notice recorded','','Notice register');
  if (row.dispute) include(/^Dispute received/,row.dispute.time,'Dispute received',
    [row.dispute.receipt,row.dispute.reason].filter(Boolean).join(' · '),'Driver');
  if (row.request) {
    include(/^Additional evidence requested/,row.request.time,'Additional evidence requested',row.request.detail,'Review officer',row.request.deadline);
    include(/^Requested evidence received/,row.request.responded,'Requested evidence received',row.request.response,'Driver');
  }
  for (const outcome of [row.previousDecision,row.decision].filter(Boolean)) {
    include(/^Challan (upheld|dismissed)$/i,outcome.time,'Challan '+outcome.action.toLowerCase(),outcome.reason,outcome.actor);
  }
  if (row.escalated) include(/^Supervisor review requested/,row.escalated.time,'Supervisor review requested',row.escalated.reason,'Driver');
  const payment=row.paymentReceipt;
  include(/^(Simulated payment recorded|Payment recorded)/,payment?.time||row.paidAt,'Payment recorded',
    payment?[payment.reference,payment.method,rupees.format(payment.amount)].join(' · '):rupees.format(Portal.amount(row)),'Payment desk');
  return events.sort((a,b)=>a.time-b.time);
}

function caseTimeline(row,staff=false) {
  const events=caseTimelineEvents(row).filter(item=>staff||!/^(Assigned to|Reassigned from)/.test(item.label));
  const publicNames={'Camera flag registered':'Camera capture recorded','Capture queued for verification':'Camera capture recorded',
    'Notice recorded':'Challan notice recorded','Dispute received':'Dispute receipt issued','Additional evidence requested':'Officer requested evidence',
    'Requested evidence received':'Evidence reply received','Simulated payment recorded':'Payment recorded'};
  return `<ol class="case-timeline" aria-label="${staff?'Staff case audit':'Case timeline'}, oldest first">${events.map(item=>{
    const title=staff?item.label:(publicNames[item.label]||item.label);
    const detail=item.deadline?[item.detail,'Response due '+date(item.deadline)].filter(Boolean).join(' · '):item.detail;
    return `<li><div><strong>${esc(title)}</strong><time datetime="${new Date(item.time).toISOString()}">${date(item.time)}</time></div>
      ${staff?`<span class="timeline-actor">${esc(item.actor||'Actor unavailable')}</span>`:''}${detail?`<p>${lines(detail)}</p>`:''}</li>`;
  }).join('')}</ol>`;
}

function fileList(files) {
  return files.length ? `<ul class="file-list">${files.map(file=>`<li><span>${esc(file.name)}</span>
    <button type="button" class="text-button" data-action="remove-file" data-id="${esc(file.id)}">Remove</button></li>`).join('')}</ul>` : '';
}

function appealView(row,mode) {
  const key=row.id+':'+mode+(mode==='response'?':'+row.request.time:'');
  const draft=Evidence.draft(key);
  const response=mode==='response';
  const due=response ? row.request.deadline : row.appealUntil;
  return `<section id="appeal-panel" class="panel inset" tabindex="-1"><h2>${response?'Respond to evidence request':'Dispute this challan'}</h2>
    ${response ? `<p class="notice info">${lines(row.request.detail)}</p>` : '<p class="muted">Explain what the officer should check in the camera evidence.</p>'}
    <p class="due-copy">Submit by <strong>${date(due)}</strong></p>
    <form data-form="appeal" data-id="${row.id}" data-mode="${mode}" data-draft="${key}" data-deadline="${due}" data-request-time="${response?row.request.time:''}">
      ${response ? '' : `<label for="reason">Why are you disputing this challan?</label><select id="reason" name="reason" required><option value="">Choose a reason</option>${opts(Portal.reasons,draft.reason)}</select>
      <label for="authority">I am submitting as</label><select id="authority" name="authority" required><option value="">Choose one</option>
      ${opt('owner','Registered vehicle owner',draft.authority)}${opt('representative','Authorized representative',draft.authority)}</select>
      ${field('reference','Report or authorization reference <small>(optional)</small>','reference','maxlength="100" value="'+esc(draft.reference)+'"')}`}
      <label for="note">${response?'What are you adding?':'What happened?'}</label><textarea id="note" name="note" rows="4" maxlength="1800">${esc(draft.note)}</textarea>
      ${field('evidence','Supporting photos or clips <small>(optional)</small>','evidence','type="file" multiple accept=".jpg,.jpeg,.png,.webp,.mp4,.mov,.webm"')}
      <p class="small muted">Up to 3 files, 20 MB each. Written context alone is enough to submit.</p>
      <div data-files>${fileList(draft.files||[])}</div>
      <div class="late-box" data-late ${Date.now()<due?'hidden':''}><label for="late">Why should this be reviewed after the deadline?</label>
      <textarea name="late" id="late" rows="2" maxlength="500" placeholder="For example, I lost my connection or the notice went to my old number.">${esc(draft.late)}</textarea></div>
      <p class="small muted" data-draft-status>${draft.note||draft.files?.length?'Draft restored from this browser.':'Drafts are saved on this device.'}</p>
      ${message}<button class="button primary">${response?'Send response':'Submit dispute'}</button>
    </form></section>`;
}

function driverCase(row,data,tracked) {
  const fault=data.faults.find(item=>item.id===row.faultId)||Portal.missedTime(row,data);
  const request=row.request;
  const next=driverNextAction(row,data);
  const actionLabel = request&&!request.responded&&!Portal.closed(row) ? 'Respond to evidence request'
    : !row.dispute&&row.status!=='Dismissed' ? 'Start dispute' : '';
  const action = paymentTag(row) + `<button class="button outline" type="button" data-action="share" data-id="${row.id}">Share challan</button>` +
    (actionLabel ? `<button class="button primary" type="button" data-action="appeal-jump">${actionLabel}</button>` : '');
  return `<a class="back" href="#${tracked?'track':'check'}">Back to ${tracked?'dispute tracking':'challan lookup'}</a>
    ${caseHeader(row,data,'Challan details',action)}${tracked && row.dispute ? trackerSummary(row,data) : ''}<div class="layout-two case-layout"><div class="stack">${cameraView(row,data)}
    ${casePayment(row,data)}
    <section class="panel inset"><h2>Notice information</h2><p class="muted">Last notification record · ${date(row.notified)}</p>
    ${row.mobile?`<p>Registered mobile ending in ${esc(row.mobile.slice(-4))}</p>`:''}
    ${row.noticeIssue?`<p class="notice warning">${esc(row.noticeIssue)}</p>`:`<button class="text-button" type="button" data-action="notice" data-id="${row.id}">I missed this notice</button>`}</section></div>
    <div class="stack"><section class="panel inset"><h2>Case progress</h2><p class="next-step"><strong>${esc(next.title)}</strong> · ${esc(next.detail)}</p>
    ${fault&&row.clearedFault!==fault.id&&!Portal.closed(row)?'<p class="notice warning">This capture needs verification under maintenance ticket '+esc(fault.id)+'.</p>':''}
    ${decisionView(row)}</section>
    <section id="case-timeline" tabindex="-1" class="panel inset case-history"><h2>Case timeline</h2>
    <p class="small muted">From the first capture to the latest update.</p>${caseTimeline(row)}</section>
    ${row.dispute?`<section class="panel inset"><div class="section-row"><h2>Dispute submitted</h2><button class="button outline" type="button" data-action="receipt" data-id="${row.id}">Print receipt</button></div>
    <p class="muted">${esc(row.dispute.receipt)} · ${date(row.dispute.time)}</p><p><strong>${esc(row.dispute.reason)}</strong></p><p>${lines(row.dispute.note)}</p>
    ${row.late?`<p class="notice warning">Late review ${esc(row.late.review.toLowerCase())} ${row.late.decision?'· '+esc(row.late.decision):''}</p>`:''}</section>`:''}
    ${!row.dispute&&row.status!=='Dismissed'?appealView(row,'initial'):''}
    ${request&&!request.responded&&!Portal.closed(row)?appealView(row,'response'):''}
    ${request?.responded?`<section class="panel inset"><h2>Evidence response received</h2><p>${date(request.responded)}</p></section>`:''}
    ${Portal.closed(row)&&row.dispute?`<section class="panel inset"><h2>After the decision</h2>
      ${row.escalated?'<p>Second review requested.</p>':`<form data-form="escalate" data-id="${row.id}"><label for="second">Why do you need a second review?</label><textarea id="second" name="reason" rows="2" maxlength="600" required></textarea>${message}<button class="button outline">Request supervisor review</button></form>`}
      ${row.feedback?'<p class="muted">Thank you for your feedback.</p>':`<div class="feedback"><strong>Was it clear what to do next?</strong>
      <div class="actions"><button type="button" class="button outline" data-action="feedback" data-id="${row.id}" data-value="yes">Yes</button>
      <button type="button" class="button outline" data-action="feedback" data-id="${row.id}" data-value="no">Could be clearer</button></div></div>`}</section>`:''}
    </div></div>`;
}

