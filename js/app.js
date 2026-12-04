/* Routing, forms and browser events. */
const content=document.querySelector('#content');
const nav=document.querySelector('#nav');
const dialog=document.querySelector('#dialog');
const state={ route:'', query:'', filter:'open', payment:'All', tip:'signals', driver:'', tracked:false, urls:[] };
const restricted=['queue','supervisor','review','cameras'];
const current=()=>Portal.session();
const isStaff=session=>session&&['officer','supervisor'].includes(session.role);
const announce=text=>{document.querySelector('#announcement').textContent=text;};
const note=(form,text)=>{const el=form?.querySelector('[data-message]'); if(el) el.textContent=text;};

function menu(route,session) {
  document.body.classList.toggle('gate-mode',!session);
  const items=[['home','home','Home']];
  if(session?.role==='driver') items.push(['check','search','Check Challan'],['payments','wallet','Payments'],['track','track','Track Dispute']);
  items.push(['help','help','Help & Feedback']);
  nav.innerHTML='<p class="nav-label">'+(isStaff(session)?'Workspace':'Public services')+'</p>'+
    links(items,route==='case'?(state.tracked?'track':'check'):route==='pay'?'payments':route)+
    (isStaff(session)?'<p class="nav-label separate">Operations</p>'+links([
      ['queue','staff','Review Queue'],...(session.role==='supervisor'?[['supervisor','clock','Deadline Watch']]:[]),
      ['cameras','camera','Camera Operations']
    ],route==='review'?'queue':route):'');
  const area = isStaff(session) ? (session.role==='supervisor'?'Supervisor workspace':'Officer workspace') : 'Public services';
  const pageName = {home:'Home', check:'Check Challan', payments:'Payments', pay:'Checkout', case:'Challan details', track:'Track Dispute', help:'Help & Feedback', queue:'Review Queue', review:'Case review', supervisor:'Deadline Watch', cameras:'Camera Operations'}[route];
  document.querySelector('#breadcrumb').textContent = pageName ? area+' / '+pageName : area;
  document.title = (pageName && session ? pageName+' | ' : '')+'SignalProof';
  document.querySelector('#account').innerHTML=session ? `<span>${esc(session.name)}</span><button type="button" class="text-button" data-action="signout">Sign out</button>`
    : '<a href="driver-login.html">Driver sign-in</a>';
}

function links(items,route) {
  return items.map(([path,glyph,label])=>`<a href="#${path}"${route===path?' aria-current="page"':''}>${icon(glyph)}<span>${label}</span></a>`).join('');
}

