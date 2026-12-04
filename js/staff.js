/* Officer and supervisor views. */
function metrics(data) {
  const open=data.records.filter(row=>!Portal.closed(row));
  return `<div class="metrics">${[
    ['Open cases',open.length,'info'],['Disputed',open.filter(row=>row.dispute).length,'good'],
    ['Due soon',open.filter(row=>Portal.attention(row)==='Due soon').length,'warning'],
    ['Overdue',open.filter(row=>Portal.attention(row)==='Overdue').length,'danger']
  ].map(([title,value,tone])=>`<article class="panel metric ${tone}"><span>${title}</span><strong>${value}</strong></article>`).join('')}</div>`;
}

function visibleCases(data,filter,query,supervisor) {
  const needle=query.toLowerCase().trim();
  const flat=value=>value.replace(/[^a-z0-9]/g,'');
  return data.records.filter(row=>{
    if (supervisor && !(Portal.attention(row)||row.escalated||(!Portal.closed(row)&&data.unavailable.includes(row.owner)))) return false;
    const checks={open:!Portal.closed(row),all:true,disputes:Boolean(row.dispute)&&!Portal.closed(row),
      overdue:Portal.attention(row)==='Overdue',decided:Portal.closed(row)};
    const search=[row.id,row.plate,Portal.location(data,row.camera).name,Portal.staff[row.owner]].join(' ').toLowerCase();
    return checks[filter] && (!needle || search.includes(needle) || (flat(needle)&&flat(search).includes(flat(needle))));
  }).sort((a,b)=>Portal.priority(a,data)-Portal.priority(b,data)||a.due-b.due);
}

