import React, { useState } from 'react';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Link } from 'react-router-dom';
import { 
  Camera, 
  MapPin, 
  Truck, 
  CheckCircle2, 
  Scale, 
  ShieldCheck, 
  ArrowRight, 
  Sparkles, 
  Eye, 
  Clock, 
  Lock 
} from 'lucide-react';
import { generateWastePhotoSvg, generateProofPhotoSvg } from '@/lib/placeholders';

export const HowItWorksPage: React.FC = () => {
  const [proofView, setProofView] = useState<'side-by-side' | 'before' | 'after'>('side-by-side');

  const steps = [
    {
      num: '01',
      title: 'Snap & Geotag Problem',
      subtitle: 'Zero login or registration required',
      icon: <Camera className="w-6 h-6 text-emerald-600" />,
      description:
        'A citizen spots an overflowing waste dump or litter hotspot. In under 20 seconds, they snap a photo and provide a nearby landmark. The app automatically records the precise GPS coordinates.',
      metric: 'Under 20 seconds to report',
    },
    {
      num: '02',
      title: 'Direct Operations Dispatch',
      subtitle: 'Citywide GPS intelligent routing',
      icon: <MapPin className="w-6 h-6 text-emerald-600" />,
      description:
        'The report immediately appears on the Head of Operations live dispatch console. The operational team verifies validity and dispatches the nearest compactor or tipper crew with turn-by-turn navigation.',
      metric: 'Avg 12 min dispatch turnaround',
    },
    {
      num: '03',
      title: 'Sanitation Fleet Cleanup',
      subtitle: 'On-site waste collection & weigh-in',
      icon: <Truck className="w-6 h-6 text-emerald-600" />,
      description:
        'The assigned driver arrives at the geotagged coordinate, sweeps the perimeter, empties bins, and records the collected weight in kilograms on their mobile cockpit.',
      metric: 'Over 840 metric tons collected',
    },
    {
      num: '04',
      title: 'Photographic Proof Audit',
      subtitle: 'Before & After photographic evidence',
      icon: <CheckCircle2 className="w-6 h-6 text-emerald-600" />,
      description:
        'Before completing the stop, the driver snaps an After cleanup photo. The Head of Operations reviews both photos side-by-side. If clean, the ticket is resolved. If incomplete, rework is immediately assigned.',
      metric: '100% verified with photo proof',
    },
  ];

  const beforePhoto = generateWastePhotoSvg('General Mixed Waste', 'DEMO-80FT-RD', 'in_progress');
  const afterPhoto = generateProofPhotoSvg('DEMO-80FT-RD', 'Perimeter swept and sanitized');

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-12 animate-in fade-in duration-200">
      {/* Hero Headline */}
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Transparent Civic Cleanliness</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          How CleanCity Works
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          From a citizen’s quick 20-second photo report to audited collection truck dispatch, witness how municipal cleanliness is monitored and verified.
        </p>
      </div>

      {/* 4 Steps Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {steps.map((s) => (
          <Card
            key={s.num}
            className="p-6 rounded-3xl border border-border/80 hover:border-emerald-500/50 hover:shadow-lg transition-all flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600">
                    {s.icon}
                  </div>
                  <div>
                    <span className="font-mono text-xs font-bold text-muted-foreground uppercase">
                      Stage {s.num}
                    </span>
                    <h3 className="text-lg font-bold text-foreground">{s.title}</h3>
                  </div>
                </div>
                <span className="font-mono text-2xl font-black text-muted-foreground/30">
                  {s.num}
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {s.description}
              </p>
            </div>

            <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{s.subtitle}</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {s.metric}
              </span>
            </div>
          </Card>
        ))}
      </div>

      {/* The Differentiator: Photographic Proof Showcase */}
      <Card className="p-6 sm:p-8 rounded-3xl border-2 border-emerald-500/20 bg-card shadow-lg space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              The Accountability Guarantee
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-0.5">
              Before & After Photographic Proof
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Every resolved complaint has photographic proof validated by the Head of Operations.
            </p>
          </div>

          <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-xl self-start sm:self-auto border border-border/60">
            {(['side-by-side', 'before', 'after'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setProofView(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                  proofView === mode
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {mode.replace('-', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Comparison Viewer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(proofView === 'side-by-side' || proofView === 'before') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> 1. Citizen Initial Photo
                </span>
                <span className="font-mono text-muted-foreground text-[10px]">Submitted: 09:14 AM</span>
              </div>
              <div className="relative rounded-2xl overflow-hidden border border-border/80 shadow-xs">
                <img
                  src={beforePhoto}
                  alt="Citizen waste report"
                  className="w-full h-56 object-cover"
                />
                <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-xs text-[10px] font-mono text-white inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-emerald-400" />
                  Koramangala 80ft Road
                </div>
              </div>
            </div>
          )}

          {(proofView === 'side-by-side' || proofView === 'after') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> 2. Driver Cleaned Proof
                </span>
                <span className="font-mono text-emerald-600 text-[10px] font-bold">Verified: 11:32 AM</span>
              </div>
              <div className="relative rounded-2xl overflow-hidden border border-emerald-500/40 shadow-xs">
                <img
                  src={afterPhoto}
                  alt="Driver cleanup proof"
                  className="w-full h-56 object-cover"
                />
                <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-emerald-950/80 backdrop-blur-xs text-[10px] font-mono text-emerald-200 border border-emerald-700/50 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  Weight: 240 kg Collected
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Citizen Trust & Privacy Directives */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 rounded-2xl">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 w-fit mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-foreground">100% Anonymous Reporting</h4>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Citizens never need to create an account, enter a phone number, or provide an email. Your ticket number is all you need to track live progress.
          </p>
        </Card>

        <Card className="p-5 rounded-2xl">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 w-fit mb-3">
            <Clock className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-foreground">Strict Turnaround SLAs</h4>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Every waste stream is bound by time service level agreements. Average time from citizen report to verified clean site is 2.4 hours.
          </p>
        </Card>

        <Card className="p-5 rounded-2xl">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 w-fit mb-3">
            <Scale className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-foreground">Tonnage Audit Records</h4>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Each compactor dispatch records the weight collected in kilograms, feeding municipal environmental analytics and landfill diversion metrics.
          </p>
        </Card>
      </div>

      {/* Closing Call to Action */}
      <div className="text-center pt-4">
        <Link to="/report">
          <Button size="lg" className="h-12 px-8 text-sm font-bold shadow-lg shadow-emerald-600/20 bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
            Report a Problem Now <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
};
