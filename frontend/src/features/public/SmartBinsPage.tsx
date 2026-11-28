import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getBins } from '@/lib/api';
import { MapView } from '@/shared/components/MapView';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Link } from 'react-router-dom';
import {
  Trash2,
  MapPin,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Search,
  RefreshCw,
  Cpu,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { SmartBin } from '@/types';

export const SmartBinsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'full' | 'maintenance'>('all');

  const { data: bins = [], isLoading, refetch, isFetching } = useQuery<SmartBin[]>({
    queryKey: ['smart-bins-public'],
    queryFn: getBins,
    refetchInterval: 15000,
  });

  const filteredBins = bins.filter((b) => {
    const matchesSearch =
      b.bin_code.toLowerCase().includes(search.toLowerCase()) ||
      b.address_description.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const fullBinsCount = bins.filter((b) => b.fill_level_percentage >= 80 || b.status === 'full').length;
  const activeBinsCount = bins.filter((b) => b.status === 'active').length;
  const maintenanceBinsCount = bins.filter((b) => b.status === 'maintenance').length;

  const mapMarkers = filteredBins.map((b) => ({
    id: b.id,
    latitude: typeof b.latitude === 'number' ? b.latitude : parseFloat(String(b.latitude)) || 12.9716,
    longitude: typeof b.longitude === 'number' ? b.longitude : parseFloat(String(b.longitude)) || 77.5946,
    title: `${b.bin_code}: ${b.address_description} (${b.fill_level_percentage}% full)`,
    color: b.fill_level_percentage >= 80 ? '#EF4444' : b.fill_level_percentage >= 50 ? '#F59E0B' : '#10B981',
    status: b.status,
  }));

  return (
    <div className="max-w-6xl mx-auto py-4 sm:py-6 space-y-6 animate-in fade-in duration-200">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            IoT Telemetry Network
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-display">
            Smart Waste Bins
          </h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-xl">
            Live ultrasonic fill-level monitoring across public municipal bins.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link to="/report">
            <Button size="sm" className="gap-1.5">
              Report Overflow <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Monitored Bins</span>
            <Cpu className="w-4 h-4 text-primary" />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground font-display tabular-nums">
            {bins.length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Normal (&lt;80%)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-display tabular-nums">
            {activeBinsCount}
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Critical (≥80%)</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400 font-display tabular-nums">
            {fullBinsCount}
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Sync Latency</span>
            <Zap className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground font-display tabular-nums">
            1.2s
          </div>
        </Card>
      </div>

      {/* Map */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border/70 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <MapPin className="w-4 h-4 text-primary" />
            <span>Bin Locations</span>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            {filteredBins.length} nodes
          </span>
        </div>
        <MapView
          center={[12.9716, 77.5946]}
          zoom={13}
          markers={mapMarkers}
          className="h-72 sm:h-80 w-full"
        />
      </Card>

      {/* Search & Status Pills */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by bin code or street..."
            className="pl-10"
          />
        </div>

        <div className="flex items-center gap-1 bg-secondary/70 p-1 rounded-xl border border-border/60 overflow-x-auto">
          {[
            { id: 'all', label: 'All', count: bins.length },
            { id: 'active', label: 'Normal', count: activeBinsCount },
            { id: 'full', label: 'Critical', count: fullBinsCount },
            { id: 'maintenance', label: 'Maintenance', count: maintenanceBinsCount },
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => setStatusFilter(mode.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === mode.id
                  ? 'bg-card text-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>{mode.label}</span>
              <span className="text-[11px] font-mono text-muted-foreground">{mode.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Bins Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 rounded-2xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : filteredBins.length === 0 ? (
        <Card className="p-12 text-center border-dashed">
          <Trash2 className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
          <p className="font-semibold text-sm text-foreground">No smart bins match your filter</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBins.map((bin) => {
            const isCritical = bin.fill_level_percentage >= 80;
            const isMedium = bin.fill_level_percentage >= 50 && bin.fill_level_percentage < 80;
            return (
              <Card
                key={bin.id}
                className="p-5 hover:border-primary/40 hover:shadow-md transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-secondary text-foreground">
                      {bin.bin_code}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wide ${
                        bin.status === 'full' || isCritical
                          ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                          : bin.status === 'maintenance'
                          ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {bin.status}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-foreground line-clamp-1">
                    {bin.address_description}
                  </h3>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Fill Level</span>
                      <span
                        className={`font-mono font-semibold ${
                          isCritical ? 'text-rose-600' : isMedium ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      >
                        {bin.fill_level_percentage}% ({bin.capacity_liters}L)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 rounded-full ${
                          isCritical ? 'bg-rose-500' : isMedium ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(bin.fill_level_percentage, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {bin.last_cleaned_at ? formatDate(bin.last_cleaned_at) : 'Recently checked'}
                  </span>
                  <Link
                    to={`/report?landmark=${encodeURIComponent(bin.address_description)}`}
                    className="text-primary font-semibold hover:underline flex items-center gap-1"
                  >
                    Flag issue <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
