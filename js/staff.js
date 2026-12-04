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

function selectedProof(file, row) {
  const hint = Evidence.hint(file, row.incident);
  return `<article class="proof selected-proof">
    <div class="section-row"><strong>${esc(file.name)}</strong>${tag(hint.title,hint.style)}</div>
    ${file.url ? `<img src="../${esc(file.url)}" alt="Driver attachment for ${esc(row.id)}">`
      : `<div class="preview" data-preview="${esc(file.id)}" data-type="${esc(file.type)}">Opening attachment…</div>`}
    ${file.type?.startsWith('image/') ? '<button class="text-button" type="button" data-staff-zoom>Enlarge attachment</button>' : ''}
    <dl class="proof-times"><div><dt>Recorded time</dt><dd>${date(file.captured)}</dd></div>
      <div><dt>Time source</dt><dd>${esc(file.source || 'No capture date available')}</dd></div>
      ${file.modified ? `<div><dt>File last modified</dt><dd>${date(file.modified)}</dd></div>` : ''}</dl>
    ${!Number.isFinite(file.captured) && file.modified < row.incident - 10 * Portal.minute
      ? '<p class="small">The file modification date precedes the incident. Check the original capture date.</p>' : ''}
    </article>`;
}

function proofView(row) {
  const files=row.dispute?.files||[];
  return `<section class="panel inset comparison"><div class="panel-heading">${tile('doc',true)}<div><h2>Driver’s evidence</h2>
    <p>${esc(row.id)} · ${files.length} attachment${files.length === 1 ? '' : 's'}</p></div></div>
    ${files.length ? `<label for="staff-attachment">Choose attachment</label>
    <select id="staff-attachment" data-case="${row.id}" data-revision="${row.revision}">
      ${files.map((file,index)=>opt(String(index), (index + 1) + ' · ' + file.name)).join('')}</select>
    <div id="selected-proof" aria-live="polite">${selectedProof(files[0],row)}</div>` : ''}
    <div class="driver-statement"><h3>Driver statement</h3>
    ${row.dispute?`<p><strong>${esc(row.dispute.reason)}</strong></p><p>${lines(row.dispute.note)}</p>`:'<p class="muted">The driver has not filed a dispute.</p>'}
    ${row.dispute?.reference?`<p>Supporting reference · ${esc(row.dispute.reference)}</p>`:''}
    ${row.request?.responded?`<p><strong>Response to evidence request</strong> · ${lines(row.request.response)}</p>`:''}
    ${!files.length&&row.dispute?'<p class="muted">Written explanation only.</p>':''}</div></section>`;
}

function openEvidenceZoom(title, source, caption) {
  showDialog(title,`<div class="zoom-controls" aria-label="Image zoom">
      ${[100,150,200].map(value=>`<button type="button" class="button outline" data-staff-scale="${value}" aria-pressed="${value === 100}">${value}%</button>`).join('')}
    </div><div class="evidence-zoom-window" tabindex="0" aria-label="Zoomed image. Scroll to inspect the frame.">
      <img src="${esc(source)}" alt="${esc(title)}"></div><p class="small muted">${esc(caption)}</p>`);
}

function staffCameraZoom(row) {
  openEvidenceZoom('Traffic camera · ' + row.id,'../assets/' + row.photo,date(row.incident));
}

function showAttachment(select) {
  const row = Portal.get(Portal.read(),select.dataset.case);
  const pane = document.querySelector('#selected-proof');
  if (row.revision !== Number(select.dataset.revision)) {
    pane.textContent = 'This case changed. Open the latest case to inspect its attachments.';
    return;
  }
  const file = row.dispute?.files[Number(select.value)];
  if (!file) return;
  pane.innerHTML = selectedProof(file,row);
  const pending = pane.querySelector('[data-preview]');
  if (pending) preview(pending);
}

document.addEventListener('change',event=>{
  if (event.target.id === 'staff-attachment') showAttachment(event.target);
});

document.addEventListener('click',event=>{
  const zoom = event.target.closest('[data-staff-zoom]');
  if (zoom) {
    const pane = zoom.closest('.selected-proof');
    const img = pane.querySelector('img');
    if (img?.naturalWidth) openEvidenceZoom(pane.querySelector('strong').textContent,img.src,pane.querySelector('dd').textContent);
    else announce('The attachment preview is unavailable or still loading.');
  }
  const scale = event.target.closest('[data-staff-scale]');
  if (scale) {
    const dialog = scale.closest('dialog');
    dialog.querySelector('.evidence-zoom-window img').style.width = scale.dataset.staffScale + '%';
    for (const control of dialog.querySelectorAll('[data-staff-scale]')) control.setAttribute('aria-pressed',String(control === scale));
  }
  const jump = event.target.closest('[data-inspect-file]');
  if (jump) {
    const select = document.querySelector('#staff-attachment');
    if (!select) return;
    select.value = jump.dataset.inspectFile;
    showAttachment(select);
    select.focus();
  }
});

