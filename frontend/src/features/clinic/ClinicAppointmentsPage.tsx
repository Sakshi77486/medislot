import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus } from 'lucide-react';
import { appointmentsApi } from '@/src/api/appointments.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { patientsApi } from '@/src/api/patients.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { Appointment, AppointmentStatus } from '@/src/types';
import {
  ALLOWED_APPOINTMENT_TRANSITIONS,
  formatDateDisplay,
  formatINR,
  formatTime12h,
} from '@/src/utils/format';
import { AppointmentCalendar } from '@/src/components/shared/CalendarGrid';
import { Button } from '@/src/components/ui/Button';
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
} from '@/src/components/ui/DataState';
import { Modal } from '@/src/components/ui/Modal';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { ClinicLayout } from './ClinicLayout';

export function ClinicAppointmentsPage() {
  const { activeClinicId, user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | ''>('');
  const [dateFilter, setDateFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [reschedDate, setReschedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [reschedSlot, setReschedSlot] = useState('');

  // New appointment form state
  const [newDocId, setNewDocId] = useState('');
  const [newPatId, setNewPatId] = useState('');
  const [newDate, setNewDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [newSlot, setNewSlot] = useState('');
  const [newReason, setNewReason] = useState('');

  const aptsQ = useQuery({
    queryKey: ['clinic-apts', activeClinicId, doctorFilter, statusFilter, dateFilter, query],
    queryFn: () =>
      appointmentsApi.list({
        clinicId: activeClinicId,
        doctorId: doctorFilter || undefined,
        status: statusFilter || undefined,
        date: dateFilter || undefined,
        query: query || undefined,
      }),
    enabled: Boolean(activeClinicId),
  });

  const docsQ = useQuery({
    queryKey: ['clinic-docs', activeClinicId],
    queryFn: () => doctorsApi.listByClinic(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const patientsQ = useQuery({
    queryKey: ['clinic-patients', activeClinicId],
    queryFn: () => patientsApi.listByClinic(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const slotsQ = useQuery({
    queryKey: ['clinic-create-slots', newDocId, activeClinicId, newDate],
    queryFn: () => doctorsApi.getAvailableSlots(newDocId, activeClinicId, newDate),
    enabled: Boolean(createOpen && newDocId && activeClinicId && newDate),
  });

  const reschedSlotsQ = useQuery({
    queryKey: ['clinic-resched-slots', rescheduleApt?.doctorId, activeClinicId, reschedDate],
    queryFn: () =>
      doctorsApi.getAvailableSlots(rescheduleApt!.doctorId, activeClinicId, reschedDate),
    enabled: Boolean(rescheduleApt && reschedDate),
  });

  const transitionMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStatus }) =>
      appointmentsApi.transitionStatus(id, status, {
        name: user?.fullName ?? 'Clinic Owner',
        role: user?.role ?? 'CLINIC_OWNER',
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-apts'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-queue'] });
      showToast({
        tone: 'success',
        title: 'Appointment updated',
        description: `${updated.bookingCode} moved to ${updated.status.replace('_', ' ')}.`,
      });
    },
    onError: (err: Error) => {
      showToast({ tone: 'error', title: 'Workflow blocked', description: err.message });
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      appointmentsApi.create({
        clinicId: activeClinicId,
        doctorId: newDocId,
        patientId: newPatId,
        date: newDate,
        startTime: newSlot,
        reasonForVisit: newReason,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-apts'] });
      showToast({
        tone: 'success',
        title: 'Appointment booked',
        description: `Code ${created.bookingCode} confirmed for ${created.patientName}.`,
      });
      setCreateOpen(false);
      setNewSlot('');
      setNewReason('');
    },
    onError: (err: Error) => {
      showToast({ tone: 'error', title: 'Booking failed', description: err.message });
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: () =>
      appointmentsApi.reschedule(rescheduleApt!.id, reschedDate, reschedSlot),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-apts'] });
      showToast({ tone: 'success', title: 'Appointment rescheduled' });
      setRescheduleApt(null);
    },
    onError: (err: Error) => {
      showToast({ tone: 'error', title: 'Reschedule failed', description: err.message });
    },
  });

  return (
    <ClinicLayout title="Appointments">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Appointments"
          description="Filter schedule, enforce valid check-in/completion workflow transitions, and create bookings."
          actions={
            <Button
              onClick={() => {
                setNewDocId(docsQ.data?.[0]?.id ?? '');
                setNewPatId(patientsQ.data?.[0]?.id ?? '');
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Appointment
            </Button>
          }
        />

        <div className="bg-white border border-[#E5EBE7] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <SearchInput value={query} onChange={setQuery} placeholder="Patient or booking code" />
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            aria-label="Filter by doctor"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All Doctors</option>
            {(docsQ.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as AppointmentStatus | '')}
            aria-label="Filter by status"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CHECKED_IN">Checked In</option>
            <option value="IN_CONSULTATION">In Consultation</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="NO_SHOW">No Show</option>
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          />
        </div>

        {aptsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !aptsQ.data || aptsQ.data.length === 0 ? (
          <EmptyState
            title="No appointments found"
            description="No bookings match the current filters for this clinic."
          />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[880px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Code / Date</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4 text-right">Fee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {aptsQ.data.map((apt) => {
                  const allowedNext = ALLOWED_APPOINTMENT_TRANSITIONS[apt.status];
                  return (
                    <tr key={apt.id} className="hover:bg-[#F7F9F7]/60">
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-xs font-semibold text-[#123B32]">
                          {apt.bookingCode}
                        </span>
                        <p className="text-xs text-[#66736D] tabular-nums mt-0.5">
                          {formatDateDisplay(apt.date)} · {formatTime12h(apt.startTime)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#17231F]">{apt.patientName}</p>
                        <p className="text-xs text-[#66736D]">{apt.reasonForVisit}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#17231F]">{apt.doctorName}</p>
                        <p className="text-xs text-[#66736D]">{apt.doctorSpecialization}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                        {formatINR(apt.consultationFee)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={apt.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          {(apt.status === 'PENDING' || apt.status === 'CONFIRMED') && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setRescheduleApt(apt);
                                setReschedDate(apt.date);
                                setReschedSlot('');
                              }}
                            >
                              Reschedule
                            </Button>
                          )}
                          {allowedNext.map((next) => (
                            <Button
                              key={next}
                              variant={next === 'CANCELLED' || next === 'NO_SHOW' ? 'ghost' : 'secondary'}
                              size="sm"
                              onClick={() =>
                                transitionMutation.mutate({ id: apt.id, status: next })
                              }
                            >
                              {next === 'CHECKED_IN'
                                ? 'Check In'
                                : next === 'IN_CONSULTATION'
                                ? 'Start'
                                : next === 'COMPLETED'
                                ? 'Complete'
                                : next === 'NO_SHOW'
                                ? 'No Show'
                                : next === 'CONFIRMED'
                                ? 'Confirm'
                                : 'Cancel'}
                            </Button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Clinic Appointment">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Patient</label>
              <select
                value={newPatId}
                onChange={(e) => setNewPatId(e.target.value)}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              >
                {(patientsQ.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.patientNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Doctor</label>
                <select
                  value={newDocId}
                  onChange={(e) => {
                    setNewDocId(e.target.value);
                    setNewSlot('');
                  }}
                  required
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                >
                  {(docsQ.data ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date</label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => {
                    setNewDate(e.target.value);
                    setNewSlot('');
                  }}
                  required
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Available Slot</label>
              <div className="grid grid-cols-3 gap-2">
                {(slotsQ.data ?? []).map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    disabled={!s.available}
                    onClick={() => setNewSlot(s.startTime)}
                    className={`py-2 px-2 text-xs font-mono rounded-lg border ${
                      !s.available
                        ? 'opacity-40 line-through bg-[#F7F9F7]'
                        : newSlot === s.startTime
                        ? 'bg-[#123B32] text-white border-[#123B32]'
                        : 'bg-white border-[#E5EBE7] hover:border-[#45A88D]'
                    }`}
                  >
                    {formatTime12h(s.startTime)}
                  </button>
                ))}
              </div>
              {(slotsQ.data ?? []).length === 0 && (
                <p className="text-xs text-[#66736D] mt-1">No scheduled slots on this date.</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Reason for Visit</label>
              <input
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                required
                placeholder="e.g., Routine follow-up"
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!newSlot} isLoading={createMutation.isPending}>
                Confirm Booking
              </Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={Boolean(rescheduleApt)}
          onClose={() => setRescheduleApt(null)}
          title={`Reschedule ${rescheduleApt?.bookingCode ?? ''}`}
        >
          {rescheduleApt && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                rescheduleMutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium mb-1">New Date</label>
                <input
                  type="date"
                  value={reschedDate}
                  onChange={(e) => {
                    setReschedDate(e.target.value);
                    setReschedSlot('');
                  }}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(reschedSlotsQ.data ?? []).map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    disabled={!s.available}
                    onClick={() => setReschedSlot(s.startTime)}
                    className={`py-2 px-2 text-xs font-mono rounded-lg border ${
                      !s.available
                        ? 'opacity-40 line-through'
                        : reschedSlot === s.startTime
                        ? 'bg-[#123B32] text-white border-[#123B32]'
                        : 'bg-white border-[#E5EBE7]'
                    }`}
                  >
                    {formatTime12h(s.startTime)}
                  </button>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setRescheduleApt(null)}>Cancel</Button>
                <Button type="submit" disabled={!reschedSlot} isLoading={rescheduleMutation.isPending}>
                  Save New Slot
                </Button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    </ClinicLayout>
  );
}

export function ClinicCalendarPage() {
  const { activeClinicId } = useAuth();
  const aptsQ = useQuery({
    queryKey: ['clinic-apts-cal', activeClinicId],
    queryFn: () => appointmentsApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });

  return (
    <ClinicLayout title="Calendar">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Schedule Calendar"
          description="Inspect doctor appointments across Day, Week, and Month views."
        />
        {aptsQ.isLoading ? (
          <LoadingSkeleton rows={5} />
        ) : (
          <AppointmentCalendar appointments={aptsQ.data ?? []} />
        )}
      </div>
    </ClinicLayout>
  );
}
