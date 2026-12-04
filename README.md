# SignalProof

SignalProof is an independent traffic review portal for a hackathon. It connects challan lookup, camera evidence, driver disputes, officer decisions, and supervisor escalation.

![Animated walkthrough of sign-in, the dashboard, challan lookup, dispute tracking, and officer review](docs/signalproof-walkthrough.gif)

[MVP and judging walkthrough](MVP.md) · [Product requirements and edge cases](PRD.md)

## Quick start

1. Open `dist/HTML/index.html` from the repository, or extract the ZIP and open `HTML/index.html` in Chrome or Edge. Keep the `HTML`, `css`, `js`, and `assets` folders together.
2. Choose **Public Login → Fill these details → Sign in**. Home shows linked challans, payment status, and dispute progress.
3. Use the fictional accounts below to walk through the staff workspaces.

The [private hosted portal](https://signalproof-review.soleoak4.chatgpt.site) serves an earlier version. The latest website is in the source and ZIP.

## Fictional records

| Try | Details |
| --- | --- |
| Public login | **SP-1042**, vehicle **SP 04 JL 7291**. Select **Fill these details** on the Public Login page. |
| Registered-mobile fallback | Driver sign-in with **9000001042** and code **104206**. |
| Officer sign-in | **OFF-01** / **3142** reviews SP-1042. **OFF-02** and **OFF-03** use the same sample code. |
| Supervisor sign-in | **SUP-01** / **7061**. |
| Evidence timestamp warning | **SP-1058** already has an illustrative attachment whose recorded time differs from the camera capture. |
| Camera pause and escalation | **CAM-02** at Metro Crossing is paused under **MT-001**. **SP-1067** is overdue, remains open, and has no usable capture. |
| Late appeal | **SP-1073**, vehicle **SP 13 ZN 7152**, has a passed submission deadline and an old number on record. |

## Judge walkthrough

1. Open the portal and choose **Public login**. Use the fictional account shown on the sign-in page. This opens the Home dashboard.
2. On Home, select **Paid** or **Unpaid** in the payment chart to filter the challan register. Share a challan as a lookup link. The link includes the reference and leaves vehicle information out of the URL.
3. Open **Check Challan** and use the sample vehicle and challan numbers, or choose a linked result. Open SP-1042, inspect the traffic camera frame, and submit a short dispute.
4. Use **Track Dispute** to reopen the case from its receipt. The tracker shows current status, next actions, and any evidence deadline. On **Help & Feedback**, submit positive or negative feedback and reopen the local submission history.
5. In a second browser tab, open **Staff login** and use **OFF-01** to review SP-1042. Compare captures, then request a clearer original with a deadline. Return to the driver tab to view and answer the request.
6. Sign in as **SUP-01**. Under **Deadline Watch**, show SP-1067 staying open after its deadline. Under **Camera Operations**, try to queue a capture at CAM-02, then walk maintenance ticket MT-001 through assignment, arrival, test, and restoration.

Payments are illustrative recorded statuses. The portal does not collect money. You can use **SP-1049** to show a paid challan and **SP-1049-R1** to show the associated resolved dispute.

## Edge-case coverage

SignalProof addresses 20 edge cases across camera reliability, driver submissions, and officer workflows. See the [edge-case acceptance matrix](PRD.md#edge-case-acceptance-matrix) for the expected behavior in each case.

## Source map

- `HTML/` contains the sign-in gateway, staff entry page, and three role-specific login pages. In the repository, the static hosting entry at `dist/index.html` forwards to the gateway.
- `css/site.css` contains the requested seven-color palette, small-screen layouts, motion settings, and receipt printing.
- `js/cases.js` contains fictional case data, decision rules, timers, and maintenance logic.
- `js/evidence.js` validates media, reads JPEG and MP4/MOV metadata where available, and stores attachments in IndexedDB.
- `js/dashboard.js` renders the login gateway, graph totals, filterable registers, public services, and website feedback.
- `js/views.js` and `js/staff.js` render public and staff screens. `js/app.js` connects the screens to the workflow.
- `assets/` contains all eight supplied photographs and the portal favicon. Case captions and identifiers are illustrative.
- `README.md`, `MVP.md`, and `PRD.md` sit at the top level, alongside the `docs/` folder that contains the walkthrough animation.

## Browser scope

The project uses browser-local records, attachments, sign-in sessions, and in-app alerts. It simulates mobile verification, camera reports, and technician progress. A live deployment would require a shared backend, verified access, camera telemetry, and an authorized notification service. Device clocks and editable metadata cannot prove that footage is authentic.



## Logo

The header and favicon use `assets/signalproof-logo.png` (160 × 160). The transparent 4K PNG is saved at `assets/signalproof-logo-4k.png` (4096 × 4096, upscaled from the ImageGen original).

<details>
<summary>Logo prompt</summary>

Use case: logo-brand. Asset: original SignalProof app mark for an independent traffic challan and review portal. Create a clean, contemporary square logo with an alpha-transparent outer canvas. Center a single midnight slate (#263640) rounded-square tile, framed by a very fine dusty blue (#557789) edge. Inside, design one bold ivory (#EDF1F2) road that curves upward and then sweeps diagonally up into a clear simple verification check. A short muted teal (#65968B) lane-dash echoes the diagonal. One small muted-teal circle at the top may suggest a green traffic signal only if it stays legible. Keep silhouette immediately readable inside a 40px website header, generous dark internal safe margin, edge-sharp figure, flat matte finish with solid color areas, calm civic-service look, one symbol only, visually distinct from government emblems. No letters, text, words, numerals, seals, typography, textures, shadows, drop shadows, scenery, mockups, or multiple variants. True transparency outside the tile, compact transparent exterior margin, centered composition. Highest available detail, square 4K framing for a high-resolution asset.

</details>

