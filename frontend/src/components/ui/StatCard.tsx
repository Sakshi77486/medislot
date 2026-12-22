import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  detail?: string;
  icon?: React.ReactNode;
}

export function StatCard({ label, value, detail, icon }: StatCardProps) {
  return (
    <div className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#66736D]">{label}</span>
        {icon && (
          <span className="text-[#1D5B4A] shrink-0" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <div>
        <div className="text-2xl font-semibold text-[#17231F] font-display tabular-nums tracking-tight">
          {value}
        </div>
        {detail && <p className="text-xs text-[#66736D] mt-1">{detail}</p>}
      </div>
    </div>
  );
}
