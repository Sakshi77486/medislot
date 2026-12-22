import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Phone } from 'lucide-react';
import { clinicsApi } from '@/src/api/clinics.api';
import { POPULAR_SPECIALIZATIONS } from '@/src/lib/constants';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSkeleton, SearchInput } from '@/src/components/ui/DataState';
import { ImageWithFallback } from '@/src/components/ui/ImageWithFallback';

export function FindClinicsPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [specialization, setSpecialization] = useState('');

  const clinicsQuery = useQuery({
    queryKey: ['public-clinics', { query, city, specialization }],
    queryFn: () =>
      clinicsApi.listPublic({
        query: query || undefined,
        city: city || undefined,
        specialization: specialization || undefined,
      }),
  });

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="border-b border-[#E5EBE7] pb-5">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#17231F]">
            Find Clinics
          </h1>
          <p className="text-sm text-[#66736D] mt-1">
            Explore active healthcare centers available on the MediSlot platform.
          </p>
        </div>

        <div className="bg-white border border-[#E5EBE7] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search clinic name or city"
          />
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Filter clinics by city"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All Cities</option>
            <option value="Bengaluru">Bengaluru</option>
            <option value="Mumbai">Mumbai</option>
            <option value="Chennai">Chennai</option>
          </select>
          <select
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            aria-label="Filter clinics by specialization"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All Specializations</option>
            {POPULAR_SPECIALIZATIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {clinicsQuery.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !clinicsQuery.data || clinicsQuery.data.length === 0 ? (
          <EmptyState
            title="No clinics found"
            description="Try adjusting your city or specialization filters."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {clinicsQuery.data.map((clinic) => (
              <div
                key={clinic.id}
                className="bg-white border border-[#E5EBE7] rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-[#F7F9F7] border-b border-[#E5EBE7]">
                    <ImageWithFallback
                      src={clinic.imageUrl}
                      alt={clinic.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <span className="text-xs text-[#1D5B4A] font-medium">
                      {clinic.city}, {clinic.state}
                    </span>
                    <h2 className="text-base font-semibold text-[#17231F]">
                      {clinic.name}
                    </h2>
                    <p className="text-xs text-[#66736D] flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{clinic.address}, {clinic.pinCode}</span>
                    </p>
                    <p className="text-xs text-[#66736D] flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      <span className="tabular-nums">{clinic.phone}</span>
                    </p>
                    <p className="text-xs text-[#17231F] pt-2 border-t border-[#E5EBE7]">
                      {clinic.specializations.join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <Button
                    className="w-full"
                    size="sm"
                    onClick={() => navigate(`/clinics/${clinic.id}`)}
                  >
                    View Clinic & Book
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
