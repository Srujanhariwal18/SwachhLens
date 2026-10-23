import { useEffect, useState, useRef } from 'react';
import { BinState, REPORT_STATES } from '../lib/constants';
import { AlertCircle, Truck, Camera, CheckCircle2, ListFilter, Activity } from 'lucide-react';
import { useBoardInteraction } from '../hooks/useBoardInteraction';

interface SceneHUDProps {
  counts: Record<BinState, number>;
  activeForcedState: BinState | null;
  totalActiveBins?: number;
}

export function SceneHUD({ counts, activeForcedState, totalActiveBins = 12 }: SceneHUDProps) {
  const { setIsKeyboardListOpen } = useBoardInteraction();

  // Track previous counts to flash/pulse real-time telemetry changes
  const prevCountsRef = useRef<Record<BinState, number>>(counts);
  const [pulseState, setPulseState] = useState<BinState | null>(null);

  useEffect(() => {
    // Check if any state changed
    const states: BinState[] = ['Reported', 'Assigned', 'Proof uploaded', 'Verified'];
    for (const s of states) {
      if (counts[s] !== prevCountsRef.current[s]) {
        setPulseState(s);
        const timer = setTimeout(() => setPulseState(null), 700);
        prevCountsRef.current = { ...counts };
        return () => clearTimeout(timer);
      }
    }
    prevCountsRef.current = { ...counts };
  }, [counts]);

  const items: { state: BinState; label: string; icon: any }[] = [
    { state: 'Reported', label: 'Reported', icon: AlertCircle },
    { state: 'Assigned', label: 'Assigned', icon: Truck },
    { state: 'Proof uploaded', label: 'Proof uploaded', icon: Camera },
    { state: 'Verified', label: 'Verified', icon: CheckCircle2 },
  ];

  return (
    <aside
      aria-label="Real-time municipal bin status telemetry"
      className="hidden md:flex fixed bottom-5 right-5 z-20 pointer-events-auto"
    >
      {/* High-End Double-Bezel Architecture */}
      <div className="rounded-full p-1 bg-white/[0.04] border border-white/[0.09] shadow-[0_20px_50px_rgba(0,0,0,0.55)] ring-1 ring-white/[0.06] backdrop-blur-xl">
        <div className="glass-panel rounded-full px-3.5 py-1.5 flex items-center gap-3 text-xs border-0">
          {/* Real-time Live Telemetry Header */}
          <div className="flex items-center gap-2 pr-3 border-r border-line/80 font-headline font-bold text-ink">
            <div className="relative flex items-center justify-center w-2.5 h-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-accent animate-ping absolute opacity-70" />
              <span className="w-2 h-2 rounded-full bg-accent relative" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="tracking-tight text-ink font-extrabold">Ward 1 Live</span>
              <span className="text-[10px] text-muted font-mono font-medium hidden lg:inline">
                ({totalActiveBins} Active)
              </span>
            </div>
          </div>

          {/* Real-time State Telemetry Pills */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {items.map(({ state, label, icon: Icon }) => {
              const cfg = REPORT_STATES[state];
              const count = counts[state] ?? 0;
              const isHighlighted = activeForcedState === state;
              const isPulsing = pulseState === state;

              return (
                <div
                  key={state}
                  title={`Live telemetry: ${count} bins in ${label}`}
                  className={`flex items-center gap-1.5 py-1 px-2.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                    isHighlighted
                      ? 'bg-glass font-bold shadow-md ring-1 ring-accent/60 scale-[1.04]'
                      : isPulsing
                      ? 'bg-accent/15 scale-[1.05] shadow-sm'
                      : 'hover:bg-glass/60'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full flex-shrink-0 transition-transform duration-300 ${
                      isPulsing ? 'scale-125' : 'scale-100'
                    }`}
                    style={{ backgroundColor: cfg.color }}
                  />
                  <Icon className="w-3.5 h-3.5" style={{ color: cfg.color }} />
                  <span className="text-muted hidden xl:inline text-[11px] font-medium">{label}</span>
                  <span
                    key={`${state}-${count}`}
                    className={`font-mono font-bold text-xs ml-0.5 transition-all duration-300 ${
                      isPulsing ? 'text-accent scale-110' : 'text-ink'
                    }`}
                  >
                    {count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Accessible Drawer Button */}
          <button
            onClick={() => setIsKeyboardListOpen(true)}
            aria-label="Open accessible board list"
            title="Open accessible list of all bins, trucks and depot"
            className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-glass transition-colors border-l border-line/70 pl-2.5 flex items-center gap-1 group"
          >
            <ListFilter className="w-3.5 h-3.5 group-hover:scale-110 transition-transform duration-200" />
          </button>
        </div>
      </div>
    </aside>
  );
}
