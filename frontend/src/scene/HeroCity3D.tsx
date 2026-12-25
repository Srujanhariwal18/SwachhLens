import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { CheckCircle2, MapPin, Pause, Play, ShieldCheck, Truck, X } from 'lucide-react';
import { useThemeMode } from '@/lib/useThemeMode';

export type CityStage = 'reported' | 'community' | 'assigned' | 'verified';

const STAGE_COLORS: Record<CityStage, string> = {
  reported: '#EF4444',
  community: '#F59E0B',
  assigned: '#3B82F6',
  verified: '#16A34A',
};

const STAGE_LABELS: Record<CityStage, string> = {
  reported: 'Reported',
  community: 'Community Supported',
  assigned: 'Assigned',
  verified: 'Verified Clean',
};

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function checkWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

type SelectedInfo =
  | { type: 'bin'; label: string; state: CityStage }
  | { type: 'truck'; id: string; route: string }
  | { type: 'depot' }
  | null;

function CityFallback({ isDark }: { isDark: boolean }) {
  return (
    <div
      role="img"
      aria-label="Isometric illustration of a smart municipal waste collection network"
      className={`relative w-full h-full min-h-[340px] flex items-center justify-center overflow-hidden rounded-3xl border border-border ${
        isDark
          ? 'bg-gradient-to-br from-[#071A14] via-[#0B2B20] to-[#064E3B]'
          : 'bg-gradient-to-br from-[#ECFDF5] via-[#F8FAFC] to-[#D1FAE5]'
      }`}
    >
      <svg viewBox="0 0 560 400" fill="none" className="w-full max-w-md px-6">
        <ellipse cx="280" cy="255" rx="200" ry="96" fill={isDark ? '#0D3425' : '#BBDDC7'} />
        <ellipse cx="280" cy="255" rx="145" ry="70" stroke={isDark ? '#091F17' : '#647A6E'} strokeWidth="24" />
        <ellipse cx="280" cy="255" rx="145" ry="70" stroke={isDark ? '#34D399' : '#16A34A'} strokeWidth="1.5" strokeDasharray="6 8" opacity="0.7" />
        <ellipse cx="280" cy="255" rx="202" ry="98" stroke={isDark ? '#34D399' : '#16A34A'} strokeWidth="2" opacity="0.55" />
        <path d="M280 155 L318 175 L318 238 L280 258 L242 238 L242 175 Z" fill={isDark ? '#0F3F2E' : '#FFFFFF'} stroke={isDark ? '#34D399' : '#16A34A'} strokeWidth="2" />
        <path d="M280 138 L318 158 L280 178 L242 158 Z" fill={isDark ? '#10B981' : '#16A34A'} />
        <circle cx="130" cy="255" r="8" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="225" cy="328" r="8" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="348" cy="324" r="8" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="430" cy="248" r="8" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>
      <div className="absolute top-4 left-4 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card/90 border border-border text-[11px] font-semibold text-foreground shadow-sm">
        <MapPin className="w-3.5 h-3.5 text-red-500" /> Reported
      </div>
      <div className="absolute top-4 right-4 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card/90 border border-border text-[11px] font-semibold text-foreground shadow-sm">
        <Truck className="w-3.5 h-3.5 text-blue-500" /> Dispatched
      </div>
      <div className="absolute bottom-4 left-4 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card/90 border border-border text-[11px] font-semibold text-foreground shadow-sm">
        <ShieldCheck className="w-3.5 h-3.5 text-amber-500" /> Proof Audited
      </div>
      <div className="absolute bottom-4 right-4 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card/90 border border-border text-[11px] font-semibold text-foreground shadow-sm">
        <CheckCircle2 className="w-3.5 h-3.5 text-primary" /> Verified Clean
      </div>
    </div>
  );
}

function TruckUnit({
  id,
  route,
  color,
  direction,
  startAngle,
  paused,
  reducedMotion,
  onSelect,
}: {
  id: string;
  route: string;
  color: string;
  direction: 1 | -1;
  startAngle: number;
  paused: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const angle = useRef(startAngle);

  useFrame((_, delta) => {
    if (!ref.current) return;
    if (!reducedMotion && !paused) angle.current += delta * 0.28 * direction;
    const a = angle.current;
    ref.current.position.set(Math.cos(a) * 5.7, 0, Math.sin(a) * 5.7);
    ref.current.rotation.y = direction === 1 ? -a : -a + Math.PI;
  });

  return (
    <group
      ref={ref}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
      userData={{ id, route }}
    >
      <mesh castShadow position={[0, 0.16, 0]}>
        <boxGeometry args={[0.62, 0.09, 1.32]} />
        <meshStandardMaterial color="#0f2920" roughness={0.7} />
      </mesh>
      <mesh castShadow position={[0, 0.36, 0.42]}>
        <boxGeometry args={[0.58, 0.3, 0.42]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.2} roughness={0.45} />
      </mesh>
      <mesh castShadow position={[0, 0.45, -0.2]}>
        <boxGeometry args={[0.62, 0.46, 0.84]} />
        <meshStandardMaterial color="#dcfce7" roughness={0.5} />
      </mesh>
      {[-0.31, 0.31].map((x) =>
        [-0.4, 0.4].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.1, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 0.07, 12]} />
            <meshStandardMaterial color="#06140f" roughness={0.9} />
          </mesh>
        ))
      )}
      <mesh position={[0, 0.28, 0.64]}>
        <boxGeometry args={[0.42, 0.06, 0.03]} />
        <meshBasicMaterial color="#fef08a" />
      </mesh>
    </group>
  );
}

