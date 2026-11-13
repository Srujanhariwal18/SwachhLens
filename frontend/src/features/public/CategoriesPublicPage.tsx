import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCategories } from '@/lib/api';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Link } from 'react-router-dom';
import { 
  Recycle, 
  Info, 
  ArrowRight, 
  Clock, 
  ShieldCheck, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle,
  Check,
  X,
  FileText,
  Truck
} from 'lucide-react';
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
      includes: ['Kitchen fruit & vegetable peels', 'Leftover food scraps', 'Egg shells, coffee grounds', 'Garden leaves & floral debris'],
      excludes: ['Plastic wraps & polythene', 'Diapers & sanitary waste', 'Glass bottles'],
    },
    SANITARY: {
      includes: ['Used bandages & dressings', 'Diapers & sanitary pads', 'Expired medicines & pills', 'Expired cosmetics'],
      excludes: ['Unwrapped sharps', 'General dry recyclables', 'Organic kitchen scraps'],
    },
    HAZARDOUS: {
      includes: ['Household batteries & power banks', 'Paint cans & thinners', 'Pesticide & chemical bottles', 'CFL tubes & LED bulbs'],
      excludes: ['Ordinary paper and dry plastics', 'Commercial bulk chemical containers'],
    },
    EWASTE: {
      includes: ['Old mobile phones & chargers', 'Circuit boards & cables', 'Small appliances (toasters, irons)', 'Computer mice & keyboards'],
      excludes: ['Wet or bio-hazardous waste', 'Building rubble'],
    },
    CONSTRUCTION: {
      includes: ['Concrete rubble & debris', 'Cement plaster & masonry bricks', 'Stone tiles & ceramic fragments', 'Renovation sandbags'],
      excludes: ['Domestic wet food waste', 'Flammable chemical liquids'],
    },
  };

  return (
    <div className="max-w-6xl mx-auto py-6 sm:py-8 space-y-8 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-emerald-600/15 via-emerald-600/5 to-transparent border border-emerald-600/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2.5">
            <Recycle className="w-3.5 h-3.5" />
            <span>Eco-Compliant Solid Waste Segregation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-display">
            Municipal Waste Classification & Guidelines
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl leading-relaxed">
            Proper segregation at source ensures maximum recycling efficiency, eliminates landfill toxicity, and guarantees targeted compactor fleet dispatch.
          </p>
        </div>

        <Link to="/report">
          <Button size="sm" className="font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 rounded-xl px-5 py-2.5 cursor-pointer">
            Report Waste Incident <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      {/* Categories Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 bg-card border border-border/80 rounded-3xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((c) => {
            const examples = categoryExamples[c.code.toUpperCase()] || {
              includes: ['Designated municipal waste stream items'],
              excludes: ['Cross-stream non-conforming items'],
            };
            const accentColor = c.color_code || '#10b981';

            return (
              <Card
                key={c.id}
                className="rounded-3xl border border-border/80 hover:border-emerald-500/50 hover:shadow-lg transition-all duration-200 flex flex-col justify-between overflow-hidden group"
              >
                <div>
                  {/* Color Accent Bar */}
                  <div className="h-2 w-full" style={{ backgroundColor: accentColor }} />

                  <div className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full ring-2 ring-background shadow-xs shrink-0"
                          style={{ backgroundColor: accentColor }}
                        />
                        <span className="font-mono text-xs font-bold text-muted-foreground uppercase">
                          {c.code}
                        </span>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-secondary text-emerald-700 dark:text-emerald-300 flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3 text-emerald-600" />
                        SLA: {c.sla_hours || 4}h Turnaround
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-foreground font-display">
                        {c.name}
                      </h3>
                      {c.name_kn && (
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 block mt-0.5">
                          {c.name_kn}
                        </span>
                      )}
                      <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                        {c.description || 'Segregated municipal solid waste stream with dedicated processing facility.'}
                      </p>
                    </div>

                    {/* Includes / Accepted Items */}
                    <div className="space-y-2 pt-2 border-t border-border/60">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1 font-mono">
                        <Check className="w-3.5 h-3.5" /> Accepted Materials:
                      </span>
                      <ul className="text-xs text-muted-foreground space-y-1 pl-1">
                        {examples.includes.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-emerald-600 font-bold">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Excludes / Do Not Mix */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1 font-mono">
                        <X className="w-3.5 h-3.5" /> Do Not Mix:
                      </span>
                      <div className="text-[11px] text-muted-foreground italic pl-1">
                        {examples.excludes.join(', ')}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-6 pt-0">
                  <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold" style={{ color: accentColor }}>
                      {accentColor}
                    </span>
                    <Link to={`/report?category=${encodeURIComponent(c.id)}`}>
                      <Button variant="outline" size="sm" className="h-8 text-xs font-bold gap-1 rounded-xl hover:bg-emerald-500/10 hover:border-emerald-500/50 cursor-pointer">
                        Report {c.name.split(' ')[0]} <ArrowRight className="w-3 h-3" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Regulatory Directive Box */}
      <div className="p-6 sm:p-8 rounded-3xl bg-secondary/50 border border-border/80 flex flex-col sm:flex-row items-start gap-4 shadow-xs">
        <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 shrink-0">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div className="text-xs text-muted-foreground space-y-2">
          <strong className="text-foreground text-sm block font-bold font-display">Mandatory Source Segregation Standard</strong>
          <p className="leading-relaxed">
            Per Municipal Solid Waste Management Directives, residential and commercial generators must segregate wet organic waste from recyclable dry matter and hazardous medical waste. In-app photo classification verifies stream integrity before driver fleet collection.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-foreground font-semibold">
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> 100% Landfill Diversion Target
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 text-primary">
              <Truck className="w-3.5 h-3.5" /> Dedicated Segregated Vehicles
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
