import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getWards, getCategories, getPublicReportsFeed, getPublicStats } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { MapView } from '@/shared/components/MapView';
import { StatCard } from '@/shared/components/StatCard';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Card } from '@/shared/ui/Card';
import { 
  Trash2, 
  ShieldCheck, 
  Truck, 
  CheckCircle2, 
  MapPin, 
  ArrowRight, 
  Camera, 
  Sparkles,
  Scale,
  Search,
  Check,
  FileText,
  Clock,
  Eye
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { isSignedIn, role } = useAuth();
  const [activeTab, setActiveTab] = useState<'workflow' | 'coverage' | 'categories'>('workflow');
  const [ticketSearch, setTicketSearch] = useState<string>('');

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });
  const { data: publicStats } = useQuery({ queryKey: ['public-stats'], queryFn: getPublicStats });
  const { data: reportsData } = useQuery({
    queryKey: ['reports-public-feed-recent'],
    queryFn: () => getPublicReportsFeed({ limit: 30 }),
  });

  const reports = reportsData?.items || [];
  const mapMarkers = reports.slice(0, 25).map((r) => ({
    id: r.id,
    latitude: typeof r.latitude === 'number' ? r.latitude : parseFloat(String(r.latitude)) || 12.9716,
    longitude: typeof r.longitude === 'number' ? r.longitude : parseFloat(String(r.longitude)) || 77.5946,
    title: r.address_description,
    category: r.category_name,
    color: r.category_color,
    status: r.status,
  }));

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (ticketSearch.trim()) {
      navigate(`/track/${encodeURIComponent(ticketSearch.trim())}`);
    }
  };

  const steps = [
    {
      num: '01',
      title: 'Public Citizen Report',
      desc: 'Anyone can submit a complaint anonymously with a geotagged photo, category, and location without logging in.',
      icon: <Camera className="w-5 h-5 text-emerald-600" />,
    },
    {
      num: '02',
      title: 'Head of Operations Triage',
      desc: 'Admin verifies authenticity, checks municipal jurisdiction, and authorizes field dispatch.',
      icon: <ShieldCheck className="w-5 h-5 text-sky-600" />,
    },
    {
      num: '03',
      title: 'Driver Dispatched',
      desc: 'Admin dispatches the ticket directly to the designated compaction truck or auto tipper driver.',
      icon: <Truck className="w-5 h-5 text-indigo-600" />,
    },
    {
      num: '04',
      title: 'Photographic Proof & Weight',
      desc: 'Driver clears the site, records payload weight in kg, and uploads clean perimeter evidence directly to Admin.',
      icon: <Scale className="w-5 h-5 text-purple-600" />,
    },
    {
      num: '05',
      title: 'Operations Head Sign-off',
      desc: 'Admin verifies before vs. after proof photos side-by-side to mark ticket Resolved and notify the citizen.',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />,
    },
  ];

  return (
    <div className="space-y-14 py-2">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-b from-primary/15 via-primary/5 to-transparent border border-primary/20 p-8 sm:p-12 lg:p-16 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-6">
          <Sparkles className="w-4 h-4" />
          <span>Bruhat Bengaluru Mahanagara Palike • Civic Monitoring Ops</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-foreground max-w-4xl mx-auto leading-tight">
          Transparent, Verifiable <br />
          <span className="text-primary bg-clip-text">Municipal Waste Operations</span>
        </h1>

        <p className="mt-5 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Public reporting with zero login friction. Every complaint is tracked live from citizen submission
          to Head of Operations triage, driver proof verification, and stage completion alerts.
        </p>

        {/* Hero Quick Action Buttons */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link to="/report">
            <Button size="lg" className="shadow-lg shadow-primary/25 gap-2 text-base font-bold bg-primary hover:bg-primary/90">
              <Camera className="w-5 h-5" /> Report Waste (No Login Required)
            </Button>
          </Link>
          <Link to="/feed">
            <Button size="lg" variant="outline" className="gap-2 text-base font-semibold">
              <FileText className="w-5 h-5" /> Live Complaints Feed
            </Button>
          </Link>
          {isSignedIn && role && (
            <Link to={`/${role}`}>
              <Button size="lg" variant="secondary" className="gap-2 text-base font-bold">
                Staff Portal ({role}) <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          )}
        </div>

        {/* Instant Ticket Lookup Box */}
        <div className="mt-10 max-w-xl mx-auto bg-card/90 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-primary/20 shadow-lg">
          <form onSubmit={handleTrackSubmit} className="flex flex-col sm:flex-row items-center gap-2">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                placeholder="Track Ticket ID (e.g. REP-20261107-B749E0A9)..."
                className="pl-10 font-mono text-xs sm:text-sm bg-background border-border/80"
              />
            </div>
            <Button type="submit" className="w-full sm:w-auto font-bold gap-1.5 shrink-0">
              Track Live <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
          <p className="text-[11px] text-muted-foreground text-left sm:text-center mt-2 px-1">
            Check real-time clearance status, stage notifications, and driver proof photos
          </p>
        </div>

        {/* Live Municipal Stats Counter (From GET /api/v1/public/stats) */}
        <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl mx-auto">
          <StatCard
            title="Cleaned & Resolved"
            value={publicStats?.resolved_reports_count ?? 8}
            subtitle="Verified cleanups"
            trend={{ value: '18% this wk', positive: true }}
          />
          <StatCard
            title="Active Operations"
            value={publicStats?.in_progress_count ?? 12}
            subtitle="Dispatched or proofing"
          />
          <StatCard
            title="Wards Covered"
            value={publicStats?.active_wards_count ?? 6}
            subtitle="Bengaluru administrative zones"
          />
          <StatCard
            title="Clean Rate"
            value={`${publicStats?.clean_rate_percent ?? 94.2}%`}
            subtitle="SLA clearance < 24h"
            trend={{ value: 'Above SLA', positive: true }}
          />
        </div>
      </section>

      {/* Tabbed Interactive Section */}
      <section className="space-y-6">
        <div className="flex items-center justify-center">
          <div className="inline-flex p-1 rounded-xl bg-secondary border border-border">
            <button
              onClick={() => setActiveTab('workflow')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'workflow'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              How It Works
            </button>
            <button
              onClick={() => setActiveTab('coverage')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'coverage'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Ward Coverage Map
            </button>
            <button
              onClick={() => setActiveTab('categories')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'categories'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Waste Categories
            </button>
          </div>
        </div>

        {activeTab === 'workflow' && (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {steps.map((st) => (
              <Card key={st.num} className="p-5 flex flex-col justify-between hover:border-primary/50 transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-2xl font-black font-mono text-muted-foreground/40">
                      {st.num}
                    </span>
                    <div className="p-2 rounded-xl bg-secondary">
                      {st.icon}
                    </div>
                  </div>
                  <h3 className="font-bold text-base text-foreground mb-1.5">{st.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{st.desc}</p>
                </div>
              </Card>
            ))}
          </div>
        )}

        {activeTab === 'coverage' && (
          <div className="space-y-4">
            <MapView
              center={[12.9352, 77.6245]}
              zoom={12}
              markers={mapMarkers}
              className="h-96 w-full rounded-2xl shadow-md"
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {wards.map((w) => (
                <div key={w.id} className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs font-mono font-bold text-primary">Ward {w.ward_number}</span>
                  <div className="text-sm font-semibold text-foreground truncate">{w.name.replace(/Ward \d+ - /, '')}</div>
                  <div className="text-[11px] text-muted-foreground">{w.zone_name}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((c) => (
              <Card key={c.id} className="p-5 flex items-start gap-3">
                <div
                  className="w-4 h-4 rounded-full mt-1 shrink-0"
                  style={{ backgroundColor: c.color_code }}
                />
                <div>
                  <h4 className="font-bold text-sm text-foreground">{c.name}</h4>
                  <p className="text-xs text-muted-foreground mt-1">{c.description}</p>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Municipal Civic Assurance Box */}
      <section className="rounded-2xl border border-border bg-secondary/30 p-8 text-center flex flex-col items-center">
        <Trash2 className="w-10 h-10 text-primary mb-3" />
        <h2 className="text-xl font-bold text-foreground">Civic Governance with Zero Discretionary Gaps</h2>
        <p className="text-xs text-muted-foreground max-w-xl mt-1.5 mb-6">
          Every report state transition is audited. Drivers submit proof photos and payload weights directly to 
          the Head of Operations. Zero ghost pickups, zero unverifiable cleanups.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/report">
            <Button className="font-bold">File Public Report</Button>
          </Link>
          <Link to="/feed">
            <Button variant="outline">Browse Live Feed</Button>
          </Link>
          <Link to="/wards">
            <Button variant="outline">Browse Municipal Wards</Button>
          </Link>
        </div>
      </section>
    </div>
  );
};
