/* Payment pages share the case rules in cases.js. */
function paymentAction(row,data) {
  if (row.paymentReceipt) {
    return `<button class="button outline" type="button" data-action="payment-receipt" data-id="${row.id}">Payment receipt<span class="visually-hidden"> ${row.id}</span></button>`;
  }
  return Portal.paymentBlock(row,data) ? '' :
    `<a class="button primary" href="#pay/${row.id}">Pay challan<span class="visually-hidden"> ${row.id}</span></a>`;
}

function casePayment(row,data) {
  const blocked=Portal.paymentBlock(row,data);
  return `<section class="panel inset payment-card"><div class="panel-heading">${tile('wallet',true)}
    <div><h2>Payment</h2><p>${blocked ? esc(blocked) : 'Pay online using Card or UPI.'}</p></div></div>
    ${!blocked ? `<p class="payment-amount">${rupees.format(Portal.amount(row))}</p>` : ''}
    ${paymentAction(row,data)}</section>`;
}

function paymentRegister(data,account) {
  const records=Portal.driverRecords(data,account).sort((a,b)=>b.incident-a.incident);
  const eligible=records.filter(row=>!Portal.paymentBlock(row,data));
  const due=eligible.reduce((sum,row)=>sum+Portal.amount(row),0);
  const other=records.filter(row=>Portal.paymentBlock(row,data));
  const register=(rows,title)=>`<section class="panel inset payment-register"><h2>${title}</h2>
    ${rows.map(row=>`
      <article class="payment-row"><div><div class="tags"><strong>${row.id}</strong>${paymentTag(row)}</div>
        <p>${esc(Portal.location(data,row.camera).name)}</p><p class="small muted">${esc(Portal.paymentBlock(row,data)||'Pay by Card or UPI')}</p></div>
        <div class="payment-row-action"><strong>${rupees.format(Portal.payment(row)==='Waived'?0:Portal.amount(row))}</strong>
          ${paymentAction(row,data)}
          <button type="button" class="text-button" data-action="my-case" data-id="${row.id}">View challan<span class="visually-hidden"> ${row.id}</span></button></div></article>`
    ).join('')}</section>`;
  return intro('Public services','Challan payments','Review eligibility and pay an upheld challan with Card or UPI.') +
    `<section class="payment-banner"><div>${tile('wallet',true)}<p class="kicker">Available to pay</p>
      <h2>${rupees.format(due)}</h2><p>${eligible.length} eligible ${eligible.length===1?'challan':'challans'}</p></div>
      <p>Payments are simulated for the hackathon. You’ll see the amount and selected method before confirming.</p></section>
    ${eligible.length?register(eligible,'Ready to pay'):''}
    ${other.length?register(other,'Other challans'):''}
    ${records.length?'':'<p class="muted">There are no challans linked to your account.</p>'}`;
}

// These display-only card details and fictional addresses never enter payment records.
const fictionalUpiIds=['driver@signalproof.invalid','vehicle@signalproof.invalid'];

function testPaymentDetails() {
  return `<section class="method-details" data-method-panel="Card" aria-labelledby="card-title">
      <div class="method-heading"><h3 id="card-title">Test card details</h3><span class="method-label">Read only</span></div>
      <p class="muted small">This fictional card is ready to use.</p>
      <div class="test-card-fields">
        <label>Cardholder<input readonly value="SignalProof Driver" autocomplete="off"></label>
        <label>Card number<input readonly value="0000 0000 0000 4242" autocomplete="off" class="fixed-digits"></label>
        <div class="test-card-pair"><label>Expiry<input readonly value="12 / 30" autocomplete="off" class="fixed-digits"></label>
          <label>Security code<input readonly value="•••" autocomplete="off" aria-label="Masked fictional security code" class="fixed-digits"></label></div>
      </div>
    </section>
    <section class="method-details" data-method-panel="UPI" aria-labelledby="upi-title" hidden>
      <div class="method-heading"><h3 id="upi-title">Test UPI details</h3><span class="method-label">Simulation</span></div>
      <div class="upi-preview">
        <img src="../assets/upi-simulation.png" width="164" height="164" alt="Sample QR code containing a plain-text SignalProof simulation message">
        <div><strong>Sample QR</strong><p class="muted small">Scanning displays a text message. No transfer is possible.</p>
          <button type="button" class="text-button" data-preview-upi>Preview QR summary</button></div>
      </div>
      <label>Fictional UPI ID<select data-upi-id>${fictionalUpiIds.map(id=>`<option>${id}</option>`).join('')}</select></label>
    </section>`;
}

