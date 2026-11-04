import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getWards } from '@/lib/api';
import { Card } from '@/shared/ui/Card';
import { MapView } from '@/shared/components/MapView';
import { MapPin, ShieldAlert, Sparkles } from 'lucide-react';

export const WardsPublicPage: React.FC = () => {
  const { data: wards = [], isLoading } = useQuery({
    queryKey: ['public-wards'],
    queryFn: getWards,
  });

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-8">
      <div>
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary">
          Municipal Boundaries
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground mt-1">
          BBMP Administrative Ward Directory
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          All waste monitoring, driver dispatches, and supervisor verifications are partitioned by these official municipal zones.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-40 bg-card border border-border rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {wards.map((w) => (
            <Card key={w.id} className="p-5 flex flex-col justify-between hover:border-primary/40 transition-colors">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                    Ward #{w.ward_number}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">{w.zone_name}</span>
                </div>
                <h3 className="text-lg font-bold text-foreground">{w.name}</h3>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  {w.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-primary" /> Bengaluru City
                </span>
                {w.supervisor_name && (
                  <span className="font-medium text-foreground">
                    Supervisor: {w.supervisor_name}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

