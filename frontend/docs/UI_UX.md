# CivicOps: UI/UX Specification & Design System Guide
**Public Waste Collection Monitoring System (BBMP Municipal Civic Platform)**

---

## 1. Product Design & Civic-Tech Philosophy

The **Public Waste Collection Monitoring System** operates at the intersection of municipal governance, field sanitation logistics, and citizen participation. The platform bridges three distinct user environments:
1. **Citizens on the Street:** Reporting waste in transit on handheld mobile devices under harsh daylight.
2. **Sanitation Drivers on the Road:** Operating compactors and tippers requiring high-contrast, large touch targets with single-tap actions.
3. **Supervisors & Municipal Auditors at the Desk:** Reviewing photographic audit chains, allocating ward boundaries, and examining SLA trends.

### Core Design Principles
* **Radical Photographic Accountability:** Every transition from incident to clearance is corroborated by geotagged evidence. Verification screens always present side-by-side *Before* vs. *After* comparisons.
* **Zero Ambiguity & Never Color Alone:** Statuses are never communicated by color alone. Every state badge combines a distinct tinted background, darker high-contrast text, an icon, and an explicit text label conforming to **WCAG 2.1 AA**.
* **Frictionless Mobile-First Field Ergonomics:** Critical operational buttons (navigation, starting a stop, snapping proof) adhere to a **minimum 48×48px interactive touch target**.
* **Trustworthy Civic Palette:** An eco-inspired primary emerald palette coupled with slate neutrals, conveying official municipal authority without bureaucratic friction.

---

## 2. Design Tokens & Styling Architecture

The design system is constructed with Tailwind CSS and CSS Custom Properties supporting native **Light** and **Dark** modes.

### 2.1 Color Tokens & Palettes

```css
:root {
  /* Primary Civic Emerald */
  --primary: 158 64% 32%;          /* #1D7A52 - BBMP Forest Green */
  --primary-foreground: 0 0% 100%;
  --primary-light: 152 57% 53%;    /* #40C07E - Fresh Mint Accent */
  
  /* Background & Surfaces */
  --background: 210 20% 98%;       /* #F8FAFC - Clean Civic Slate */
  --foreground: 222 47% 11%;       /* #0F172A - Deep Charcoal Text */
  --card: 0 0% 100%;               /* #FFFFFF - Pure Card Surface */
  --card-foreground: 222 47% 11%;
  --secondary: 210 20% 94%;        /* #F1F5F9 - Soft Neutral Gray */
  --secondary-foreground: 222 47% 11%;
  --border: 214 32% 91%;          /* #E2E8F0 - Subtle Divider */
  --input: 214 32% 91%;
  --ring: 158 64% 32%;
  --radius: 0.75rem;               /* 12px Rounded Corners */
}

.dark {
  --background: 224 71% 4%;        /* #020617 - Night Deep Slate */
  --foreground: 210 40% 98%;       /* #F8FAFC */
  --card: 222 47% 11%;            /* #0F172A */
  --card-foreground: 210 40% 98%;
  --secondary: 217 33% 17%;        /* #1E293B */
  --secondary-foreground: 210 40% 98%;
  --border: 217 33% 20%;          /* #334155 */
  --input: 217 33% 20%;
  --ring: 152 57% 45%;
}
```

### 2.2 Canonical Lifecycle Status Tokens (WCAG 2.1 AA Compliant)

All status indicators pair an icon with a tinted background and high-contrast text:

| Status | Meaning | Icon | Light Mode Token | Dark Mode Token | Contrast Ratio |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`submitted`** | Citizen ticket logged | `Clock` | `bg-amber-100 text-amber-900 border-amber-300` | `bg-amber-950/70 text-amber-200 border-amber-700/80` | **6.8:1** (Pass AA/AAA) |
| **`verified`** | Supervisor approved triage | `ShieldCheck` | `bg-sky-100 text-sky-900 border-sky-300` | `bg-sky-950/70 text-sky-200 border-sky-700/80` | **7.1:1** (Pass AA/AAA) |
| **`assigned`** | Dispatched to driver | `UserCheck` | `bg-indigo-100 text-indigo-900 border-indigo-300` | `bg-indigo-950/70 text-indigo-200 border-indigo-700/80` | **7.4:1** (Pass AA/AAA) |
| **`in_progress`**| Truck en route / cleaning | `Truck` | `bg-blue-100 text-blue-900 border-blue-300` | `bg-blue-950/70 text-blue-200 border-blue-700/80` | **7.2:1** (Pass AA/AAA) |
| **`completed`** | Stop proof submitted | `Clock` | `bg-purple-100 text-purple-900 border-purple-300` | `bg-purple-950/70 text-purple-200 border-purple-700/80` | **7.0:1** (Pass AA/AAA) |
| **`resolved`**  | Supervisor signed off | `CheckCircle2`| `bg-emerald-100 text-emerald-900 border-emerald-300` | `bg-emerald-950/70 text-emerald-200 border-emerald-700/80`| **7.3:1** (Pass AA/AAA) |
| **`rejected`**  | Non-conforming / Retry | `XCircle` | `bg-rose-100 text-rose-900 border-rose-300` | `bg-rose-950/70 text-rose-200 border-rose-700/80` | **7.5:1** (Pass AA/AAA) |

