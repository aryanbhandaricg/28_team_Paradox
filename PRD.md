# SignalProof Product Requirements Document

## Problem and objective

Traffic cameras can identify the wrong vehicle, capture incomplete evidence, or create unreliable records during a camera or signal fault. Drivers need to understand and contest a challan. Officers need to prioritize cases and explain their decisions. Supervisors need to intervene before cases are missed and stop issuance at faulty locations.

SignalProof is an independent browser-based hackathon project built with plain HTML, CSS and vanilla JavaScript. The [MVP](MVP.md) describes what ships and how to demonstrate it.

## Users and responsibilities

| User | Main responsibilities |
| --- | --- |
| Driver or authorized representative | Find linked challans, inspect proof, submit and track a dispute, reply to evidence requests, request late or second review, and leave feedback. |
| Traffic officer | Filter the queue, compare evidence, request more proof, make a reasoned decision, and report a camera fault. |
| Supervisor | Monitor deadlines and officer availability, reassign cases, reopen decisions with a reason, and verify repair and restoration. |
| Field technician | Inspect and test the faulty camera or signal. The supervisor records assignment, arrival and test results in the prototype. |

## Functional requirements

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| SP-01 | Separate role entry | The unsigned visitor starts at the sign-in chooser. Public and staff routes are separate. Staff choose Officer Login or Supervisor Login. Successful sign-in opens Home. |
| SP-02 | Dashboard and lookup | Home lists linked challans, provides payment and dispute charts, and links to Check Challan and road-safety guidance. Lookup uses vehicle and challan numbers. Registered-mobile sign-in is an optional fictional fallback. |
| SP-03 | Sharing | A share link contains only the challan reference. Access to the record requires the matching sign-in and details. |
| SP-04 | Dispute submission | Show the alleged violation, time, location, full frame, and available plate reading or crop. Collect a dispute reason, owner/representative status, and written context or supporting evidence. Issue one receipt for the initial dispute. |
| SP-05 | Tracking and follow-up | Show progress, next action, review reason when decided, and any evidence deadline. A reviewer can request more evidence. The driver can send one response for that request. |
| SP-06 | Deadline handling | Preserve a draft if submission fails. Use the saved submission time for the receipt. Allow a late-review request with an explanation. An overdue case remains open until reviewed. |
| SP-07 | Priority review queue | Search by challan, vehicle, reviewer or location. Surface overdue cases, staffing and escalation issues, disputes, low-confidence captures and other near-deadline work. Export the visible results as CSV. |
| SP-08 | Evidence comparison and officer assistant | Compare camera and driver media. Screen available software tags, exact file fingerprints, capture or container times, and missing metadata. Flag a recorded time more than 10 minutes from the incident. Show **Indicators found**, **No indicators found**, or **Inconclusive** with reasons. The officer decides and can request the original with a deadline. |
| SP-09 | Decision safeguards | Require evidence acknowledgment and a decision reason. Require additional checks for flagged cases and identification of the target vehicle for multi-vehicle approval. Reject saves from stale review revisions. |
| SP-10 | Supervisor oversight | Show second-review requests, deadlines and unavailable officers. Reassignment requires an available officer. Reopening requires a supervisor and a reason. Case activity records the actor, time and outcome. |
| SP-11 | Camera operations | Create or reuse one active maintenance ticket for the affected camera. Pause new intake and hold affected open cases. Restore intake after testing and supervisor confirmation. Verify historical captures in the fault window before approval. |
| SP-12 | Help and website feedback | Explain lookup, missing proof, missed notices and browser storage. Accept positive or negative feedback with a topic and comment and let the submitter see recent local feedback. |
| SP-13 | Simulated online payment | Eligible upheld challans offer only fictional Card or UPI payment. Show the challan, amount and method before confirmation. A decline leaves it unpaid. A successful attempt updates payment status and issues a printable receipt that repeat attempts reuse. Explain the block for unpaid challans awaiting review, on hold, or under active dispute, and for dismissed or previously paid challans. |
| SP-14 | Driver next actions | Prioritize deadlines and eligible payments, link directly to reply, tracking, decision or receipt, and apply the checkout eligibility rules on Home. |
| SP-15 | Case chronology | Show the capture, notice, dispute receipt, requests and replies, decisions and payment in time order. Include actor and reason in the staff audit for decisions and reassignments. |
| SP-16 | Camera health | Selecting a camera shows its intake status, maintenance progress, affected cases and next repair step. Tested cameras await supervisor verification before resuming intake. |
| SP-17 | Navigation and accessibility | Preserve role sign-in, mobile navigation and reduced motion. |