function CityModel({
  isDark,
  activeStage,
  reducedMotion,
  pausedTrucks,
  onSelect,
}: {
  isDark: boolean;
  activeStage: CityStage | null;
  reducedMotion: boolean;
  pausedTrucks: Record<string, boolean>;
  onSelect: (info: SelectedInfo) => void;
}) {
  const depotRingRef = useRef<THREE.Mesh>(null);
  const scanRef = useRef<THREE.Mesh>(null);
  const scanMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const cityData = useMemo(() => {
    const rng = seededRandom(2026);
    const stages: CityStage[] = ['reported', 'community', 'assigned', 'verified'];
    const bins = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return {
        id: i + 1,
        label: `BIN-${String(i + 1).padStart(2, '0')}`,
        x: Math.cos(a) * 8.0,
        z: Math.sin(a) * 8.0,
        stage: stages[i % 4],
      };
    });
    const buildings = Array.from({ length: 34 }, (_, i) => {
      const a = rng() * Math.PI * 2;
      const r = i < 24 ? 1.8 + Math.sqrt(rng()) * 2.5 : 7.0 + rng() * 0.25;
      return {
        id: i + 1,
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        w: i < 24 ? 0.52 + rng() * 0.55 : 0.4 + rng() * 0.3,
        d: i < 24 ? 0.52 + rng() * 0.55 : 0.4 + rng() * 0.3,
        h: i < 24 ? 0.9 + rng() * 2.4 : 0.65 + rng() * 1.1,
        rot: rng() * Math.PI,
      };
    });
    const trees: { id: number; x: number; z: number; scale: number; color: string }[] = [];
    const shades = ['#15803D', '#16A34A', '#10B981'];
    while (trees.length < 48) {
      const a = rng() * Math.PI * 2;
      const r = 1.4 + rng() * 7.0;
      if (r >= 4.8 && r <= 6.6) continue;
      trees.push({
        id: trees.length + 1,
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        scale: 0.65 + rng() * 0.45,
        color: shades[trees.length % shades.length],
      });
    }
    const lamps = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      return { id: i + 1, x: Math.cos(a) * 6.55, z: Math.sin(a) * 6.55 };
    });
    return { bins, buildings, trees, lamps };
  }, []);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    if (depotRingRef.current) depotRingRef.current.rotation.z += delta * 1.2;
    if (scanRef.current && scanMatRef.current) {
      const t = (state.clock.getElapsedTime() % 4.2) / 4.2;
      const r = 0.6 + t * 8.4;
      scanRef.current.scale.set(r, r, 1);
      scanMatRef.current.opacity = Math.sin((1 - t) * Math.PI) * 0.35;
    }
  });

  const groundColor = isDark ? '#0D3425' : '#BBDDC7';
  const roadColor = isDark ? '#091F17' : '#647A6E';
  const accentColor = isDark ? '#34D399' : '#16A34A';

  return (
    <group position={[0, -0.35, 0]}>
      {/* Ground Platform */}
      <mesh receiveShadow position={[0, -0.2, 0]}>
        <cylinderGeometry args={[8.9, 9.1, 0.4, 64]} />
        <meshStandardMaterial color={groundColor} roughness={0.78} metalness={0.05} />
      </mesh>
      {/* Circular Road */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[5.0, 6.4, 64]} />
        <meshStandardMaterial color={roadColor} roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <ringGeometry args={[5.68, 5.72, 64]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.5} />
      </mesh>
      {/* Outer Perimeter Ring */}
      <mesh position={[0, 0.03, 0]}>
        <torusGeometry args={[8.92, 0.04, 12, 96]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={isDark ? 0.8 : 0.25} />
      </mesh>
      {/* Pulse Scan Ring */}
      <mesh ref={scanRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry args={[0.97, 1.03, 64]} />
        <meshBasicMaterial ref={scanMatRef} color={accentColor} transparent opacity={0.25} depthWrite={false} />
      </mesh>

      {/* Central Depot */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelect({ type: 'depot' });
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = 'auto')}
      >
        <mesh castShadow position={[0, 0.24, 0]}>
          <cylinderGeometry args={[1.05, 1.2, 0.48, 6]} />
          <meshStandardMaterial color={roadColor} roughness={0.65} metalness={0.15} />
        </mesh>
        <mesh castShadow position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.72, 0.86, 1.45, 6]} />
          <meshPhysicalMaterial
            color={isDark ? '#0F3F2E' : '#D1FAE5'}
            transmission={0.68}
            transparent
            opacity={0.86}
            roughness={0.18}
          />
        </mesh>
        <mesh castShadow position={[0, 2.02, 0]}>
          <cylinderGeometry args={[0.8, 0.72, 0.18, 6]} />
          <meshStandardMaterial color={accentColor} roughness={0.35} />
        </mesh>
        <mesh ref={depotRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 2.28, 0]}>
          <torusGeometry args={[0.52, 0.045, 12, 32]} />
          <meshStandardMaterial color="#34D399" emissive="#34D399" emissiveIntensity={0.8} />
        </mesh>
      </group>

      {/* Buildings */}
      {cityData.buildings.map((b) => (
        <mesh key={b.id} castShadow receiveShadow position={[b.x, b.h / 2, b.z]} rotation={[0, b.rot, 0]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial
            color={isDark ? '#14533C' : '#E2F5E9'}
            roughness={0.35}
            metalness={0.1}
            transparent
            opacity={isDark ? 0.78 : 0.85}
          />
        </mesh>
      ))}

      {/* Trees */}
      {cityData.trees.map((t) => (
        <group key={t.id} position={[t.x, 0, t.z]} scale={t.scale}>
          <mesh castShadow position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.055, 0.085, 0.4, 6]} />
            <meshStandardMaterial color="#1f3528" roughness={0.9} />
          </mesh>
          <mesh castShadow position={[0, 0.62, 0]}>
            <coneGeometry args={[0.36, 0.64, 6]} />
            <meshStandardMaterial color={t.color} roughness={0.7} />
          </mesh>
          <mesh castShadow position={[0, 0.98, 0]}>
            <coneGeometry args={[0.24, 0.48, 6]} />
            <meshStandardMaterial color={t.color} roughness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Streetlights */}
      {cityData.lamps.map((lamp) => (
        <group key={lamp.id} position={[lamp.x, 0, lamp.z]}>
          <mesh position={[0, 0.52, 0]}>
            <cylinderGeometry args={[0.024, 0.036, 1.04, 6]} />
            <meshStandardMaterial color={isDark ? '#1f3a30' : '#475569'} metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.06, 0]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial
              color="#FDE68A"
              emissive="#F59E0B"
              emissiveIntensity={isDark ? 1.8 : 0.3}
            />
          </mesh>
        </group>
      ))}

      {/* Interactive Bins */}
      {cityData.bins.map((bin) => {
        const effectiveStage = activeStage || bin.stage;
        const col = STAGE_COLORS[effectiveStage];
        return (
          <group
            key={bin.id}
            position={[bin.x, 0, bin.z]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect({ type: 'bin', label: bin.label, state: effectiveStage });
            }}
            onPointerOver={() => (document.body.style.cursor = 'pointer')}
            onPointerOut={() => (document.body.style.cursor = 'auto')}
          >
            <mesh castShadow position={[0, 0.35, 0]}>
              <cylinderGeometry args={[0.24, 0.18, 0.68, 12]} />
              <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.28} roughness={0.4} />
            </mesh>
            <mesh castShadow position={[0, 0.72, 0]}>
              <cylinderGeometry args={[0.26, 0.26, 0.07, 12]} />
              <meshStandardMaterial color="#0b241b" roughness={0.6} />
            </mesh>
          </group>
        );
      })}

      {/* Animated Collection Vehicles */}
      <TruckUnit
        id="TRK-01"
        route="North Circuit"
        color="#10B981"
        direction={1}
        startAngle={0}
        paused={Boolean(pausedTrucks['TRK-01'])}
        reducedMotion={reducedMotion}
        onSelect={() => onSelect({ type: 'truck', id: 'TRK-01', route: 'North Circuit' })}
      />
      <TruckUnit
        id="TRK-02"
        route="South Corridor"
        color="#3B82F6"
        direction={-1}
        startAngle={Math.PI}
        paused={Boolean(pausedTrucks['TRK-02'])}
        reducedMotion={reducedMotion}
        onSelect={() => onSelect({ type: 'truck', id: 'TRK-02', route: 'South Corridor' })}
      />
    </group>
  );
}