### 2.3 Typography Scale

* **Headings (Display, H1, H2):** `Inter` or system sans, `font-bold` (700) to `font-extrabold` (800), tight letter-spacing (`tracking-tight`).
* **Body Copy:** `Inter`, `font-normal` (400) to `font-medium` (500), line-height 1.6 for comfortable civic readability.
* **Metrics, Coordinates & Ticket IDs:** Monospace font (`JetBrains Mono`, `font-mono`) with `tabular-nums` ensuring numerical counters and lat/lng coordinates do not jitter during updates.

---

## 3. Responsive Layout & Navigation Architecture

The platform dynamically partitions layouts based on authentication state and active role:

```
                  ┌─────────────────────────────────────┐
                  │          AppShell Wrapper           │
                  └──────────────────┬──────────────────┘
                                     │
             ┌───────────────────────┴───────────────────────┐
             ▼                                               ▼
   [Public / Auth Routes]                         [Protected Role Routes]
   - PublicNavbar                                 - Authenticated Navbar
     (Logo, How It Works, Wards,                    (Logo, Breadcrumb, Alerts Bell,
      Categories, Sign In, Sign Up)                  Theme, User Menu Dropdown)
   - Centered Page Container                      - Desktop Sidebar (lg:block, 64px width)
   - No Sidebars / Bottom Nav                     - Mobile Bottom Nav (lg:hidden, 56px height)
```

### 3.1 Public Navigation (`PublicNavbar.tsx`)
* **Logo:** Leaflet waste glyph + CleanCity CivicOps brand.
* **Public Links:** `Home` (`/`), `How It Works` (`/how-it-works`), `Wards Directory` (`/wards`), `Waste Categories` (`/categories`).
* **Session Bridge:** If logged out, renders `Sign In` and `Sign Up` buttons. If logged in, renders a prominent **"Go to Dashboard"** CTA linking to `/${role}`.

### 3.2 Authenticated Header (`Navbar.tsx`)
* **Contextual Page Breadcrumb:** Automatically computes the active section name (e.g., *Citizen Dashboard*, *Proof Verification Queue*, *Workforce Directory*).
* **Municipal Alerts Bell:** Bell button with an active notification badge indicator.
* **Theme Toggle:** Instant dark/light mode toggle with smooth CSS transitions.
* **User Account Menu:** Displays user full name, role badge, quick link to **"My Resident Profile"** (citizens), and **"Sign Out"** with session destruction.

### 3.3 Desktop Sidebar (`DesktopSidebar.tsx`)
* Sticky desktop drawer (`lg:w-64`) populated strictly with routes permitted for the authenticated user's role.
* Displays the user's active ward governance scope (e.g. *📍 Ward 151 - Koramangala*).

### 3.4 Mobile Bottom Navigation (`MobileBottomNav.tsx`)
* Fixed bottom navigation (`h-14`) for mobile viewports (`< 1024px`).
* Large, easily thumb-tappable buttons (`min-h-[48px]`) with iconography and micro-labels.

---

## 4. Role-Specific UX Paradigms & Screens

### 4.1 Citizen Experience (Resident Portal)

#### Screen 1: Citizen Dashboard (`/citizen`)
* **Welcome Banner:** Friendly greeting, summary of the resident's civic impact, and a prominent primary action: **"Report Waste Issue"**.
* **KPI Counter Cards:** Personal statistics showing *My Total Reports*, *In Progress*, and *Cleaned & Resolved*.
* **Recent Submissions Feed:** Live cards featuring thumbnail evidence, report numbers, status badges, and 1-click navigation to the status stepper.

#### Screen 2: Multi-Step Report Wizard (`/citizen/report`)
A mobile-first 5-step wizard built to minimize on-street input friction:
* **Step 1 (Category Selection):** 6 visual cards with category color-coding (Organic, Dry Recyclable, Hazardous/E-Waste, Sanitary, C&D Debris, General).
* **Step 2 (Ward & Geotagged Location):**
  * Auto-selects the resident's home ward.
  * Interactive OpenStreetMap / Leaflet container with a draggable pin.
  * **"Use My GPS"** button utilizing the HTML5 Geolocation API.
  * Plain-text landmark / street description input.