## Payment and evidence interaction

Checkout offers fixed read-only cardholder, card number, expiry and masked security-code fields. UPI offers a plain-text sample QR and a choice of fictional IDs. Show the method and rupee amount before confirmation and a pending state during processing. Only the receipt reference, challan, method, amount and time enter the payment record.

Officers can select attachments and zoom either image. Each result names its file and explains the available metadata, timing or duplicate-file findings. The officer can request an original with a deadline and records the final decision.

## Workflow rules

| Record | States and rules |
| --- | --- |
| Case | Awaiting review, Disputed, Evidence requested, Late review requested and Held are open states. Upheld and Dismissed are decided states. A deadline changes priority and visibility. A human decision changes the outcome. |
| Evidence request | A reviewer specifies what is needed and sets a future deadline. A driver replies to that request by the deadline or explains why a late response is needed. |
| Payment | Paid, Unpaid and Waived are recorded statuses in rupees. A dismissed, previously unpaid challan is shown as waived. Successful checkout assigns one receipt and a recorded time. A previously recorded payment stays in the case history. |
| Maintenance | Reported → Assigned → On site → Tested → Resolved. A camera resumes intake after a supervisor confirms restoration. Affected historical captures still require review. |

## Edge-case acceptance matrix

| # | Scenario | Acceptance check |
| --- | --- | --- |
| 1 | Wrong plate | Compare the full frame, plate crop and camera reading. Hold a case when the plate cannot be verified. |
| 2 | Two vehicles in frame | Require the reviewer to identify the target vehicle and verify its plate and context before approval. |
| 3 | Emergency vehicle | Surface the exception for human review and require the reviewer to check the circumstances. |
| 4 | Signal malfunction | Pause intake at the affected site and hold pending cases from the fault window. |
| 5 | Partial plate | Display the uncertain reading and prioritize the case for manual verification. |
| 6 | Vehicle stolen before incident | Let the driver choose the theft reason and add a report reference or context for the officer to review. |
| 7 | Camera and signal clocks differ | Show both times. A timing fault can pause intake and link cases to a maintenance ticket. |
| 8 | Driver is offline | Keep the draft on the device. Offer ordinary submission before the deadline and late review with a reason after it. |
| 9 | Blurry driver evidence | Let the officer request a clearer original and set a response deadline. |
| 10 | Repeated proof | Use SHA-256 to detect identical attachments even when renamed. Return the existing receipt on an initial submission retry. |
| 11 | Edited or old proof | Surface timestamp discrepancies and show the two sources side by side. The officer interprets missing or suspect metadata and decides the case. |
| 12 | Notification sent to an old number | Show the masked number when available, record the missed notice, and allow a late-review request. |
| 13 | Someone else appeals | Record if the submitter is an owner or representative. Unconfirmed representative authorization blocks approval pending review. |
| 14 | Last-minute submission | Use the saved submission time for the receipt. Preserve failed drafts and offer late review if the deadline passes. |
| 15 | Officer approves without checking | Require acknowledgment, a decision reason and any case-specific checks. |
| 16 | Queue overload | Prioritize overdue, disputed and low-confidence cases and let officers filter the queue. |
| 17 | Officer unavailable | Show unavailability and allow a supervisor to reassign the open case. |
| 18 | Driver disagrees | Show the reasoned outcome and offer a supervisor review request. |
| 19 | Officer opens the wrong or an outdated case | Keep challan and vehicle identity visible. Associate evidence with its case and request and reject saves from stale review revisions. |
| 20 | Decision changes without a reason | Require a supervisor and a reason to reopen. Retain prior outcomes and record the actor, time and reason. |

## Data and accessibility

- Support mobile and desktop layouts, keyboard navigation, visible focus, labeled forms, and reduced-motion preferences.
- Keep records, drafts and feedback in browser storage, evidence files in IndexedDB, and sign-in sessions scoped to a tab.
- Accept up to three files per submission and 20 MB per file. Supported types are JPEG, PNG, WebP, MP4, MOV and WebM. Read embedded time metadata where the format provides it. Display case times in IST.
- Use fictional records and describe the simulated verification, payments and repairs in the interface.

## Acceptance goals and deployment dependencies

For judging, verify successful sign-in, a dated dispute receipt, a reasoned decision, an overdue case that stays open, and blocked camera intake during a fault. Future measures include time to first review, age of outstanding cases, wrongful challan reversals, and how often drivers understand their next step.

Live use requires verified identity, server-enforced permissions, durable shared records, authenticated camera and signal feeds, reliable notifications, and authoritative receipt times. Real payments and technician dispatch require their own integrations.
