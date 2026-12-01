interface BrandIconProps {
  className?: string;
}

export function BrandIcon({ className = 'w-7 h-7' }: BrandIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      data-testid="cronofit-brand-icon"
      className={className}
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="7"
        className="fill-slate-900 dark:fill-slate-800 stroke-slate-800 dark:stroke-slate-700"
        strokeWidth="1.2"
      />
      <line x1="11" y1="5" x2="11" y2="27" className="stroke-slate-800 dark:stroke-slate-700" strokeWidth="1" />
      <line x1="21" y1="5" x2="21" y2="27" className="stroke-slate-800 dark:stroke-slate-700" strokeWidth="1" />
      <rect x="5.5" y="7" width="12.5" height="4.4" rx="2.2" fill="#10B981" />
      <rect x="10" y="13.8" width="16.5" height="4.4" rx="2.2" fill="#1E3A8A" />
      <rect x="10" y="13.8" width="10.5" height="4.4" rx="2.2" fill="#3B82F6" />
      <rect x="13" y="20.6" width="8.5" height="4.4" rx="2.2" fill="#64748B" />
      <rect
        x="22.4"
        y="20.2"
        width="5.2"
        height="5.2"
        rx="1"
        transform="rotate(45 25 22.8)"
        fill="#F59E0B"
      />
    </svg>
  );
}
