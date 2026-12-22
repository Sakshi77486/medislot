import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin } from 'lucide-react';
import { doctorsApi } from '@/src/api/doctors.api';
import { clinicsApi } from '@/src/api/clinics.api';
import { INDIAN_STATES, POPULAR_SPECIALIZATIONS } from '@/src/lib/constants';
import { formatINR } from '@/src/utils/format';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSkeleton, SearchInput } from '@/src/components/ui/DataState';
import { ImageWithFallback } from '@/src/components/ui/ImageWithFallback';

export function FindDoctorsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [state, setState] = useState('');
  const [specialization, setSpecialization] = useState(
    searchParams.get('specialization') ?? ''
  );
  const [maxFee, setMaxFee] = useState<string>('');
  const [clinicId, setClinicId] = useState('');
  const [availableToday, setAvailableToday] = useState(false);

  const clinicsQuery = useQuery({
    queryKey: ['public-clinics-filter'],
    queryFn: () => clinicsApi.listPublic(),
  });

  const doctorsQuery = useQuery({
    queryKey: [
      'public-doctors',
      { query, city, state, specialization, maxFee, clinicId, availableToday },
    ],
    queryFn: () =>
      doctorsApi.listPublic({
        query: query || undefined,
        city: city || undefined,
        state: state || undefined,
        specialization: specialization || undefined,
        maxFee: maxFee ? Number(maxFee) : undefined,
        clinicId: clinicId || undefined,
        availableToday,
      }),
  });

  const resetFilters = () => {
    setQuery('');
    setCity('');
    setState('');
    setSpecialization('');
    setMaxFee('');
    setClinicId('');
    setAvailableToday(false);
  };

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5EBE7] pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#17231F]">
              Find Doctors
            </h1>
            <p className="text-sm text-[#66736D] mt-1">
              Filter specialists by city, state, specialization, consultation fee, and availability.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Reset Filters
          </Button>
        </div>

        {/* Filter Bar */}
        <div className="bg-white border border-[#E5EBE7] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Name or specialty"
            className="lg:col-span-2"
          />

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Filter by city"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All Cities</option>
            <option value="Bengaluru">Bengaluru</option>
            <option value="Mumbai">Mumbai</option>
            <option value="Chennai">Chennai</option>
          </select>

          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            aria-label="Filter by state"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All States</option>
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            aria-label="Filter by specialization"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All Specializations</option>
            {POPULAR_SPECIALIZATIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={maxFee}
            onChange={(e) => setMaxFee(e.target.value)}
            aria-label="Filter by maximum consultation fee"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">Any Fee</option>
            <option value="700">Up to ₹700</option>
            <option value="1000">Up to ₹1,000</option>
            <option value="1500">Up to ₹1,500</option>
          </select>

          <select
            value={clinicId}
            onChange={(e) => setClinicId(e.target.value)}
            aria-label="Filter by clinic"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg sm:col-span-2 lg:col-span-3"
          >
            <option value="">All Clinics</option>
            {(clinicsQuery.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.city})
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2.5 px-3 min-h-[40px] border border-[#E5EBE7] rounded-lg text-sm text-[#17231F] sm:col-span-2 lg:col-span-3 cursor-pointer">
            <input
              type="checkbox"
              checked={availableToday}
              onChange={(e) => setAvailableToday(e.target.checked)}
              className="rounded border-[#E5EBE7] text-[#123B32] focus:ring-[#123B32]"
            />
            <span>Available for slots today</span>
          </label>
        </div>

        {/* Results */}
        {doctorsQuery.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !doctorsQuery.data || doctorsQuery.data.length === 0 ? (
          <EmptyState
            title="No doctors match these filters"
            description="Try clearing city or fee constraints to view all active practitioners."
            action={
              <Button variant="secondary" onClick={resetFilters}>
                Clear All Filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {doctorsQuery.data.map((doc) => {
              const matchedAff =
                doc.affiliations.find(
                  (a) =>
                    (!city || a.city.toLowerCase() === city.toLowerCase()) &&
                    (!clinicId || a.clinicId === clinicId)
                ) || doc.affiliations[0];

              return (
                <div
                  key={doc.id}
                  className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <ImageWithFallback
                      src={doc.avatarUrl}
                      alt={doc.fullName}
                      fallbackType="doctor"
                      className="w-20 h-20 rounded-lg object-cover border border-[#E5EBE7] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-base font-semibold text-[#17231F]">
                            {doc.fullName}
                          </h2>
                          <p className="text-xs font-medium text-[#1D5B4A]">
                            {doc.specialization} · {doc.experienceYears} yrs experience
                          </p>
                        </div>
                        {doc.reviewCount > 0 && doc.averageRating !== null && (
                          <span className="text-xs font-semibold text-[#123B32] tabular-nums shrink-0">
                            {doc.averageRating.toFixed(1)} ({doc.reviewCount})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#66736D] mt-1">{doc.qualification}</p>
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-[#66736D]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {matchedAff?.clinicName} · {matchedAff?.city}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5EBE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-[#66736D] tabular-nums">
                      Consultation fee:{' '}
                      <strong className="text-sm text-[#17231F]">
                        {formatINR(matchedAff?.consultationFee ?? 0)}
                      </strong>
                      {doc.affiliations.length > 1 && (
                        <span> · {doc.affiliations.length} clinic locations</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/doctors/${doc.id}`)}
                      >
                        View Profile
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => navigate(`/doctors/${doc.id}`)}
                      >
                        Book Appointment
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
