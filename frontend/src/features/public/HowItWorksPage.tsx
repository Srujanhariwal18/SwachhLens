import React from 'react';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Link } from 'react-router-dom';
import { Camera, MapPin, Truck, CheckCircle2, ArrowRight, Lock } from 'lucide-react';

export const HowItWorksPage: React.FC = () => {
  const steps = [
    {
      num: '01',
      title: 'Snap & Geotag',
      subtitle: 'Under 20 seconds • No login',
      icon: Camera,
      description:
        'Spot an overflowing bin or street pile, snap a quick photo, and confirm the map pin. No registration or app download needed.',
    },
    {
      num: '02',
      title: 'Municipal Review',
      subtitle: 'Admin triage & verification',
      icon: MapPin,
      description:
        'Operations administrators review incoming reports, verify location details, and schedule cleanup.',
    },
    {
      num: '03',
      title: 'Field Clearance',
      subtitle: 'On-site municipal cleanup',
      icon: Truck,
      description:
        'Sanitation crews clear the reported site and update operational status for the neighborhood.',
    },
    {
      num: '04',
      title: 'Track Resolution',
      subtitle: 'Live ticket status',
      icon: CheckCircle2,
      description:
        'Use your private ticket ID anytime on the public tracker to see updates until the report is marked resolved.',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-8 space-y-10 animate-in fade-in duration-200">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Transparent Process
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground font-display">
          How CleanCity Works
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          From reporting a waste hotspot to verified cleanup in four straightforward steps.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.num} className="p-6 flex flex-col justify-between hover-lift hover:border-primary/40 hover:shadow-md">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-muted-foreground uppercase">
                        Step {s.num}
                      </span>
                      <h2 className="text-base font-bold text-foreground font-display">{s.title}</h2>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.description}</p>
              </div>
              <div className="mt-5 pt-3 border-t border-border/60 text-xs font-medium text-primary">
                {s.subtitle}
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-6 bg-secondary/40 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground font-display">100% Anonymous Reporting</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              No phone number or email required. Keep your ticket ID to track live progress.
            </p>
          </div>
        </div>
        <Link to="/report" className="shrink-0">
          <Button className="gap-1.5">
            Report an Issue <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </Card>
    </div>
  );
};