export function HeroCity3D({ activeStage = null }: { activeStage?: CityStage | null }) {
  const { isDark } = useThemeMode();
  const [hasWebGL, setHasWebGL] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [selected, setSelected] = useState<SelectedInfo>(null);
  const [pausedTrucks, setPausedTrucks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setHasWebGL(checkWebGL());
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onMq);

    const onResize = () => setIsMobile(window.innerWidth < 640);
    onResize();
    window.addEventListener('resize', onResize);

    return () => {
      mq.removeEventListener('change', onMq);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  if (!hasWebGL || isMobile) {
    return <CityFallback isDark={isDark} />;
  }

  return (
    <div
      className={`relative w-full h-[410px] sm:h-[460px] lg:h-[500px] rounded-3xl overflow-hidden border border-border shadow-elevated ${
        isDark
          ? 'bg-gradient-to-br from-[#071A14] via-[#0B2A20] to-[#064E3B]'
          : 'bg-gradient-to-br from-[#ECFDF5] via-[#F8FAFC] to-[#D1FAE5]'
      }`}
    >
      <Canvas
        dpr={[1, 2]}
        shadows={{ type: THREE.PCFSoftShadowMap }}
        camera={{ position: [14.5, 10.8, 14.5], fov: 36 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
        onPointerMissed={() => setSelected(null)}
        aria-label="Interactive 3D smart city waste collection visualization"
      >
        <Suspense fallback={null}>
          <ambientLight intensity={isDark ? 0.4 : 0.65} />
          <hemisphereLight args={isDark ? ['#34D399', '#071A14', 0.55] : ['#FFFFFF', '#BBDDC7', 0.85]} />
          <directionalLight
            castShadow
            position={[14, 20, 12]}
            intensity={isDark ? 0.9 : 1.4}
            color={isDark ? '#D1FAE5' : '#FFFBEB'}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          {isDark && <pointLight position={[0, 4, 0]} intensity={1.8} distance={14} color="#34D399" />}
          <CityModel
            isDark={isDark}
            activeStage={activeStage}
            reducedMotion={reducedMotion}
            pausedTrucks={pausedTrucks}
            onSelect={setSelected}
          />
          <OrbitControls
            enablePan={false}
            minDistance={11}
            maxDistance={26}
            maxPolarAngle={Math.PI / 2.2}
            minPolarAngle={Math.PI / 6}
            autoRotate={!reducedMotion && !selected}
            autoRotateSpeed={0.35}
          />
        </Suspense>
      </Canvas>

      {/* Hint pill */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/90 backdrop-blur-md border border-border text-[11px] font-medium text-foreground shadow-sm">
        <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
        <span>
          {activeStage ? `Stage preview: ${STAGE_LABELS[activeStage]}` : 'Drag to orbit • Click bins, trucks or depot'}
        </span>
      </div>

      {/* Bottom Legend */}
      <div className="pointer-events-none absolute bottom-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-full bg-card/90 backdrop-blur-md border border-border text-[10px] font-semibold text-foreground shadow-sm">
          {(['reported', 'community', 'assigned', 'verified'] as CityStage[]).map((st) => (
            <span
              key={st}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full ${
                activeStage === st ? 'bg-primary/15 ring-1 ring-primary' : ''
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STAGE_COLORS[st] }} />
              {STAGE_LABELS[st]}
            </span>
          ))}
        </div>
        <span className="px-2.5 py-1 rounded-full bg-card/85 border border-border text-[10px] text-muted-foreground">
          Visualization preview
        </span>
      </div>

      {/* Floating Info Card */}
      {selected && (
        <div className="absolute top-14 right-3.5 w-60 rounded-2xl bg-card/95 backdrop-blur-xl border border-border shadow-elevated p-4 space-y-2.5 z-20">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="font-display font-bold text-xs text-foreground">
              {selected.type === 'bin' ? selected.label : selected.type === 'truck' ? selected.id : 'Municipal Hub'}
            </span>
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close card"
              className="p-1 rounded-lg hover:bg-secondary text-muted-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {selected.type === 'bin' && (
            <p className="text-xs text-muted-foreground">
              Preview state: <strong className="text-foreground">{STAGE_LABELS[selected.state]}</strong>
            </p>
          )}
          {selected.type === 'truck' && (
            <div className="space-y-2 text-xs">
              <p className="text-muted-foreground">
                Preview route: <strong className="text-foreground">{selected.route}</strong>
              </p>
              <button
                type="button"
                onClick={() => setPausedTrucks((p) => ({ ...p, [selected.id]: !p[selected.id] }))}
                className="w-full h-8 rounded-lg border border-border bg-secondary/60 hover:border-primary text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {pausedTrucks[selected.id] ? <><Play className="w-3 h-3" /> Resume</> : <><Pause className="w-3 h-3" /> Pause</>}
              </button>
            </div>
          )}
          {selected.type === 'depot' && (
            <p className="text-xs text-muted-foreground">
              Coordinates citizen triage, worker dispatch, and officer-verified cleanup evidence.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
