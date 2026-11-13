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
  BarChart3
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

  const mapMarkers = filteredBins.map((b) => ({
    id: b.id,
    latitude: typeof b.latitude === 'number' ? b.latitude : parseFloat(String(b.latitude)) || 12.9716,
    longitude: typeof b.longitude === 'number' ? b.longitude : parseFloat(String(b.longitude)) || 77.5946,
    title: `${b.bin_code}: ${b.address_description} (${b.fill_level_percentage}% full)`,
    color: b.fill_level_percentage >= 80 ? '#EF4444' : b.fill_level_percentage >= 50 ? '#F59E0B' : '#10B981',
    status: b.status,
  }));

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-8 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-linear-to-r from-emerald-600/10 via-emerald-600/5 to-transparent border border-emerald-600/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2">
            <Cpu className="w-3.5 h-3.5" />
            <span>IoT Sensor Telemetry Network</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Bengaluru Smart Waste Bins
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
            Live ultrasonic sensor monitoring across municipal public bins. Ultrasonic telemetry automatically triggers fleet compactor dispatches when fill level reaches 80%.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh Telemetry
          </Button>
          <Link to="/report">
            <Button size="sm" className="font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20">
              Report Overflow <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4 rounded-2xl">
          <div className="text-xs text-muted-foreground font-medium">Monitored Bins</div>
          <div className="text-2xl font-black text-foreground mt-1 font-mono">{bins.length}</div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Live GPS sensors
          </div>
        </Card>

        <Card className="p-4 rounded-2xl">
          <div className="text-xs text-muted-foreground font-medium">Active & Available</div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono">{activeBinsCount}</div>
          <div className="text-[11px] text-muted-foreground mt-1">&lt; 80% capacity</div>
        </Card>

        <Card className="p-4 rounded-2xl">
          <div className="text-xs text-muted-foreground font-medium">Overflow Critical</div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 font-mono">{fullBinsCount}</div>
          <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Auto-dispatch queue
          </div>
        </Card>

        <Card className="p-4 rounded-2xl">
          <div className="text-xs text-muted-foreground font-medium">Avg Sensor Latency</div>
          <div className="text-2xl font-black text-foreground mt-1 font-mono">1.2s</div>
          <div className="text-[11px] text-muted-foreground mt-1">Real-time webhook</div>
        </Card>
      </div>

      {/* Interactive Map */}
      <Card className="overflow-hidden rounded-3xl border border-border/80 shadow-md">
        <div className="p-4 bg-card border-b border-border/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-600" />
            <span className="font-bold text-sm text-foreground">Spatial IoT Telemetry Radar</span>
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
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by bin code or street..."
            className="pl-9 rounded-xl text-xs"
          />
        </div>

        <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-xl w-full sm:w-auto border border-border/60">
          {(['all', 'active', 'full', 'maintenance'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setStatusFilter(mode)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                statusFilter === mode
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Bins Bento Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-card border border-border/80 animate-pulse" />
          ))}
        </div>
      ) : filteredBins.length === 0 ? (
        <div className="py-12 text-center text-sm text-muted-foreground bg-card rounded-3xl border border-border/60 p-6">
          <Trash2 className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-40" />
          No smart bins match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBins.map((bin) => {
            const isCritical = bin.fill_level_percentage >= 80;
            const isMedium = bin.fill_level_percentage >= 50 && bin.fill_level_percentage < 80;
            return (
              <Card
                key={bin.id}
                className="p-5 rounded-2xl border border-border/80 hover:border-emerald-500/50 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-secondary text-foreground">
                      {bin.bin_code}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                        bin.status === 'full' || isCritical
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : bin.status === 'maintenance'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {bin.status}
                    </span>
                  </div>

                  <h3 className="font-bold text-base text-foreground mt-1 line-clamp-1">
                    {bin.address_description}
                  </h3>

                  {/* Ultrasonic Fill Meter */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-muted-foreground">Fill Level:</span>
                      <span
                        className={`font-mono font-bold ${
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
                    {bin.last_cleaned_at ? `Cleaned ${formatDate(bin.last_cleaned_at)}` : 'Recently cleaned'}
                  </span>
                  <Link
                    to={`/report?landmark=${encodeURIComponent(bin.address_description)}`}
                    className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-0.5"
                  >
                    Flag issue &rarr;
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
