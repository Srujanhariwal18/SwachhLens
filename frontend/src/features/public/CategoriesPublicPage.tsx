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
  AlertCircle 
} from 'lucide-react';
import { WasteCategory } from '@/types';

export const CategoriesPublicPage: React.FC = () => {
  const { data: categories = [], isLoading } = useQuery<WasteCategory[]>({
    queryKey: ['public-categories'],
    queryFn: getCategories,
  });

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-8 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-emerald-600/10 via-emerald-600/5 to-transparent border border-emerald-600/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2">
            <Recycle className="w-3.5 h-3.5" />
            <span>Eco-Compliant Solid Waste Segregation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Municipal Waste Classification & Guidelines
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
            Proper segregation at source ensures maximum recycling efficiency, eliminates landfill toxicity, and guarantees targeted compactor fleet dispatch.
          </p>
        </div>

        <Link to="/report">
          <Button size="sm" className="font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20">
            Report Waste Incident <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      {/* Categories Bento Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-52 bg-card border border-border/80 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((c) => (
            <Card
              key={c.id}
              className="p-5 rounded-2xl border border-border/80 hover:border-emerald-500/50 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-full ring-2 ring-background shadow-xs shrink-0"
                      style={{ backgroundColor: c.color_code || '#10b981' }}
                    />
                    <span className="font-mono text-xs font-bold text-muted-foreground uppercase">
                      {c.code}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-secondary text-emerald-600 dark:text-emerald-400">
                    SLA: {c.sla_hours || 4}h Turnaround
                  </span>
                </div>

                <h3 className="text-lg font-bold text-foreground">
                  {c.name}
                  {c.name_kn && <span className="text-xs font-normal text-muted-foreground block">{c.name_kn}</span>}
                </h3>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  {c.description || 'Segregated municipal solid waste stream with dedicated processing facility.'}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between">
                <span className="font-mono text-xs font-bold" style={{ color: c.color_code || '#10b981' }}>
                  {c.color_code || '#10B981'}
                </span>
                <Link to={`/report?category=${encodeURIComponent(c.id)}`}>
                  <Button variant="outline" size="sm" className="h-8 text-xs font-bold gap-1 rounded-xl">
                    Report This <ArrowRight className="w-3 h-3" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Regulatory Directive Box */}
      <div className="p-6 rounded-3xl bg-secondary/50 border border-border/80 flex flex-col sm:flex-row items-start gap-4">
        <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 shrink-0">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div className="text-xs text-muted-foreground space-y-1.5">
          <strong className="text-foreground text-sm block font-bold">Mandatory Source Segregation Standard</strong>
          <p className="leading-relaxed">
            Per Municipal Solid Waste Management Directives, residential and commercial generators must segregate wet organic waste from recyclable dry matter and hazardous medical waste. In-app photo classification verifies stream integrity before driver fleet collection.
          </p>
        </div>
      </div>
    </div>
  );
};
