import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Camera, MapPin, Sparkles, Users, ClipboardCheck, ShieldCheck, ArrowRight } from 'lucide-react';

export function CityStory() {
  return <div className="city-art">
    <svg viewBox="0 0 520 420" role="img" aria-label="Illustration of a clean neighborhood with trees, homes and a collection vehicle">
      <defs><pattern id="windows" width="28" height="32" patternUnits="userSpaceOnUse"><rect x="8" y="8" width="9" height="14" rx="2" fill="#e5e6ac"/></pattern></defs>
      <circle cx="280" cy="203" r="170" fill="#dce9bf"/>
      <circle cx="385" cy="86" r="30" fill="#edbd66"/>
      <path d="M30 313Q260 245 495 300L468 380Q220 336 60 396Z" fill="#b5ceab"/>
      <path d="M40 348Q250 279 484 332" stroke="#f7f4df" strokeWidth="42" fill="none"/>
      <path d="M40 348Q250 279 484 332" stroke="#a9bcb0" strokeWidth="2" strokeDasharray="14 12" fill="none"/>
      <rect x="144" y="130" width="92" height="170" rx="7" fill="#48715f"/>
      <rect x="144" y="130" width="92" height="170" fill="url(#windows)"/>
      <rect x="250" y="176" width="107" height="115" rx="6" fill="#f1d19b"/>
      <path d="M242 179L301 130L365 179" fill="#274e40"/>
      <rect x="274" y="206" width="24" height="29" rx="3" fill="#8bab96"/>
      <rect x="320" y="206" width="20" height="29" rx="3" fill="#8bab96"/>
      <rect x="297" y="253" width="24" height="38" rx="3" fill="#416654"/>
      {[92,395,440].map((x,i)=><g key={x}><path d={`M${x} ${285+i*10}v-65`} stroke="#557b59" strokeWidth="7"/><ellipse cx={x} cy={216+i*10} rx="29" ry="42" fill={i%2?'#517f57':'#749950'}/></g>)}
      <g transform="translate(205 299)"><rect width="80" height="35" rx="7" fill="#194e3b"/><path d="M80 8h22l17 19v17H80Z" fill="#c3d478"/><rect x="86" y="13" width="13" height="13" rx="2" fill="#537b6e"/><circle cx="18" cy="42" r="11" fill="#263e35"/><circle cx="97" cy="42" r="11" fill="#263e35"/><path d="m32 12 8-7 8 7m-8-7v19" stroke="#c3d478" strokeWidth="3" fill="none"/></g>
    </svg>
    <div className="city-art-note"><span><ShieldCheck size={20}/></span><div><strong>Every cleanup, accountable.</strong><small>Photo evidence. Officer review.</small></div></div>
    <span className="city-art-caption">A better neighborhood begins with you</span>
  </div>;
}
const stages = [
  {icon:Camera,title:'See it. Report it.',kn:'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ',text:'Add a photo, place the pin and tell us what needs attention. Optional AI photo suggestions help you identify the waste.',to:'/report',cta:'Start a report',tag:'01 / CITIZEN',detail:'Photo reporting + precise location'},
  {icon:Users,title:'One issue. One community.',kn:'ಒಟ್ಟಾಗಿ ಸ್ವಚ್ಛಗೊಳಿಸೋಣ',text:'Find active reports within 50 metres. Sign in to support an existing issue and help the city understand its impact.',to:'/report',cta:'Check nearby reports',tag:'02 / COMMUNITY',detail:'Nearby matching + citizen support'},
  {icon:ClipboardCheck,title:'The right work, first.',kn:'ಆದ್ಯತೆಯ ಕೆಲಸಗಳು',text:'Officers prioritize reports by severity, community support and waiting time, then assign field workers to the cleanup.',to:'/how-it-works',cta:'Explore the process',tag:'03 / CITY TEAM',detail:'Priority queue + worker assignments'},
  {icon:ShieldCheck,title:'Proof you can follow.',kn:'ಸ್ವಚ್ಛತೆಯ ಪ್ರಗತಿ ನೋಡಿ',text:'Workers submit on-site cleanup photos. An officer reviews the latest evidence before closing the report. Follow its progress with your ticket.',to:'/track',cta:'Track your report',tag:'04 / ACCOUNTABILITY',detail:'GPS evidence + independent approval'},
];
export function FeatureJourney({kn}:{kn:boolean}) {
  const [selected,setSelected]=useState(0);
  const stage=stages[selected], Icon=stage.icon;
  return <section className="city-journey" aria-labelledby="journey-title">
    <div className="city-journey-intro"><span className="city-eyebrow"><Sparkles size={14}/> SMALL ACTIONS. VISIBLE CHANGE.</span><h2 id="journey-title">{kn?'ವರದಿಯಿಂದ ಪರಿಹಾರದವರೆಗೆ':'From a street corner to a fresh start.'}</h2><p>One connected journey for residents, field workers and city officers.</p></div>
    <div className="city-journey-tabs" role="tablist" aria-label="Cleanup journey">
      {stages.map((s,i)=><button key={s.tag} id={'step-'+i} role="tab" aria-selected={i===selected} aria-controls="journey-panel" onClick={()=>setSelected(i)}><s.icon size={19}/><span>{kn?s.kn:s.title}</span><ArrowUpRight size={16}/></button>)}
    </div>
    <div id="journey-panel" role="tabpanel" aria-labelledby={'step-'+selected} className="city-journey-panel">
      <div><span className="city-eyebrow">{stage.tag}</span><h3>{kn?stage.kn:stage.title}</h3><p>{stage.text}</p><Link to={stage.to}>{stage.cta}<ArrowRight size={16}/></Link></div>
      <div className="city-feature-symbol"><Icon size={54} strokeWidth={1.3}/><span>{stage.detail}</span><div><MapPin size={14}/> Built around your neighborhood</div></div>
    </div>
  </section>;
}
