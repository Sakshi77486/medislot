import React from 'react';

export function ChartCard({
  title,
  subtitle,
  isDemo,
  children,
}: {
  title: string;
  subtitle?: string;
  isDemo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#17231F]">{title}</h3>
          {subtitle && <p className="text-xs text-[#66736D] mt-0.5">{subtitle}</p>}
        </div>
        {isDemo && (
          <span className="text-[11px] font-medium text-[#66736D] shrink-0">
            Demo figures
          </span>
        )}
      </div>
      <div className="h-64 w-full min-w-0">{children}</div>
    </div>
  );
}