* **Step 3 (Photographic Evidence):**
  * Camera capture or file upload.
  * **Automatic Client-Side Canvas Compression:** Scales images to a maximum 1024px dimension and compresses to WebP/JPEG (~150KB) before submission, eliminating mobile data lag.
  * Offline-capable **"Use Demo Civic Photo"** preset button for testing.
* **Step 4 (Description & Priority):**
  * Description textarea for volume/blockage details.
  * Severity picker: *Low*, *Medium*, *High*, *Urgent*.
* **Step 5 (Review & Submit):**
  * Complete summary card with photo preview, category badge, and coordinates.
* **Step 6 (Confirmation):**
  * Ticket logged card with tracking number (e.g., `REP-20261104-1042`), assigned ward, and direct link to track live clearance.

#### Screen 3: My Reports Directory (`/citizen/reports`)
* Faceted filtering toolbar: Filter by Status (*Submitted, Verified, Assigned, In Progress, Resolved, Rejected*), Ward, and Category.
* Real-time search query matching ticket numbers or landmarks.
* Paginated ticket cards with direct link to details.

#### Screen 4: Ticket Detail & Status Stepper (`/citizen/reports/:id`)
* **Visual Clearance Stepper (`StatusTimeline.tsx`):**
  * Vertical node-stepper showing: `Submitted` ➔ `Verified` ➔ `Assigned` ➔ `In Progress` ➔ `Resolved`.
  * If rejected, replaces the timeline with a high-visibility rose alert detailing the supervisor's exact written justification.
* **Dual Evidence Gallery:** Citizen reported photo vs. Driver cleanup proof photo with waste tonnage.
* **Geotagged Location Map:** Interactive Leaflet map centered on the report coordinates with an **"Open in Google Maps"** external navigation shortcut.

#### Screen 5: Resident Profile & Ward Picker (`/citizen/profile`)
* Allows residents to set or update their home ward boundary, which auto-fills subsequent reports.

---

### 4.2 Driver Experience (On-Field Sanitation Fleet)

The driver portal is **phone-first**, optimized for high-glare outdoor environments and one-handed thumb interaction.

#### Screen 1: Route Dashboard (`/driver`)
* **Vehicle Identity HUD:** Displays driver name, vehicle registration (e.g., `KA-01-EA-1234 (Compactor #04)`), and active ward zone.
* **KPI Stop Counters:** *Assigned Stops*, *In Route*, and *Done Today*.
* **Segmented Status Tabs:** 3 wide touch targets (`h-11`) to switch between *To Do*, *In Route*, and *Completed*.
* **Stop Cards:**
  * High-visibility initial photo thumbnail and clear landmark title.
  * Direct **"Navigate"** button triggering Google Maps GPS navigation.
  * Primary action button (`min-h-[44px]`): **"Start Stop"** or **"Submit Proof"**.
  * **Remediation Alert:** If a supervisor rejected a previous proof, the card features a bold red banner: *SUPERVISOR REJECTED - RETRY REQUIRED* with the supervisor's feedback quote.

#### Screen 2: Assignment Detail & Proof Submission (`/driver/assignments/:id`)
* **Turn-by-Turn Navigation:** Prominent blue button: **"Open in Google Maps Turn-by-Turn"**.
* **Start Collection Stop:** Transitions status from `assigned` to `in_progress`.
* **Submit Collection Evidence Modal:**
  * Proof photograph upload / camera capture.
  * Collected waste weight input in kilograms (`collected_weight_kg`).
  * Driver clearance notes textarea.
  * Submitting moves assignment to `completed` and generates an entry in the supervisor verification queue (while the overarching report remains `in_progress`).

---

### 4.3 Supervisor Experience (Ward-Scoped Governance)

Supervisors have strict boundary isolation, managing only the wards partitioned to their profile (e.g., Ananya Rao manages Wards 150 & 151).

#### Screen 1: Ward Overview (`/supervisor`)
* **Ward Boundary Switcher:** Multi-ward dropdown allowing instant toggling between assigned wards.
* **5-Pillar Status Grid:** KPI cards displaying counts for *New Submitted*, *Verified*, *Active Clearing*, *Resolved*, and *Rejected*.
* **Empty State:** If no wards are partitioned, displays a helpful empty state directing the supervisor to municipal administration.

#### Screen 2: Report Triage & Driver Dispatch (`/supervisor/reports`)
* **Triage Tabs:** *Needs Verification*, *Ready for Driver Dispatch*, and *All Ward Reports*.
* **Verification Actions:**
  * **Verify Incident:** One-click approval confirming the report is valid and within municipal scope.
  * **Reject Incident:** Opens a mandatory modal requiring a written justification (e.g. *Private residential plot: developer holds private C&D permit*).
