import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { appointmentsApi } from '@/src/api/appointments.api';
import { clinicsApi } from '@/src/api/clinics.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { patientsApi } from '@/src/api/patients.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import { POPULAR_SPECIALIZATIONS } from '@/src/lib/constants';
import { formatDateDisplay, formatINR, formatTime12h } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import { PageHeader } from '@/src/components/ui/DataState';
import { PatientLayout } from './PatientLayout';

export function PatientBookingPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [specialization, setSpecialization] = useState('');
  const [clinicId, setClinicId] = useState(searchParams.get('clinicId') ?? '');
  const [doctorId, setDoctorId] = useState(searchParams.get('doctorId') ?? '');
  const [date, setDate] = useState(searchParams.get('date') ?? format(new Date(), 'yyyy-MM-dd'));
  const [slot, setSlot] = useState(searchParams.get('slot') ?? '');
  const [reason, setReason] = useState('');

  const patientQ = useQuery({
    queryKey: ['pat-me', user?.id],
    queryFn: () => patientsApi.getByUserId(user!.id),
    enabled: Boolean(user),
  });

  const clinicsQ = useQuery({
    queryKey: ['pat-book-clinics'],
    queryFn: () => clinicsApi.listPublic(),
  });

  const docsQ = useQuery({
    queryKey: ['pat-book-docs', clinicId, specialization],
    queryFn: () =>
      doctorsApi.listPublic({
        clinicId: clinicId || undefined,
        specialization: specialization || undefined,
      }),
  });

  const selectedClinic = (clinicsQ.data ?? []).find((c) => c.id === clinicId) ?? clinicsQ.data?.[0];
  const selectedDoctor = (docsQ.data ?? []).find((d) => d.id === doctorId) ?? docsQ.data?.[0];
  const resolvedClinicId = clinicId || selectedClinic?.id || '';
  const resolvedDoctorId = doctorId || selectedDoctor?.id || '';
  const docAff = selectedDoctor?.affiliations.find((a) => a.clinicId === resolvedClinicId);

  const slotsQ = useQuery({
    queryKey: ['pat-book-slots', resolvedDoctorId, resolvedClinicId, date],
    queryFn: () => doctorsApi.getAvailableSlots(resolvedDoctorId, resolvedClinicId, date),
    enabled: Boolean(resolvedDoctorId && resolvedClinicId && date),
  });

  const bookMut = useMutation({
    mutationFn: async () => {
      const fresh = await doctorsApi.getAvailableSlots(resolvedDoctorId, resolvedClinicId, date);
      if (!fresh.some((s) => s.startTime === slot && s.available)) {
        throw new Error('Selected slot is no longer available. Please pick another time.');
      }
      return appointmentsApi.create({
        clinicId: resolvedClinicId,
        doctorId: resolvedDoctorId,
        patientId: patientQ.data?.id ?? '',
        date,
        startTime: slot,
        reasonForVisit: reason,
      });
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['pat-apts'] });
      showToast({
        tone: 'success',
        title: 'Appointment confirmed',
        description: `Booking ${created.bookingCode} scheduled with ${created.doctorName}.`,
      });
      navigate('/patient/appointments');
    },
    onError: (err: Error) => {
      slotsQ.refetch();
      showToast({ tone: 'error', title: 'Slot unavailable', description: err.message });
    },
  });

  return (
    <PatientLayout title="Book Appointment">
      <div className="space-y-6 max-w-3xl">
        <PageHeader
          title="Book an Appointment"
          description="Select clinic, doctor, date, and available consultation slot."
        />

        <div className="grid grid-cols-3 gap-2">
          {[
            { num: 1, label: '1. Clinic & Doctor' },
            { num: 2, label: '2. Date & Time Slot' },
            { num: 3, label: '3. Review & Confirm' },
          ].map((s) => (
            <div
              key={s.num}
              className={`px-3 py-2.5 rounded-lg border text-xs font-medium ${
                step === s.num
                  ? 'bg-[#123B32] text-white border-[#123B32]'
                  : step > s.num
                  ? 'bg-[#45A88D]/15 text-[#123B32] border-[#45A88D]/40'
                  : 'bg-white text-[#66736D] border-[#E5EBE7]'
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Specialization (Optional)</label>
                <select
                  value={specialization}
                  onChange={(e) => {
                    setSpecialization(e.target.value);
                    setDoctorId('');
                  }}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                >
                  <option value="">All Specializations</option>
                  {POPULAR_SPECIALIZATIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Select Clinic</label>
                <select
                  value={resolvedClinicId}
                  onChange={(e) => {
                    setClinicId(e.target.value);
                    setDoctorId('');
                    setSlot('');
                  }}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                >
                  {(clinicsQ.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.city})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-2">Select Doctor</label>
              <div className="space-y-2.5">
                {(docsQ.data ?? []).map((d) => {
                  const aff = d.affiliations.find((a) => a.clinicId === resolvedClinicId);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDoctorId(d.id);
                        setSlot('');
                      }}
                      className={`w-full text-left p-4 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ${
                        resolvedDoctorId === d.id
                          ? 'border-[#123B32] bg-[#F7F9F7]'
                          : 'border-[#E5EBE7] bg-white'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#17231F]">{d.fullName}</p>
                        <p className="text-xs text-[#66736D]">
                          {d.specialization} · {d.qualification}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-[#123B32] tabular-nums">
                        {formatINR(aff?.consultationFee ?? 0)}
                      </span>
                    </button>
                  );
                })}
                {(docsQ.data ?? []).length === 0 && (
                  <p className="text-xs text-[#66736D]">No doctors match the chosen clinic and specialization.</p>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <Button disabled={!selectedDoctor} onClick={() => setStep(2)}>
                Select Date & Slot
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-5">
            <div>
              <label className="block text-xs font-medium mb-1">Appointment Date</label>
              <input
                type="date"
                min={format(new Date(), 'yyyy-MM-dd')}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSlot('');
                }}
                className="w-full sm:w-64 min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>

            <div>
              <span className="block text-xs font-medium mb-2">Available Slots</span>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(slotsQ.data ?? []).map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    disabled={!s.available}
                    onClick={() => setSlot(s.startTime)}
                    className={`py-2 px-2 text-xs font-mono rounded-lg border tabular-nums ${
                      !s.available
                        ? 'opacity-40 line-through bg-[#F7F9F7] cursor-not-allowed'
                        : slot === s.startTime
                        ? 'bg-[#123B32] text-white border-[#123B32] cursor-pointer'
                        : 'bg-white border-[#E5EBE7] hover:border-[#45A88D] cursor-pointer'
                    }`}
                  >
                    {formatTime12h(s.startTime)}
                  </button>
                ))}
              </div>
              {(slotsQ.data ?? []).length === 0 && (
                <p className="text-xs text-[#66736D] mt-2">
                  No consultation slots open on {formatDateDisplay(date)}. Try another date.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Reason for Visit *</label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe symptoms or follow-up reason"
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>
              <Button disabled={!slot || reason.trim().length < 2} onClick={() => setStep(3)}>
                Review Details
              </Button>
            </div>
          </div>
        )}

        {step === 3 && selectedClinic && selectedDoctor && (
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#17231F]">Confirm Appointment Booking</h2>
            <div className="p-4 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#66736D]">Doctor</span>
                <span className="font-semibold">{selectedDoctor.fullName} ({selectedDoctor.specialization})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#66736D]">Clinic</span>
                <span className="font-medium text-right">{selectedClinic.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#66736D]">Clinic Address</span>
                <span className="text-xs text-right max-w-xs text-[#66736D]">
                  {selectedClinic.address}, {selectedClinic.city}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#66736D]">Date & Time</span>
                <span className="font-semibold tabular-nums">
                  {formatDateDisplay(date)} · {formatTime12h(slot)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E5EBE7]">
                <span className="text-[#66736D]">Consultation Fee</span>
                <span className="text-base font-semibold text-[#123B32] tabular-nums">
                  {formatINR(docAff?.consultationFee ?? 0)}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#66736D]">
              <strong>Cancellation Policy:</strong> {selectedClinic.cancellationPolicy}
            </p>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={() => bookMut.mutate()} isLoading={bookMut.isPending}>
                Confirm Appointment
              </Button>
            </div>
          </div>
        )}
      </div>
    </PatientLayout>
  );
}
