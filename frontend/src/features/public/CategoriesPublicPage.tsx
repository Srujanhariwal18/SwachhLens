import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCategories } from '@/lib/api';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, ShieldCheck, Check, X } from 'lucide-react';
import { WasteCategory } from '@/types';

export const CategoriesPublicPage: React.FC = () => {
  const { data: categories = [], isLoading } = useQuery<WasteCategory[]>({
    queryKey: ['public-categories'],
    queryFn: getCategories,
  });

  const categoryExamples: Record<string, { includes: string[]; excludes: string[] }> = {
    DRY: {
      includes: ['Cardboard boxes', 'Plastic bottles & packaging', 'Paper, books, newsprint', 'Clean metal cans'],
      excludes: ['Food-soiled cartons', 'Sanitary napkins', 'Wet kitchen waste'],
    },
    WET: {
      includes: ['Kitchen fruit & vegetable peels', 'Leftover food scraps', 'Egg shells & coffee grounds', 'Garden leaves'],
      excludes: ['Plastic wraps & polythene', 'Diapers & sanitary waste', 'Glass bottles'],
    },
    SANITARY: {
      includes: ['Used bandages & dressings', 'Diapers & sanitary pads', 'Expired medicines', 'Expired cosmetics'],
      excludes: ['Unwrapped sharps', 'Dry recyclables', 'Organic kitchen scraps'],
    },
    HAZARDOUS: {
      includes: ['Batteries & power banks', 'Paint cans & thinners', 'Chemical bottles', 'CFL & LED bulbs'],
      excludes: ['Ordinary paper and plastics', 'Industrial chemical drums'],
    },
    EWASTE: {
      includes: ['Old phones & chargers', 'Circuit boards & cables', 'Small appliances', 'Mice & keyboards'],
      excludes: ['Wet or bio-hazardous waste', 'Building rubble'],
    },
    CONSTRUCTION: {
      includes: ['Concrete rubble', 'Cement plaster & bricks', 'Stone tiles & ceramic', 'Renovation sandbags'],
      excludes: ['Domestic wet food waste', 'Flammable liquids'],
    },
  };

  return (
    <div className="max-w-6xl mx-auto py-4 sm:py-6 space-y-8 animate-in fade-in duration-200">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Segregation Guidelines
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-display">
            Waste Categories
          </h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-xl">
            Identify the right waste stream before filing a report so teams can handle it safely.
          </p>
        </div>

        <Link to="/report" className="shrink-0">
          <Button size="sm" className="gap-1.5">
            Report Issue <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      {/* Categories Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 bg-card border border-border rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((c) => {
            const examples = categoryExamples[c.code.toUpperCase()] || {
              includes: ['Designated municipal waste stream items'],
              excludes: ['Cross-stream non-conforming items'],
            };
            const accentColor = c.color_code || '#059669';

            return (
              <Card
                key={c.id}
                className="overflow-hidden flex flex-col justify-between hover:border-primary/40 hover:shadow-md transition-all duration-200"
              >
                <div>
                  <div className="h-1.5 w-full" style={{ backgroundColor: accentColor }} />
                  <div className="p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: accentColor }}
                        />
                        <span className="font-mono text-xs font-semibold text-muted-foreground uppercase">
                          {c.code}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono font-medium px-2.5 py-0.5 rounded-full bg-secondary text-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3 text-primary" />
                        {c.sla_hours || 4}h SLA
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-foreground font-display">{c.name}</h3>
                      {c.name_kn && (
                        <span className="text-xs font-medium text-primary block mt-0.5">
                          {c.name_kn}
                        </span>
                      )}
                      <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                        {c.description || 'Segregated municipal solid waste stream.'}
                      </p>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-border/60">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Accepted
                      </span>
                      <ul className="text-xs text-muted-foreground space-y-1">
                        {examples.includes.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-primary">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1 pt-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> Do Not Mix
                      </span>
                      <p className="text-xs text-muted-foreground">{examples.excludes.join(', ')}</p>
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <Link to={`/report?category=${encodeURIComponent(c.id)}`}>
                    <Button variant="outline" size="sm" className="w-full gap-1.5">
                      Report {c.name.split(' ')[0]} <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Compact Segregation Note */}
      <Card className="p-5 bg-secondary/40 flex flex-col sm:flex-row items-start gap-4">
        <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="text-xs text-muted-foreground space-y-1 leading-relaxed">
          <strong className="text-foreground text-sm block font-display">Source Segregation Standard</strong>
          <p>
            Separating wet, dry, and hazardous waste reduces landfill toxicity and speeds up municipal collection.
          </p>
        </div>
      </Card>
    </div>
  );
};
