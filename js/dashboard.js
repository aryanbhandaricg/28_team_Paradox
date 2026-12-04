/* Sign-in selection, dashboards and self-service pages. */
const rupees=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
const roadTips=[
  {key:'signals',tab:'Signals',title:'Stop at red. Start safely.',body:'Slow down as you approach a junction. Stop behind the line and check that the crossing is clear before moving.'},
  {key:'visibility',tab:'Visibility',title:'See and be seen.',body:'In rain or at dusk, slow down, leave more space, and keep your lights and windscreen clear.'},
  {key:'emergency',tab:'Emergency vehicles',title:'Clear the way safely.',body:'Check your mirrors, signal your intention, and make room for an emergency vehicle when it is safe.'}
];

function accessView() {
  return `<div class="access-wrap">
    <header class="access-top"><a class="brand" href="index.html"><img class="brand-icon" src="../assets/signalproof-logo.png" width="41" height="41" alt=""><span><strong>SignalProof</strong><small>Traffic Review Portal</small></span></a><span class="access-note">Fictional case records</span></header>
    <div class="access-grid"><section class="access-cover">
      <img src="../assets/camera-junction.jpg" alt="A traffic signal and camera overlooking an Indian city junction">
      <div><p class="kicker">Traffic review portal</p><h1>Your challan. Your next step.</h1><p>Check the camera evidence, pay an upheld challan, or track a dispute.</p></div>
    </section><section class="panel access-card"><p class="kicker">Portal access</p><h2>Sign in</h2><p>Choose the login that matches what you need to do.</p>
      <a class="entry-choice" href="driver-login.html">${tile('user')}<span><strong>Public login</strong><small>See your dashboard, check a challan, or track a dispute.</small></span></a>
      <a class="entry-choice" href="staff-login.html">${tile('staff',true)}<span><strong>Staff login</strong><small>Separate sign-ins for traffic officers and supervisors.</small></span></a>
      <div class="access-hint"><strong>Can’t find your challan number?</strong><a href="driver-login.html#mobile">Use your registered mobile number</a></div>
    </section></div>
    <footer class="access-foot"><span>SignalProof · Independent traffic review project</span><span>Drive with care. Arrive safely.</span></footer>
  </div>`;
}

function roadTip(key) {
  const tip=roadTips.find(item=>item.key===key)||roadTips[0];
  return `<h3>${tip.title}</h3><p>${tip.body}</p>`;
}

function roadSafety(key) {
  return `<section class="panel safety-panel">
    <div><p class="kicker">Road safety</p><h2>Drive with care. Arrive safely.</h2>
      <div class="segmented" role="group" aria-label="Road safety topics">${roadTips.map(item=>`<button type="button" data-action="safety" data-value="${item.key}" aria-pressed="${item.key===key}">${item.tab}</button>`).join('')}</div>
      <div data-tip aria-live="polite">${roadTip(key)}</div>
    </div><img src="../assets/rain-junction.jpg" alt="Vehicles approaching a signal in wet conditions">
  </section>`;
}

function dashboardHeading(staff=false) {
  return `<section class="dash-banner"><div><p class="kicker">${staff?'Staff workspace':'Public services'}</p>
    <h1>${staff?'Operations dashboard':'Your challan dashboard'}</h1>
    <p>${staff?'See the review queue, deadline pressure and camera availability before you start.':'See payment status, act on a dispute, or share a challan reference.'}</p>
    <div class="actions"><a class="button primary" href="#${staff?'queue':'check'}">${icon(staff?'staff':'search')}${staff?'Open review queue':'Check a challan'}</a>
    <a class="button outline" href="#${staff?'cameras':'payments'}">${staff?'Camera operations':'Open payments'}</a></div></div>
    <img src="../assets/${staff?'officer-field':'camera-junction'}.jpg" alt="${staff?'Traffic officers working at a roadside checkpoint':'Traffic camera at a city junction'}"></section>`;
}

function dashKpis(items) {
  return `<div class="dash-kpis">${items.map(([label,value,caption,glyph,kind])=>`<article class="panel dash-kpi">${tile(glyph,kind==='paid')}<div><span>${label}</span>
    <strong>${value}</strong><small>${caption}</small></div></article>`).join('')}</div>`;
}

function paymentTag(row) {
  const value=Portal.payment(row);
  return tag(value,value==='Paid'?'good':value==='Waived'?'neutral':'warning');
}