function routeTo() {
  const [requested,id,section]=(location.hash.slice(1)||'home').split('/');
  const account=current();
  if(!account&&requested==='check'&&/^SP-\d{4,}$/.test(id)) {
    sessionStorage.setItem('sp.shared',id);
  }
  const publicRoutes=['check','track','case','my-challans','payments','pay'];
  const route=!account?'access':isStaff(account)&&publicRoutes.includes(requested)?'home':requested;
  const changed=state.route!==route;
  if (changed) {
    state.query='';
    state.filter=route==='supervisor'?'all':'open';
  }
  state.route=route;
  state.caseId=id;
  if(route==='case' && id) {
    state.driver=id;
    state.tracked=section==='track'||section==='reply';
  }
  setMenuOpen(false);
  state.shared=sessionStorage.getItem('sp.shared');
  if(account&&route==='check') {
    sessionStorage.removeItem('sp.shared');
    state.shared='';
  }
  render();
  if (changed || route==='review' || id) document.documentElement.scrollTop=0;
  if(route==='case' && id) {
    const targets={reply:'appeal-panel',decision:'case-decision',timeline:'case-timeline'};
    const target=document.getElementById(targets[section]);
    if(target) {target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
  }
}

function render() {
  const session=current();
  const data=Portal.read();
  const route=state.route;
  menu(route,session);
  for(const url of state.urls) URL.revokeObjectURL(url);
  state.urls=[];
  let page;
  if(!session) {
    page=accessView();
  } else if (restricted.includes(route)&&!isStaff(session)) {
    page=staffView();
  } else if (route==='queue'||route==='supervisor'&&session.role==='supervisor') {
    page=queueView(data,state,route==='supervisor');
  } else if (route==='cameras') {
    page=cameraOps(data,session);
  } else if (route==='review') {
    const row=data.records.find(item=>item.id===state.caseId);
    page=row?staffCase(row,data,session):'<section class="panel inset"><h1>Challan unavailable</h1><a href="#queue">Back to review queue</a></section>';
  } else if (route==='staff'||route==='supervisor') page=staffView();
  else if (route==='help') page=helpView()+websiteFeedback(data,session);
  else if (route==='check') page=lookupView(data,session,/^SP-\d{4,}$/.test(state.caseId)?state.caseId:'');
  else if (route==='track') page=advancedTrack(data,session);
  else if (route==='payments') page=paymentRegister(data,session);
  else if (route==='pay') {
    const row=data.records.find(item=>item.id===state.caseId);
    page=Portal.canView(row,session)?checkoutView(row,data):
      intro('Challan payments','Challan unavailable','Open a challan linked to your account.')+'<a class="button outline" href="#payments">Back to payments</a>';
  }
  else if (route==='case') {
    const row=data.records.find(item=>item.id===state.driver);
    page=Portal.canView(row,session)?driverCase(row,data,state.tracked):lookupView(data,session);
  } else page=isStaff(session)?staffDashboard(data,session,state):publicDashboard(data,session,state);

  content.innerHTML=(Portal.canPersist()?'':'<p class="notice warning">Browser storage is unavailable. Changes may disappear when this page closes.</p>')+page;
  for(const el of content.querySelectorAll('[data-preview]')) preview(el);
  for(const form of content.querySelectorAll('form:has([data-readiness])')) refreshReadiness(form);
}

async function preview(el) {
  try {
    const file=await Evidence.get(el.dataset.preview);
    if (!file) throw Error();
    if (!el.isConnected) return;
    const url=URL.createObjectURL(file);
    state.urls.push(url);
    const media=document.createElement(el.dataset.type.startsWith('video/')?'video':'img');
    media.src=url;
    if(media.tagName==='VIDEO') {
      media.controls=true;
      media.preload='metadata';
    } else media.alt='Driver-supplied evidence';
    media.addEventListener('error',()=>{
      const fallback=document.createElement('p');
      fallback.textContent='Preview unavailable on this device. The original is available below.';
      media.replaceWith(fallback);
    });
    const link=document.createElement('a');
    link.href=url;
    link.download='signalproof-evidence.'+({ 'video/quicktime':'mov','image/jpeg':'jpg' }[el.dataset.type]||el.dataset.type.split('/')[1]);
    link.textContent='Download original';
    el.replaceChildren(media,link);
  } catch { el.textContent='This attachment is unavailable on this device.'; }
}

function openCase(row,tracked=false) {
  state.driver=row.id;
  state.tracked=tracked;
  sessionStorage.setItem('sp.open-case',JSON.stringify({id:row.id,tracked}));
  if(location.hash==='#case') render();
  else location.hash='case';
  announce('Challan '+row.id+' opened.');
}

function refreshReadiness(form) {
  const fields=[...form.querySelectorAll('input[required]')];
  const chips=form.querySelectorAll('[data-readiness] span');
  fields.forEach((field,index)=>{
    const ready=field.value.trim().length>=5;
    if(chips[index].classList.contains('ready')!==ready) chips[index].classList.toggle('ready',ready);
  });
}

function shareView(row) {
  const base=location.href.split('#')[0].split('?')[0];
  const shareLink=base+'#check/'+row.id;
  showDialog('Share challan reference',`<p>Share <strong>${row.id}</strong> as a lookup link. The recipient still needs the matching details to sign in and view the case.</p>
    <label for="share-link">Challan link</label><input id="share-link" value="${esc(shareLink)}" readonly>
    <p class="small muted">The link contains no vehicle number or evidence.${location.protocol==='file:'?' This local link opens on this computer. Share the reference alone to use another copy.':''}</p><p class="message" id="share-message" role="status"></p>
    <button type="button" class="button primary" data-action="copy-share">Copy link</button>`);
}

function showDialog(title,inside,receipt=false) {
  dialog.classList.toggle('printable',receipt);
  document.querySelector('#dialog-body').innerHTML='<h2 id="dialog-title">'+esc(title)+'</h2>'+inside;
  if(!dialog.open) dialog.showModal();
}

function receiptView(row) {
  const proof=row.dispute;
  showDialog('Dispute receipt',`<dl class="receipt"><dt>Reference</dt><dd>${esc(proof.receipt)}</dd><dt>Challan</dt><dd>${row.id} · ${esc(row.plate)}</dd>
    <dt>Received</dt><dd>${date(proof.time)}</dd><dt>Reason</dt><dd>${esc(proof.reason)}</dd><dt>Current status</dt><dd>${esc(row.status)}</dd></dl>
    ${row.decision?`<p><strong>Decision reason</strong> · ${lines(row.decision.reason)}</p>`:'<p>Use the receipt reference and vehicle number to track your dispute.</p>'}
    <button class="button primary print-action" type="button" data-action="print">Print receipt</button>`,true);
}

function refreshList() {
  const tbody=document.querySelector('#case-rows');
  if(!tbody) return;
  const data=Portal.read();
  tbody.innerHTML=queueRows(data,state,state.route==='supervisor');
  document.querySelector('#metrics').innerHTML=metrics(data);
}

function report() {
  const data=Portal.read();
  const cell=value=>{
    const source=String(value??'');
    return '"'+(/^[\s]*[=+@-]/.test(source)?"'"+source:source).replaceAll('"','""')+'"';
  };
  const rows=visibleCases(data,state.filter,state.query,state.route==='supervisor')
    .map(row=>[row.id,row.plate,Portal.location(data,row.camera).name,row.status,Portal.staff[row.owner],date(row.due)]);
  const csv=[['Challan','Vehicle','Location','Status','Reviewer','Deadline (IST)'],...rows].map(row=>row.map(cell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='SignalProof-case-report.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function draftFrom(form) {
  const {reason='',authority='',reference='',note='',late=''}=Object.fromEntries(new FormData(form));
  const files=Evidence.draft(form.dataset.draft).files||[];
  return {reason,authority,reference,note,late,files};
}

function persistDraft(form,draft) {
  const kept=Evidence.save(form.dataset.draft,draft);
  if(form.isConnected) form.querySelector('[data-draft-status]').textContent=kept?'Draft saved on this device.':'Draft held until this tab closes.';
}

async function attach(form,files) {
  if(form.getAttribute('aria-busy')==='true') return;
  form.setAttribute('aria-busy','true');
  const warnings=[];
  const draft=draftFrom(form);
  const record=Portal.get(Portal.read(),form.dataset.id);
  try {
    for(const file of files) {
      if(draft.files.length>=3) { warnings.push('Attach at most three files in this submission.'); break; }
      try { draft.files.push(await Evidence.inspect(file,[...draft.files,...(record.dispute?.files||[])])); }
      catch(error){warnings.push(error.message);}
    }
    persistDraft(form,{...draftFrom(form),files:draft.files});
    if(form.isConnected) {
      form.querySelector('[data-files]').innerHTML=fileList(draft.files);
      note(form,warnings.join(' ')||'Files saved to your draft.');
    }
  } finally {
    if(form.isConnected) form.elements.evidence.value='';
    form.removeAttribute('aria-busy');
  }
}

async function submit(event) {
  const form=event.target;
  const {form:purpose,id,revision, mode}=form.dataset;
  if(!purpose||form.getAttribute('aria-busy')==='true') return;
  const fields=Object.fromEntries(new FormData(form));
  const account=current();
  const action=event.submitter?.value;
  form.setAttribute('aria-busy','true');
  try {
    if(purpose==='lookup'||purpose==='track') {
      const tracking=purpose==='track';
      const row=tracking?Portal.track(fields.receipt,fields.plate):Portal.lookup(fields.challan,fields.plate);
      if(!Portal.canView(row,account)) throw Error('No linked record matches those details. Check the numbers or sign in for that vehicle.');
      openCase(row,tracking);
      return;
    }
    if(purpose==='payment') {
      await confirmPayment(form,account,fields);
      return;
    }
    if(purpose==='appeal') {
      const draft=draftFrom(form);
      persistDraft(form,draft);
      if(!navigator.onLine) throw Error('You’re offline. Your draft is saved. Reconnect to submit for review.');
      const latest=Portal.get(Portal.read(),id);
      if (!(mode==='initial'&&latest.dispute)&&!(mode==='response'&&latest.request?.responded)) {
        for(const file of draft.files) if(!await Evidence.get(file.id)) throw Error('An attachment is unavailable. Remove it and add the file again.');
      }
      const row=await Portal.proofSubmit(id,draft,draft.files,mode,form.dataset.requestTime);
      Evidence.clear(form.dataset.draft);
      render();
      if(mode==='initial') receiptView(row);
      else showDialog('Evidence response received','<p>Check the case progress for the next update.</p>');
      return;
    }
    if(purpose==='escalate') await Portal.escalate(id,fields.reason);
    if(purpose==='site-feedback') {
      await Portal.saveWebsiteFeedback(account,fields.sentiment,fields.topic,fields.comment);
      render();
      note(content.querySelector('[data-form=site-feedback]'),'Thank you. Your feedback was saved.');
      content.querySelector('[data-form=site-feedback] [data-message]').scrollIntoView({block:'nearest'});
      return;
    }
    if(purpose==='review') {
      if(!action) throw Error('Select a review action.');
      if(action==='hold'&&!form.querySelector('details').open) {
        form.querySelector('details').open=true;
        throw Error('Confirm the follow-up time and then select Hold for follow-up again.');
      }
      await Portal.staffAction(id,revision,action,fields,account?.id);
    }
    if(purpose==='assign') await Portal.staffAction(id,revision,'assign',fields,account?.id);
    if(purpose==='fault') {
      const fault=await Portal.reportFault(fields,account?.id);
      render();
      showDialog('Issuance paused','<p>Maintenance ticket <strong>'+fault.id+'</strong> is active for this location.</p>');
      return;
    }
    if(purpose==='maintenance') await Portal.progressFault(id,form.dataset.stage,fields.detail,account?.id);
    if(purpose==='capture') {
      const row=await Portal.registerCapture(fields,account?.id);
      render();
      showDialog('Capture queued','<p>Review <a href="#review/'+row.id+'" data-action="close-dialog">'+row.id+'</a> before issuing a challan.</p>');
      return;
    }
    render();
    announce('Changes saved.');
  } catch(error) {
    note(form,error.message);
    updateTimers();
  } finally { form.removeAttribute('aria-busy'); }
}

async function click(button) {
  const {action,id,value}=button.dataset;
  if(action==='dashboard-filter') {
    state.payment=value;
    const data=Portal.read();
    const table=content.querySelector('#dashboard-rows');
    table.innerHTML=dashboardRows(data,Portal.driverRecords(data,current()),value);
    for(const control of content.querySelectorAll('[aria-pressed][data-action=dashboard-filter]')) {
      control.setAttribute('aria-pressed',String(control.dataset.value===value));
    }
    announce(value==='All'?'Showing all challans.':'Showing '+value.toLowerCase()+' challans.');
    return;
  }
  if(action==='safety') {
    state.tip=value;
    content.querySelector('[data-tip]').innerHTML=roadTip(value);
    for(const control of content.querySelectorAll('[data-action=safety]')) control.setAttribute('aria-pressed',String(control===button));
    return;
  }
  if(action==='copy-share') {
    const input=dialog.querySelector('#share-link'), text=dialog.querySelector('#share-message');
    try {
      await navigator.clipboard.writeText(input.value);
      text.textContent='Link copied.';
    } catch {
      input.select();
      text.textContent='Link selected. Press Ctrl+C or use your browser’s copy action.';
    }
    return;
  }
  if(action==='signout') {
    Portal.signOut();
    sessionStorage.removeItem('sp.open-case');
    sessionStorage.removeItem('sp.shared');
    state.driver='';
    state.payment='All';
    location.hash='home';
    render();
    return;
  }
  if(action==='close-dialog') { dialog.close(); return; }
  if(action==='appeal-jump') {
    const panel=content.querySelector('#appeal-panel');
    panel?.focus({preventScroll:true});
    panel?.scrollIntoView({block:'start'});
    return;
  }
  if(action==='print') { window.print(); return; }
  if(action==='report') { report(); return; }
  if(action==='refresh') { render(); return; }
  if(action==='availability') {
    await Portal.availability(id,current()?.id);
    render();
    return;
  }
  if(action==='remove-file') {
    const form=button.closest('form');
    if(form.getAttribute('aria-busy')==='true') return;
    const draft=draftFrom(form);
    draft.files=draft.files.filter(file=>file.id!==id);
    persistDraft(form,draft);
    form.querySelector('[data-files]').innerHTML=fileList(draft.files);
    return;
  }
  const data=Portal.read(), row=Portal.get(data,id);
  if(!isStaff(current())&&!Portal.canView(row,current())) return;
  if(action==='payment-receipt'&&Portal.canView(row,current())&&row.paymentReceipt) paymentReceiptView(row.paymentReceipt);
  if(action==='check-evidence'&&isStaff(current())&&state.route==='review'&&state.caseId===id) {
    const result=document.querySelector('#evidence-result');
    const revision=Number(button.dataset.revision);
    const stale='The case changed. Open the latest case before checking its evidence.';
    if(row.revision!==revision) {
      result.textContent=stale;
      return;
    }
    result.textContent='Checking available metadata…';
    button.disabled=true;
    try {
      const report=await Evidence.review(row,data.records);
      if(result.isConnected) {
        if(Portal.get(Portal.read(),id).revision!==revision) result.textContent=stale;
        else result.innerHTML=evidenceReport(report);
      }
    } finally { button.disabled=false; }
  }
  if(action==='request-original'&&isStaff(current())&&state.route==='review'&&state.caseId===id) {
    const form=content.querySelector('[data-form=review]');
    const request=form?.querySelector('[value=request]');
    if(!request) return;
    if(!form.elements.reason.value.trim()) form.elements.reason.value='Please upload the original, unedited photo or clip from the device.';
    request.closest('details').open=true;
    form.elements.deadline.focus();
  }
  if(action==='my-case'||action==='tracked-case') openCase(row,action==='tracked-case');
  if(action==='fill-challan') {
    const form=content.querySelector('[data-form=lookup]');
    form.elements.plate.value=row.plate;
    form.elements.challan.value=row.id;
    refreshReadiness(form);
    form.querySelector('.primary').focus();
  }
  if(action==='share') shareView(row);
  if(action==='receipt') receiptView(row);
  if(action==='notice') { await Portal.notify(id); render(); }
  if(action==='feedback') { await Portal.feedback(id,value); render(); }
  if(action==='zoom'&&isStaff(current())&&row.photo) { staffCameraZoom(row); return; }
  if(action==='zoom'&&row.photo) showDialog('Camera capture · '+id,`<img class="full-photo" src="../assets/${esc(row.photo)}" alt="Illustrative traffic camera frame"><p>${date(row.incident)}</p>`);
  if(action==='plate'&&row.photo) showDialog('Plate area · '+id,`<div class="zoom-crop">${plateCrop(row)}</div><p>Camera reading · <strong>${esc(row.readPlate)}</strong></p>`);
  if(action==='compare') {
    const matches=[row,...Portal.duplicateCases(data,row)];
    showDialog('Compare camera captures',`<div class="layout-two">${matches.map(item=>`<figure class="duplicate">
      ${item.photo?`<img src="../assets/${esc(item.photo)}" alt="Illustrative camera capture">`:'<p>Capture unavailable.</p>'}
      <figcaption><strong>${item.id} · ${esc(item.readPlate)}</strong><p>${date(item.incident)}</p></figcaption></figure>`).join('')}</div>`);
  }
}

function updateTimers() {
  for(const form of content.querySelectorAll('[data-deadline]')) {
    form.querySelector('[data-late]').hidden=Date.now()<Number(form.dataset.deadline);
  }
  if (['supervisor','queue'].includes(state.route)) {
    const data=Portal.read();
    const signature=data.records.map(item=>Portal.attention(item)).join('|');
    if(state.attention!==signature&&!document.activeElement?.closest('#case-rows')) {
      state.attention=signature;
      refreshList();
    }
  }
  for(const el of content.querySelectorAll('[data-deadline-tag]')) {
    el.innerHTML=deadlineTag(Portal.get(Portal.read(),el.dataset.deadlineTag));
  }
}

function setMenuOpen(open) {
  document.querySelector('#nav-toggle').setAttribute('aria-expanded',String(open));
  nav.classList.toggle('expanded',open);
}
document.querySelector('#nav-toggle').addEventListener('click',event=>setMenuOpen(event.currentTarget.getAttribute('aria-expanded')!=='true'));
nav.addEventListener('click',()=>setMenuOpen(false));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && nav.classList.contains('expanded')) {
    setMenuOpen(false);
    document.querySelector('#nav-toggle').focus();
  }
});
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]');
  if(button) click(button).catch(error=>showDialog('Check this action','<p>'+esc(error.message)+'</p>'));
});
document.querySelector('.skip').addEventListener('click',event=>{
  event.preventDefault();
  content.focus();
});
content.addEventListener('submit',event=>{event.preventDefault();submit(event);});
content.addEventListener('input',event=>{
  const form=event.target.closest('[data-form=appeal]');
  if(form&&event.target.name!=='evidence') persistDraft(form,draftFrom(form));
  if(event.target.id==='staff-search') { state.query=event.target.value; refreshList(); }
  const readiness=event.target.closest('form:has([data-readiness])');
  if(readiness) refreshReadiness(readiness);
  if(event.target.id==='feedback-message') content.querySelector('[data-count]').textContent=event.target.value.length+' / 800';
  const review=event.target.closest('[data-form=review]');
  const approve=review?.querySelector('[value=approve]');
  if(approve) {
    const checks=[...review.querySelectorAll('input[type=checkbox]')];
    const target=review.elements.vehicle;
    approve.disabled=!checks.every(item=>item.checked)||(target&&!target.value.trim());
  }
});
content.addEventListener('change',event=>{
  if(event.target.id==='staff-filter') { state.filter=event.target.value; refreshList(); }
  if(event.target.name==='evidence') attach(event.target.form,Array.from(event.target.files)).catch(error=>note(event.target.form,error.message));
  if(event.target.form?.dataset.form==='payment') {
    note(event.target.form,'');
    if(event.target.name==='method') updatePaymentDetails(event.target.form);
  }
});
window.addEventListener('offline',()=>note(content.querySelector('[data-form=appeal]'),'You’re offline. Reconnect when you’re ready to submit.'));
window.addEventListener('online',()=>note(content.querySelector('[data-form=appeal]'),'Connection restored. You can submit when ready.'));
window.addEventListener('hashchange',routeTo);
window.addEventListener('storage',event=>{
  if(event.key!==Portal.key) return;
  const form=content.querySelector('[data-form=review]');
  if(form) {
    const currentRecord=Portal.get(Portal.read(),form.dataset.id);
    if(currentRecord.revision!==Number(form.dataset.revision)) {
      form.querySelector('#stale').hidden=false;
      announce('This case changed in another tab. Reload the latest case before deciding.');
    }
  } else if (!content.querySelector('[aria-busy=true]')) render();
});
setInterval(updateTimers,4000);
try {
  const prior=JSON.parse(sessionStorage.getItem('sp.open-case'));
  if(prior) {state.driver=prior.id;state.tracked=prior.tracked;}
} catch { /* A new tab starts without an unlocked case. */ }
routeTo();