* **Driver Dispatch Action:**
  * For verified reports, clicking **"Assign Driver Dispatch"** opens a modal with a driver picker (listing active fleet drivers and vehicles), scheduled collection date, and driver instructions.

#### Screen 3: Proof Verification Queue (`/supervisor/verification`)
* **Side-by-Side Photographic Comparison:**
  * **Left (Before):** Citizen original reported waste photo.
  * **Right (After):** Driver proof photo showing cleaned curb and swept pavement.
* **Payload Audit:** Displays collected waste weight in kg and driver notes.
* **Sign-off Actions:**
  * **Sign Off & Resolve:** Approves the collection record, transitioning the ticket to its terminal `resolved` state.
  * **Reject Proof (Require Retry):** Opens a modal requiring a mandatory rejection explanation. Reopens the assignment back to `in_progress` on the driver's phone for immediate remediation.

---

### 4.4 Admin Experience (Municipal Governance HQ)

#### Screen 1: Governance Overview & Visual Analytics (`/admin`)
* **KPI Cards:** *Total Incidents*, *Cleaned & Resolved (92% SLA)*, *In Progress*, and *Active Workforce*.
* **Recharts Data Visualizations (Derived Client-Side):**
  * **Incident Distribution by Status:** Donut chart illustrating proportions across all 6 canonical states.
  * **Incident Volume by Ward:** Vertical bar chart highlighting waste density across Bengaluru wards.
  * **7-Day Resolution Velocity:** Stacked area chart comparing daily incoming reports against verified resolutions.

#### Screen 2: Workforce Roster (`/admin/workers`)
* **Read-Only Directory:** Fully compliant with backend `GET /admin/workers`.
* Instant search by staff name, email, or vehicle registration.
* Filter by Role (*All, Drivers, Supervisors*) and Account Status (*Active, Inactive*).
* Displays completed stops count and contact numbers.

#### Screen 3: Supervisor-Ward Allocation Matrix (`/admin/wards`)
* Interactive list of supervisors with allocated ward badges.
* **Allocate Ward Modal:** Adds an administrative ward boundary with a mandatory justification reason.
* **Revoke Ward Action:** Danger confirmation dialog (`ConfirmDialog.tsx`) ensuring accidental boundary removal is prevented.
* **Append-Only Audit Trail:** Displays chronological assignment history with timestamps and reasons.

#### Screen 4: System Reports Explorer & CSV Export (`/admin/reports`)
* System-wide tabular data explorer with multi-faceted filtering (Status, Ward, Category) and search.
* **CSV Export Button:** Downloads a sanitised, spreadsheet-ready CSV file (`GET /api/v1/reports/export/csv`) with report numbers, coordinates, timestamps, and waste weights.

---

## 5. Microcopy, Empty States & Error Handling

### 5.1 Contextual Empty States (`EmptyState.tsx`)
Every view contains dedicated empty states featuring:
* A themed icon with a soft background tint.
* A clear, encouraging title (e.g., *"Triage Queue Clear"*, *"No Reports Filed Yet"*).
* A helpful explanation and an actionable primary button.

### 5.2 Error & Inactive Handling
* **401 Unauthorized:** Prompts a redirect to `/sign-in` while saving `state: { from: location }` to return the user to their desired screen after sign-in.
* **403 Forbidden (`RouteGuard.tsx`):** Clearly explains that the user's role is not authorized, providing a single-click button: *"Go to My [ROLE] Dashboard"*.
* **Deactivated Account (`InactiveAccountPage.tsx`):** Explains that municipal access has been revoked and provides BBMP zonal helpdesk phone and email contacts.
* **Form Validation:** All forms use Zod/React Hook Form with red input focus rings, inline error helper text, and disabled submit buttons during flight to prevent double submissions.

---

## 6. WCAG 2.1 AA Accessibility Checklist

- [x] **Color Contrast:** All body text meets at least 4.5:1; status badges achieve > 6.8:1 contrast against their tinted backgrounds.
- [x] **Non-Text Contrast:** Form input borders, icons, and focus rings meet 3.0:1 against adjacent backgrounds.
- [x] **Focus Indicators:** Interactive elements display an accessible focus ring (`focus-visible:ring-2 focus-visible:ring-primary`).
- [x] **Screen Reader Support:** All icon-only buttons include descriptive `aria-label` attributes (e.g., `aria-label="Toggle theme"`).
- [x] **Keyboard Navigability:** Modals trap focus and can be dismissed using the `Escape` key; all dropdowns and buttons are tab-accessible.
- [x] **Touch Target Sizes:** Minimum 44px on desktop, minimum 48px on mobile devices.

