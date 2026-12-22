import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Calendar, CheckCircle2, Clock, Play, Users } from 'lucide-react';
import { appointmentsApi } from '@/src/api/appointments.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { queueApi } from '@/src/api/queue.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { Appointment } from '@/src/types';
import { formatTime12h } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import { LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { StatCard } from '@/src/components/ui/StatCard';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { DoctorLayout } from './DoctorLayout';
import { DoctorConsultationModal } from './DoctorConsultationWorkspace';

export function DoctorDashboard() {
  const { user, activeClinicId } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [consultApt, setConsultApt] = useState<Appointment | null>(null);

  const docsQ = useQuery({
    queryKey: ['doc-me'],
    queryFn: () => doctorsApi.listPublic(),
  });
  const currentDoc =
    (docsQ.data ?? []).find((d) => d.userId === user?.id) ?? docsQ.data?.[0];

  const aptsQ = useQuery({
    queryKey: ['doc-apts', currentDoc?.id, activeClinicId],
    queryFn: () =>
      appointmentsApi.list({
        doctorId: currentDoc!.id,
        clinicId: activeClinicId || undefined,
      }),
    enabled: Boolean(currentDoc),
  });

  const queueQ = useQuery({
    queryKey: ['doc-queue', activeClinicId, currentDoc?.id],
    queryFn: () => queueApi.list(activeClinicId, currentDoc?.id),
    enabled: Boolean(activeClinicId && currentDoc),
  });

  const startMut = useMutation({
    mutationFn: (apt: Appointment) =>
      appointmentsApi.transitionStatus(apt.id, 'IN_CONSULTATION', {
        name: user?.fullName ?? 'Doctor',
        role: 'DOCTOR',
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['doc-apts'] });
      queryClient.invalidateQueries({ queryKey: ['doc-queue'] });
      setConsultApt(updated);
      showToast({ tone: 'info', title: 'Consultation started' });
    },
  });

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const allApts = aptsQ.data ?? [];
  const todayApts = allApts.filter((a) => a.date === todayStr);
  const upcomingApts = allApts.filter((a) => a.date > todayStr && a.status === 'CONFIRMED');
  const waitingCount = (queueQ.data ?? []).filter((q) => q.status === 'WAITING').length;
  const inConsultApts = allApts.filter((a) => a.status === 'IN_CONSULTATION');
  const completedCount = allApts.filter((a) => a.status === 'COMPLETED').length;
  const nextApt =
    todayApts.find((a) => a.status === 'CHECKED_IN' || a.status === 'CONFIRMED') ??
    upcomingApts[0];

  return (
    <DoctorLayout title="Dashboard">
      <div className="space-y-6">
        <PageHeader
          title={`Welcome, ${currentDoc?.fullName ?? user?.fullName ?? 'Doctor'}`}
          description="Today's OPD schedule, waiting patients, and clinical consultation desk."
          actions={
            <Button variant="secondary" size="sm" onClick={() => navigate('/doctor/availability')}>
              Manage Availability
            </Button>
          }
        />

        {aptsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard label="Today's Appointments" value={todayApts.length} icon={<Calendar className="h-4 w-4" />} />
              <StatCard label="Upcoming" value={upcomingApts.length} icon={<Clock className="h-4 w-4" />} />
              <StatCard label="Waiting Patients" value={waitingCount} icon={<Users className="h-4 w-4" />} />
              <StatCard label="In Consultation" value={inConsultApts.length} icon={<Play className="h-4 w-4" />} />
              <StatCard label="Completed" value={completedCount} icon={<CheckCircle2 className="h-4 w-4" />} />
            </div>

            {nextApt && (
              <div className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-[#1D5B4A]">Next Scheduled Patient</span>
                  <h2 className="text-lg font-semibold text-[#17231F] mt-0.5">
                    {nextApt.patientName}{' '}
                    <span className="text-xs font-mono text-[#66736D]">({nextApt.patientNumber})</span>
                  </h2>
                  <p className="text-sm text-[#66736D] mt-0.5">
                    {formatTime12h(nextApt.startTime)} · {nextApt.reasonForVisit}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={nextApt.status} />
                  {nextApt.status === 'CHECKED_IN' && (
                    <Button size="sm" onClick={() => startMut.mutate(nextApt)}>
                      Start Consultation
                    </Button>
                  )}
                  {nextApt.status === 'IN_CONSULTATION' && (
                    <Button size="sm" onClick={() => setConsultApt(nextApt)}>
                      Open Consultation
                    </Button>
                  )}
                </div>
              </div>
            )}

            <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5EBE7] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#17231F]">Today&apos;s Consultation List</h2>
                <Button variant="ghost" size="sm" onClick={() => navigate('/doctor/appointments')}>
                  View All
                </Button>
              </div>
              <div className="divide-y divide-[#E5EBE7]">
                {todayApts.length === 0 ? (
                  <p className="p-6 text-sm text-[#66736D]">No appointments scheduled for today at this clinic.</p>
                ) : (
                  todayApts.map((apt) => (
                    <div
                      key={apt.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#66736D]">
                          <span className="font-mono font-semibold text-[#123B32] tabular-nums">
                            {formatTime12h(apt.startTime)}
                          </span>
                          <span>·</span>
                          <span>{apt.bookingCode}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#17231F] mt-0.5">{apt.patientName}</p>
                        <p className="text-xs text-[#66736D]">{apt.reasonForVisit}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={apt.status} />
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
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}

        <DoctorConsultationModal
          appointment={consultApt}
          onClose={() => setConsultApt(null)}
        />
      </div>
    </DoctorLayout>
  );
}
