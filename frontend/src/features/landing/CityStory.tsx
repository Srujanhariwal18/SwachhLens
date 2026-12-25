import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Camera, MapPin, Sparkles, Users, ClipboardCheck, ShieldCheck, ArrowRight } from 'lucide-react';
import type { CityStage } from '@/scene/HeroCity3D';

const STAGES: {
  id: CityStage;
  icon: typeof Camera;
  title: string;
  kn: string;
  text: string;
  to: string;
  cta: string;
  tag: string;
  detail: string;
}[] = [
  {
    id: 'reported',
    icon: Camera,
    title: 'Report Waste',
    kn: 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ',
    text: 'Add a photo, place the pin and tell us what needs attention. Optional AI photo suggestions help identify waste type.',
    to: '/report',
    cta: 'Start a report',
    tag: '01 / CITIZEN',
    detail: 'Photo reporting + precise GPS location',
  },
  {
    id: 'community',
    icon: Users,
    title: 'Nearby Matching',
    kn: 'ಒಟ್ಟಾಗಿ ಸ್ವಚ್ಛಗೊಳಿಸೋಣ',
    text: 'Find active reports within 50 metres. Sign in to support an existing issue and help prioritize real community impact.',
    to: '/report',
    cta: 'Check nearby reports',
    tag: '02 / COMMUNITY',
    detail: 'Duplicate detection + citizen support',
  },
  {
    id: 'assigned',
    icon: ClipboardCheck,
    title: 'Collection Assigned',
    kn: 'ಆದ್ಯತೆಯ ಕೆಲಸಗಳು',
    text: 'Officers prioritize reports by severity, community support and waiting time, then schedule cleanup work.',
    to: '/how-it-works',
    cta: 'Explore the process',
    tag: '03 / CITY TEAM',
    detail: 'Priority queue + triage scoring',
  },
  {
    id: 'verified',
    icon: ShieldCheck,
    title: 'Cleanup Verified',
    kn: 'ಸ್ವಚ್ಛತೆಯ ಪ್ರಗತಿ ನೋಡಿ',
    text: 'On-site cleanup photos are reviewed independently before a report is marked resolved. Track progress with your ticket.',
    to: '/track',
    cta: 'Track your report',
    tag: '04 / ACCOUNTABILITY',
    detail: 'Photographic evidence + officer approval',
  },
];

export function FeatureJourney({
  kn,
  onStageChange,
}: {
  kn: boolean;
  onStageChange?: (stage: CityStage | null) => void;
}) {
  const [selected, setSelected] = useState(0);
  const stage = STAGES[selected];
  const Icon = stage.icon;

  const select = (idx: number) => {
    setSelected(idx);
    onStageChange?.(STAGES[idx].id);
  };

  return (
    <section className="city-journey" aria-labelledby="journey-title">
      <div className="city-journey-intro">
        <span className="city-eyebrow">
          <Sparkles size={14} /> {kn ? 'ಸಣ್ಣ ಕ್ರಿಯೆಗಳು. ಸ್ಪಷ್ಟ ಬದಲಾವಣೆ.' : 'HOW IT WORKS'}
        </span>
        <h2 id="journey-title">
          {kn ? 'ವರದಿಯಿಂದ ಪರಿಹಾರದವರೆಗೆ' : 'Four transparent stages from report to cleanup.'}
        </h2>
        <p>
          {kn
            ? 'ನಾಗರಿಕರು, ಸಿಬ್ಬಂದಿ ಮತ್ತು ಅಧಿಕಾರಿಗಳಿಗಾಗಿ ಒಂದೇ ಸಂಪರ್ಕಿತ ಪ್ರಕ್ರಿಯೆ.'
            : 'Interact with any stage below to synchronize the 3D smart city visualization above.'}
        </p>
      </div>

      <div className="city-journey-tabs" role="tablist" aria-label="Cleanup journey">
        {STAGES.map((s, i) => (
          <button
            key={s.tag}
            id={'step-' + i}
            role="tab"
            aria-selected={i === selected}
            aria-controls="journey-panel"
            onClick={() => select(i)}
            onMouseEnter={() => onStageChange?.(s.id)}
            onMouseLeave={() => onStageChange?.(null)}
          >
            <s.icon size={18} />
            <span>{kn ? s.kn : s.title}</span>
            <ArrowUpRight size={15} />
          </button>
        ))}
      </div>

      <div id="journey-panel" role="tabpanel" aria-labelledby={'step-' + selected} className="city-journey-panel">
        <div>
          <span className="city-eyebrow">{stage.tag}</span>
          <h3>{kn ? stage.kn : stage.title}</h3>
          <p>{stage.text}</p>
          <Link to={stage.to}>
            {stage.cta}
            <ArrowRight size={16} />
          </Link>
        </div>
        <div className="city-feature-symbol">
          <Icon size={48} strokeWidth={1.4} />
          <span>{stage.detail}</span>
          <div>
            <MapPin size={14} /> Built around transparent municipal workflows
          </div>
        </div>
      </div>
    </section>
  );
}
