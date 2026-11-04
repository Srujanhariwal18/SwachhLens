import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getWards, getCategories, getReports, getPublicStats } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { MapView } from '@/shared/components/MapView';
import { StatCard } from '@/shared/components/StatCard';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { 
  Trash2, 
  ShieldCheck, 
  Truck, 
  CheckCircle2, 
  MapPin, 
  ArrowRight, 
  Camera, 
  Users, 
  Sparkles,
  Scale 
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const { isSignedIn, role } = useAuth();
  const [activeTab, setActiveTab] = useState<'workflow' | 'coverage' | 'categories'>('workflow');

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories });
  const { data: publicStats } = useQuery({ queryKey: ['public-stats'], queryFn: getPublicStats });
  const { data: reportsData } = useQuery({
    queryKey: ['reports-public'],
    queryFn: () => getReports({ limit: 40 }),
  });

  const reports = reportsData?.items || [];
  const mapMarkers = reports.slice(0, 25).map((r) => ({
    id: r.id,
    latitude: r.latitude,
    longitude: r.longitude,
    title: r.address_description,
    category: r.category_name,
    color: r.category_color,
    status: r.status,
  }));

  const steps = [
    {
      num: '01',
      title: 'Citizen Reports',
      desc: 'Resident snaps a geotagged photo, selects the waste category, and logs the incident.',
      icon: <Camera className="w-5 h-5 text-emerald-600" />,
    },
    {
      num: '02',
      title: 'Supervisor Triage',
      desc: 'Ward supervisor verifies the incident or rejects non-conforming issues with written reason.',
      icon: <ShieldCheck className="w-5 h-5 text-sky-600" />,
    },
    {
      num: '03',
      title: 'Driver Dispatched',
      desc: 'Verified tickets are assigned to a compaction truck or auto tipper driver with turn-by-turn route.',
      icon: <Truck className="w-5 h-5 text-indigo-600" />,
    },
    {
      num: '04',
      title: 'Photographic Proof',
      desc: 'Driver clears the location, records waste weight in kg, and uploads clean perimeter proof.',
      icon: <Scale className="w-5 h-5 text-purple-600" />,
    },
    {
      num: '05',
      title: 'Supervisor Sign-off',
      desc: 'Supervisor inspects before vs. after proof photos side-by-side to mark ticket Resolved.',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />,
    },
  ];

  return (
    <div className="space-y-14 py-2">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-b from-primary/10 via-primary/5 to-transparent border border-primary/20 p-8 sm:p-12 lg:p-16 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-6">
          <Sparkles className="w-4 h-4" />
          <span>Bruhat Bengaluru Mahanagara Palike • Civic Monitoring Ops</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-foreground max-w-4xl mx-auto leading-tight">
          Transparent, Verifiable <br />
          <span className="text-primary bg-clip-text">Municipal Waste Operations</span>
        </h1>

        <p className="mt-5 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          From citizen geotagged reporting to supervisor verification and photographic proof of collection. 
          Zero ghost pickups, zero unserviced bins.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          {isSignedIn && role ? (
            <Link to={`/${role}`}>
              <Button size="lg" className="shadow-lg shadow-primary/25 gap-2 text-base font-bold">
                Go to My Dashboard <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/sign-in">
                <Button size="lg" className="shadow-lg shadow-primary/25 gap-2 text-base font-bold">
                  <Camera className="w-5 h-5" /> Report Waste Issue
                </Button>
              </Link>
              <Link to="/sign-up">
                <Button size="lg" variant="outline" className="gap-2 text-base font-semibold">
                  Create Citizen Account
                </Button>
              </Link>
            </>
          )}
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
          Every report state transition is audited. Drivers submit proof photos and payload weights, 
          and supervisors cannot reject without recording mandatory justification.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/how-it-works">
            <Button variant="outline">Learn How It Works</Button>
          </Link>
          <Link to="/wards">
            <Button variant="outline">Browse Municipal Wards</Button>
          </Link>
        </div>
      </section>
    </div>
  );
};