function checkoutView(row,data) {
  const blocked=Portal.paymentBlock(row,data);
  const amount=rupees.format(Portal.amount(row));
  return `<a class="back" href="#payments">Back to payments</a>
    ${intro('Challan payments','Pay challan','Review the amount and select your online payment method.')}
    <div class="checkout-layout">
      <aside class="panel checkout-summary"><div class="summary-amount"><p>Challan amount</p><strong>${amount}</strong><small>Simulated transaction</small></div>
        <div class="summary-register"><h2>Payment summary</h2>
          <dl><dt>Challan</dt><dd data-checkout-reference>${row.id}</dd><dt>Location</dt><dd>${esc(Portal.location(data,row.camera).name)}</dd>
          <dt>Method</dt><dd data-payment-method>${esc(row.paymentReceipt?.method||(!blocked?'Card':'Unavailable'))}</dd></dl>
        </div>
      </aside>
      <section class="panel inset checkout-card">${blocked ? `<h2>Payment status</h2><p class="notice ${row.paidAt?'good':'warning'}">${esc(blocked)}</p>${paymentAction(row,data)}` : `
      <h2>Choose a payment method</h2><p class="muted">Use the supplied test details. No money will move.</p>
      <form data-form="payment" data-id="${row.id}" autocomplete="off"><fieldset class="payment-methods"><legend class="visually-hidden">Online payment method</legend>
        ${Object.keys(Portal.paymentMethods).map(method=>`
          <label class="payment-option"><input type="radio" name="method" value="${method}" ${method==='Card'?'checked':''}>
            ${tile(method==='Card'?'wallet':'upi',method==='UPI')}<span><strong>${method}</strong><small>${method==='Card'?'Ending in 4242':'Sample QR or ID'}</small></span></label>`).join('')}
      </fieldset>
      ${testPaymentDetails()}
      <details class="extra">
        <summary>Simulation controls</summary><label for="payment-outcome">Simulated result</label>
        <select id="payment-outcome" name="outcome"><option value="success">Successful payment</option><option value="failure">Declined payment</option></select>
      </details>
      <p class="checkout-confirmation">Confirm <strong>${row.id}</strong> for <strong>${amount}</strong> by <strong data-confirm-method>Card</strong>.</p>
      ${message}<p class="payment-pending" data-payment-pending role="status" hidden>Payment pending. Recording your simulated transaction…</p>
      <button type="submit" class="button primary checkout-submit">Confirm simulated payment</button></form>`}</section>
    </div>`;
}

function updatePaymentDetails(form) {
  const method=form.elements.method.value;
  for (const panel of form.querySelectorAll('[data-method-panel]')) panel.hidden=panel.dataset.methodPanel!==method;
  form.closest('.checkout-layout').querySelector('[data-payment-method]').textContent=method;
  form.querySelector('[data-confirm-method]').textContent=method;
}

document.addEventListener('click',event=>{
  const preview=event.target.closest('[data-preview-upi]');
  if (!preview) return;
  const form=preview.form;
  const row=Portal.get(Portal.read(),form.dataset.id);
  if (!Portal.canView(row,Portal.session())) return;
  showDialog('UPI simulation summary',`<p>This sample QR contains plain text. Confirm the payment in SignalProof to create a fictional receipt.</p>
    <dl class="receipt"><dt>Challan</dt><dd>${esc(row.id)}</dd><dt>Amount</dt><dd>${rupees.format(Portal.amount(row))}</dd>
    <dt>Method</dt><dd>UPI</dd><dt>Test ID</dt><dd>${esc(form.querySelector('[data-upi-id]').value)}</dd></dl>`);
});

async function confirmPayment(form,account,fields) {
  const controls=form.querySelectorAll('button, select, .payment-methods');
  const pending=form.querySelector('[data-payment-pending]');
  note(form,'');
  for (const control of controls) control.disabled=true;
  pending.hidden=false;
  try {
    // A short processing interval makes the pending state visible in the local simulation.
    await new Promise(resolve=>setTimeout(resolve,750));
    const receipt=await Portal.payChallan(form.dataset.id,account,fields.method,fields.outcome);
    if (form.isConnected && location.hash==='#pay/'+form.dataset.id) {
      render();
      paymentReceiptView(receipt);
    }
  } finally {
    pending.hidden=true;
    for (const control of controls) control.disabled=false;
  }
}

function paymentReceiptView(receipt) {
  showDialog('Payment receipt',`<div class="receipt-stamp">${tile('wallet',true)}<div><strong>Simulated payment successful</strong><p>${rupees.format(receipt.amount)} paid by ${esc(receipt.method)}</p></div></div>
    <dl class="receipt"><dt>Reference</dt><dd>${esc(receipt.reference)}</dd><dt>Challan</dt><dd>${esc(receipt.challan)}</dd>
    <dt>Method</dt><dd>${esc(receipt.method)}</dd><dt>Amount</dt><dd>${rupees.format(receipt.amount)}</dd>
    <dt>Recorded at</dt><dd>${date(receipt.time)}</dd></dl>
    <div class="actions"><button type="button" class="button primary print-action" data-action="print">Print payment receipt</button>
    <a class="button outline print-action" href="#home" data-action="close-dialog">Back to Home</a></div>`,true);
}
