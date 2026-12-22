import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { RefreshCw } from 'lucide-react';
import { appointmentsApi } from '@/src/api/appointments.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { patientsApi } from '@/src/api/patients.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { Patient } from '@/src/types';
import { formatDateDisplay, formatINR, formatTime12h } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import { PageHeader, SearchInput } from '@/src/components/ui/DataState';
import { ReceptionLayout } from './ReceptionLayout';

export function ReceptionBookingPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [patientQuery, setPatientQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [showNewPatientForm, setShowNewPatientForm] = useState(false);

  const [newPat, setNewPat] = useState({
    fullName: '',
    email: '',
    phone: '',
    dateOfBirth: '1992-05-10',
    gender: 'MALE' as 'MALE' | 'FEMALE' | 'OTHER',
    bloodGroup: 'O+',
    city: 'Bengaluru',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reasonForVisit, setReasonForVisit] = useState('');

  const patientsQ = useQuery({
    queryKey: ['rec-patients-search', activeClinicId, patientQuery],
    queryFn: () => patientsApi.listByClinic(activeClinicId, patientQuery || undefined),
    enabled: Boolean(activeClinicId),
  });

  const docsQ = useQuery({
    queryKey: ['rec-docs', activeClinicId],
    queryFn: () => doctorsApi.listByClinic(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const slotsQ = useQuery({
    queryKey: ['rec-slots', selectedDoctorId, activeClinicId, selectedDate],
    queryFn: () => doctorsApi.getAvailableSlots(selectedDoctorId, activeClinicId, selectedDate),
    enabled: Boolean(selectedDoctorId && activeClinicId && selectedDate),
  });

  const registerPatientMut = useMutation({
    mutationFn: () =>
      patientsApi.create({
        clinicId: activeClinicId,
        ...newPat,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['rec-patients-search'] });
      setSelectedPatient(created);
      setShowNewPatientForm(false);
      showToast({ tone: 'success', title: 'Patient registered', description: `ID: ${created.patientNumber}` });
    },
  });

  const confirmMut = useMutation({
    mutationFn: async () => {
      // Fresh availability check right before booking to avoid double booking
      const freshSlots = await doctorsApi.getAvailableSlots(
        selectedDoctorId,
        activeClinicId,
        selectedDate
      );
      const isStillFree = freshSlots.some((s) => s.startTime === selectedSlot && s.available);
      if (!isStillFree) {
        throw new Error('This time slot was just claimed. Please fetch slots again and choose another.');
      }
      return appointmentsApi.create({
        clinicId: activeClinicId,
        doctorId: selectedDoctorId,
        patientId: selectedPatient!.id,
        date: selectedDate,
        startTime: selectedSlot,
        reasonForVisit,
      });
    },
    onSuccess: (apt) => {
      queryClient.invalidateQueries({ queryKey: ['rec-apts'] });
      queryClient.invalidateQueries({ queryKey: ['rec-slots'] });
      showToast({
        tone: 'success',
        title: 'Appointment confirmed',
        description: `Booking ${apt.bookingCode} created for ${apt.patientName}.`,
      });
      navigate('/reception/appointments');
    },
    onError: (err: Error) => {
      slotsQ.refetch();
      showToast({ tone: 'error', title: 'Booking blocked', description: err.message });
    },
  });

  const selectedDoctor = (docsQ.data ?? []).find((d) => d.id === selectedDoctorId);
  const docAff = selectedDoctor?.affiliations.find((a) => a.clinicId === activeClinicId);

  return (
    <ReceptionLayout title="Book Appointment">
      <div className="space-y-6 max-w-4xl">
        <PageHeader
          title="Guided Front-Desk Booking"
          description="Select or register patient, verify live doctor slot availability, and confirm."
        />

        {/* Progress Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { num: 1, label: '1. Patient Selection' },
            { num: 2, label: '2. Doctor & Slot' },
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SearchInput
                value={patientQuery}
                onChange={setPatientQuery}
                placeholder="Search existing patient by name, phone, or ID"
                className="flex-1"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowNewPatientForm((v) => !v)}
              >
                {showNewPatientForm ? 'Select Existing Patient' : 'Register New Patient'}
              </Button>
            </div>

            {showNewPatientForm ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  registerPatientMut.mutate();
                }}
                className="p-4 bg-[#F7F9F7] border border-[#E5EBE7] rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <input placeholder="Full Name *" value={newPat.fullName} onChange={(e) => setNewPat({ ...newPat, fullName: e.target.value })} required className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg" />
                <input placeholder="Phone *" value={newPat.phone} onChange={(e) => setNewPat({ ...newPat, phone: e.target.value })} required className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg" />
                <input type="email" placeholder="Email *" value={newPat.email} onChange={(e) => setNewPat({ ...newPat, email: e.target.value })} required className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg" />
                <input type="date" value={newPat.dateOfBirth} onChange={(e) => setNewPat({ ...newPat, dateOfBirth: e.target.value })} required className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg" />
                <select value={newPat.gender} onChange={(e) => setNewPat({ ...newPat, gender: e.target.value as 'MALE' | 'FEMALE' | 'OTHER' })} className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg">
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
                <input placeholder="City" value={newPat.city} onChange={(e) => setNewPat({ ...newPat, city: e.target.value })} className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg" />
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit" isLoading={registerPatientMut.isPending}>
                    Save & Select Patient
                  </Button>
                </div>
              </form>
            ) : (
              <div className="divide-y divide-[#E5EBE7] border border-[#E5EBE7] rounded-lg">
                {(patientsQ.data ?? []).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPatient(p)}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between cursor-pointer ${
                      selectedPatient?.id === p.id ? 'bg-[#123B32]/5' : 'hover:bg-[#F7F9F7]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#17231F]">{p.fullName}</p>
                      <p className="text-xs text-[#66736D]">
                        {p.patientNumber} · {p.phone}
                      </p>
                    </div>
                    {selectedPatient?.id === p.id && (
                      <span className="text-xs font-semibold text-[#123B32]">Selected</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button
                disabled={!selectedPatient}
                onClick={() => {
                  if (!selectedDoctorId && docsQ.data?.[0]) {
                    setSelectedDoctorId(docsQ.data[0].id);
                  }
                  setStep(2);
                }}
              >
                Continue to Doctor & Slot
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Select Doctor</label>
                <select
                  value={selectedDoctorId}
                  onChange={(e) => {
                    setSelectedDoctorId(e.target.value);
                    setSelectedSlot('');
                  }}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                >
                  {(docsQ.data ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} ({d.specialization})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Select Date</label>
                <input
                  type="date"
                  min={format(new Date(), 'yyyy-MM-dd')}
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setSelectedSlot('');
                  }}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#17231F]">Available Time Slots</span>
                <button
                  type="button"
                  onClick={() => slotsQ.refetch()}
                  className="inline-flex items-center gap-1 text-xs text-[#1D5B4A] hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh availability
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {(slotsQ.data ?? []).map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    disabled={!s.available}
                    onClick={() => setSelectedSlot(s.startTime)}
                    className={`py-2 px-2 text-xs font-mono rounded-lg border tabular-nums ${
                      !s.available
                        ? 'opacity-40 line-through bg-[#F7F9F7] cursor-not-allowed'
                        : selectedSlot === s.startTime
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
                  No OPD slots scheduled for this doctor on {formatDateDisplay(selectedDate)}.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Reason for Visit *</label>
              <input
                value={reasonForVisit}
                onChange={(e) => setReasonForVisit(e.target.value)}
                placeholder="e.g., Fever and persistent cough"
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>
              <Button
                disabled={!selectedSlot || reasonForVisit.trim().length < 2}
                onClick={() => setStep(3)}
              >
                Review Booking
              </Button>
            </div>
          </div>
        )}

        {step === 3 && selectedPatient && selectedDoctor && (
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#17231F]">Review Appointment Details</h2>
            <div className="p-4 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs text-[#66736D]">Patient</span>
                <p className="font-semibold">{selectedPatient.fullName} ({selectedPatient.patientNumber})</p>
              </div>
              <div>
                <span className="text-xs text-[#66736D]">Doctor</span>
                <p className="font-semibold">{selectedDoctor.fullName} ({selectedDoctor.specialization})</p>
              </div>
              <div>
                <span className="text-xs text-[#66736D]">Date & Slot</span>
                <p className="font-semibold tabular-nums">
                  {formatDateDisplay(selectedDate)} at {formatTime12h(selectedSlot)}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#66736D]">Consultation Fee</span>
                <p className="font-semibold tabular-nums">{formatINR(docAff?.consultationFee ?? 0)}</p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-[#66736D]">Reason for Visit</span>
                <p className="font-medium">{reasonForVisit}</p>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => setStep(2)}>Back to Edit</Button>
              <Button onClick={() => confirmMut.mutate()} isLoading={confirmMut.isPending}>
                Confirm Appointment
              </Button>
            </div>
          </div>
        )}
      </div>
    </ReceptionLayout>
  );
}