function evidenceAssistant(row,data,session) {
  const canRequest=row.dispute&&!Portal.closed(row)&&(session.role==='supervisor'||
    (session.id===row.owner&&!data.unavailable.includes(session.id)))&&!Portal.hasLiveRequest(row);
  return `<section class="panel inset evidence-assistant"><div class="panel-heading">${tile('shield',true)}<div><h2>Officer evidence assistant</h2>
    <p>Local file inspection</p></div></div>
    <p>Compare file dates, software tags and exact file matches with the case record.</p>
    <div class="actions"><button class="button primary" type="button" data-action="check-evidence" data-id="${row.id}" data-revision="${row.revision}">Check for AI or editing indicators</button>
    ${canRequest?`<button class="button outline" type="button" data-action="request-original" data-id="${row.id}">Request original file</button>`:''}</div>
    <p class="small muted">Metadata can be changed or removed. It cannot prove AI generation. The reviewing officer makes the decision.</p>
    <div id="evidence-result" role="status" aria-live="polite"></div></section>`;
}

function evidenceReport(report) {
  const tone=report.status==='Indicators found'?'warning':report.status==='No indicators found'?'good':'neutral';
  const list=(label,items,style='')=>items.length?`<h5>${label}</h5><ul class="${style}">${items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:'';
  return `<div class="evidence-report"><div class="section-row"><h3>Screening result</h3>${tag(report.status,tone)}</div>
    ${report.reports.length ? report.reports.map((file,index)=>`<article><h4>${esc(file.name)}</h4>
      ${list('Review flags',file.concerns,'evidence-flag')}${list('Missing information',file.limits)}${list('File details',file.findings)}
      <button class="text-button" type="button" data-inspect-file="${index}">View attachment ${index + 1}</button></article>`).join('') :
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
    ${held?`<p class="notice warning">Issuance blocked under <a href="#cameras/${row.camera}">${fault.id}</a>. ${fault.stage==='Resolved'?'A supervisor must verify the capture.':'Repair and testing are pending.'}</p>`:''}
    ${dupes.length?`<div class="notice info section-row"><span>Possible duplicate capture · ${dupes.map(item=>item.id).join(', ')}</span>
    <button class="text-button" type="button" data-action="compare" data-id="${row.id}">Compare captures</button></div>`:''}
    ${row.escalated?`<p class="notice warning"><strong>Second review requested.</strong> ${lines(row.escalated.reason)}</p>`:''}
    ${row.late?`<p class="notice warning"><strong>Late submission · ${esc(row.late.review)}.</strong> ${lines(row.late.reason)}</p>`:''}
    ${row.noticeIssue?`<p class="notice warning">${esc(row.noticeIssue)} · Notice logged ${date(row.notified)}</p>`:''}
    ${row.identity?`<p class="notice info">${esc(row.identity)}</p>`:''}
    ${row.request?`<p class="notice info"><strong>Evidence request</strong> · ${lines(row.request.detail)} · ${row.request.responded?'Received '+date(row.request.responded):'Due '+date(row.request.deadline)}</p>`:''}
    <header class="staff-section-title"><h2>Evidence comparison</h2><p>Check the vehicle, signal, lighting and surroundings in both sources.</p></header>
    <div class="evidence-workbench">${cameraView(row,data)}${proofView(row)}${evidenceAssistant(row,data,session)}</div>
    <div class="layout-two pair"><section class="panel inset"><h2>Review and decision</h2>${decisionView(row)}
    ${row.previousDecision?`<p class="notice info">Previous decision · ${row.previousDecision.action} · ${lines(row.previousDecision.reason)} · ${esc(row.previousDecision.actor)} · ${date(row.previousDecision.time)}</p>`:''}
    ${row.hold&&!Portal.closed(row)?`<p class="notice warning">${lines(row.hold.reason)}</p>`:''}${reviewForm(row,data,session,fault)}</section>
    <section class="panel inset"><h2>Case audit</h2>
    ${supervisor&&!Portal.closed(row)?`<form class="assignment" data-form="assign" data-id="${row.id}" data-revision="${row.revision}">
    <label for="assignee">Reassign to an available officer</label><select id="assignee" name="owner" required><option value="">Choose a reviewer</option>${Portal.officers.filter(id=>id!==row.owner&&!data.unavailable.includes(id)).map(id=>opt(id,Portal.staff[id])).join('')}</select>
    ${field('assignment-reason','Reason for reassignment','reason','minlength="8" maxlength="400" required')}
    ${message}<button class="button outline">Assign officer</button></form>`:''}${caseTimeline(row,true)}</section></div>`;
}

const repairStages = {
  Reported:['Assign technician','Technician or team name','A supervisor assigns a technician to inspect the location.'],
  Assigned:['Mark on site','Arrival or inspection note','Record the technician’s arrival and initial inspection.'],
  'On site':['Record test passed','Test results','Record a successful on-site camera and signal test.'],
  Tested:['Confirm restoration','Restoration verification','A supervisor must verify the test and confirm restoration before new intake resumes.']
};

function cameraTicket(fault,session) {
  const stage=repairStages[fault.stage];
  return `<article class="health-ticket"><div class="section-row"><h3>${fault.id} · Maintenance ticket</h3>${tag(fault.stage,fault.stage==='Resolved'?'good':'warning')}</div>
    <p><strong>${esc(fault.type)}</strong> · ${lines(fault.detail)}</p>
    <dl class="ticket-facts"><div><dt>Fault window begins</dt><dd>${date(fault.start)}</dd></div>
      <div><dt>Technician</dt><dd>${esc(fault.technician||'Awaiting assignment')}</dd></div>
      ${fault.restoredAt?`<div><dt>Restored</dt><dd>${date(fault.restoredAt)}</dd></div>`:''}</dl>
    <ol class="repair-track" aria-label="Maintenance progress">${[...Object.keys(repairStages),'Resolved'].map((step,index,all)=>{
      const active=all.indexOf(fault.stage);
      return `<li class="${index<active?'done':index===active?'current':''}"${index===active?' aria-current="step"':''}>${step}</li>`;
    }).join('')}</ol>
    ${stage?`<p><strong>Next step</strong> · ${stage[2]}</p>`:''}
    ${stage&&session.role==='supervisor'?`<form data-form="maintenance" data-id="${fault.id}" data-stage="${fault.stage}">
      ${field('note-'+fault.id,stage[1],'detail','maxlength="250" required')}${message}<button class="button primary">${stage[0]}</button></form>`:''}
    <details><summary>Ticket activity</summary>${history(fault.history)}</details></article>`;
}

function cameraHealthDetail(data,item,session) {
  const tickets=data.faults.filter(fault=>fault.camera===item.id).slice().reverse();
  const active=Portal.activeFault(data,item.id);
  const selection=active||tickets[0];
  const affected=selection?data.records.filter(row=>row.camera===item.id && (row.faultId===selection.id ||
    (row.incident>=selection.start && row.incident<=(selection.restoredAt??Infinity)))):[];
  return `<article class="panel health-detail" aria-label="Selected camera">
    <div class="health-heading"><img src="../assets/${esc(item.photo)}" alt=""><div>
      <p class="kicker">${item.id} · Camera location</p><h2>${esc(item.name)}</h2>
      ${tag(active?'New challan intake blocked':'New capture intake open',active?'warning':'good')}</div></div>
    <div class="health-body">${selection ? cameraTicket(selection,session) : '<p>No maintenance ticket has been recorded at this location.</p>'}
    ${selection ? `<section class="affected-cases"><h3>Cases in this fault window</h3>
       ${affected.length?`<ul>${affected.map(row=>`<li><a href="#review/${row.id}">${row.id}</a><span>${esc(row.plate)}</span>${tag(row.clearedFault===selection.id?'Capture verified':Portal.closed(row)?row.status:'Capture held',row.clearedFault===selection.id?'good':'neutral')}</li>`).join('')}</ul>`:
       '<p>No recorded cases overlap this fault window.</p>'}
       ${!active && affected.some(row=>!Portal.closed(row)&&row.clearedFault!==selection.id)?'<p class="small muted">New intake has resumed. Each affected open capture needs supervisor verification before approval.</p>':''}</section>` : ''}
    ${tickets.filter(fault=>fault.id!==selection?.id).map(fault=>`<details><summary>Earlier ticket · ${fault.id}</summary>${cameraTicket(fault,session)}</details>`).join('')}
    </div></article>`;
}

function cameraOps(data,session) {
  const selected=Portal.location(data,state.caseId)||data.locations.find(item=>Portal.activeFault(data,item.id))||data.locations[0];
  const cameras=data.locations.map(item=>opt(item.id,item.id+' · '+item.name,selected.id)).join('');
  const locationStatus=item=>{
    const fault=Portal.activeFault(data,item.id);
    return !fault?'Operational':fault.stage==='Tested'?'Awaiting verification':'Paused';
  };
  return intro('Staff workspace','Camera health','Select a location to inspect its intake status, repair record and affected cases.')+
    `<div class="health-layout"><nav class="panel location-register" aria-label="Camera locations"><h2>Locations</h2>
      ${['Operational','Paused','Awaiting verification'].map(label=>`<div class="health-count"><span>${label}</span><strong>${data.locations.filter(item=>locationStatus(item)===label).length}</strong></div>`).join('')}
      <div class="location-list">${data.locations.map(item=>`<a class="location-link" href="#cameras/${item.id}"${item.id===selected.id?' aria-current="location"':''}>
      <span class="small">${item.id}</span><strong>${esc(item.name)}</strong>${tag(locationStatus(item),locationStatus(item)==='Operational'?'good':'warning')}</a>`).join('')}</div></nav>
    ${cameraHealthDetail(data,selected,session)}</div>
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
    ${message}<button class="button outline">Queue camera capture</button></form></section></div>`;
}
