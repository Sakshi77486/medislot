import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Mail, MapPin, Phone } from 'lucide-react';
import { clinicsApi } from '@/src/api/clinics.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { formatINR, formatTime12h } from '@/src/utils/format';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSkeleton } from '@/src/components/ui/DataState';
import { ImageWithFallback } from '@/src/components/ui/ImageWithFallback';

export function ClinicDetailsPage() {
  const { clinicId = '' } = useParams();
  const navigate = useNavigate();

  const clinicQuery = useQuery({
    queryKey: ['clinic-detail', clinicId],
    queryFn: () => clinicsApi.getById(clinicId),
    enabled: Boolean(clinicId),
  });

  const doctorsQuery = useQuery({
    queryKey: ['clinic-doctors', clinicId],
    queryFn: () => doctorsApi.listByClinic(clinicId),
    enabled: Boolean(clinicId),
  });

  const clinic = clinicQuery.data;

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <button
          type="button"
          onClick={() => navigate('/find-clinics')}
          className="inline-flex items-center gap-2 text-sm text-[#66736D] hover:text-[#123B32] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Find Clinics
        </button>

        {clinicQuery.isLoading ? (
          <LoadingSkeleton rows={5} />
        ) : !clinic ? (
          <EmptyState
            title="Clinic not found"
            description="The requested clinic could not be found."
            action={
              <Button onClick={() => navigate('/find-clinics')}>Browse Clinics</Button>
            }
          />
        ) : (
          <div className="space-y-8">
            <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 bg-[#F7F9F7] min-h-[240px]">
                <ImageWithFallback
                  src={clinic.imageUrl}
                  alt={clinic.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-[#1D5B4A]">
                    {clinic.city}, {clinic.state}
                  </span>
                  <h1 className="text-2xl font-semibold text-[#17231F] mt-1">
                    {clinic.name}
                  </h1>
                  <div className="mt-4 space-y-2 text-sm text-[#66736D]">
                    <p className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-[#1D5B4A]" />
                      <span>
                        {clinic.address}, {clinic.city}, {clinic.state} — {clinic.pinCode}
                      </span>
                    </p>
                    <p className="flex items-center gap-2 tabular-nums">
                      <Phone className="h-4 w-4 shrink-0 text-[#1D5B4A]" />
                      <span>{clinic.phone}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail className="h-4 w-4 shrink-0 text-[#1D5B4A]" />
                      <span>{clinic.email}</span>
                    </p>
                  </div>
                  <p className="text-xs text-[#66736D] mt-4">
                    Specializations: <strong className="text-[#17231F]">{clinic.specializations.join(' · ')}</strong>
                  </p>
                </div>
                <p className="text-xs text-[#66736D] pt-3 border-t border-[#E5EBE7]">
                  Cancellation policy: {clinic.cancellationPolicy}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-4">
                <h2 className="text-lg font-semibold text-[#17231F]">
                  Practicing Doctors ({(doctorsQuery.data ?? []).length})
                </h2>
                <div className="space-y-4">
                  {(doctorsQuery.data ?? []).map((doc) => {
                    const aff = doc.affiliations.find((a) => a.clinicId === clinic.id);
                    return (
                      <div
                        key={doc.id}
                        className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-4">
                          <ImageWithFallback
                            src={doc.avatarUrl}
                            alt={doc.fullName}
                            fallbackType="doctor"
                            className="w-16 h-16 rounded-lg object-cover border border-[#E5EBE7] shrink-0"
                          />
                          <div>
                            <h3 className="text-base font-semibold text-[#17231F]">
                              {doc.fullName}
                            </h3>
                            <p className="text-xs text-[#1D5B4A] font-medium">
                              {doc.specialization} · {doc.experienceYears} yrs exp
                            </p>
                            <p className="text-xs text-[#66736D] mt-0.5">
                              {doc.qualification}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <div className="text-left sm:text-right tabular-nums">
                            <span className="text-sm font-semibold text-[#123B32]">
                              {formatINR(aff?.consultationFee ?? 0)}
                            </span>
                            <p className="text-[11px] text-[#66736D]">Consultation fee</p>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => navigate(`/doctors/${doc.id}`)}
                          >
                            Book Appointment
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4">
                <div className="bg-white border border-[#E5EBE7] rounded-xl p-5">
                  <h2 className="text-base font-semibold text-[#17231F] mb-3">
                    Working Hours (IST)
                  </h2>
                  <div className="divide-y divide-[#E5EBE7] text-xs">
                    {clinic.workingHours.map((wh) => (
                      <div key={wh.day} className="py-2.5 flex items-center justify-between">
                        <span className="font-medium text-[#17231F] capitalize">
                          {wh.day.toLowerCase()}
                        </span>
                        <span className="text-[#66736D] tabular-nums">
                          {wh.isOpen
                            ? `${formatTime12h(wh.openTime)} – ${formatTime12h(wh.closeTime)}`
                            : 'Closed'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
