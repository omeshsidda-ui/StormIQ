import dynamic from 'next/dynamic';
import type { CSSProperties, PointerEvent } from 'react';
import type { Lang } from './copy';
import { homeCopy } from './homeCopy';
import './glass-nav.css';

// The package reads navigator during render. Only the effect needs client rendering.
const LiquidGlass = dynamic(() => import('liquid-glass-react'), { ssr: false });
const positions = ['home', 'alerts', 'location', 'settings'] as const;
const center = { x: 0, y: 0 };
const glassStyle = { position: 'absolute', top: '50%', left: '50%', width: '100%', height: '100%' } as const;
export type Tab = typeof positions[number];

const icons = {
  home: 'M3.8 11 12 4l8.2 7M5.8 9.6v9.1a1 1 0 0 0 1 1h3.3v-5.2h3.8v5.2h3.3a1 1 0 0 0 1-1V9.6',
  alerts: 'M6 10a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 14 6 10Zm3.5 8a2.5 2.5 0 0 0 5 0',
  location: 'M19 10c0 4.9-7 10.2-7 10.2S5 14.9 5 10a7 7 0 1 1 14 0Zm-4.6 0a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0Z',
  settings: 'M10 3.9h4l.6 2.2 1.5.9 2.2-.6 2 3.4-1.6 1.6v1.8l1.6 1.6-2 3.4-2.2-.6-1.5.9-.6 2.2h-4l-.6-2.2-1.5-.9-2.2.6-2-3.4 1.6-1.6v-1.8L3.7 9.8l2-3.4 2.2.6 1.5-.9.6-2.2Zm4.7 8.4a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0Z',
};

// Sliding selection and pointer-position highlight adapted from Christophery's tabbar (MIT).
function moveHighlight(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return;
  const { currentTarget, clientX, clientY } = event;
  const rect = currentTarget.getBoundingClientRect();
  currentTarget.style.setProperty('--rim-x', `${clientX - rect.left}px`);
  currentTarget.style.setProperty('--rim-y', `${clientY - rect.top}px`);
}

function resetHighlight(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty('--rim-x');
  event.currentTarget.style.removeProperty('--rim-y');
}

export default function GlassNav({ active, onChange, lang }: {
  active: Tab;
  onChange: (tab: Tab) => void;
  lang: Lang;
}) {
  const t = homeCopy[lang];

  return <nav className="glass-nav" aria-label={t.navigation} onPointerMove={moveHighlight} onPointerLeave={resetHighlight}>
    <div className="glass-nav-refraction" aria-hidden="true">
      <LiquidGlass
        className="glass-nav-effect"
        style={glassStyle}
        displacementScale={16}
        blurAmount={0.38}
        saturation={125}
        aberrationIntensity={0}
        elasticity={0}
        globalMousePos={center}
        mouseOffset={center}
        padding="0"
      >
        <span />
      </LiquidGlass>
    </div>
    <div className="glass-nav-tabs" style={{ '--active-tab': positions.indexOf(active) } as CSSProperties}>
      {positions.map(tab => <button key={tab} type="button" aria-current={active === tab ? 'page' : undefined} onClick={() => onChange(tab)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[tab]} /></svg>
        <span>{t[tab]}</span>
      </button>)}
    </div>
  </nav>;
}
