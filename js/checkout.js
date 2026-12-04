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
  const records=Portal.driverRecords(data,account);
  const eligible=records.filter(row=>!Portal.paymentBlock(row,data));
  const due=eligible.reduce((sum,row)=>sum+Portal.amount(row),0);
  const sorted=[...records].sort((a,b)=>
    Number(Boolean(Portal.paymentBlock(a,data)))-Number(Boolean(Portal.paymentBlock(b,data)))||b.incident-a.incident);
  return intro('Public services','Challan payments','Review eligibility and pay an upheld challan with Card or UPI.') +
    `<section class="payment-banner"><div>${tile('wallet',true)}<p class="kicker">Available to pay</p>
      <h2>${rupees.format(due)}</h2><p>${eligible.length} eligible ${eligible.length===1?'challan':'challans'}</p></div>
      <p>Payments are simulated for the hackathon. You’ll see the amount and selected method before confirming.</p></section>
    <section class="panel inset payment-register"><h2>Payment status by challan</h2>
      ${sorted.length?sorted.map(row=>`
        <article class="payment-row"><div><div class="tags"><strong>${row.id}</strong>${paymentTag(row)}</div>
          <p>${esc(Portal.location(data,row.camera).name)}</p><p class="small muted">${esc(Portal.paymentBlock(row,data)||'Eligible for online payment')}</p></div>
          <div class="payment-row-action"><strong>${rupees.format(Portal.payment(row)==='Waived'?0:Portal.amount(row))}</strong>
            ${paymentAction(row,data)}
            <button type="button" class="text-button" data-action="my-case" data-id="${row.id}">View challan<span class="visually-hidden"> ${row.id}</span></button></div></article>`
      ).join(''):'<p class="muted">There are no challans linked to your account.</p>'}</section>`;
}

function checkoutView(row,data) {
  const blocked=Portal.paymentBlock(row,data);
  const amount=rupees.format(Portal.amount(row));
  return `<a class="back" href="#payments">Back to payments</a>
    ${intro('Challan payments','Pay challan','Review the amount and select your online payment method.')}
    <div class="checkout-layout">
      <aside class="panel inset checkout-summary"><div class="panel-heading">${tile('doc')}<div><h2>Payment summary</h2><p>Simulated transaction</p></div></div>
        <dl><dt>Challan</dt><dd>${row.id}</dd><dt>Reported location</dt><dd>${esc(Portal.location(data,row.camera).name)}</dd>
        <dt>Method</dt><dd data-payment-method>${esc(row.paymentReceipt?.method||(!blocked?'Card':'Unavailable'))}</dd></dl>
        <div class="checkout-total"><span>Challan amount</span><strong>${amount}</strong></div>
      </aside>
      <section class="panel inset checkout-card">${blocked ? `<h2>Payment status</h2><p class="notice ${row.paidAt?'good':'warning'}">${esc(blocked)}</p>${paymentAction(row,data)}` : `
      <h2>Choose a payment method</h2><p class="muted">No banking details are needed for this simulation.</p>
      <form data-form="payment" data-id="${row.id}"><fieldset class="payment-methods"><legend class="visually-hidden">Online payment method</legend>
        ${Object.entries(Portal.paymentMethods).map(([method,example])=>`
          <label class="payment-option"><input type="radio" name="method" value="${method}" ${method==='Card'?'checked':''}>
            ${tile(method==='Card'?'wallet':'upi',method==='UPI')}<span><strong>${method}</strong><small>${esc(example)}</small></span></label>`).join('')}
      </fieldset>
      <details class="extra">
        <summary>Simulation controls</summary><label for="payment-outcome">Simulated result</label>
        <select id="payment-outcome" name="outcome"><option value="success">Successful payment</option><option value="failure">Declined payment</option></select>
      </details>
      ${message}<button type="submit" class="button primary checkout-submit">Confirm simulated payment</button></form>`}</section>
    </div>`;
}

function paymentReceiptView(receipt) {
  showDialog('Payment receipt',`<p class="notice good">Simulated payment successful</p>
    <dl class="receipt"><dt>Reference</dt><dd>${esc(receipt.reference)}</dd><dt>Challan</dt><dd>${esc(receipt.challan)}</dd>
    <dt>Method</dt><dd>${esc(receipt.method)}</dd><dt>Amount</dt><dd>${rupees.format(receipt.amount)}</dd>
    <dt>Recorded at</dt><dd>${date(receipt.time)}</dd></dl>
    <div class="actions"><button type="button" class="button primary print-action" data-action="print">Print payment receipt</button>
    <a class="button outline print-action" href="#home" data-action="close-dialog">Back to Home</a></div>`,true);
}
