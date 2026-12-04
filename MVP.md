# SignalProof MVP

This document describes the working browser-based prototype and the shortest path to show its value. See the [PRD](PRD.md) for the full requirements and acceptance scenarios.

## Minimum outcome

A driver can locate a traffic challan, inspect camera evidence, file a dispute with written context or supporting media, and return with a receipt to check the outcome. Officers can make a reasoned decision. Supervisors can recover overdue or unassigned cases and pause issuance at a faulty camera.

## What ships

| Area | Working MVP |
| --- | --- |
| Public entry | Public Login with challan and vehicle numbers or a simulated registered-mobile fallback. Home shows payment and dispute charts, a filterable challan register, shareable references and road-safety guidance. |
| Driver dispute | Inspect evidence, save a draft, submit a reason, get a dated receipt and track progress. Respond to a reviewer’s request for further evidence. Leave positive or negative website feedback. |
| Officer desk | Search and filter the priority queue, compare driver and camera evidence, inspect timestamp warnings, and record a reasoned approval, dismissal or hold. |
| Supervisor desk | Track deadlines and second-review requests, mark officer availability, reassign work and reopen decisions with a reason. |
| Camera operations | Raise one active ticket per affected camera, block new intake, hold affected open cases, track repairs and confirm restoration. |

## Four-minute judging walkthrough

| Time | Action | What it proves |
| --- | --- | --- |
| 0:00–0:45 | Choose **Public Login → Fill these details → Sign in**. Select **Paid** or **Unpaid** on Home. | Users reach their dashboard first and can filter the challan register. |
| 0:45–1:45 | Open **SP-1042** for **SP 04 JL 7291**. Compare the camera frame and plate crop. File a wrong-plate dispute and open the receipt. | The driver can spot a problem, explain it and track the submission. |
| 1:45–2:45 | In another tab in the same browser profile, sign in as **OFF-01 / 3142**. Open **SP-1042** and request a clearer original with a deadline. | The officer can compare evidence and give the driver a specific next action. |
| 2:45–4:00 | Sign in as **SUP-01 / 7061**. Show **SP-1067** in Deadline Watch. Try to queue a capture at **CAM-02**, then advance **MT-001** through repair. | An overdue case stays open. Faulty camera intake stays blocked until repair and supervisor confirmation. |

For a shorter walkthrough, show the SP-1042 dispute receipt and the CAM-02 intake block. **SP-1058** has a timestamp warning ready to inspect. **SP-1049-R1** is a resolved dispute.

## MVP acceptance checks

- The site starts at the sign-in chooser and Public Login opens Home.
- Driver, officer and supervisor routes are distinct. A driver can reopen the same receipt after a reload.
- Text alone is enough to file a dispute. The portal detects identical attachments and issues a receipt when a submission is saved.
- An overdue case stays visible. Unchecked and stale review attempts cannot save an approval.
- Camera intake is blocked during a fault. A tested repair and supervisor confirmation restore intake. Past captures in the fault window still require review.
- The downloaded project opens with its bundled site files. The [README animation](docs/signalproof-walkthrough.gif) shows the main flow.

## Implementation boundary

The prototype runs in plain HTML, CSS and vanilla JavaScript with fictional records. Records, drafts and feedback are browser-local. Evidence files use IndexedDB. Sign-in sessions are scoped to the tab, while tabs on the same browser origin can share case changes. Mobile verification, payment status, camera events and technician progress are simulated. A production rollout depends on verified identity, shared records, camera telemetry and reliable notifications.