function dashboardRows(data,records,filter) {
  const rows=records.filter(row=>filter==='All'||Portal.payment(row)===filter).sort((a,b)=>b.incident-a.incident);
  return rows.length?rows.map(row=>`<tr><td><strong>${row.id}</strong><small>${esc(Portal.location(data,row.camera).name)}</small></td>
    <td data-column="Amount">${rupees.format(Portal.payment(row)==='Waived'?0:Portal.amount(row))}</td><td data-column="Payment">${paymentTag(row)}</td><td data-column="Review status">${status(row)}</td>
    <td><div class="actions table-actions"><button class="text-button" type="button" data-action="my-case" data-id="${row.id}">View <span class="visually-hidden">${row.id}</span></button>
    <button class="button outline" type="button" data-action="share" data-id="${row.id}">Share <span class="visually-hidden">${row.id}</span></button>${paymentAction(row,data)}</div></td></tr>`).join(''):
    '<tr><td colspan="5" class="empty">No challans match this payment status.</td></tr>';
}

function paymentChart(paid,unpaid,waived) {
  const total=paid+unpaid+waived;
  const first=total?paid/total*100:0;
  const second=total?(paid+unpaid)/total*100:0;
  return `<section class="panel inset chart-card"><h2>Payment overview</h2><p class="muted small">Recorded payment status for your vehicle</p>
    <div class="chart-content"><div class="donut ${total?'':'empty-donut'}" style="--paid-end:${first}%;--unpaid-end:${second}%"
      role="img" aria-label="${paid} paid, ${unpaid} unpaid and ${waived} waived out of ${total} challans"><div><strong>${total}</strong><small>challans</small></div></div>
      <div class="chart-legend">${[['Paid',paid],['Unpaid',unpaid],['Waived',waived]].map(([label,count])=>`
      <button type="button" data-action="dashboard-filter" data-value="${label}"><span class="legend-dot ${label.toLowerCase()}"></span>${label}<strong>${count}</strong></button>`).join('')}</div></div>
    <p class="small muted">Select a status to filter the register.</p></section>`;
}

function activityChart(active,waiting,decided) {
  const total=Math.max(1,active+waiting+decided);
  return `<section class="panel inset chart-card"><h2>Dispute activity</h2><p class="muted small">Cases with a submitted dispute</p>
    <div class="barlist">${[['Under review',active],['Your response needed',waiting],['Decided',decided]].map(([name,value])=>`
      <div><div class="section-row"><span>${name}</span><strong>${value}</strong></div>
      <div class="bartrack" aria-hidden="true"><span style="width:${value/total*100}%"></span></div></div>`).join('')}</div>
    <a href="#track">Open dispute tracker</a></section>`;
}

function publicDashboard(data,account,state) {
  const rows=Portal.driverRecords(data,account);
  const paid=rows.filter(row=>Portal.payment(row)==='Paid');
  const unpaid=rows.filter(row=>Portal.payment(row)==='Unpaid');
  const disputes=rows.filter(row=>row.dispute);
  const waiting=disputes.filter(row=>!Portal.closed(row)&&Portal.hasLiveRequest(row)).length;
  const decided=disputes.filter(row=>Portal.closed(row)&&!row.escalated).length;
  const shared=state.shared?`<p class="notice info">A challan reference was shared with you. <a href="#check/${esc(state.shared)}">Open challan lookup</a></p>`:'';
  return dashboardHeading()+shared+dashKpis([
    ['Total challans',rows.length,'Linked to your vehicle','doc','all'],
    ['Paid',paid.length,rupees.format(paid.reduce((total,row)=>total+Portal.amount(row),0))+' recorded','shield','paid'],
    ['Unpaid',unpaid.length,rupees.format(unpaid.reduce((total,row)=>total+Portal.amount(row),0))+' recorded as unpaid','clock','unpaid'],
    ['Open disputes',disputes.length-decided,'Includes second reviews','track','all']
  ])+`<div class="layout-two charts">${paymentChart(paid.length,unpaid.length,rows.length-paid.length-unpaid.length)}
    ${activityChart(disputes.length-waiting-decided,waiting,decided)}</div>
    <section id="dash-register" class="panel inset"><div class="section-row"><div><h2>My challans</h2>
    <p class="small muted">Review a notice or share its reference.</p></div>
    <div class="segmented" role="group" aria-label="Filter by payment status">${['All','Paid','Unpaid','Waived'].map(label=>`<button type="button" data-action="dashboard-filter" data-value="${label}" aria-pressed="${label===state.payment}">${label}</button>`).join('')}</div></div>
    <div class="table-wrap"><table class="dashboard-table"><thead><tr><th>Challan / location</th><th>Amount</th><th>Payment</th><th>Review status</th><th>Actions</th></tr></thead>
    <tbody id="dashboard-rows">${dashboardRows(data,rows,state.payment)}</tbody></table></div></section>`+roadSafety(state.tip);
}

