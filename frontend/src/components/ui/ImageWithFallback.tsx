import { useState } from 'react';
import { Building2, Stethoscope } from 'lucide-react';

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackType = 'clinic',
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackType?: 'clinic' | 'doctor';
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F7F9F7] border border-[#E5EBE7] text-[#1D5B4A] ${className}`}
        role="img"
        aria-label={alt}
      >
        {fallbackType === 'doctor' ? (
          <Stethoscope className="h-7 w-7 opacity-60" aria-hidden="true" />
        ) : (
          <Building2 className="h-7 w-7 opacity-60" aria-hidden="true" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
