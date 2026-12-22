import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appointmentsApi } from '@/src/api/appointments.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { medicalRecordsApi } from '@/src/api/medical-records.api';
import { patientsApi } from '@/src/api/patients.api';
import { prescriptionsApi } from '@/src/api/prescriptions.api';
import { queueApi } from '@/src/api/queue.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { Appointment, QueueStatus } from '@/src/types';
import { calculateAge, formatDateDisplay, formatTime12h, getWaitingDuration } from '@/src/utils/format';
import { AppointmentCalendar } from '@/src/components/shared/CalendarGrid';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { DoctorConsultationModal } from './DoctorConsultationWorkspace';
import { Modal } from '@/src/components/ui/Modal';
import { DoctorLayout } from './DoctorLayout';

function useCurrentDoctor() {
  const { user } = useAuth();
  const docsQ = useQuery({
    queryKey: ['doc-me'],
    queryFn: () => doctorsApi.listPublic(),
  });
  return (docsQ.data ?? []).find((d) => d.userId === user?.id) ?? docsQ.data?.[0];
}

export function DoctorAppointmentsPage() {
  const { user, activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currentDoc = useCurrentDoctor();
  const [consultApt, setConsultApt] = useState<Appointment | null>(null);
  const [alternativeApt, setAlternativeApt] = useState<Appointment | null>(null);
  const [alternativeDate, setAlternativeDate] = useState('');
  const [alternativeTime, setAlternativeTime] = useState('09:30');
  const [alternativeReason, setAlternativeReason] = useState('');

  const aptsQ = useQuery({
    queryKey: ['doc-apts', currentDoc?.id, activeClinicId],
    queryFn: () =>
      appointmentsApi.list({
        doctorId: currentDoc!.id,
        clinicId: activeClinicId || undefined,
      }),
    enabled: Boolean(currentDoc),
  });

  const startMut = useMutation({
    mutationFn: (apt: Appointment) =>
      appointmentsApi.transitionStatus(apt.id, 'IN_CONSULTATION', {
        name: user?.fullName ?? 'Doctor',
        role: 'DOCTOR',
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['doc-apts'] });
      setConsultApt(updated);
      showToast({ tone: 'info', title: 'Consultation opened' });
    },
  });

  const acceptMut = useMutation({
    mutationFn: (apt: Appointment) => appointmentsApi.accept(apt.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doc-apts'] });
      showToast({ tone: 'success', title: 'Appointment accepted' });
    },
  });

  const rejectMut = useMutation({
    mutationFn: (apt: Appointment) => appointmentsApi.reject(apt.id, 'Unable to accept this request'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doc-apts'] });
      showToast({ tone: 'info', title: 'Appointment rejected' });
    },
  });

  const alternativeMut = useMutation({
    mutationFn: () => {
      if (!alternativeApt) throw new Error('Select an appointment.');
      return appointmentsApi.proposeAlternative(
        alternativeApt.id,
        alternativeDate,
        alternativeTime,
        alternativeReason
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doc-apts'] });
      setAlternativeApt(null);
      showToast({ tone: 'success', title: 'Alternative time proposed' });
    },
  });

  return (
    <DoctorLayout title="My Appointments">
      <div className="space-y-6">
        <PageHeader
          title="My Appointments"
          description="Clinic-scoped appointments assigned to your schedule."
        />
        {aptsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {(aptsQ.data ?? []).map((apt) => (
                  <tr key={apt.id}>
                    <td className="py-3.5 px-4 tabular-nums">
                      <span className="font-medium text-[#17231F]">{formatDateDisplay(apt.date)}</span>
                      <span className="block text-xs font-mono text-[#66736D]">
                        {formatTime12h(apt.startTime)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium">{apt.patientName}</p>
                      <p className="text-xs font-mono text-[#66736D]">{apt.patientNumber}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D]">{apt.reasonForVisit}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={apt.status} /></td>
                    <td className="py-3.5 px-4 text-right">
                      {apt.status === 'PENDING' && (
                        <div className="flex justify-end gap-2">
                          <Button size="sm" onClick={() => acceptMut.mutate(apt)} isLoading={acceptMut.isPending}>
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setAlternativeApt(apt);
                              setAlternativeDate(apt.date);
                            }}
                          >
                            Propose Time
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => rejectMut.mutate(apt)} isLoading={rejectMut.isPending}>
                            Reject
                          </Button>
                        </div>
                      )}
                      {apt.status === 'CHECKED_IN' && (
                        <Button size="sm" onClick={() => startMut.mutate(apt)}>
                          Start Consultation
                        </Button>
                      )}
                      {apt.status === 'IN_CONSULTATION' && (
                        <Button size="sm" onClick={() => setConsultApt(apt)}>
                          Open Workspace
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DoctorConsultationModal appointment={consultApt} onClose={() => setConsultApt(null)} />
        <Modal open={Boolean(alternativeApt)} onClose={() => setAlternativeApt(null)} title="Propose Alternative Time">
          {alternativeApt && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Alternative date</label>
                <input type="date" value={alternativeDate} onChange={(e) => setAlternativeDate(e.target.value)} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Alternative time</label>
                <input type="time" value={alternativeTime} onChange={(e) => setAlternativeTime(e.target.value)} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Reason (optional)</label>
                <textarea value={alternativeReason} onChange={(e) => setAlternativeReason(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#E5EBE7] rounded-lg" rows={3} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setAlternativeApt(null)}>Cancel</Button>
                <Button onClick={() => alternativeMut.mutate()} isLoading={alternativeMut.isPending} disabled={!alternativeDate || !alternativeTime}>Send Proposal</Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </DoctorLayout>
  );
}

export function DoctorCalendarPage() {
  const { activeClinicId } = useAuth();
  const currentDoc = useCurrentDoctor();
  const aptsQ = useQuery({
    queryKey: ['doc-apts-cal', currentDoc?.id, activeClinicId],
    queryFn: () =>
      appointmentsApi.list({
        doctorId: currentDoc!.id,
        clinicId: activeClinicId || undefined,
      }),
    enabled: Boolean(currentDoc),
  });

  return (
    <DoctorLayout title="Calendar">
      <div className="space-y-6">
        <PageHeader title="My OPD Calendar" description="View your consultation schedule across Day, Week, and Month views." />
        <AppointmentCalendar appointments={aptsQ.data ?? []} />
      </div>
    </DoctorLayout>
  );
}

export function DoctorQueuePage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currentDoc = useCurrentDoctor();

  const queueQ = useQuery({
    queryKey: ['doc-queue', activeClinicId, currentDoc?.id],
    queryFn: () => queueApi.list(activeClinicId, currentDoc?.id),
    enabled: Boolean(activeClinicId && currentDoc),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: QueueStatus }) =>
      queueApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doc-queue'] });
      queryClient.invalidateQueries({ queryKey: ['doc-apts'] });
      showToast({ tone: 'success', title: 'Patient queue status updated' });
    },
  });

  return (
    <DoctorLayout title="Patient Queue">
      <div className="space-y-6">
        <PageHeader title="Live Patient Queue" description="Checked-in and walk-in patients waiting for your consultation." />
        {!queueQ.data || queueQ.data.length === 0 ? (
          <EmptyState title="No patients in your queue" description="Checked-in patients appear here automatically." />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl divide-y divide-[#E5EBE7]">
            {queueQ.data.map((q) => (
              <div key={q.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="w-12 h-12 rounded-lg bg-[#123B32] text-white font-mono font-semibold text-sm flex items-center justify-center shrink-0">
                    {q.tokenCode}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#17231F]">{q.patientName}</p>
                    <p className="text-xs text-[#66736D]">
                      {q.patientNumber} · Waiting {getWaitingDuration(q.checkInTime)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={q.status} />
                  {(q.status === 'WAITING' || q.status === 'CALLED') && (
                    <Button size="sm" onClick={() => updateMut.mutate({ id: q.id, status: 'IN_CONSULTATION' })}>
                      Start Consultation
                    </Button>
                  )}
                  {q.status === 'IN_CONSULTATION' && (
                    <Button size="sm" variant="accent" onClick={() => updateMut.mutate({ id: q.id, status: 'COMPLETED' })}>
                      Mark Completed
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DoctorLayout>
  );
}

export function DoctorPatientsPage() {
  const { activeClinicId } = useAuth();
  const patientsQ = useQuery({
    queryKey: ['doc-patients', activeClinicId],
    queryFn: () => patientsApi.listByClinic(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  return (
    <DoctorLayout title="My Patients">
      <div className="space-y-6">
        <PageHeader title="Clinic Patients" description="Patients registered at your active clinic branch." />
        <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Age / Blood</th>
                <th className="py-3 px-4">Allergies</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EBE7] text-sm">
              {(patientsQ.data ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#123B32]">{p.patientNumber}</td>
                  <td className="py-3.5 px-4 font-medium">{p.fullName}</td>
                  <td className="py-3.5 px-4 text-xs tabular-nums">{calculateAge(p.dateOfBirth)} yrs · {p.bloodGroup}</td>
                  <td className="py-3.5 px-4 text-xs text-[#66736D]">{p.allergies.join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DoctorLayout>
  );
}

export function DoctorMedicalRecordsPage() {
  const { activeClinicId } = useAuth();
  const currentDoc = useCurrentDoctor();
  const recordsQ = useQuery({
    queryKey: ['doc-records', activeClinicId, currentDoc?.id],
    queryFn: () =>
      medicalRecordsApi.list({
        clinicId: activeClinicId || undefined,
        doctorId: currentDoc?.id,
      }),
    enabled: Boolean(currentDoc),
  });

  return (
    <DoctorLayout title="Medical Records">
      <div className="space-y-6">
        <PageHeader title="Medical Records" description="Consultation notes authored by you at this clinic." />
        <div className="space-y-4">
          {(recordsQ.data ?? []).map((r) => (
            <div key={r.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5">
              <div className="flex items-center justify-between pb-2 border-b border-[#E5EBE7]">
                <h2 className="text-base font-semibold text-[#17231F]">{r.diagnosis}</h2>
                <span className="text-xs text-[#66736D] tabular-nums">{formatDateDisplay(r.visitDate)}</span>
              </div>
              <p className="text-xs text-[#1D5B4A] mt-2">{r.patientName} ({r.patientNumber})</p>
              <p className="text-sm text-[#66736D] mt-2">{r.clinicalNotes}</p>
            </div>
          ))}
        </div>
      </div>
    </DoctorLayout>
  );
}

export function DoctorPrescriptionsPage() {
  const { activeClinicId } = useAuth();
  const currentDoc = useCurrentDoctor();
  const rxQ = useQuery({
    queryKey: ['doc-rx', activeClinicId, currentDoc?.id],
    queryFn: () =>
      prescriptionsApi.list({
        clinicId: activeClinicId || undefined,
        doctorId: currentDoc?.id,
      }),
    enabled: Boolean(currentDoc),
  });

  return (
    <DoctorLayout title="Prescriptions">
      <div className="space-y-6">
        <PageHeader title="Issued Prescriptions" description="Digital prescriptions created during consultations." />
        <div className="space-y-4">
          {(rxQ.data ?? []).map((rx) => (
            <div key={rx.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5">
              <div className="flex items-center justify-between pb-2 border-b border-[#E5EBE7]">
                <span className="font-mono text-xs font-semibold text-[#123B32]">{rx.prescriptionCode}</span>
                <span className="text-xs text-[#66736D] tabular-nums">{formatDateDisplay(rx.issueDate)}</span>
              </div>
              <p className="text-sm font-semibold mt-2">{rx.patientName} — {rx.diagnosis}</p>
              <ul className="mt-2 space-y-1 text-xs text-[#66736D]">
                {rx.items.map((item) => (
                  <li key={item.id}>
                    <strong className="text-[#17231F]">{item.medicineName}</strong> · {item.dosage} · {item.frequency} · {item.duration}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </DoctorLayout>
  );
}

export function DoctorAvailabilityPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currentDoc = useCurrentDoctor();

  const [excDate, setExcDate] = useState('');
  const [excType, setExcType] = useState<'BLOCKED' | 'EXTRA_HOURS'>('BLOCKED');
  const [excStart, setExcStart] = useState('14:00');
  const [excEnd, setExcEnd] = useState('17:00');
  const [excReason, setExcReason] = useState('');

  const aff = currentDoc?.affiliations.find((a) => a.clinicId === activeClinicId) ?? currentDoc?.affiliations[0];

  const scheduleMut = useMutation({
    mutationFn: (weeklySchedule: NonNullable<typeof aff>['weeklySchedule']) =>
      doctorsApi.updateAffiliation(currentDoc!.id, aff!.clinicId, { weeklySchedule }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doc-me'] });
      showToast({ tone: 'success', title: 'Weekly schedule updated' });
    },
  });

  const excMut = useMutation({
    mutationFn: () =>
      doctorsApi.addException({
        doctorId: currentDoc!.id,
        clinicId: aff!.clinicId,
        date: excDate,
        type: excType,
        startTime: excType === 'EXTRA_HOURS' ? excStart : undefined,
        endTime: excType === 'EXTRA_HOURS' ? excEnd : undefined,
        reason: excReason || (excType === 'BLOCKED' ? 'Leave / Blocked' : 'Extra OPD Hours'),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doc-me'] });
      showToast({ tone: 'success', title: 'Schedule exception saved' });
      setExcDate('');
      setExcReason('');
    },
  });

  return (
    <DoctorLayout title="Availability">
      <div className="space-y-6 max-w-4xl">
        <PageHeader
          title="OPD Availability & Schedule Exceptions"
          description={aff ? `Weekly chamber hours and exceptions for ${aff.clinicName}` : 'Manage availability'}
        />

        {aff && (
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#17231F]">Weekly Schedule ({aff.slotDurationMin} min slots)</h2>
            <div className="divide-y divide-[#E5EBE7]">
              {aff.weeklySchedule.map((day, idx) => (
                <div key={day.day} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="flex items-center gap-2.5 text-sm font-medium capitalize w-40 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={day.enabled}
                      onChange={(e) => {
                        const updated = aff.weeklySchedule.map((d, i) =>
                          i === idx ? { ...d, enabled: e.target.checked } : d
                        );
                        scheduleMut.mutate(updated);
                      }}
                    />
                    <span>{day.day.toLowerCase()}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={day.startTime}
                      disabled={!day.enabled}
                      onChange={(e) => {
                        const updated = aff.weeklySchedule.map((d, i) =>
                          i === idx ? { ...d, startTime: e.target.value } : d
                        );
                        scheduleMut.mutate(updated);
                      }}
                      className="min-h-[36px] px-2 text-xs border border-[#E5EBE7] rounded-md"
                    />
                    <span className="text-xs text-[#66736D]">to</span>
                    <input
                      type="time"
                      value={day.endTime}
                      disabled={!day.enabled}
                      onChange={(e) => {
                        const updated = aff.weeklySchedule.map((d, i) =>
                          i === idx ? { ...d, endTime: e.target.value } : d
                        );
                        scheduleMut.mutate(updated);
                      }}
                      className="min-h-[36px] px-2 text-xs border border-[#E5EBE7] rounded-md"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#17231F]">Add Blocked Date or Extra Hours</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              excMut.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <input
              type="date"
              value={excDate}
              onChange={(e) => setExcDate(e.target.value)}
              required
              className="min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            <select
              value={excType}
              onChange={(e) => setExcType(e.target.value as 'BLOCKED' | 'EXTRA_HOURS')}
              className="min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            >
              <option value="BLOCKED">Block Entire Day</option>
              <option value="EXTRA_HOURS">Extra Working Hours</option>
            </select>
            <input
              placeholder="Reason (e.g., Medical conference)"
              value={excReason}
              onChange={(e) => setExcReason(e.target.value)}
              className="min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            <Button type="submit" isLoading={excMut.isPending}>Add Exception</Button>
            {excType === 'EXTRA_HOURS' && (
              <div className="sm:col-span-2 flex items-center gap-2">
                <input type="time" value={excStart} onChange={(e) => setExcStart(e.target.value)} className="min-h-[38px] px-2 text-xs border border-[#E5EBE7] rounded-lg" />
                <span className="text-xs text-[#66736D]">to</span>
                <input type="time" value={excEnd} onChange={(e) => setExcEnd(e.target.value)} className="min-h-[38px] px-2 text-xs border border-[#E5EBE7] rounded-lg" />
              </div>
            )}
          </form>

          {(currentDoc?.exceptions ?? []).length > 0 && (
            <ul className="divide-y divide-[#E5EBE7] text-xs pt-2">
              {currentDoc!.exceptions.map((ex) => (
                <li key={ex.id} className="py-2 flex items-center justify-between">
                  <span>
                    <strong className="font-mono">{formatDateDisplay(ex.date)}</strong> · {ex.type} · {ex.reason}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </DoctorLayout>
  );
}