function queueRows(data,state,supervisor) {
  return visibleCases(data,state.filter,state.query,supervisor).map(row=>`<tr>
    <td><a href="#review/${row.id}"><strong>${row.id}</strong></a><small>${esc(row.plate)}</small></td>
    <td>${esc(Portal.location(data,row.camera).name)}<small>${row.confidence===null?'Camera evidence missing':row.confidence+'% camera confidence'}</small></td>
    <td><div class="tags">${status(row)}${deadlineTag(row)}${row.escalated?tag('Second review','warning'):''}</div></td>
    <td>${esc(Portal.staff[row.owner])}${data.unavailable.includes(row.owner)?'<small>Officer unavailable</small>':''}</td>
    <td>${date(row.due)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No challans match this view.</td></tr>';
}

function queueView(data,state,supervisor) {
  return intro(supervisor?'Supervisor workspace':'Officer workspace',supervisor?'Deadline watch':'Challan review queue',
    supervisor?'Escalate overdue cases, reassign work, and check second-review requests.':'Review disputed and low-confidence cases with the most urgent cases first.')+
    `<div id="metrics">${metrics(data)}</div><section class="panel inset">
    <div class="section-row"><h2>${supervisor?'Cases requiring attention':'Challan register'}</h2><button class="button outline" type="button" data-action="report">Download CSV</button></div>
    <div class="form-grid queue-filters"><div>${field('staff-search','Search cases','search','placeholder="Challan, plate, location or officer" value="'+esc(state.query)+'"')}</div>
    <div><label for="staff-filter">Status</label><select id="staff-filter" name="filter">${Object.entries(supervisor?
      {all:'All escalations',disputes:'Disputed',overdue:'Overdue',decided:'Decided'}:
      {open:'Open cases',disputes:'Disputed',overdue:'Overdue',decided:'Decided',all:'All cases'})
      .map(([value,label])=>opt(value,label,state.filter)).join('')}</select></div></div>
    <div class="table-wrap"><table><thead><tr><th>Challan / vehicle</th><th>Location</th><th>Status</th><th>Reviewer</th><th>Review deadline</th></tr></thead>
    <tbody id="case-rows">${queueRows(data,state,supervisor)}</tbody></table></div></section>
    ${supervisor?`<section class="panel inset roster"><h2>Officer availability</h2><div class="actions">${Portal.officers.map(id=>
      `<button class="button outline" type="button" data-action="availability" data-id="${id}">${esc(Portal.staff[id])} · ${data.unavailable.includes(id)?'Unavailable':'Available'}</button>`).join('')}</div>
      <p class="small muted">Select an officer to change their availability. Their open cases appear above when they’re unavailable.</p></section>`:''}`;
}

function proofView(row) {
  const files=row.dispute?.files||[];
  return `<section class="panel inset comparison"><div class="panel-heading">${tile('doc',true)}<div><h2>Driver’s evidence</h2>
    <p>Compare lighting, weather, vehicles and surroundings.</p></div></div>
    ${row.dispute?`<p><strong>${esc(row.dispute.reason)}</strong></p><p>${lines(row.dispute.note)}</p>`:'<p class="muted">The driver has not filed a dispute.</p>'}
    ${row.dispute?.reference?`<p>Supporting reference · ${esc(row.dispute.reference)}</p>`:''}
    ${row.request?.responded?`<p><strong>Response to evidence request</strong> · ${lines(row.request.response)}</p>`:''}
    ${files.map(file=>{
      const hint=Evidence.hint(file,row.incident);
      return `<article class="proof"><div class="section-row"><strong>${esc(file.name)}</strong>${tag(hint.title,hint.style)}</div>
      ${file.url?`<img src="../${esc(file.url)}" alt="Illustrative driver evidence">`:
        `<div class="preview" data-preview="${esc(file.id)}" data-type="${esc(file.type)}">Opening attachment…</div>`}
      <p class="small">${esc(file.source||'Capture timestamp')} · ${date(file.captured)}</p>
      ${file.modified?`<p class="small muted">File modified · ${date(file.modified)}</p>`:''}
      ${!Number.isFinite(file.captured)&&file.modified<row.incident-10*Portal.minute?`<p>${tag('File date is earlier than the incident','warning')}</p>`:''}</article>`;
    }).join('')}
    ${files.length?'<p class="small muted">Timestamps are review clues. Check the original scene before deciding.</p>':row.dispute?'<p class="muted">Written explanation only.</p>':''}</section>`;
}

function evidenceAssistant(row,data,session) {
  const canRequest=row.dispute&&!Portal.closed(row)&&(session.role==='supervisor'||
    (session.id===row.owner&&!data.unavailable.includes(session.id)))&&!Portal.hasLiveRequest(row);
  return `<section class="panel inset evidence-assistant"><div class="panel-heading">${tile('shield',true)}<div><h2>Officer evidence assistant</h2>
    <p>Review locally available software tags, recorded times, and matching file fingerprints.</p></div></div>
    <div class="actions"><button class="button primary" type="button" data-action="check-evidence" data-id="${row.id}" data-revision="${row.revision}">Check for AI or editing indicators</button>
    ${canRequest?`<button class="button outline" type="button" data-action="request-original" data-id="${row.id}">Request original file</button>`:''}</div>
    <p class="small muted">These checks provide leads for the officer. They cannot determine whether an attachment was AI-generated.</p>
    <div id="evidence-result" role="status" aria-live="polite"></div></section>`;
}

function evidenceReport(report) {
  const tone=report.status==='Indicators found'?'warning':report.status==='No indicators found'?'good':'neutral';
  return `<div class="evidence-report"><div class="section-row"><h3>Screening result</h3>${tag(report.status,tone)}</div>
    ${report.reports.length ? report.reports.map(file=>`<article><h4>${esc(file.name)}</h4><ul>
      ${file.concerns.map(text=>`<li class="evidence-flag">${esc(text)}</li>`).join('')}
      ${[...file.limits,...file.findings].map(text=>`<li>${esc(text)}</li>`).join('')}</ul></article>`).join('') :
      '<p>No driver attachment is available to check.</p>'}</div>`;
}

function reviewForm(row,data,session,fault) {
  const supervisor=session.role==='supervisor';
  const action=(name,label,tone='outline')=>`<button class="button ${tone}" name="action" value="${name}" type="submit"${name==='approve'?' disabled':''}>${label}</button>`;
  if (!supervisor&&(session.id!==row.owner||data.unavailable.includes(session.id))) return '<p class="notice info">A supervisor can reassign this case to an available officer.</p>';
  const decided=Portal.closed(row);
  if (decided&&!supervisor) return '';
  return `<form data-form="review" data-id="${row.id}" data-revision="${row.revision}">
    <div id="stale" class="notice warning" hidden>This case changed. <button class="text-button" type="button" data-action="refresh">Open latest case</button></div>
    <label for="staff-reason">${decided?'Reason for reopening':'Decision, request or follow-up reason'}</label>
    <textarea id="staff-reason" name="reason" rows="3" maxlength="600" placeholder="Describe what you checked or what is still needed."></textarea>
    ${decided ? message + action('reopen','Reopen case','primary') : `
      <label class="check"><input type="checkbox" name="checked"> I reviewed the available evidence for ${row.id} · ${esc(row.plate)}.</label>
      ${row.flags.length?'<label class="check"><input type="checkbox" name="target"> I verified the target vehicle and plate.</label><label class="check"><input type="checkbox" name="context"> I checked signal timing, context and flagged exceptions.</label>':''}
      ${row.flags.includes('multi')?field('target-vehicle','Which vehicle crossed?','vehicle','maxlength="150" placeholder="For example, silver hatchback in the left lane"'):''}
      ${message}<div class="actions">${action('approve','Approve challan','primary')}${action('dismiss','Dismiss challan')}${action('hold','Hold for follow-up')}</div>
      <details class="extra"><summary>Evidence request or follow-up deadline</summary>
      ${field('staff-due','Deadline or follow-up time (IST)','deadline','type="datetime-local" value="'+localTime(Date.now()+Portal.hour)+'"')}
      ${row.dispute?action('request','Request more evidence'):'<p class="small muted">Evidence requests open after a dispute.</p>'}</details>
      ${row.late?.review==='Pending'||['Pending authorization check','Authorization unconfirmed'].includes(row.identity)?`<details class="extra" open><summary>Submission checks</summary>
      <label for="verification-outcome">Outcome</label><select id="verification-outcome" name="outcome"><option value="accept">Accept or verify</option><option value="deny">Decline or unconfirmed</option></select>
      <div class="actions">${row.late?.review==='Pending'?action('late','Record late-review outcome'):''}${row.identity?action('identity','Record authorization check'):''}</div></details>`:''}
      ${supervisor&&fault?.stage==='Resolved'&&row.clearedFault!==fault.id?`<p class="small muted">Enter why this capture can be used after checking ${fault.id}.</p>${action('clear-fault','Verify held capture')}`:''}
    `}</form>`;
}

function staffCase(row,data,session) {
  const dupes=Portal.duplicateCases(data,row);
  const fault=Portal.activeFault(data,row.camera)||data.faults.find(item=>item.id===row.faultId)||Portal.missedTime(row,data);
  const held=fault&&(fault.stage!=='Resolved'||row.clearedFault!==fault.id);
  const supervisor=session.role==='supervisor';
  return `<a class="back" href="#${supervisor?'supervisor':'queue'}">Back to ${supervisor?'deadline watch':'review queue'}</a>
    ${caseHeader(row,data,'Review challan')}<div class="review-strip"><span data-deadline-tag="${row.id}">${deadlineTag(row)}</span>
    <span>Assigned to <strong>${esc(Portal.staff[row.owner])}</strong></span><span>Review deadline <strong>${date(row.due)}</strong></span>
    ${row.hold?`<span>Follow-up <strong>${date(row.hold.follow)}</strong></span>`:''}</div>
    ${held?`<p class="notice warning">Issuance blocked under <a href="#cameras">${fault.id}</a>. ${fault.stage==='Resolved'?'A supervisor must verify the capture.':'Repair and testing are pending.'}</p>`:''}
    ${dupes.length?`<div class="notice info section-row"><span>Possible duplicate capture · ${dupes.map(item=>item.id).join(', ')}</span>
    <button class="text-button" type="button" data-action="compare" data-id="${row.id}">Compare captures</button></div>`:''}
    ${row.escalated?`<p class="notice warning"><strong>Second review requested.</strong> ${lines(row.escalated.reason)}</p>`:''}
    ${row.late?`<p class="notice warning"><strong>Late submission · ${esc(row.late.review)}.</strong> ${lines(row.late.reason)}</p>`:''}
    ${row.noticeIssue?`<p class="notice warning">${esc(row.noticeIssue)} · Notice logged ${date(row.notified)}</p>`:''}
    ${row.identity?`<p class="notice info">${esc(row.identity)}</p>`:''}
    ${row.request?`<p class="notice info"><strong>Evidence request</strong> · ${lines(row.request.detail)} · ${row.request.responded?'Received '+date(row.request.responded):'Due '+date(row.request.deadline)}</p>`:''}
    <div class="layout-two pair">${cameraView(row,data)}${proofView(row)}</div>
    ${evidenceAssistant(row,data,session)}
    <div class="layout-two pair"><section class="panel inset"><h2>Review and decision</h2>${decisionView(row)}
    ${row.previousDecision?`<p class="notice info">Previous decision · ${row.previousDecision.action} · ${lines(row.previousDecision.reason)} · ${esc(row.previousDecision.actor)} · ${date(row.previousDecision.time)}</p>`:''}
    ${row.hold&&!Portal.closed(row)?`<p class="notice warning">${lines(row.hold.reason)}</p>`:''}${reviewForm(row,data,session,fault)}</section>
    <section class="panel inset"><h2>Case activity</h2>
    ${supervisor&&!Portal.closed(row)?`<form class="assignment" data-form="assign" data-id="${row.id}" data-revision="${row.revision}">
    <label for="assignee">Assign an available officer</label><select id="assignee" name="owner">${Portal.officers.filter(id=>!data.unavailable.includes(id)).map(id=>opt(id,Portal.staff[id],row.owner)).join('')}</select>
    ${message}<button class="button outline">Assign officer</button></form>`:''}${history(row.history)}</section></div>`;
}

function cameraOps(data,session) {
  const cameras=data.locations.map(item=>opt(item.id,item.id+' · '+item.name)).join('');
  const stages={Reported:['Assign technician','Technician or team name'],Assigned:['Mark on site','Arrival or inspection note'],
    'On site':['Record test passed','Test results'],Tested:['Confirm restoration','Restoration verification']};
  return intro('Staff workspace','Camera operations','Pause challans at a faulty camera or signal and track repair through testing.')+
    `<div class="camera-grid">${data.locations.map(item=>`<article class="panel camera-unit"><img src="../assets/${esc(item.photo)}" alt=""><div><p class="small muted">${item.id}</p>
    <h3>${esc(item.name)}</h3>${Portal.activeFault(data,item.id)?tag('Issuance paused','danger'):tag('Issuance available','good')}</div></article>`).join('')}</div>
    <div class="layout-two pair"><section class="panel inset"><h2>Report a camera or signal fault</h2><form data-form="fault">
    <label for="fault-camera">Camera location</label><select id="fault-camera" name="camera">${cameras}</select>
    <label for="fault-type">Fault category</label><select id="fault-type" name="type">${opts(['Camera offline','Signal malfunction','Clock mismatch','Unreadable camera feed'])}</select>
    ${field('fault-start','Fault window begins (IST)','start','type="datetime-local" required value="'+localTime(Date.now()-3*Portal.hour)+'"')}
    <label for="fault-note">What failed?</label><textarea id="fault-note" name="detail" rows="2" maxlength="400" required></textarea>
    ${message}<button class="button primary">Pause issuance and raise ticket</button></form></section>
    <section class="panel inset"><h2>Camera intake</h2><p class="muted">Check whether a camera can accept a new capture for review.</p><form data-form="capture">
    <label for="intake-camera">Camera location</label><select id="intake-camera" name="camera">${cameras}</select>
    ${field('intake-plate','Fictional vehicle number','plate','placeholder="SP 00 AB 1234" maxlength="24" required')}
    <label class="check"><input type="checkbox" name="withPhoto"> Attach this camera’s illustrative frame</label>
    ${message}<button class="button outline">Queue camera capture</button></form></section></div>
    <section class="maintenance"><h2>Maintenance tickets</h2>
    ${[...data.faults].reverse().map(fault=>`<article class="panel inset"><div class="section-row">
    <h3>${fault.id} · ${esc(Portal.location(data,fault.camera).name)}</h3>${tag(fault.stage,fault.stage==='Resolved'?'good':'warning')}</div>
    <p><strong>${esc(fault.type)}</strong> · ${lines(fault.detail)}</p><p class="small muted">Fault began ${date(fault.start)}${fault.technician?' · Assigned to '+esc(fault.technician):''}</p>
    ${stages[fault.stage]&&session.role==='supervisor'?`<form data-form="maintenance" data-id="${fault.id}" data-stage="${fault.stage}">
    ${field('note-'+fault.id,stages[fault.stage][1],'detail','maxlength="250" required')}${message}<button class="button outline">${stages[fault.stage][0]}</button></form>`:''}
    <details><summary>Ticket activity</summary>${history(fault.history)}</details></article>`).join('')}</section>`;
}
