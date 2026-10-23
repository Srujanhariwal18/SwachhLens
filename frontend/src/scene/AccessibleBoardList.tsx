import { useBoardInteraction } from '../hooks/useBoardInteraction';
import { generateDeterministicCity, REPORT_STATES } from '../lib/constants';
import { X, Truck, ShieldCheck, Trash2, Home } from 'lucide-react';
import { useMemo } from 'react';

export function AccessibleBoardList() {
  const {
    isKeyboardListOpen,
    setIsKeyboardListOpen,
    selectTarget,
    binOverrides,
    deletedBinIds,
    deleteBin,
    restoreAllBins,
  } = useBoardInteraction();
  const { bins, buildings } = useMemo(() => generateDeterministicCity(), []);
  const activeBins = useMemo(
    () => bins.filter((b) => !deletedBinIds.includes(b.id)),
    [bins, deletedBinIds]
  );

  if (!isKeyboardListOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="Accessible list of board bins, trucks and municipal depot"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    >
      <div
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto glass-panel p-6 rounded-panel space-y-5"
        data-lenis-prevent
      >
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="space-y-0.5">
            <h2 className="font-headline font-bold text-base text-ink">
              Bins, trucks and depot
            </h2>
            <p className="text-xs text-muted">
              Accessible control list for all interactive objects on the board.
            </p>
          </div>
          <button
            onClick={() => setIsKeyboardListOpen(false)}
            aria-label="Close interactive board list"
            className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-glass"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section 1: Central Depot */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-muted">Municipal depot</span>
          <button
            onClick={() => {
              selectTarget({
                type: 'depot',
                id: 'central-depot',
                title: 'Municipal Central Depot',
                position3D: [0, 2.2, 0],
              });
              setIsKeyboardListOpen(false);
            }}
            className="w-full p-3 rounded-card glass-card flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-state-verified" />
              <div>
                <span className="block text-xs font-bold text-ink">Central Depot (Supervisor Desk)</span>
                <span className="text-[11px] text-muted">Inspect proofs & verify all collections</span>
              </div>
            </div>
            <span className="text-xs font-semibold text-accent">Open card</span>
          </button>
        </div>

        {/* Section 2: Trucks */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-muted">Collection trucks</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              onClick={() => {
                selectTarget({
                  type: 'truck',
                  id: 'TRK-01',
                  title: 'Compactor Alpha (TRK-01)',
                  position3D: [5.8, 0.8, 0],
                  data: {
                    driverName: 'Rajesh M.',
                    ward: 'Ward 1',
                    route: 'North Promenade Circuit',
                  },
                });
                setIsKeyboardListOpen(false);
              }}
              className="p-3 rounded-card glass-card flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-accent" />
                <div>
                  <span className="block text-xs font-bold text-ink">Compactor Alpha</span>
                  <span className="text-[11px] text-muted">Driver Rajesh M.</span>
                </div>
              </div>
            </button>

            <button
              onClick={() => {
                selectTarget({
                  type: 'truck',
                  id: 'TRK-02',
                  title: 'Compactor Beta (TRK-02)',
                  position3D: [-5.8, 0.8, 0],
                  data: {
                    driverName: 'Kiran P.',
                    ward: 'Ward 1',
                    route: 'Transit & Pier Line',
                  },
                });
                setIsKeyboardListOpen(false);
              }}
              className="p-3 rounded-card glass-card flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-state-assigned" />
                <div>
                  <span className="block text-xs font-bold text-ink">Compactor Beta</span>
                  <span className="text-[11px] text-muted">Driver Kiran P.</span>
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Section 3: Bins */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">
              {activeBins.length} ward bins {deletedBinIds.length > 0 && `(${deletedBinIds.length} deleted)`}
            </span>
            {deletedBinIds.length > 0 && (
              <button
                type="button"
                onClick={restoreAllBins}
                className="text-[11px] text-accent hover:underline flex items-center gap-1 font-semibold"
              >
                <span>Restore deleted bins</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {activeBins.map((b) => {
              const state = binOverrides[b.id] || b.initialState;
              const cfg = REPORT_STATES[state];

              return (
                <div
                  key={b.id}
                  onClick={() => {
                    selectTarget({
                      type: 'bin',
                      id: b.id,
                      title: b.label,
                      position3D: [b.x, 1.1, b.z],
                      data: {
                        ward: b.ward,
                        state,
                      },
                    });
                    setIsKeyboardListOpen(false);
                  }}
                  className="p-2.5 rounded-card glass-card flex flex-col gap-1 text-left cursor-pointer hover:border-accent transition-all group"
                  role="button"
                  tabIndex={0}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-ink">{b.label}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteBin(b.id);
                      }}
                      className="p-1 rounded text-muted hover:text-state-reported hover:bg-state-reported/10 transition-colors"
                      title={`Delete ${b.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span
                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full inline-block self-start"
                    style={{ backgroundColor: cfg.badgeBg, color: cfg.badgeText }}
                  >
                    {state}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
