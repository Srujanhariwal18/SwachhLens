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
  Sparkles,
  BarChart3,
  Radio,
  SlidersHorizontal,
  Flame,
  ShieldCheck,
  Zap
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
    <div className="max-w-6xl mx-auto py-6 sm:py-8 space-y-8 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-emerald-600/15 via-emerald-600/5 to-transparent border border-emerald-600/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2.5">
            <Cpu className="w-3.5 h-3.5" />
            <span>IoT Sensor Telemetry Network</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-display">
            Bengaluru Smart Waste Bins
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl leading-relaxed">
            Live ultrasonic sensor monitoring across municipal public bins. Ultrasonic telemetry automatically triggers fleet compactor dispatches when fill level reaches 80%.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5 text-xs font-bold rounded-xl cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh Telemetry
          </Button>
          <Link to="/report">
            <Button size="sm" className="font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 rounded-xl px-4 py-2 cursor-pointer">
              Report Overflow <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics Bento Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <Card className="p-5 rounded-3xl border border-border/80 shadow-xs">
          <div className="text-xs text-muted-foreground font-medium flex items-center justify-between">
            <span>Monitored Bins</span>
            <Cpu className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-foreground mt-1.5 font-mono">{bins.length}</div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1 font-semibold">
            <CheckCircle2 className="w-3 h-3" /> Live ultrasonic nodes
          </div>
        </Card>

        <Card className="p-5 rounded-3xl border border-border/80 shadow-xs">
          <div className="text-xs text-muted-foreground font-medium flex items-center justify-between">
            <span>Normal & Safe</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 font-mono">{activeBinsCount}</div>
          <div className="text-[11px] text-muted-foreground mt-1 font-mono">&lt; 80% Capacity</div>
        </Card>

        <Card className="p-5 rounded-3xl border border-border/80 shadow-xs">
          <div className="text-xs text-muted-foreground font-medium flex items-center justify-between">
            <span>Overflow Critical</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 mt-1.5 font-mono">{fullBinsCount}</div>
          <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1 font-semibold">
            <Radio className="w-3 h-3 animate-pulse" /> Auto-dispatch active
          </div>
        </Card>

        <Card className="p-5 rounded-3xl border border-border/80 shadow-xs">
          <div className="text-xs text-muted-foreground font-medium flex items-center justify-between">
            <span>Sensor Latency</span>
            <Zap className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-foreground mt-1.5 font-mono">1.2s</div>
          <div className="text-[11px] text-muted-foreground mt-1 font-mono">Real-time webhook</div>
        </Card>
      </div>

      {/* Interactive Map */}
      <Card className="overflow-hidden rounded-3xl border border-border/80 shadow-md">
        <div className="p-4 bg-card border-b border-border/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-600" />
            <span className="font-bold text-sm text-foreground font-display">Spatial IoT Telemetry Radar</span>
          </div>
          <span className="text-xs font-mono text-muted-foreground">Showing {filteredBins.length} locations</span>
        </div>
        <MapView
          center={[12.9716, 77.5946]}
          zoom={13}
          markers={mapMarkers}
          className="h-80 w-full"
        />
      </Card>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by bin code, location or street..."
            className="pl-10 rounded-2xl text-xs h-10 bg-card"
          />
        </div>

        <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-2xl border border-border/60 self-start sm:self-auto overflow-x-auto">
          {[
            { id: 'all', label: 'All Bins', count: bins.length },
            { id: 'active', label: 'Normal (<80%)', count: activeBinsCount },
            { id: 'full', label: 'Critical (≥80%)', count: fullBinsCount },
            { id: 'maintenance', label: 'Maintenance', count: maintenanceBinsCount },
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => setStatusFilter(mode.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === mode.id
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>{mode.label}</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-secondary text-muted-foreground font-bold">
                {mode.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Bins Bento Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-56 rounded-3xl bg-card border border-border/80 animate-pulse" />
          ))}
        </div>
      ) : filteredBins.length === 0 ? (
        <div className="py-14 text-center text-sm text-muted-foreground bg-card rounded-3xl border border-border/70 p-8 shadow-xs">
          <Trash2 className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
          <div className="font-bold text-foreground">No smart bins match your filter</div>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Try adjusting your search query or switching to 'All Bins' to see citywide telemetry.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBins.map((bin) => {
            const isCritical = bin.fill_level_percentage >= 80;
            const isMedium = bin.fill_level_percentage >= 50 && bin.fill_level_percentage < 80;
            return (
              <Card
                key={bin.id}
                className="p-6 rounded-3xl border border-border/80 hover:border-emerald-500/50 hover:shadow-lg transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-secondary text-foreground border border-border/60">
                      {bin.bin_code}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1.5 ${
                        bin.status === 'full' || isCritical
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : bin.status === 'maintenance'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        bin.status === 'full' || isCritical ? 'bg-rose-500 animate-ping' : 'bg-emerald-500'
                      }`} />
                      {bin.status}
                    </span>
                  </div>

                  <h3 className="font-bold text-base text-foreground mt-1 line-clamp-1 font-display">
                    {bin.address_description}
                  </h3>

                  {/* Ultrasonic Fill Meter */}
                  <div className="mt-5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <BarChart3 className="w-3.5 h-3.5" />
                        Fill Telemetry:
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          isCritical ? 'text-rose-600' : isMedium ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      >
                        {bin.fill_level_percentage}% ({bin.capacity_liters}L)
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-secondary overflow-hidden shadow-inner">
                      <div
                        className={`h-full transition-all duration-500 rounded-full ${
                          isCritical ? 'bg-rose-500' : isMedium ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(bin.fill_level_percentage, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {bin.last_cleaned_at ? `Cleaned ${formatDate(bin.last_cleaned_at)}` : 'Recently sanitized'}
                  </span>
                  <Link
                    to={`/report?landmark=${encodeURIComponent(bin.address_description)}`}
                    className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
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

