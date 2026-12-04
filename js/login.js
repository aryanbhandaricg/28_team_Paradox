/* Role-specific sign-in and local account matching. */
const role=document.body.dataset.role;
const driver=role==='driver';
const form=document.querySelector('#login-form');
const alert=document.querySelector('#login-error');
const sample=document.querySelector('#login-sample');
const subtitle=document.querySelector('#login-intro');
const modePicker=document.querySelector('#login-modes');
let mode=driver&&location.hash==='#mobile'?'mobile':'challan';
const profiles={
  driver:{label:'Public login',intro:'Open your dashboard using the details on your challan or your registered mobile number.'},
  officer:{label:'Officer login',intro:'Open your review queue, compare evidence, and record a decision.'},
  supervisor:{label:'Supervisor login',intro:'Manage escalations, assign reviewers, and oversee camera repairs.'}
};
document.querySelector('h1').textContent=profiles[role].label;
subtitle.textContent=profiles[role].intro;
if(!driver) document.querySelector('.login-top>a:last-child').href='staff-login.html';
if(!driver) document.querySelector('.login-top>a:last-child').textContent='Staff access';

function options() {
  if(!driver) return '<label for="account-id">Staff ID</label><input id="account-id" name="account" autocomplete="username" maxlength="16" required placeholder="Enter your staff ID">' +
    '<label for="access-code">Access code</label><div class="password-field"><input id="access-code" name="code" type="password" inputmode="numeric" autocomplete="off" maxlength="10" required><button class="button outline" type="button" data-login="show">Show</button></div>';
  if(mode==='mobile') return '<label for="account-id">Registered mobile number</label><input id="account-id" name="account" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" required placeholder="10 digits">' +
    '<label for="access-code">Verification code</label><input id="access-code" name="code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required placeholder="6 digits">';
  return '<label for="driver-plate">Vehicle number</label><input id="driver-plate" name="plate" maxlength="22" required placeholder="Enter your vehicle number">' +
    '<label for="driver-record">Challan number</label><input id="driver-record" name="challan" maxlength="24" required placeholder="Enter your challan number">';
}
function render() {
  modePicker.hidden=!driver;
  modePicker.innerHTML=driver?`<button type="button" data-login="challan" aria-pressed="${mode==='challan'}">Challan details</button>
    <button type="button" data-login="mobile" aria-pressed="${mode==='mobile'}">Registered mobile</button>`:'';
  form.innerHTML=options()+'<button class="button primary login-submit" type="submit">Sign in</button>';
  alert.textContent='';
  const account=role==='officer'?'OFF-01':role==='supervisor'?'SUP-01':null;
  const code=role==='officer'?'3142':'7061';
  const details=driver?(mode==='mobile'?'Mobile <b>9000001042</b> · Code <b>104206</b><br>Verification is simulated in this browser.':'Vehicle <b>SP 04 JL 7291</b> · Challan <b>SP-1042</b>'):
    `Staff ID <b>${account}</b> · Code <b>${code}</b>`+(role==='officer'?' <br>OFF-02 and OFF-03 use the same code.':'');
  sample.innerHTML='<strong>Fictional account</strong><p>'+details+'</p><button class="text-button" type="button" data-login="fill">Fill these details</button>';
}
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-login]');
  if(!target) return;
  const action=target.dataset.login;
  if(action==='show') {
    const code=form.elements.code;
    code.type=code.type==='password'?'text':'password';
    target.textContent=code.type==='password'?'Show':'Hide';
  }
  if(action==='mobile'||action==='challan') {
    const old=mode;
    mode=action;
    if(old!==mode) render();
    modePicker.querySelector('[data-login="'+mode+'"]').focus();
  }
  if(action==='fill') {
    if(driver&&mode==='challan') {
      form.elements.plate.value='SP 04 JL 7291';
      form.elements.challan.value='SP-1042';
    } else {
      form.elements.account.value=driver?'9000001042':role==='officer'?'OFF-01':'SUP-01';
      form.elements.code.value=driver?'104206':role==='officer'?'3142':'7061';
    }
    form.querySelector('button[type=submit]').focus();
  }
});
form.addEventListener('submit',event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form));
  try {
    const ok=driver&&mode==='challan' ? Portal.signInWithChallan(values.challan,values.plate)
      : Portal.signIn(role,values.account,values.code);
    if(!ok) {
      alert.textContent=driver?'These details don’t match a challan or registered account. Check both fields.':'The staff ID or access code doesn’t match this workspace.';
      return;
    }
    sessionStorage.removeItem('sp.open-case');
    location.href='index.html#home';
  } catch {
    alert.textContent='This browser could not store the sign-in. Open the site in a regular browser tab.';
  }
});
render();
