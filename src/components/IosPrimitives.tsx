import React from 'react';
import { ChevronRight } from 'lucide-react';

/**
 * Authentic Apple iOS 51x31 UISwitch (#34C759 green active pill)
 */
export const IosSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`ios-switch ${checked ? 'ios-switch-on' : ''}`}
  >
    <span className="ios-switch-thumb" />
  </button>
);

/**
 * Authentic Apple iOS UISegmentedControl
 */
export function IosSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      className={`ios-segment grid w-full ${size === 'sm' ? 'p-[2px] text-[12px]' : 'p-[3px] text-[13px]'}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="tablist"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`ios-segment-btn ${size === 'sm' ? 'py-1' : 'py-1.5'} ${
              active ? 'ios-segment-active' : 'text-[var(--text-secondary)]'
            }`}
          >
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Authentic iOS Settings / Apple App Squircle Icon Badge (30x30 solid system color)
 */
export const IosSquircleIcon: React.FC<{
  bg: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}> = ({ bg, children, size = 'md' }) => {
  const dim =
    size === 'sm'
      ? 'w-7 h-7 rounded-[7px]'
      : size === 'lg'
        ? 'w-11 h-11 rounded-[11px]'
        : 'w-8 h-8 rounded-[8px]';
  return (
    <span
      className={`${dim} shrink-0 inline-flex items-center justify-center text-white shadow-xs`}
      style={{ background: bg }}
    >
      {children}
    </span>
  );
};

/**
 * Authentic iOS Sheet Grabber Pill (36x5px centered handle)
 */
export const IosSheetGrabber: React.FC = () => (
  <div className="flex justify-center pt-2 pb-1">
    <span className="ios-sheet-grabber" />
  </div>
);

/**
 * Authentic iOS Inset Grouped List Row with optional hairline divider & disclosure chevron
 */
export const IosListRow: React.FC<{
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  value?: React.ReactNode;
  chevron?: boolean;
  onClick?: () => void;
  right?: React.ReactNode;
  isLast?: boolean;
  danger?: boolean;
}> = ({ icon, title, subtitle, value, chevron, onClick, right, isLast, danger }) => {
  const Wrapper: React.ElementType = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
        onClick ? 'active:bg-[var(--ios-fill)] cursor-pointer' : ''
      } relative`}
    >
      {icon && <div className="shrink-0">{icon}</div>}
      <div className="flex-1 min-w-0">
        <div
          className={`text-[15px] font-medium leading-snug truncate ${
            danger ? 'text-[#FF3B30]' : 'text-[var(--text-primary)]'
          }`}
        >
          {title}
        </div>
        {subtitle && (
          <div className="text-[12px] text-[var(--text-muted)] leading-snug line-clamp-1 mt-0.5">
            {subtitle}
          </div>
        )}
      </div>
      {value && (
        <div className="text-[14px] text-[var(--text-muted)] shrink-0 font-normal">{value}</div>
      )}
      {right && <div className="shrink-0">{right}</div>}
      {chevron && <ChevronRight className="w-4 h-4 text-[var(--ios-chevron)] shrink-0 -mr-1" />}
      {!isLast && (
        <span
          className="ios-hairline-bottom"
          style={{ left: icon ? '60px' : '16px' }}
        />
      )}
    </Wrapper>
  );
};
