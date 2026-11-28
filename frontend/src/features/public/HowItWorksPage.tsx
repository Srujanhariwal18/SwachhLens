import React from 'react';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Link } from 'react-router-dom';
import {
Camera,
MapPin,
Truck,
CheckCircle2,
Scale,ArrowRight,
Sparkles,Clock,
Lock
} from 'lucide-react';

export const HowItWorksPage: React.FC = () => {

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
      title: 'Municipal Review',
      subtitle: 'Reports are verified or rejected',
      icon: <MapPin className="w-6 h-6 text-emerald-600" />,
      description:
        'The municipal team checks the reported issue and updates the ticket after review.',
      metric: 'Admin review',
    },
    {
      num: '03',
      title: 'Sanitation Fleet Cleanup',
      subtitle: 'Cleanup is coordinated by the municipal team',
      icon: <Truck className="w-6 h-6 text-emerald-600" />,
      description:
        'Municipal crews handle waste collection outside the reporting portal.',
      metric: 'On-site cleanup',
    },
    {
      num: '04',
      title: 'Track Resolution',
      subtitle: 'Use your ticket number to see updates',
      icon: <CheckCircle2 className="w-6 h-6 text-emerald-600" />,
      description:
        'An administrator marks the report resolved when the issue has been addressed. The public tracker shows the latest status and history.',
      metric: 'Public ticket tracking',
    },
  ];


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
          Submit a waste report, keep your ticket number, and follow updates from the municipal team.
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
          <h4 className="font-bold text-sm text-foreground">Ticket History</h4>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Ticket history displays the status changes recorded by the municipal team.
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
