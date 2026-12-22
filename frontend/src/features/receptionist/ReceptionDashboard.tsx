import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Calendar, CheckCircle2, Clock, Play, UserCheck, UserPlus, XCircle } from 'lucide-react';
import { appointmentsApi } from '@/src/api/appointments.api';
import { queueApi } from '@/src/api/queue.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import { formatTime12h, getWaitingDuration } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import { LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { StatCard } from '@/src/components/ui/StatCard';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { ReceptionLayout } from './ReceptionLayout';

export function ReceptionDashboard() {
  const { activeClinicId, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const aptsQ = useQuery({
    queryKey: ['rec-apts', activeClinicId],
    queryFn: () => appointmentsApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });

  const queueQ = useQuery({
    queryKey: ['rec-queue', activeClinicId],
    queryFn: () => queueApi.list(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const checkInMut = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.transitionStatus(id, 'CHECKED_IN', {
        name: user?.fullName ?? 'Receptionist',
        role: 'RECEPTIONIST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rec-apts'] });
      queryClient.invalidateQueries({ queryKey: ['rec-queue'] });
      showToast({ tone: 'success', title: 'Patient checked in', description: 'Added to live OPD queue.' });
    },
  });

  const todayApts = (aptsQ.data ?? []).filter((a) => a.date === todayStr);
  const checkedIn = todayApts.filter((a) => a.status === 'CHECKED_IN').length;
  const waiting = (queueQ.data ?? []).filter((q) => q.status === 'WAITING').length;
  const inConsult = (queueQ.data ?? []).filter((q) => q.status === 'IN_CONSULTATION').length;
  const completed = todayApts.filter((a) => a.status === 'COMPLETED').length;
  const cancelled = todayApts.filter((a) => a.status === 'CANCELLED').length;

  return (
    <ReceptionLayout title="Dashboard">
      <div className="space-y-6">
        <PageHeader
          title="Receptionist Desk"
          description="Fast front-desk check-in, walk-in tokens, and slot booking."
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={() => navigate('/reception/walk-ins')}>
                <UserPlus className="h-4 w-4" />
                Walk-In Registration
              </Button>
              <Button size="sm" onClick={() => navigate('/reception/book')}>
                Book Appointment
              </Button>
            </>
          }
        />

        {aptsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <StatCard label="Today Total" value={todayApts.length} icon={<Calendar className="h-4 w-4" />} />
              <StatCard label="Checked In" value={checkedIn} icon={<UserCheck className="h-4 w-4" />} />
              <StatCard label="Waiting" value={waiting} icon={<Clock className="h-4 w-4" />} />
              <StatCard label="In Consultation" value={inConsult} icon={<Play className="h-4 w-4" />} />
              <StatCard label="Completed" value={completed} icon={<CheckCircle2 className="h-4 w-4" />} />
              <StatCard label="Cancelled" value={cancelled} icon={<XCircle className="h-4 w-4" />} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5EBE7] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#17231F]">Today&apos;s Arrivals & Check-In</h2>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/reception/appointments')}>
                    All Today
                  </Button>
                </div>
                <div className="divide-y divide-[#E5EBE7]">
                  {todayApts.length === 0 ? (
                    <p className="p-5 text-sm text-[#66736D]">No appointments scheduled for today.</p>
                  ) : (
                    todayApts.map((apt) => (
                      <div key={apt.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-[#17231F]">
                            {apt.patientName} <span className="font-mono text-xs text-[#66736D]">· {formatTime12h(apt.startTime)}</span>
                          </p>
                          <p className="text-xs text-[#66736D]">{apt.doctorName}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={apt.status} />
                          {apt.status === 'CONFIRMED' && (
                            <Button size="sm" onClick={() => checkInMut.mutate(apt.id)}>
                              Check In
                            </Button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5EBE7] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#17231F]">Active OPD Queue</h2>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/reception/queue')}>
                    Manage Queue
                  </Button>
                </div>
                <div className="divide-y divide-[#E5EBE7]">
                  {(queueQ.data ?? []).slice(0, 6).map((q) => (
                    <div key={q.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-semibold px-2 py-1 rounded bg-[#123B32] text-white">
                          {q.tokenCode}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-[#17231F]">{q.patientName}</p>
                          <p className="text-xs text-[#66736D]">
                            {q.doctorName} · Wait {getWaitingDuration(q.checkInTime)}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={q.status} />
                    </div>
                  ))}
                  {(queueQ.data ?? []).length === 0 && (
                    <p className="p-5 text-sm text-[#66736D]">No active queue entries.</p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </ReceptionLayout>
  );
}
