type IconProps = { size?: number };

function base(size: number) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
}

export function IconMoon({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M16.5 13.2A6.2 6.2 0 0 1 10.8 6 6.4 6.4 0 1 0 16.5 13.2z" />
    </svg>
  );
}

export function IconSettings({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5" />
    </svg>
  );
}

export function IconClose({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function IconTrash({ size = 18 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M5 7h14M9 7V5h6v2M8 7l.7 12h6.6L16 7" />
    </svg>
  );
}

export function IconSun({ size = 28 }: IconProps) {
  return (
    <svg {...base(size)}>
      <circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none" />
      <path d="M12 3v2.1M12 18.9V21M3 12h2.1M18.9 12H21M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5" />
    </svg>
  );
}

export function IconMoonWeather({ size = 28 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M15.8 14.6A5.6 5.6 0 0 1 10 8.2 6.2 6.2 0 1 0 15.8 16" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconCloud({ size = 28 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M7.5 17.5h9.2a3.3 3.3 0 0 0 .4-6.6 4.6 4.6 0 0 0-8.8 1.5 2.8 2.8 0 0 0-.8 5.1z" />
    </svg>
  );
}

export function IconPartly({ size = 28 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M12 4.2v1.6M7.2 6.2l1.1 1.1M16.8 6.2l-1.1 1.1M5.2 10.2H6.8" />
      <circle cx="12.2" cy="9.2" r="2.2" fill="currentColor" stroke="none" />
      <path d="M8 17.2h8.4a2.9 2.9 0 0 0 .3-5.8 4 4 0 0 0-7.6 1.2 2.5 2.5 0 0 0-1.1 4.6z" />
    </svg>
  );
}

export function IconRain({ size = 28 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M7.5 14.5h9.2a3.3 3.3 0 0 0 .4-6.6 4.6 4.6 0 0 0-8.8 1.5 2.8 2.8 0 0 0-.8 5.1z" />
      <path d="M9 17.2l-.7 2.2M12 17.2l-.7 2.2M15 17.2l-.7 2.2" />
    </svg>
  );
}

export function IconSnow({ size = 28 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M7.5 14h9.2a3.3 3.3 0 0 0 .4-6.6 4.6 4.6 0 0 0-8.8 1.5A2.8 2.8 0 0 0 7.5 14z" />
      <path d="M9 17.4v2.2M12 17.4v2.2M15 17.4v2.2M8.2 18.5l1.6 0M11.2 18.5l1.6 0M14.2 18.5l1.6 0" />
    </svg>
  );
}

export function IconFog({ size = 28 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M5 9.5h14M4 13h16M6 16.5h12" />
    </svg>
  );
}

export function IconThunder({ size = 28 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M7.5 13.5h9.2a3.3 3.3 0 0 0 .4-6.6 4.6 4.6 0 0 0-8.8 1.5 2.8 2.8 0 0 0-.8 5.1z" />
      <path d="M11.2 13.2 9.4 17.4h2.4L10.6 21l4-4.6h-2.3l1.4-3.2z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconBulb({ size = 22 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M9 17.5h6M9.6 17.5a4.6 4.6 0 1 1 4.8 0" />
      <path d="M10 17.5V19a2 2 0 0 0 4 0v-1.5" />
    </svg>
  );
}

export function IconPlug({ size = 22 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M9 8V4M15 8V4" />
      <path d="M8 8h8v3.2a4 4 0 0 1-8 0V8z" />
      <path d="M12 15.2V20" />
    </svg>
  );
}

export function IconDevice({ kind, size = 22 }: { kind: string; size?: number }) {
  if (kind === 'phone') {
    return (
      <svg {...base(size)}>
        <rect x="8" y="3" width="8" height="18" rx="2" />
        <path d="M11 18h2" />
      </svg>
    );
  }
  if (kind === 'tablet') {
    return (
      <svg {...base(size)}>
        <rect x="5" y="3.5" width="14" height="17" rx="2" />
        <path d="M11 17.2h2" />
      </svg>
    );
  }
  if (kind === 'watch') {
    return (
      <svg {...base(size)}>
        <rect x="8" y="6" width="8" height="12" rx="2" />
        <path d="M10 6 11 3h2l1 3M10 18l1 3h2l1-3" />
      </svg>
    );
  }
  return (
    <svg {...base(size)}>
      <rect x="3.5" y="5" width="17" height="11" rx="1.6" />
      <path d="M8 19.5h8" />
    </svg>
  );
}
