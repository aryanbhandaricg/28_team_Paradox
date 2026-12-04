# SignalProof

SignalProof is an independent traffic review portal for a hackathon. It connects challan lookup, camera evidence, driver disputes, officer decisions, and supervisor escalation.

![Animated walkthrough of the dashboard, Card and UPI checkout, payment receipts, and officer evidence screening](docs/signalproof-walkthrough.gif)

[MVP](MVP.md) · [Product requirements and edge cases](PRD.md)

## Quick start

1. Open `dist/HTML/index.html` from the repository, or extract the ZIP and open `HTML/index.html` in Chrome or Edge. Keep the `HTML`, `css`, `js`, and `assets` folders together.
2. Choose **Public Login → Fill these details → Sign in**. Home shows linked challans, payment status, and dispute progress.
3. Use the fictional accounts below to walk through the staff workspaces.

[Open the local portal](HTML/index.html)

## Fictional records

| Try | Details |
| --- | --- |
| Public login | **SP-1042**, vehicle **SP 04 JL 7291**. Select **Fill these details** on the Public Login page. |
| Registered-mobile fallback | Driver sign-in with **9000001042** and code **104206**. |
| Card or UPI checkout | On **Payments**, **Ready to pay** lists approved unpaid challans for **SP 04 JL 7291**. Five additional fictional challans, **SP-1050** through **SP-1054**, are linked to this vehicle even if **SP-1045** and **SP-1047** were already paid. |
| Officer sign-in | **OFF-01** / **3142** reviews SP-1042. **OFF-02** and **OFF-03** use the same sample code. |
| Supervisor sign-in | **SUP-01** / **7061**. |
| Evidence timestamp warning | **SP-1058** already has an illustrative attachment whose recorded time differs from the camera capture. |
| Camera pause and escalation | **CAM-02** at Metro Crossing is paused under **MT-001**. **SP-1067** is overdue, remains open, and has no usable capture. |
| Late appeal | **SP-1073**, vehicle **SP 13 ZN 7152**, has a passed submission deadline and an old number on record. |

## Payment and review

For a decline, open **Simulation controls** before confirming. Choose **Declined payment**, then **Successful payment** to retry. Repeat confirmations reuse the saved receipt. The sample QR encodes plain text. All payment details are fictional.

The driver dashboard prioritizes response deadlines and eligible payments. Each case has a chronological timeline. The staff audit adds the actor and reason behind changes. In Camera Operations, a tested camera shows **Awaiting verification** until the supervisor confirms restoration.

## Edge-case coverage

SignalProof addresses 20 edge cases across camera reliability, driver submissions, and officer workflows. See the [edge-case acceptance matrix](PRD.md#edge-case-acceptance-matrix) for the expected behavior in each case.

## Source map

- `HTML/` contains the sign-in gateway, staff entry page, and three role-specific login pages. In the repository, the static hosting entry at `dist/index.html` forwards to the gateway.
- `css/site.css` contains the requested seven-color palette, small-screen layouts, motion settings, and receipt printing.
- `js/cases.js` contains fictional case data, payment eligibility and receipts, decision rules, timers, and maintenance logic.
- `js/checkout.js` renders the payment register, checkout summary, and printable receipts.
- `js/evidence.js` validates media, checks available photo and video metadata and fingerprints, and stores attachments in IndexedDB.
- `js/dashboard.js` renders the login gateway, graph totals, filterable registers, public services, and website feedback.
- `js/views.js` and `js/staff.js` render public and staff screens. `js/app.js` connects the screens to the workflow.
- `assets/` contains all eight supplied photographs, the SignalProof mark and the offline simulation QR. Case captions and identifiers are illustrative.
- `README.md`, `MVP.md`, and `PRD.md` sit at the top level, alongside the `docs/` folder that contains the walkthrough animation.

## Browser scope

The project uses browser-local records, attachments, sign-in sessions, and in-app alerts. It simulates mobile verification, Card and UPI payments, camera reports, and technician progress. The officer’s evidence assistant runs metadata and fingerprint checks in the browser. Its results provide review leads and cannot establish whether footage was AI-generated. A live deployment would require a shared backend, verified access, payment provider integration, camera telemetry, and an authorized notification service.



## Logo

The header and favicon use `assets/signalproof-logo.png` (160 × 160). The transparent 4K PNG is saved at `assets/signalproof-logo-4k.png` (4096 × 4096, upscaled from the ImageGen original).

<details>
<summary>Logo prompt</summary>

Use case: logo-brand. Asset: original SignalProof app mark for an independent traffic challan and review portal. Create a clean, contemporary square logo with an alpha-transparent outer canvas. Center a single midnight slate (#263640) rounded-square tile, framed by a very fine dusty blue (#557789) edge. Inside, design one bold ivory (#EDF1F2) road that curves upward and then sweeps diagonally up into a clear simple verification check. A short muted teal (#65968B) lane-dash echoes the diagonal. One small muted-teal circle at the top may suggest a green traffic signal only if it stays legible. Keep silhouette immediately readable inside a 40px website header, generous dark internal safe margin, edge-sharp figure, flat matte finish with solid color areas, calm civic-service look, one symbol only, visually distinct from government emblems. No letters, text, words, numerals, seals, typography, textures, shadows, drop shadows, scenery, mockups, or multiple variants. True transparency outside the tile, compact transparent exterior margin, centered composition. Highest available detail, square 4K framing for a high-resolution asset.

</details>

