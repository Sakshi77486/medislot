import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ArrowLeft, Building2, Calendar, MapPin, ShieldCheck } from 'lucide-react';
import { doctorsApi } from '@/src/api/doctors.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { formatINR, formatTime12h } from '@/src/utils/format';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSkeleton } from '@/src/components/ui/DataState';
import { ImageWithFallback } from '@/src/components/ui/ImageWithFallback';

export function DoctorDetailsPage() {
  const { doctorId = '' } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [selectedClinicId, setSelectedClinicId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(
    format(new Date(), 'yyyy-MM-dd')
  );
  const [selectedSlot, setSelectedSlot] = useState<string>('');

  const doctorQuery = useQuery({
    queryKey: ['doctor-detail', doctorId],
    queryFn: () => doctorsApi.getById(doctorId),
    enabled: Boolean(doctorId),
  });

  const doctor = doctorQuery.data;
  const activeClinicId =
    selectedClinicId || doctor?.affiliations[0]?.clinicId || '';
  const activeAffiliation = doctor?.affiliations.find(
    (a) => a.clinicId === activeClinicId
  );

  const slotsQuery = useQuery({
    queryKey: ['doctor-slots', doctorId, activeClinicId, selectedDate],
    queryFn: () =>
      doctorsApi.getAvailableSlots(doctorId, activeClinicId, selectedDate),
    enabled: Boolean(doctorId && activeClinicId && selectedDate),
  });

  const handleBookNow = () => {
    if (!isAuthenticated || user?.role !== 'PATIENT') {
      navigate('/login', {
        state: {
          from: `/patient/book-appointment?doctorId=${doctorId}&clinicId=${activeClinicId}&date=${selectedDate}&slot=${selectedSlot}`,
        },
      });
      return;
    }
    navigate(
      `/patient/book-appointment?doctorId=${doctorId}&clinicId=${activeClinicId}&date=${selectedDate}&slot=${selectedSlot}`
    );
  };

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <button
          type="button"
          onClick={() => navigate('/find-doctors')}
          className="inline-flex items-center gap-2 text-sm text-[#66736D] hover:text-[#123B32] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Find Doctors
        </button>

        {doctorQuery.isLoading ? (
          <LoadingSkeleton rows={5} />
        ) : !doctor ? (
          <EmptyState
            title="Doctor profile not found"
            description="The requested practitioner profile is unavailable."
            action={
              <Button onClick={() => navigate('/find-doctors')}>Browse Doctors</Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 flex flex-col sm:flex-row gap-5">
                <ImageWithFallback
                  src={doctor.avatarUrl}
                  alt={doctor.fullName}
                  fallbackType="doctor"
                  className="w-28 h-28 rounded-xl object-cover border border-[#E5EBE7] shrink-0"
                />
                <div>
                  <span className="text-xs font-medium text-[#1D5B4A]">
                    {doctor.specialization}
                  </span>
                  <h1 className="text-2xl font-semibold text-[#17231F] mt-1">
                    {doctor.fullName}
                  </h1>
                  <p className="text-sm text-[#66736D] mt-1">{doctor.qualification}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#66736D]">
                    <span>{doctor.experienceYears} years experience</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">Reg: {doctor.registrationNumber}</span>
                    {doctor.reviewCount > 0 && doctor.averageRating !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#123B32] font-semibold">
                          {doctor.averageRating.toFixed(1)} ({doctor.reviewCount} reviews)
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-3">
                <h2 className="text-base font-semibold text-[#17231F]">Clinical Overview</h2>
                <p className="text-sm text-[#66736D] leading-relaxed">{doctor.bio}</p>
                <p className="text-xs text-[#66736D]">
                  Languages spoken: <strong className="text-[#17231F]">{doctor.languages.join(', ')}</strong>
                </p>
              </div>

              <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-[#17231F]">
                  Clinic Affiliations & Consultation Fees
                </h2>
                <div className="space-y-3">
                  {doctor.affiliations.map((aff) => (
                    <div
                      key={aff.clinicId}
                      className={`p-4 rounded-lg border transition-colors ${
                        aff.clinicId === activeClinicId
                          ? 'border-[#123B32] bg-[#F7F9F7]'
                          : 'border-[#E5EBE7] bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-[#1D5B4A]" />
                            <h3 className="text-sm font-semibold text-[#17231F]">
                              {aff.clinicName}
                            </h3>
                          </div>
                          <p className="text-xs text-[#66736D] mt-1 flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5" />
                            {aff.city}, {aff.state} · {aff.slotDurationMin} min consultation
                          </p>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-base font-semibold text-[#123B32]">
                            {formatINR(aff.consultationFee)}
                          </span>
                          <p className="text-[11px] text-[#66736D]">Clinic fee</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Slot Selector Column */}
            <div className="lg:col-span-5">
              <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-5 sticky top-24">
                <div>
                  <h2 className="text-base font-semibold text-[#17231F]">
                    Book Consultation Slot
                  </h2>
                  <p className="text-xs text-[#66736D] mt-1">
                    Select clinic location and preferred date to inspect live slots.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="booking-clinic"
                    className="block text-xs font-medium text-[#17231F] mb-1.5"
                  >
                    Clinic Location
                  </label>
                  <select
                    id="booking-clinic"
                    value={activeClinicId}
                    onChange={(e) => {
                      setSelectedClinicId(e.target.value);
                      setSelectedSlot('');
                    }}
                    className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg bg-white"
                  >
                    {doctor.affiliations.map((aff) => (
                      <option key={aff.clinicId} value={aff.clinicId}>
                        {aff.clinicName} ({formatINR(aff.consultationFee)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="booking-date"
                    className="block text-xs font-medium text-[#17231F] mb-1.5"
                  >
                    Appointment Date
                  </label>
                  <div className="relative">
                    <Calendar className="h-4 w-4 text-[#66736D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="booking-date"
                      type="date"
                      min={format(new Date(), 'yyyy-MM-dd')}
                      value={selectedDate}
                      onChange={(e) => {
                        setSelectedDate(e.target.value);
                        setSelectedSlot('');
                      }}
                      className="w-full min-h-[40px] pl-9 pr-3 text-sm border border-[#E5EBE7] rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#17231F] mb-2">
                    Available Time Slots
                  </span>
                  {slotsQuery.isLoading ? (
                    <div className="h-24 bg-[#F7F9F7] rounded-lg animate-pulse" />
                  ) : !slotsQuery.data || slotsQuery.data.length === 0 ? (
                    <p className="text-xs text-[#66736D] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg p-3">
                      Doctor has no scheduled OPD hours at this clinic on {selectedDate}.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {slotsQuery.data.map((slot) => (
                        <button
                          key={slot.startTime}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setSelectedSlot(slot.startTime)}
                          className={`py-2 px-2 text-xs font-mono rounded-lg border transition-colors tabular-nums ${
                            !slot.available
                              ? 'bg-[#F7F9F7] text-[#66736D]/50 border-[#E5EBE7] line-through cursor-not-allowed'
                              : selectedSlot === slot.startTime
                              ? 'bg-[#123B32] text-white border-[#123B32] cursor-pointer'
                              : 'bg-white text-[#17231F] border-[#E5EBE7] hover:border-[#45A88D] cursor-pointer'
                          }`}
                        >
                          {formatTime12h(slot.startTime)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-[#E5EBE7] flex items-center justify-between text-sm">
                  <span className="text-[#66736D]">Consultation Fee</span>
                  <span className="font-semibold text-[#123B32] tabular-nums">
                    {formatINR(activeAffiliation?.consultationFee ?? 0)}
                  </span>
                </div>

                <Button className="w-full" size="lg" onClick={handleBookNow}>
                  {selectedSlot
                    ? `Proceed with ${formatTime12h(selectedSlot)} Slot`
                    : 'Continue to Appointment Booking'}
                </Button>

                <p className="text-[11px] text-[#66736D] flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#45A88D] shrink-0" />
                  Final slot availability is verified upon booking submission.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
