/* Fictional records and workflow rules. All changes stay in this browser. */
const Portal = (() => {
  const minute = 60000, hour = 60 * minute, day = 24 * hour;
  const key = 'signalproof.portal.v2';
  const staff = { 'OFF-01': 'A. Rao', 'OFF-02': 'M. Sen', 'OFF-03': 'S. Patel', 'SUP-01': 'R. Mehta' };
  const officers = Object.keys(staff).filter(id => id.startsWith('OFF'));
  const paymentMethods = {
    Card: 'Fictional card ending in 4242',
    UPI: 'Fictional UPI handle signalproof@example'
  };
  const checkoutExamples = [
    { id:'SP-1045', camera:'CAM-04', amount:500 },
    { id:'SP-1047', camera:'CAM-04', amount:750 },
    { id:'SP-1050', camera:'CAM-01', amount:500 },
    { id:'SP-1051', camera:'CAM-03', amount:750 },
    { id:'SP-1052', camera:'CAM-04', amount:500 },
    { id:'SP-1053', camera:'CAM-01', amount:1000 },
    { id:'SP-1054', camera:'CAM-03', amount:500 }
  ];
  const checkoutVersion = 2;
  const reasons = [
    'Wrong vehicle or plate', 'Two vehicles in the same frame', 'Plate is partly visible',
    'Emergency vehicle or yielding', 'Traffic signal or camera fault', 'Vehicle reported stolen',
    'Camera and signal times differ', 'Other'
  ];
  const flags = { wrong: 'Possible wrong plate', multi: 'Multiple vehicles in frame', partial: 'Partial plate',
    emergency: 'Emergency exception', signal: 'Signal fault', stolen: 'Reported stolen',
    clock: 'Camera clock mismatch', missing: 'Capture unavailable' };
  let fallback, volatile = false, writeQueue = Promise.resolve();

  function seed(now) {
    const locations = [
      { id: 'CAM-01', name: 'Market Junction', photo: 'crossing-frame.jpg' },
      { id: 'CAM-02', name: 'Metro Crossing', photo: 'metro-junction.jpg' },
      { id: 'CAM-03', name: 'Civic Centre', photo: 'rain-junction.jpg' },
      { id: 'CAM-04', name: 'Station Approach', photo: 'capture-overlay.jpg' }
    ];
    const incident = now - 2 * day;
    const records = [
      { id: 'SP-1042', plate: 'SP 04 JL 7291', readPlate: 'SP 04 J? 7291', camera: 'CAM-01', incident,
        due: now + 90 * minute, confidence: 48, group: 'G-42', flags: ['wrong','multi','partial'] },
      { id: 'SP-1043', plate: 'SP 04 JL 7291', readPlate: 'SP 04 J? 7291', camera: 'CAM-01', incident: incident + 9000,
        due: now + 7 * hour, confidence: 52, group: 'G-42', photo: 'capture-overlay.jpg', flags: ['wrong'] },
      { id: 'SP-1049', plate: 'SP 04 JL 7291', readPlate: 'SP 04 JL 7291', camera: 'CAM-04',
        incident: now - 8 * day, due: now - 6 * day, confidence: 97, mobile: '9000001042',
        flags: [], status: 'Upheld', amount: 500, paidAt: now - 4 * day,
        dispute: { reason: reasons[0], note: 'Please verify the vehicle registration in the second frame.',
          receipt: 'SP-1049-R1', time: now - 7 * day, files: [] },
        decision: { action: 'Upheld', reason: 'The second capture confirmed the registration and the red signal.',
          actor: 'M. Sen', time: now - 5 * day } },
      { id: 'SP-1058', plate: 'SP 07 TR 5208', readPlate: 'SP 07 TR 5208', camera: 'CAM-03',
        incident: now - day, due: now + hour, confidence: 84, flags: ['emergency'], status: 'Disputed',
        dispute: { reason: reasons[3], note: 'I moved over to make room for an emergency vehicle.',
          receipt: 'SP-1058-R1', time: now - hour, files: [{ name: 'Driver junction image', url: 'assets/market-junction.jpg',
            type: 'image/jpeg', captured: now - 4 * day, source: 'Sample capture time' }] } },
      { id: 'SP-1067', plate: 'SP 02 CW 6617', readPlate: '', camera: 'CAM-02', incident: now - 3 * hour,
        due: now - 50 * minute, confidence: null, photo: '', status: 'Held', flags: ['missing','signal','clock'],
        signalOffset: -140, faultId: 'MT-001' },
      { id: 'SP-1073', plate: 'SP 13 ZN 7152', readPlate: 'SP 13 ZN 7152', camera: 'CAM-03',
        incident: now - 5 * day, due: now - day, appealUntil: now - 3 * hour, confidence: 78, flags: ['stolen'],
        noticeIssue: 'Old number reported' },
      { id: 'SP-1082', plate: 'SP 09 KP 4182', readPlate: 'SP 09 KP 4182', camera: 'CAM-04', incident: now - day,
        due: now + day, confidence: 93, flags: [], status: 'Upheld',
        decision: { action: 'Upheld', reason: 'The vehicle and red signal were confirmed in the capture.', actor: 'A. Rao', time: now - 2 * hour } },
      ...checkoutExamples.map((example, index) => ({
        ...example, plate: 'SP 04 JL 7291', readPlate: 'SP 04 JL 7291', mobile: '9000001042',
        incident: now - (3 + index) * day, due: now + day, confidence: 94,
        flags: [], status: 'Upheld',
        decision: { action: 'Upheld', reason: 'The reviewer confirmed the vehicle and the red signal in the capture.',
          actor: staff[officers[index % officers.length]], time: now - (index + 1) * hour }
      }))
    ].map((record, i) => ({
      revision: 1, owner: ({'SP-1058':'OFF-03','SP-1067':'OFF-01','SP-1073':'OFF-02','SP-1082':'OFF-03'})[record.id] ||
        officers[i % officers.length], status: 'Awaiting review', appealUntil: now + 5 * day,
      photo: locations.find(location => location.id === record.camera).photo,
      mobile: record.group === 'G-42' ? '9000001042' : '900000' + record.id.slice(3),
      notified: record.incident + 20 * minute,
      history: [{ label: 'Camera flag registered', actor: 'Camera intake', time: record.incident }],
      ...record
    }));
    for (const record of records) {
      if (record.dispute) log(record, 'Dispute received', 'Driver', record.dispute.time);
      if (record.faultId) log(record, 'Held under maintenance ticket MT-001', 'Supervisor', now - 2 * hour);
      if (record.decision) log(record, 'Challan upheld', record.decision.actor, record.decision.time);
    }
    return { records, locations, unavailable: [], websiteFeedback: [], checkoutExamplesAdded: true, checkoutVersion, faults: [{
      id: 'MT-001', camera: 'CAM-02', type: 'Signal malfunction', detail: 'Signal state and camera time disagree.',
      start: now - 4 * hour, stage: 'Reported', history: [{ label: 'Fault reported', actor: 'Camera monitoring', time: now - 2 * hour }]
    }] };
  }

  function read() {
    if (volatile && fallback) return fallback;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const data = JSON.parse(raw);
        if (Array.isArray(data.websiteFeedback) && data.checkoutVersion >= checkoutVersion) return data;
        data.websiteFeedback ??= [];
        const checkoutIds = new Set(['SP-1049', ...checkoutExamples.map(example => example.id)]);
        const existingIds = new Set(data.records.map(row => row.id));
        const additions = seed(Date.now()).records.filter(row =>
          checkoutIds.has(row.id) && !existingIds.has(row.id));
        data.records.push(...additions);
        data.checkoutExamplesAdded = true;
        data.checkoutVersion = checkoutVersion;
        save(data);
        return data;
      }
    } catch { volatile = true; }
    const data = seed(Date.now());
    save(data);
    return data;
  }

  function save(data) {
    fallback = data;
    if (volatile) return;
    try { localStorage.setItem(key, JSON.stringify(data)); }
    catch { volatile = true; }
  }

  function change(edit) {
    const update = () => {
      const data = read();
      const result = edit(data);
      save(data);
      return result;
    };
    if (window.isSecureContext && navigator.locks) return navigator.locks.request(key, update);
    const pending = writeQueue.then(update);
    writeQueue = pending.catch(() => {});
    return pending;
  }

  function log(subject, label, actor, time = Date.now()) {
    subject.history.unshift({ label, actor, time });
  }

  function get(data, id) {
    const row = data.records.find(record => record.id === id);
    if (!row) throw Error('This challan could not be found.');
    return row;
  }

  function patch(id, edit, revision) {
    return change(data => {
      const record = get(data, id);
      if (revision != null && record.revision !== Number(revision)) {
        throw Error('This case changed in another workspace. Open the latest case before saving.');
      }
      edit(record, data);
      record.revision += 1;
      return record;
    });
  }

  const normalize = value => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const closed = row => ['Upheld', 'Dismissed'].includes(row.status);
  const lookup = (id, plate) => read().records.find(row => row.publicNotice !== false &&
    normalize(row.id) === normalize(id) && normalize(row.plate) === normalize(plate));
  const track = (id, plate) => read().records.find(row => normalize(row.dispute?.receipt) === normalize(id) && normalize(row.plate) === normalize(plate) && row.dispute);
  const location = (data, id) => data.locations.find(item => item.id === id);
  const activeFault = (data, id) => data.faults.find(item => item.camera === id && item.stage !== 'Resolved');
  const duplicateCases = (data, row) => data.records.filter(other => other.id !== row.id && row.group && other.group === row.group);
  const attention = (row, now = Date.now()) => closed(row) ? '' : row.due <= now ? 'Overdue' : row.due - now <= 3 * hour ? 'Due soon' : '';
  const priority = (row, data) => closed(row) ? 9 : attention(row) === 'Overdue' ? 0
    : data.unavailable.includes(row.owner) || row.escalated ? 1 : row.dispute ? 2
    : row.confidence === null || row.confidence < 70 ? 3 : attention(row) ? 4 : 5;
  const missedTime = (row, data) => data.faults.find(fault => fault.camera === row.camera &&
    row.incident >= fault.start && row.incident <= (fault.restoredAt || Infinity));
  const hasLiveRequest = (row, now = Date.now()) => row.request && !row.request.responded && row.request.deadline > now;
  const canView = (row, account) => Boolean(row && row.publicNotice !== false && account?.role === 'driver' &&
    (account.plate ? normalize(account.plate) === normalize(row.plate) : account.id === row.mobile));
  const driverRecords = (data, account) => data.records.filter(row => canView(row, account));
  const payment = row => row.paidAt ? 'Paid' : row.status === 'Dismissed' ? 'Waived' : 'Unpaid';
  const amount = row => row.amount ?? 500;

  function paymentBlock(row, data) {
    if (row.publicNotice === false) return 'This capture has yet to be issued as a challan.';
    if (row.paidAt) return 'This challan is already paid.';
    if (row.status === 'Dismissed') return 'This challan was dismissed. No payment is due.';
    const fault = data.faults.find(item => item.id === row.faultId) || missedTime(row, data);
    if (row.status === 'Held' || (fault && row.clearedFault !== fault.id)) {
      return 'Payment is unavailable while this challan is on hold.';
    }
    if (row.escalated || (row.dispute && !closed(row))) {
      return 'Payment is unavailable while a dispute or second review is open.';
    }
    if (row.status !== 'Upheld' || row.decision?.action !== 'Upheld') return 'Payment opens after an officer upholds the challan.';
    return '';
  }

  function payChallan(id, account, method, outcome) {
    return change(data => {
      const row = get(data, id);
      if (!canView(row, account)) throw Error('Open a challan linked to your account.');
      if (row.paymentReceipt) return row.paymentReceipt;
      const blocked = paymentBlock(row, data);
      if (blocked) throw Error(blocked);
      if (!Object.hasOwn(paymentMethods, method)) throw Error('Choose Card or UPI.');
      if (outcome === 'failure') throw Error('The simulated payment was declined. Nothing was charged. Choose a result and try again.');
      if (outcome !== 'success') throw Error('Choose a simulated payment result.');
      const time = Date.now();
      row.paymentReceipt = { reference: row.id + '-P1', challan: row.id, method, amount: amount(row), time };
      row.paidAt = time;
      row.revision += 1;
      log(row, 'Simulated payment recorded · ' + row.paymentReceipt.reference, 'Payment desk', time);
      return row.paymentReceipt;
    });
  }

  function proofSubmit(id, input, files, mode, requestTime) {
    return patch(id, row => {
      const now = Date.now();
      if (mode === 'initial' && row.dispute) return;
      if (mode === 'response' && row.request?.time !== Number(requestTime)) throw Error('The evidence request changed. Reopen the latest case.');
      if (mode === 'response' && row.request?.responded) return;
      if (row.status === 'Dismissed' || (mode === 'response' && (closed(row) || !row.request))) {
        throw Error('This case is no longer accepting this submission.');
      }
      if (input.note.trim().length > 1800 || (!input.note.trim() && !files.length)) {
        throw Error('Write what happened or add supporting evidence.');
      }
      if (mode === 'initial' && (!reasons.includes(input.reason) || !['owner','representative'].includes(input.authority))) {
        throw Error('Choose a dispute reason and confirm who is submitting.');
      }
      const deadline = mode === 'response' ? row.request.deadline : row.appealUntil;
      const late = now >= deadline;
      if (late && input.late.trim().length < 6) throw Error('The deadline passed. Add why you are asking for late review.');
      if (mode === 'response') {
        row.dispute.files = [...row.dispute.files, ...files];
        row.request = { ...row.request, responded: now, response: input.note.trim(), responseFiles: files.map(file => file.id) };
        log(row, 'Requested evidence received', 'Driver', now);
        row.history[0].reason = input.note.trim() || files.length + ' attachment(s) received.';
      } else {
        row.dispute = { reason: input.reason, note: input.note.trim(), authority: input.authority,
          reference: input.reference?.trim(), files, time: now, receipt: row.id + '-R1' };
        if (row.decision) row.previousDecision = row.decision;
        row.decision = null;
        row.identity = input.authority === 'representative' ? 'Pending authorization check' : '';
        log(row, 'Dispute received', 'Driver', now);
      }
      if (late) row.late = { reason: input.late.trim(), review: 'Pending', time: now };
      row.status = late ? 'Late review requested' : 'Disputed';
    });
  }

  function staffAction(id, rev, action, fields, actor) {
    const who = staff[actor];
    if (!who) throw Error('Sign in to a staff workspace.');
    const supervisor = actor === 'SUP-01';
    return patch(id, (row, data) => {
      const now = Date.now();
      const reason = String(fields.reason || '').trim();
      const requireReason = () => { if (reason.length < 8) throw Error('Enter a reason of at least 8 characters.'); };
      if (action === 'assign') {
        if (!supervisor || closed(row) || !officers.includes(fields.owner) || data.unavailable.includes(fields.owner)) {
          throw Error('Select an available officer for this open case.');
        }
        if (fields.owner === row.owner) throw Error('Select a different reviewer for reassignment.');
        requireReason();
        const previous = staff[row.owner];
        row.owner = fields.owner;
        log(row, 'Reassigned from ' + previous + ' to ' + staff[fields.owner], who, now);
        row.history[0].reason = reason;
        return;
      }
      if (action === 'reopen') {
        if (!supervisor || !closed(row)) throw Error('Only a supervisor can reopen a decided case.');
        requireReason();
        row.previousDecision = row.decision;
        row.decision = null;
        row.status = row.dispute ? 'Disputed' : 'Awaiting review';
        row.escalated = null;
        log(row, 'Reopened from ' + row.previousDecision.action + ' · ' + reason, who);
        return;
      }
      if (closed(row)) throw Error('This case already has a decision.');
      if (!supervisor && actor !== row.owner) throw Error('This case is assigned to ' + staff[row.owner] + '. Ask a supervisor to reassign it.');
      if (!supervisor && data.unavailable.includes(actor)) throw Error('This reviewer is marked unavailable. Ask a supervisor to reassign the case.');
      if (action === 'clear-fault') {
        if (!supervisor) throw Error('The supervisor verifies historical fault holds.');
        const fault = data.faults.find(item => item.id === row.faultId) || missedTime(row, data);
        if (!fault || fault.stage !== 'Resolved') throw Error('Resolve and test the maintenance ticket first.');
        requireReason();
        row.clearedFault = fault.id;
        log(row, 'Fault-window evidence verified · ' + reason, who);
        return;
      }
      if (action === 'identity') {
        requireReason();
        row.identity = fields.outcome === 'deny' ? 'Authorization unconfirmed' : 'Authorization verified';
        log(row, row.identity + ' · ' + reason, who);
        return;
      }
      if (action === 'late') {
        if (!row.late || row.late.review !== 'Pending') throw Error('There is no late request pending.');
        requireReason();
        row.late.review = fields.outcome === 'deny' ? 'Declined' : 'Accepted';
        row.late.decision = reason;
        row.status = row.late.review === 'Accepted' ? 'Disputed' : 'Held';
        log(row, 'Late review ' + row.late.review.toLowerCase() + ' · ' + reason, who);
        return;
      }
      if (action === 'request') {
        if (!row.dispute) throw Error('An evidence request needs a driver dispute.');
        if (hasLiveRequest(row)) throw Error('An evidence request is already open.');
        requireReason();
        const deadline = indiaTime(fields.deadline);
        if (!Number.isFinite(deadline) || deadline <= now) throw Error('Choose a future submission deadline.');
        row.request = { detail: reason, deadline, time: now };
        row.status = 'Evidence requested';
        row.due = Math.max(row.due, deadline + hour);
        log(row, 'Additional evidence requested', who, now);
        row.history[0].reason = reason;
        row.history[0].deadline = deadline;
        return;
      }
      if (!['hold','approve','dismiss'].includes(action)) throw Error('Select a valid review action.');
      requireReason();
      if (action === 'hold') {
        const follow = indiaTime(fields.deadline);
        if (!Number.isFinite(follow) || follow <= now) throw Error('Choose a future follow-up time.');
        row.hold = { reason, follow };
        row.status = 'Held';
        log(row, 'Held for follow-up · ' + reason, who);
        return;
      }
      if (!fields.checked) throw Error('Confirm you reviewed this case and its available evidence.');
      if (hasLiveRequest(row)) throw Error('Give the driver until the evidence request deadline or until they reply.');
      if (row.late?.review === 'Pending') throw Error('Review the late-submission request before making a decision.');
      if (action === 'approve') {
        const fault = data.faults.find(item => item.id === row.faultId) || missedTime(row, data);
        if (activeFault(data, row.camera) || (fault && row.clearedFault !== fault.id)) {
          throw Error('Issuance is blocked until the fault is resolved and this capture is verified.');
        }
        if (!row.photo) throw Error('Camera evidence is unavailable. Hold or dismiss the case.');
        if (['Pending authorization check', 'Authorization unconfirmed'].includes(row.identity)) {
          throw Error('Confirm the appeal submitter’s authorization before approval.');
        }
        if (row.flags.length && (!fields.target || !fields.context)) {
          throw Error('Verify the target vehicle, plate and flagged circumstances before approval.');
        }
        if (row.flags.includes('multi') && !String(fields.vehicle || '').trim()) {
          throw Error('Identify the vehicle within the frame before approval.');
        }
      }
      row.status = action === 'approve' ? 'Upheld' : 'Dismissed';
      if (action === 'approve' && row.publicNotice === false) {
        row.publicNotice = true;
        row.notified = now;
      }
      row.decision = { action: row.status, reason, actor: who, time: now };
      row.escalated = null;
      if (fields.vehicle?.trim()) row.targetVehicle = fields.vehicle.trim();
      log(row, 'Challan ' + row.status.toLowerCase() + ' · ' + reason, who);
    }, rev);
  }

  function escalate(id, reason) {
    if (reason.trim().length < 8) return Promise.reject(Error('Explain why you need a second review.'));
    return patch(id, row => {
      if (!closed(row) || !row.dispute) throw Error('Second review is available after a decided dispute.');
      if (row.escalated) return;
      row.escalated = { reason: reason.trim(), time: Date.now() };
      log(row, 'Supervisor review requested', 'Driver');
    });
  }

  function notify(id) {
    return patch(id, row => {
      if (row.noticeIssue) return;
      row.noticeIssue = 'Driver reported a missed notice';
      log(row, 'Driver reported a missed notice', 'Driver');
    });
  }

  function feedback(id, answer) {
    return patch(id, row => {
      if (!closed(row) || !row.dispute) throw Error('Feedback opens after a dispute decision.');
      if (!row.feedback) row.feedback = answer;
    });
  }

  const faultSteps = ['Reported', 'Assigned', 'On site', 'Tested', 'Resolved'];

  function reportFault(fields, actor) {
    if (!staff[actor]) return Promise.reject(Error('Sign in to report a fault.'));
    return change(data => {
      if (!location(data, fields.camera)) throw Error('Choose a camera location.');
      const existing = activeFault(data, fields.camera);
      if (existing) return existing;
      const start = indiaTime(fields.start);
      if (!Number.isFinite(start) || start > Date.now() || fields.detail.trim().length < 8) {
        throw Error('Enter the time the fault began and a description.');
      }
      const fault = { id: 'MT-' + String(data.faults.length + 1).padStart(3,'0'), camera: fields.camera,
        type: fields.type, detail: fields.detail.trim(), start, stage: 'Reported', history: [] };
      log(fault, 'Fault reported; challan issuance paused', staff[actor]);
      data.faults.push(fault);
      for (const row of data.records) {
        if (row.camera !== fault.camera || row.incident < start || closed(row)) continue;
        row.faultId = fault.id;
        row.status = 'Held';
        row.revision += 1;
        log(row, 'Held under maintenance ticket ' + fault.id, staff[actor]);
      }
      return fault;
    });
  }

  function progressFault(id, expected, detail, actor) {
    if (actor !== 'SUP-01') return Promise.reject(Error('Only a supervisor can update repair progress.'));
    return change(data => {
      const fault = data.faults.find(item => item.id === id);
      if (!fault || fault.stage !== expected || fault.stage === 'Resolved') throw Error('Reload the latest maintenance ticket.');
      if (detail.trim().length < 6) throw Error('Enter the technician or a short progress note.');
      fault.stage = faultSteps[faultSteps.indexOf(expected) + 1];
      if (fault.stage === 'Assigned') fault.technician = detail.trim();
      if (fault.stage === 'Resolved') fault.restoredAt = Date.now();
      log(fault, fault.stage + ' · ' + detail.trim(), staff[actor]);
      return fault;
    });
  }

  function registerCapture(fields, actor) {
    if (!staff[actor]) return Promise.reject(Error('Sign in to a staff workspace.'));
    return change(data => {
      const camera = location(data, fields.camera);
      if (!camera) throw Error('Choose a camera location.');
      if (activeFault(data, camera.id)) throw Error('Challan issuance paused at this location. Resolve the maintenance ticket first.');
      const plate = fields.plate.trim().toUpperCase();
      if (normalize(plate).length < 5) throw Error('Enter a fictional vehicle number.');
      const now = Date.now();
      const id = 'SP-' + (Math.max(...data.records.map(row => Number(row.id.slice(3)))) + 1);
      const photo = fields.withPhoto ? camera.photo : '';
      const row = { id, plate, readPlate: plate, camera: camera.id, confidence: null, flags: photo ? [] : ['missing'], photo,
        incident: now, due: now + day, appealUntil: now + 7 * day, status: 'Awaiting review',
        owner: officers.find(id => !data.unavailable.includes(id)) || officers[0], revision: 1, history: [],
        notified: null, publicNotice: false };
      log(row, 'Capture queued for verification', staff[actor], now);
      data.records.push(row);
      return row;
    });
  }

  function availability(id, actor) {
    if (actor !== 'SUP-01' || !officers.includes(id)) return Promise.reject(Error('Only a supervisor can update officer availability.'));
    return change(data => {
      const unavailable = data.unavailable.includes(id);
      data.unavailable = unavailable ? data.unavailable.filter(item => item !== id) : [...data.unavailable, id];
    });
  }

  function indiaTime(value) {
    if (!value) return NaN;
    return Date.parse(value + '+05:30');
  }

  const sessionKey = 'signalproof.session.v3';
  const session = () => {
    try { return JSON.parse(sessionStorage.getItem(sessionKey)); }
    catch { return null; }
  };

  function signIn(role, id, code) {
    const value = String(id).trim().toUpperCase();
    if (role === 'driver' ? (!read().records.some(row => row.mobile === value) || code !== '104206')
      : staff[value] == null || !((role === 'officer' && officers.includes(value) && code === '3142') ||
      (role === 'supervisor' && value === 'SUP-01' && code === '7061'))) return false;
    sessionStorage.setItem(sessionKey, JSON.stringify({ role, id: value, name: staff[value] || 'Driver' }));
    return true;
  }

  function signInWithChallan(id, plate) {
    const row = lookup(id, plate);
    if (!row) return false;
    sessionStorage.setItem(sessionKey, JSON.stringify({
      role: 'driver', id: row.mobile || normalize(row.plate), name: 'Driver', plate: row.plate
    }));
    return true;
  }

  function saveWebsiteFeedback(account, sentiment, topic, comment) {
    const text = String(comment || '').trim();
    if (!account || !['Positive','Negative'].includes(sentiment) ||
      !['General','Challan lookup','Dispute tracking','Staff workspace','Accessibility'].includes(topic) ||
      text.length < 5 || text.length > 800) return Promise.reject(Error('Choose a rating and topic, then write 5 to 800 characters.'));
    return change(data => {
      data.websiteFeedback.unshift({ account: account.id, role: account.role, sentiment, topic, text, time: Date.now() });
    });
  }

  function signOut() { sessionStorage.removeItem(sessionKey); }

  return { key, read, get, lookup, track, closed, location, activeFault, duplicateCases, attention, priority, flags, staff, officers,
    reasons, proofSubmit, staffAction, escalate, notify, feedback, reportFault, progressFault, registerCapture, availability,
    minute, hour, day, hasLiveRequest, missedTime, indiaTime, session, signIn, signOut, signInWithChallan,
    canView, driverRecords, payment, amount, paymentBlock, paymentMethods, payChallan, saveWebsiteFeedback,
    canPersist: () => !volatile };
})();