function staffDashboard(data,account,state) {
  const open=data.records.filter(row=>!Portal.closed(row));
  const assigned=account.role==='supervisor'?open:open.filter(row=>row.owner===account.id);
  const overdue=open.filter(row=>Portal.attention(row)==='Overdue');
  const faults=data.faults.filter(fault=>fault.stage!=='Resolved');
  const available=data.locations.length-faults.length;
  return dashboardHeading(true)+dashKpis([
    [account.role==='supervisor'?'Open cases':'My open cases',assigned.length,'Ready for review','doc','all'],
    ['Overdue',overdue.length,'Cases still open','clock','unpaid'],
    ['Cameras paused',faults.length,available+' locations accepting intake','camera','paid'],
    ['Website feedback',data.websiteFeedback.length,'On this browser','help','all']
  ])+`<div class="layout-two charts">
    <section class="panel inset"><h2>Review workload</h2><p class="small muted">Open cases by assigned reviewer</p>
      <div class="barlist">${Portal.officers.map(id=>{
        const load=open.filter(row=>row.owner===id).length;
        return `<div><div class="section-row"><span>${esc(Portal.staff[id])}${data.unavailable.includes(id)?' · Unavailable':''}</span><strong>${load}</strong></div>
        <div class="bartrack" aria-hidden="true"><span style="width:${open.length?load/open.length*100:0}%"></span></div></div>`;
      }).join('')}</div><a href="#queue">View review queue</a>
    </section>
    <section class="panel inset"><h2>Camera availability</h2><div class="dashboard-list">${data.locations.map(camera=>`
      <div class="section-row"><strong>${esc(camera.name)}</strong>${Portal.activeFault(data,camera.id)?tag('Paused','warning'):tag('Available','good')}</div>`).join('')}</div>
      <a href="#cameras">Open camera operations</a></section></div>`+roadSafety(state.tip);
}

function lookupView(data,account,reference='') {
  const rows=Portal.driverRecords(data,account);
  return intro('Public services','Check a challan','Use the notice details or open a challan already linked to your account.')+
    `<div class="layout-two service-layout"><section class="panel inset lookup"><div class="panel-heading">${tile('search')}<div><h2>Find a challan</h2>
    <p>Vehicle and challan numbers are both required.</p></div></div>
    <form data-form="lookup"><div class="form-grid">
      <div>${field('plate','Vehicle number','plate','placeholder="SP 04 JL 7291" maxlength="22" required')}</div>
      <div>${field('challan','Challan number','challan','placeholder="SP-1042" maxlength="24" required value="'+esc(reference)+'"')}</div>
    </div><div class="lookup-readiness" data-readiness aria-live="polite"><span>Vehicle number</span><span>Challan number</span></div>
    ${message}<button class="button primary">${icon('search')} Check challan</button></form>
    <div class="lookup-bottom"><a href="driver-login.html#mobile">Use registered mobile instead</a>
    ${rows.length?`<button type="button" class="text-button" data-action="fill-challan" data-id="${rows[0].id}">Fill my details</button>`:''}</div></section>
    <aside class="panel inset"><h2>Open a linked challan</h2><p class="small muted">Choose a notice to go straight to its evidence.</p>
    <div class="dashboard-list">${rows.map(row=>`<button class="record-row" type="button" data-action="my-case" data-id="${row.id}"><span><strong>${row.id}</strong>
       <small>${esc(Portal.location(data,row.camera).name)}</small></span>${paymentTag(row)}</button>`).join('')||'<p class="muted">There are no linked notices.</p>'}</div>
    <details><summary>Where do I find the challan number?</summary><p>Look for the reference printed on the notice. If you don’t have it, use the registered-mobile option.</p></details></aside></div>`;
}

