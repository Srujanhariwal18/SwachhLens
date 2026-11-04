import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCategories } from '@/lib/api';
import { Card } from '@/shared/ui/Card';
import { Recycle, CheckCircle, Info } from 'lucide-react';

export const CategoriesPublicPage: React.FC = () => {
  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['public-categories'],
    queryFn: getCategories,
  });

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-8">
      <div>
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary">
          Waste Segregation Standards
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground mt-1">
          Municipal Waste Classification Guide
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Proper segregation at source accelerates collection vehicle turnaround and ensures eco-compliant recycling and disposal.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 bg-card border border-border rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((c) => (
            <Card key={c.id} className="p-5 flex flex-col justify-between hover:border-primary/40 transition-colors">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-full ring-2 ring-white shadow-xs"
                      style={{ backgroundColor: c.color_code }}
                    />
                    <span className="font-mono text-xs font-bold text-muted-foreground uppercase">
                      {c.code}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-secondary text-emerald-600 dark:text-emerald-400">
                    Active Stream
                  </span>
                </div>

                <h3 className="text-lg font-bold text-foreground">{c.name}</h3>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  {c.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Color Code:</span>
                <span className="font-mono font-semibold" style={{ color: c.color_code }}>
                  {c.color_code}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Segregation Tip */}
      <div className="p-6 rounded-2xl bg-secondary/50 border border-border flex items-start gap-4">
        <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="text-xs text-muted-foreground space-y-1">
          <strong className="text-foreground text-sm block">Segregation at Source Mandate</strong>
          <p>
            Per municipal solid waste bylaws, dry recyclables and sanitary waste must never be co-mingled with organic wet waste. 
            When reporting waste, selecting the correct stream ensures the appropriate compactor or tipper crew is dispatched.
          </p>
        </div>
      </div>
    </div>
  );
};

