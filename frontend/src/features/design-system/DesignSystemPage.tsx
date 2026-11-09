import React, { useState } from 'react';
import { 
  Sun, 
  Moon, 
  Clock, 
  ShieldCheck, 
  UserCheck, 
  Truck, 
  CheckSquare, 
  CheckCircle2, 
  AlertCircle, 
  Search,
  Filter,
  Download,
  Plus,
  ArrowRight,
  Eye,
  Trash2,
  Inbox
} from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { Textarea } from '@/shared/ui/Textarea';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/shared/ui/Card';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { EmptyState } from '@/shared/components/EmptyState';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { EvidencePhoto } from '@/shared/components/EvidencePhoto';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/shared/ui/Table';
import { generateWastePhotoSvg, generateProofPhotoSvg } from '@/lib/placeholders';

export const DesignSystemPage: React.FC = () => {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const toggleTheme = () => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.remove('dark');
      localStorage.setItem('pwm_theme', 'light');
      setIsDark(false);
    } else {
      root.classList.add('dark');
      localStorage.setItem('pwm_theme', 'dark');
      setIsDark(true);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-20 transition-colors duration-150">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-none px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                CivicOps Design System
              </span>
              <span className="rounded-[3px] bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground border border-border">
                Direction A: Civic Navy & Warm Limestone
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Living Component Specimen
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              className="gap-2 font-mono text-xs"
              aria-label="Toggle theme preview"
            >
              {isDark ? <Sun className="h-3.5 w-3.5 stroke-[1.75]" /> : <Moon className="h-3.5 w-3.5 stroke-[1.75]" />}
              <span>{isDark ? 'Preview Light Mode' : 'Preview Dark Mode'}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl px-4 pt-8 sm:px-8 space-y-12">
        {/* Navigation Anchors */}
        <div className="flex flex-wrap gap-2 border-b border-border pb-4 text-xs font-medium">
          <a href="#colors" className="text-muted-foreground hover:text-foreground">Colors & Swatches</a>
          <span className="text-border">•</span>
          <a href="#typography" className="text-muted-foreground hover:text-foreground">Typography</a>
          <span className="text-border">•</span>
          <a href="#badges" className="text-muted-foreground hover:text-foreground">Status Badges</a>
          <span className="text-border">•</span>
          <a href="#buttons" className="text-muted-foreground hover:text-foreground">Buttons</a>
          <span className="text-border">•</span>
          <a href="#forms" className="text-muted-foreground hover:text-foreground">Form Controls</a>
          <span className="text-border">•</span>
          <a href="#evidence" className="text-muted-foreground hover:text-foreground">Evidence Photo</a>
          <span className="text-border">•</span>
          <a href="#tables" className="text-muted-foreground hover:text-foreground">Data Tables</a>
          <span className="text-border">•</span>
          <a href="#empty" className="text-muted-foreground hover:text-foreground">Empty States</a>
        </div>

        {/* 1. Color Palette & Contrast Tokens */}
        <section id="colors" className="space-y-4">
          <div className="border-b border-border pb-2">
            <h2 className="text-base font-bold tracking-tight text-foreground uppercase tracking-wide">
              1. Color Tokens & Contrast Ratios
            </h2>
            <p className="text-xs text-muted-foreground">
              Warm limestone surfaces, deep civic navy primary, warm stone neutrals, and a quarantined alert accent.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {/* Primary Navy */}
            <div className="rounded-md border border-border bg-card p-3">
              <div className="h-12 w-full rounded-[4px] bg-[#1B365D] border border-stone-800" />
              <div className="mt-2">
                <p className="text-xs font-semibold text-foreground">Civic Navy (Primary)</p>
                <p className="font-mono text-[11px] text-muted-foreground">#1B365D</p>
                <p className="mt-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">11.2:1 (AAA on Light)</p>
              </div>
            </div>

            {/* Base Canvas */}
            <div className="rounded-md border border-border bg-card p-3">
              <div className="h-12 w-full rounded-[4px] bg-[#FAF8F5] border border-border" />
              <div className="mt-2">
                <p className="text-xs font-semibold text-foreground">Limestone Canvas</p>
                <p className="font-mono text-[11px] text-muted-foreground">#FAF8F5</p>
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">Base background</p>
              </div>
            </div>

            {/* White Card */}
            <div className="rounded-md border border-border bg-card p-3">
              <div className="h-12 w-full rounded-[4px] bg-white border border-border" />
              <div className="mt-2">
                <p className="text-xs font-semibold text-foreground">Card Surface</p>
                <p className="font-mono text-[11px] text-muted-foreground">#FFFFFF</p>
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">Crisp container</p>
              </div>
            </div>

            {/* Muted Stone */}
            <div className="rounded-md border border-border bg-card p-3">
              <div className="h-12 w-full rounded-[4px] bg-[#F2EFE9] border border-border" />
              <div className="mt-2">
                <p className="text-xs font-semibold text-foreground">Muted Stone</p>
                <p className="font-mono text-[11px] text-muted-foreground">#F2EFE9</p>
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">Headers & secondary</p>
              </div>
            </div>

            {/* Hairline Border */}
            <div className="rounded-md border border-border bg-card p-3">
              <div className="h-12 w-full rounded-[4px] bg-[#E5E0D8] border border-border" />
              <div className="mt-2">
                <p className="text-xs font-semibold text-foreground">Warm Hairline</p>
                <p className="font-mono text-[11px] text-muted-foreground">#E5E0D8</p>
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">1px structure</p>
              </div>
            </div>

            {/* Alert Accent */}
            <div className="rounded-md border border-border bg-card p-3">
              <div className="h-12 w-full rounded-[4px] bg-[#B45309] border border-border" />
              <div className="mt-2">
                <p className="text-xs font-semibold text-foreground">Warm Amber (Accent)</p>
                <p className="font-mono text-[11px] text-muted-foreground">#B45309</p>
                <p className="mt-1 font-mono text-[10px] text-amber-700 dark:text-amber-400">Urgent alerts only</p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Typography Specimen */}
        <section id="typography" className="space-y-4">
          <div className="border-b border-border pb-2">
            <h2 className="text-base font-bold tracking-tight text-foreground uppercase tracking-wide">
              2. Typography System & Type Scale
            </h2>
            <p className="text-xs text-muted-foreground">
              Plus Jakarta Sans (Display/Headings), IBM Plex Sans (Body/UI), and JetBrains Mono (Data/Coordinates).
            </p>
          </div>

          <div className="rounded-md border border-border bg-card p-5 space-y-5">
            <div className="border-b border-border/60 pb-3">
              <p className="font-mono text-[10px] text-muted-foreground">DISPLAY (30px / 1.2 / Bold / Plus Jakarta Sans)</p>
              <p className="text-[30px] font-bold leading-tight tracking-tight text-foreground font-display">
                Municipal Cleansing & Incident Monitoring
              </p>
            </div>

            <div className="border-b border-border/60 pb-3">
              <p className="font-mono text-[10px] text-muted-foreground">H1 SCREEN TITLE (22px / 1.27 / Bold / Plus Jakarta Sans)</p>
              <h1 className="text-[22px] font-bold tracking-tight text-foreground">
                Ward 151 (Koramangala) Sanitation Roster
              </h1>
            </div>

            <div className="border-b border-border/60 pb-3">
              <p className="font-mono text-[10px] text-muted-foreground">H2 SECTION TITLE (17px / 1.41 / Semibold / Plus Jakarta Sans)</p>
              <h2 className="text-[17px] font-semibold tracking-tight text-foreground">
                Driver Dispatch & Verification Clearance Queue
              </h2>
            </div>

            <div className="border-b border-border/60 pb-3">
              <p className="font-mono text-[10px] text-muted-foreground">H3 / SUBHEAD (14px / 1.42 / Semibold)</p>
              <h3 className="text-sm font-semibold tracking-tight text-foreground">
                Inspection Summary & Audit Notes
              </h3>
            </div>

            <div className="border-b border-border/60 pb-3">
              <p className="font-mono text-[10px] text-muted-foreground">BODY REGULAR (14px / 1.57 / Regular / IBM Plex Sans)</p>
              <p className="text-sm text-foreground leading-relaxed max-w-2xl">
                Citizens submit geotagged waste reports through the mobile portal. Upon verification by the zonal
                supervisor, sanitation trucks are dispatched to clear the site and upload photographic proof with gross weight.
              </p>
            </div>

            <div className="border-b border-border/60 pb-3">
              <p className="font-mono text-[10px] text-muted-foreground">CAPTION / HELPER (12px / 1.33 / Regular)</p>
              <p className="text-xs text-muted-foreground">
                Logged on 04 Nov 2026 at 09:15 IST • Verified within 45 minutes by Central Operations.
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-muted-foreground">MONOSPACE DATA (12px / Tabular Digits / JetBrains Mono)</p>
              <div className="mt-1 flex flex-wrap gap-4 font-mono text-xs text-foreground">
                <span className="rounded-[3px] bg-secondary px-2 py-1 border border-border">REP-20261104-1042</span>
                <span className="rounded-[3px] bg-secondary px-2 py-1 border border-border">12.9352° N, 77.6245° E</span>
                <span className="rounded-[3px] bg-secondary px-2 py-1 border border-border">KA-01-EA-1234 (Compactor #04)</span>
                <span className="rounded-[3px] bg-secondary px-2 py-1 border border-border">420.5 kg Net Payload</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Status Badges */}
        <section id="badges" className="space-y-4">
          <div className="border-b border-border pb-2">
            <h2 className="text-base font-bold tracking-tight text-foreground uppercase tracking-wide">
              3. Canonical Lifecycle Status Badges (WCAG 2.1 AA)
            </h2>
            <p className="text-xs text-muted-foreground">
              Always pairs an icon, high-contrast dark text in light mode, and a distinct tinted background. 4px radius, no pill shapes.
            </p>
          </div>

          <div className="rounded-md border border-border bg-card p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
                <span className="font-mono text-[10px] text-muted-foreground">1. SUBMITTED (6.9:1 Contrast)</span>
                <StatusBadge status="submitted" size="md" />
                <span className="text-[11px] text-muted-foreground">Citizen logged ticket</span>
              </div>

              <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
                <span className="font-mono text-[10px] text-muted-foreground">2. VERIFIED (7.2:1 Contrast)</span>
                <StatusBadge status="verified" size="md" />
                <span className="text-[11px] text-muted-foreground">Supervisor triage approved</span>
              </div>

              <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
                <span className="font-mono text-[10px] text-muted-foreground">3. ASSIGNED (7.5:1 Contrast)</span>
                <StatusBadge status="assigned" size="md" />
                <span className="text-[11px] text-muted-foreground">Dispatched to driver</span>
              </div>

              <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
                <span className="font-mono text-[10px] text-muted-foreground">4. IN PROGRESS (7.1:1 Contrast)</span>
                <StatusBadge status="in_progress" size="md" />
                <span className="text-[11px] text-muted-foreground">Truck in route / clearing</span>
              </div>

              <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
                <span className="font-mono text-[10px] text-muted-foreground">5. COMPLETED (7.0:1 Contrast)</span>
                <StatusBadge status="completed" size="md" />
                <span className="text-[11px] text-muted-foreground">Proof submitted, awaits sign-off</span>
              </div>

              <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
                <span className="font-mono text-[10px] text-muted-foreground">6. RESOLVED (7.4:1 Contrast)</span>
                <StatusBadge status="resolved" size="md" />
                <span className="text-[11px] text-muted-foreground">Supervisor signed off</span>
              </div>

              <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
                <span className="font-mono text-[10px] text-muted-foreground">7. REJECTED (7.3:1 Contrast)</span>
                <StatusBadge status="rejected" size="md" />
                <span className="text-[11px] text-muted-foreground">Non-conforming / retry required</span>
              </div>

              <div className="flex flex-col gap-1.5 rounded-md border border-border p-3">
                <span className="font-mono text-[10px] text-muted-foreground">SIZE VARIANTS</span>
                <div className="flex items-center gap-2">
                  <StatusBadge status="verified" size="sm" />
                  <StatusBadge status="verified" size="md" />
                  <StatusBadge status="verified" size="lg" />
                </div>
                <span className="text-[11px] text-muted-foreground">sm (11px), md (12px), lg (12px bold)</span>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Buttons Matrix */}
        <section id="buttons" className="space-y-4">
          <div className="border-b border-border pb-2">
            <h2 className="text-base font-bold tracking-tight text-foreground uppercase tracking-wide">
              4. Button Primitives & Interactive States
            </h2>
            <p className="text-xs text-muted-foreground">
              6px radius, solid navy primary, warm stone secondary, crimson destructive, and 56px touch target for drivers.
            </p>
          </div>

          <div className="rounded-md border border-border bg-card p-5 space-y-6">
            {/* Variants */}
            <div>
              <p className="font-mono text-[11px] text-muted-foreground mb-3 uppercase tracking-wider">Style Variants (Default 36px Height)</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="default">Primary Action</Button>
                <Button variant="secondary">Secondary Action</Button>
                <Button variant="outline">Outline Action</Button>
                <Button variant="destructive">Destructive Action</Button>
                <Button variant="ghost">Ghost Button</Button>
                <Button variant="link">Inline Link</Button>
              </div>
            </div>

            {/* Sizes */}
            <div>
              <p className="font-mono text-[11px] text-muted-foreground mb-3 uppercase tracking-wider">Size Scale</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small (32px)</Button>
                <Button size="default">Default (36px)</Button>
                <Button size="lg">Large (44px)</Button>
                <Button size="touch" className="bg-primary text-white">
                  Driver Field Touch Target (56px)
                </Button>
              </div>
            </div>

            {/* States */}
            <div>
              <p className="font-mono text-[11px] text-muted-foreground mb-3 uppercase tracking-wider">States</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="default" isLoading>Saving Report...</Button>
                <Button variant="default" disabled>Disabled State</Button>
                <Button variant="outline" disabled>Disabled Outline</Button>
                <Button variant="outline" size="sm" onClick={() => setConfirmOpen(true)}>
                  Launch Confirm Dialog Demo
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Form Controls */}
        <section id="forms" className="space-y-4">
          <div className="border-b border-border pb-2">
            <h2 className="text-base font-bold tracking-tight text-foreground uppercase tracking-wide">
              5. Form Controls & Validation States
            </h2>
            <p className="text-xs text-muted-foreground">
              Clean inputs with 1px hairline border, subtle primary focus ring, and explicit error guidance.
            </p>
          </div>

          <div className="rounded-md border border-border bg-card p-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Standard Text Input
                </label>
                <Input placeholder="Enter street landmark (e.g. 100 Feet Road, Koramangala)" helperText="Visible to sanitation drivers during navigation." />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Input with Validation Error
                </label>
                <Input defaultValue="Invalid GPS" error="GPS coordinates must be within municipal operating boundary." />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Select Dropdown
                </label>
                <Select defaultValue="151">
                  <option value="150">Ward 150 - Bellandur</option>
                  <option value="151">Ward 151 - Koramangala</option>
                  <option value="174">Ward 174 - HSR Layout</option>
                  <option value="82">Ward 82 - Ashok Nagar</option>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Disabled Input
                </label>
                <Input defaultValue="KA-01-EA-1234 (Locked by Supervisor)" disabled />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Textarea (Inspection & Rejection Notes)
                </label>
                <Textarea 
                  placeholder="Provide concise operational guidance..." 
                  defaultValue="Debris remained scattered along western curb. Truck sweep must clear the pavement curb edge."
                  helperText="Written instructions are transmitted directly to the field driver."
                />
              </div>
            </div>
          </div>
        </section>

        {/* 6. Evidence Photo & Summary Strip */}
        <section id="evidence" className="space-y-4">
          <div className="border-b border-border pb-2">
            <h2 className="text-base font-bold tracking-tight text-foreground uppercase tracking-wide">
              6. Audit Evidence Photo Treatment & Summary Strip
            </h2>
            <p className="text-xs text-muted-foreground">
              Fixed 4:3 aspect ratio, hairline border, location/timestamp overlay scrim, and non-repetitive summary strips.
            </p>
          </div>

          {/* Metric Summary Strip (Alternative to repetitive stat cards) */}
          <div className="rounded-md border border-border bg-card p-4">
            <p className="font-mono text-[10px] text-muted-foreground uppercase mb-3 tracking-wider">
              Alternative to Repetitive Stat Cards: Contextual Summary Strip
            </p>
            <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border sm:grid-cols-4 text-center sm:text-left">
              <div className="p-3 first:pl-0">
                <span className="font-mono text-xs text-muted-foreground">Total Reports</span>
                <p className="text-xl font-bold font-mono text-foreground mt-0.5">142</p>
                <span className="text-[11px] text-muted-foreground">Active in Ward 151</span>
              </div>
              <div className="p-3">
                <span className="font-mono text-xs text-muted-foreground">In Progress</span>
                <p className="text-xl font-bold font-mono text-[#075985] dark:text-[#7DD3FC] mt-0.5">8</p>
                <span className="text-[11px] text-muted-foreground">Trucks en route</span>
              </div>
              <div className="p-3">
                <span className="font-mono text-xs text-muted-foreground">Resolved Today</span>
                <p className="text-xl font-bold font-mono text-[#065F46] dark:text-[#6EE7B7] mt-0.5">34</p>
                <span className="text-[11px] text-muted-foreground">94.2% within SLA</span>
              </div>
              <div className="p-3 last:pr-0">
                <span className="font-mono text-xs text-muted-foreground">Awaiting Review</span>
                <p className="text-xl font-bold font-mono text-[#92400E] dark:text-[#FDE68A] mt-0.5">5</p>
                <span className="text-[11px] text-muted-foreground">Supervisor triage</span>
              </div>
            </div>
          </div>

          {/* Photos Side by Side */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-foreground mb-2">Before Incident Evidence (Citizen Submission)</p>
              <EvidencePhoto
                src={generateWastePhotoSvg('RECYCLABLE', 'REP-20261104-1042', 'verified')}
                alt="Citizen waste report evidence"
                label="Incident Report"
                coordinates={{ lat: 12.9352, lng: 77.6245 }}
                wardName="Ward 151 - Koramangala"
                timestamp="04 Nov 2026, 08:30 IST"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-foreground mb-2">After Clearance Evidence (Driver Submission)</p>
              <EvidencePhoto
                src={generateProofPhotoSvg('REP-20261104-1042', '420 kg net payload collected and curb swept')}
                alt="Driver cleanup proof evidence"
                label="Cleared Proof"
                coordinates={{ lat: 12.9352, lng: 77.6245 }}
                wardName="Ward 151 - Koramangala"
                timestamp="04 Nov 2026, 11:45 IST"
              />
            </div>
          </div>
        </section>

        {/* 7. First-Class Data Table */}
        <section id="tables" className="space-y-4">
          <div className="border-b border-border pb-2">
            <h2 className="text-base font-bold tracking-tight text-foreground uppercase tracking-wide">
              7. First-Class Municipal Records Table
            </h2>
            <p className="text-xs text-muted-foreground">
              Sticky header, compact row heights, right-aligned numerics with tabular digits, row hover, and clear status badges.
            </p>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tracking ID</TableHead>
                <TableHead>Category & Landmark</TableHead>
                <TableHead>Ward</TableHead>
                <TableHead>Status</TableHead>
                <TableHead alignRight>Payload (kg)</TableHead>
                <TableHead alignRight>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell isMono>REP-20261104-1042</TableCell>
                <TableCell>
                  <p className="font-medium text-foreground">Dry Recyclable</p>
                  <p className="text-muted-foreground text-[11px]">80 Feet Rd near 4th Block Park</p>
                </TableCell>
                <TableCell>Ward 151</TableCell>
                <TableCell>
                  <StatusBadge status="verified" size="sm" />
                </TableCell>
                <TableCell alignRight>320.0</TableCell>
                <TableCell alignRight>
                  <Button variant="outline" size="sm">Inspect</Button>
                </TableCell>
              </TableRow>

              <TableRow>
                <TableCell isMono>REP-20261104-1041</TableCell>
                <TableCell>
                  <p className="font-medium text-foreground">Organic Waste</p>
                  <p className="text-muted-foreground text-[11px]">Madiwala Market Gate #2</p>
                </TableCell>
                <TableCell>Ward 151</TableCell>
                <TableCell>
                  <StatusBadge status="in_progress" size="sm" />
                </TableCell>
                <TableCell alignRight>540.0</TableCell>
                <TableCell alignRight>
                  <Button variant="outline" size="sm">Inspect</Button>
                </TableCell>
              </TableRow>

              <TableRow>
                <TableCell isMono>REP-20261104-1039</TableCell>
                <TableCell>
                  <p className="font-medium text-foreground">C&D Construction Debris</p>
                  <p className="text-muted-foreground text-[11px]">100 Feet Rd Service Lane</p>
                </TableCell>
                <TableCell>Ward 150</TableCell>
                <TableCell>
                  <StatusBadge status="completed" size="sm" />
                </TableCell>
                <TableCell alignRight>1,250.0</TableCell>
                <TableCell alignRight>
                  <Button variant="default" size="sm">Verify</Button>
                </TableCell>
              </TableRow>

              <TableRow>
                <TableCell isMono>REP-20261104-1035</TableCell>
                <TableCell>
                  <p className="font-medium text-foreground">Hazardous E-Waste</p>
                  <p className="text-muted-foreground text-[11px]">Sony World Junction</p>
                </TableCell>
                <TableCell>Ward 151</TableCell>
                <TableCell>
                  <StatusBadge status="rejected" size="sm" />
                </TableCell>
                <TableCell alignRight>0.0</TableCell>
                <TableCell alignRight>
                  <Button variant="outline" size="sm">Reopen</Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </section>

        {/* 8. Empty States */}
        <section id="empty" className="space-y-4">
          <div className="border-b border-border pb-2">
            <h2 className="text-base font-bold tracking-tight text-foreground uppercase tracking-wide">
              8. Restrained Empty States
            </h2>
            <p className="text-xs text-muted-foreground">
              One line of explanation, clear action, subtle quiet icon, zero giant circles.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <EmptyState
              icon={<Inbox className="h-5 w-5" />}
              title="Verification queue clear"
              description="No unverified incident reports in Ward 151. Next automated truck sweep scheduled for 14:00."
              actionLabel="Refresh Roster"
              onAction={() => alert('Refreshed queue')}
            />

            <EmptyState
              icon={<Truck className="h-5 w-5" />}
              title="No active stops assigned"
              description="Shift completed for vehicle KA-01-EA-1234. Report to depot or await supervisor dispatch."
              actionLabel="View Completed Stops"
              onAction={() => alert('View completed')}
            />
          </div>
        </section>
      </main>

      {/* Confirm Dialog Demo */}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Revoke Ward Governance Access"
        description="Are you sure you want to revoke Ward 150 from Supervisor Ananya Rao? Active dispatches will be re-routed to Zonal Headquarters."
        confirmLabel="Revoke Ward"
        variant="destructive"
        onConfirm={() => {
          setConfirmOpen(false);
          alert('Ward revoked (demo)');
        }}
      />
    </div>
  );
};