function advancedTrack(data,account) {
  const cases=Portal.driverRecords(data,account).filter(row=>row.dispute).sort((a,b)=>b.dispute.time-a.dispute.time);
  const open=cases.filter(row=>!Portal.closed(row)||row.escalated);
  return intro('Public services','Track a dispute','See the current stage, the next action, and any evidence submission deadline.')+
    `<div class="layout-two service-layout"><section class="panel inset lookup"><div class="panel-heading">${tile('track')}<div><h2>Look up a dispute</h2>
      <p>Use the receipt you received after submitting the dispute.</p></div></div>
      <form data-form="track">${field('receipt','Dispute receipt number','receipt','maxlength="28" placeholder="SP-1049-R1" required')}
      ${field('track-plate','Vehicle number','plate','maxlength="22" placeholder="SP 04 JL 7291" required')}
      <div class="lookup-readiness" data-readiness aria-live="polite"><span>Receipt number</span><span>Vehicle number</span></div>
      ${message}<button class="button primary">Track dispute</button></form>
      <details><summary>How do I get a receipt?</summary><p>After you file a dispute, open the challan details and choose <strong>Print receipt</strong> in the submitted dispute section.</p></details></section>
      <section class="panel inset"><div class="section-row"><h2>My disputes</h2>${tag(open.length+' open','info')}</div>
      <p class="small muted">Select a receipt to view progress.</p><div class="dashboard-list">${cases.map(row=>`
      <button class="record-row" type="button" data-action="tracked-case" data-id="${row.id}"><span><strong>${esc(row.dispute.receipt)}</strong><small>${esc(row.dispute.reason)}</small></span>
      ${row.escalated?tag('Second review','warning'):status(row)}</button>`).join('')||'<p class="muted">There are no disputes linked to your account yet.</p>'}</div></section></div>`;
}

function trackerSummary(row) {
  const submitted=Boolean(row.dispute);
  const decided=Portal.closed(row);
  const waiting=Portal.hasLiveRequest(row);
  const next=row.escalated?'Supervisor is checking your second-review request.':waiting?'Your response is needed by '+date(row.request.deadline)+'.':decided?'Open the decision and check the reviewer’s reason.':'The officer will review the evidence. You can return here to check progress.';
  const stages=[['Dispute received',submitted],['Under review',submitted],['Decision recorded',decided]];
  return `<section class="panel inset tracker"><div class="section-row"><div><p class="kicker">${esc(row.dispute?.receipt)}</p><h2>Dispute progress</h2></div>${status(row)}</div>
    <ol>${stages.map(([label,done],i)=>`<li class="${done?'complete':''}"${i===(decided?2:1)?' aria-current="step"':''}><span>${i+1}</span>${label}</li>`).join('')}</ol>
    <p class="notice ${waiting?'warning':'info'}">${esc(next)}</p>
    <div class="actions"><button class="button outline" type="button" data-action="receipt" data-id="${row.id}">Open receipt</button>
    ${waiting?'<button class="button primary" type="button" data-action="appeal-jump">Send requested evidence</button>':''}</div></section>`;
}

function websiteFeedback(data,account) {
  const entries=data.websiteFeedback.filter(entry=>entry.account===account.id&&entry.role===account.role);
  return `<section class="panel inset site-feedback"><div class="panel-heading">${tile('help',true)}<div><h2>Website feedback</h2>
    <p>Tell us what worked or what made the portal harder to use.</p></div></div>
    <form data-form="site-feedback"><fieldset><legend>How was your experience?</legend>
    <div class="sentiment"><label><input type="radio" name="sentiment" value="Positive" required> Positive</label>
    <label><input type="radio" name="sentiment" value="Negative" required> Negative</label></div></fieldset>
    <label for="feedback-topic">Topic</label><select id="feedback-topic" name="topic">${opts(['General','Challan lookup','Dispute tracking','Staff workspace','Accessibility'])}</select>
    <label for="feedback-message">Your feedback</label><textarea id="feedback-message" name="comment" maxlength="800" minlength="5" rows="4" required
      placeholder="Which part worked well, or where did you get stuck?"></textarea>
    <div class="section-row"><p class="small muted">Use fictional details. Feedback is saved in this browser.</p><span class="small muted" data-count>0 / 800</span></div>
    ${message}<button class="button primary">Send feedback</button></form>
    ${entries.length?`<details class="extra"><summary>Your recent feedback · ${entries.length}</summary>
    <ul class="feedback-list">${entries.slice(0,4).map(item=>`<li>${tag(item.sentiment,item.sentiment==='Positive'?'good':'warning')} <strong>${esc(item.topic)}</strong><p>${lines(item.text)}</p>
      <small>${date(item.time)}</small></li>`).join('')}</ul></details>`:''}</section>`;
}
