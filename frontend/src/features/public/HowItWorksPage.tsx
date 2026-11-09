import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { 
  Camera, 
  ShieldCheck, 
  Truck, 
  CheckCircle2, 
  ArrowRight, 
  MapPin, 
  FileCheck, 
  Scale 
} from 'lucide-react';

export const HowItWorksPage: React.FC = () => {
  const workflow = [
    {
      step: '01',
      title: 'Geotagged Citizen Reporting',
      role: 'Citizen Resident',
      desc: 'Spot overflowing garbage or illegal debris? Tap the GPS pin to automatically lock your location, pick the waste category, snap a photo, and submit the report.',
      icon: <Camera className="w-6 h-6 text-emerald-600" />,
      tag: 'Public Action',
      color: 'border-emerald-500/40',
    },
    {
      step: '02',
      title: 'Admin Verification & Triage',
      role: 'Operations Head',
      desc: 'The Operations Head reviews the citizen incident. Private property or sub-threshold tickets are rejected with clear written justification. Valid incidents are verified and queued for dispatch.',
      icon: <ShieldCheck className="w-6 h-6 text-sky-600" />,
      tag: 'Triage Gate',
      color: 'border-sky-500/40',
    },
    {
      step: '03',
      title: 'Fleet Vehicle Dispatch',
      role: 'Operations Head',
      desc: 'Verified tickets are assigned directly to a sanitation fleet vehicle driver with scheduled pickup route order and turn-by-turn navigation.',
      icon: <Truck className="w-6 h-6 text-indigo-600" />,
      tag: 'Logistics',
      color: 'border-indigo-500/40',
    },
    {
      step: '04',
      title: 'Collection & Photographic Proof',
      role: 'Field Driver',
      desc: 'The driver arrives on site, clears the waste, sweeps the perimeter, records collected waste weight in kilograms, and snaps an After Proof photo.',
      icon: <Scale className="w-6 h-6 text-purple-600" />,
      tag: 'Proof of Work',
      color: 'border-purple-500/40',
    },
    {
      step: '05',
      title: 'Photographic Audit & Resolution',
      role: 'Operations Head',
      desc: 'The Operations Head compares initial citizen photo vs driver cleanup proof side-by-side. If clean, they sign off to mark the ticket Resolved. If incomplete, it is rejected back for remediation.',
      icon: <CheckCircle2 className="w-6 h-6 text-emerald-600" />,
      tag: 'Audit Sign-off',
      color: 'border-emerald-600/40',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-10">
      <div className="text-center space-y-3">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary px-3 py-1 rounded-full bg-primary/10">
          Civic Operational Assurance
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          How Municipal Waste Operations Work
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          A closed-loop civic audit chain where every report state transition is audited, verified, and backed by photographic proof.
        </p>
      </div>

      <div className="space-y-6">
        {workflow.map((item) => (
          <Card key={item.step} className={`p-6 border-l-4 ${item.color} shadow-xs hover:shadow-md transition-shadow`}>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-2xl bg-secondary shrink-0">
                  {item.icon}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold text-muted-foreground">
                      STAGE {item.step}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-secondary text-foreground">
                      {item.role}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-foreground">{item.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-primary shrink-0 self-start sm:self-center">
                {item.tag}
              </span>
            </div>
          </Card>
        ))}
      </div>

      {/* CTA Box */}
      <div className="p-8 rounded-2xl bg-secondary/50 border border-border text-center space-y-4">
        <h3 className="text-xl font-bold text-foreground">Ready to keep your neighborhood clean?</h3>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          File a public report in under 30 seconds with no login required, or check live progress across the city.
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/report">
            <Button size="default" className="font-bold gap-2">
              Report Waste Issue <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Link to="/feed">
            <Button variant="outline" size="default">
              Live Complaints Feed
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

