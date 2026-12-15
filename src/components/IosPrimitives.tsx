import React from 'react';
import { ChevronRight } from 'lucide-react';

/**
 * Authentic Apple iOS 51x31 UISwitch with spring-damped thumb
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
 * Studio UISegmentedControl with hardware-accelerated spring-damped sliding thumb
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
  const count = Math.max(1, options.length);
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );

  return (
    <div
      className={`ios-segment w-full ${size === 'sm' ? 'p-[2px] text-[12px]' : 'p-[3px] text-[13px]'}`}
      role="tablist"
    >
      <div
        className="relative grid w-full"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        <span
          aria-hidden="true"
          className="ios-segment-thumb"
          style={{
            width: `${100 / count}%`,
            transform: `translateX(${activeIdx * 100}%)`,
          }}
        />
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
                active ? 'ios-segment-active' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Restrained Studio Squircle Icon Badge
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
      className={`${dim} shrink-0 inline-flex items-center justify-center text-white shadow-sm ring-1 ring-inset ring-white/15`}
      style={{ background: bg }}
    >
      {children}
    </span>
  );
};

/**
 * Native iOS Sheet Grabber Pill (36x5px centered handle)
 */
export const IosSheetGrabber: React.FC = () => (
  <div className="flex justify-center pt-2 pb-1">
    <span className="ios-sheet-grabber" />
  </div>
);

/**
 * Studio Inset Grouped List Row with crisp hairline divider & hover/press states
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
        onClick ? 'hover:bg-[var(--bg-soft)]/55 active:bg-[var(--ios-fill)] cursor-pointer' : ''
      } relative`}
    >
      {icon && <div className="shrink-0">{icon}</div>}
      <div className="flex-1 min-w-0">
        <div
          className={`text-[15px] font-medium leading-snug truncate ${
            danger ? 'text-[#E5253E] dark:text-[#FF453A]' : 'text-[var(--text-primary)]'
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
        <div className="text-[13.5px] text-[var(--text-muted)] shrink-0 font-normal font-readout">
          {value}
        </div>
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
