import type { SVGProps } from 'react'

type IconName = 'arrow' | 'check' | 'pause' | 'play' | 'file' | 'download' | 'reset' | 'clock' | 'alert'

type IconProps = SVGProps<SVGSVGElement> & { name: IconName }

export function Icon({ name, ...props }: IconProps) {
  const shape = {
    arrow: <><path d="M4 10h11"/><path d="m11 6 4 4-4 4"/></>,
    check: <path d="m4.5 10 3.5 3.5 7.5-7.5"/>,
    pause: <><path d="M7 5v10"/><path d="M13 5v10"/></>,
    play: <path d="m7 4 9 6-9 6z"/>,
    file: <><path d="M5 2.75h7l3 3V17.25H5z"/><path d="M12 2.75v4h3M7.5 10h5M7.5 13h5"/></>,
    download: <><path d="M10 3v9m-3.5-3.5L10 12l3.5-3.5M4 13v3.5h12V13"/></>,
    reset: <><path d="M4.5 8a6 6 0 1 1 .4 5.6"/><path d="M4.5 4.5V8h3.7"/></>,
    clock: <><circle cx="10" cy="10" r="6.5"/><path d="M10 6.5v3.75l2.5 1.4"/></>,
    alert: <><circle cx="10" cy="10" r="7"/><path d="M10 6.5v4m0 3h.01"/></>,
  }[name]
  return <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{shape}</svg>
}

export function WindMark() {
  return (
    <svg viewBox="0 0 46 36" width="37" height="29" fill="currentColor" aria-hidden="true">
      <path d="M3 12C10 4 16 5 24 8c7 3 12 3 19-4-2 9-10 12-19 8C16 9 11 8 3 12Z"/>
      <path d="M2 21c8-8 15-7 23-4 7 3 12 2 18-3-3 8-11 10-20 7-8-3-13-4-21 0Z"/>
      <path d="M0 31c8-9 15-8 23-5 7 3 11 3 17-2-3 8-10 9-19 6-8-3-13-4-21 1Z"/>
    </svg>
  )
}

export function Breeze() {
  return (
    <svg className="breeze" viewBox="0 0 360 54" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="breeze-ink" x1="0" x2="360" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#153dff" stopOpacity="0"/>
          <stop offset=".17" stopColor="#153dff"/>
          <stop offset=".67" stopColor="#153dff"/>
          <stop offset="1" stopColor="#153dff" stopOpacity="0"/>
        </linearGradient>
      </defs>
      <path d="M1 44C61 3 94 14 147 32s70 13 115-11c35-19 61-25 97-5" stroke="url(#breeze-ink)" strokeWidth="2.3" strokeLinecap="round"/>
    </svg>
  )
}
