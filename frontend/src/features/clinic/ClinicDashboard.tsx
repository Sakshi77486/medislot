import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  Clock,
  IndianRupee,
  Plus,
  Stethoscope,
  Users,
} from 'lucide-react';
import { analyticsApi } from '@/src/api/analytics.api';
import { appointmentsApi } from '@/src/api/appointments.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { invoicesApi } from '@/src/api/invoices.api';
import { patientsApi } from '@/src/api/patients.api';
import { queueApi } from '@/src/api/queue.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { formatINR } from '@/src/utils/format';
import { ChartCard } from '@/src/components/shared/ChartCard';
import { Button } from '@/src/components/ui/Button';
import { LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { StatCard } from '@/src/components/ui/StatCard';
import { ClinicLayout } from './ClinicLayout';

const STATUS_COLORS = ['#123B32', '#45A88D', '#C7A96B', '#1D5B4A', '#DC4545'];

export function ClinicDashboard() {
  const { activeClinicId, activeClinic } = useAuth();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  const aptsQ = useQuery({
    queryKey: ['clinic-apts', activeClinicId],
    queryFn: () => appointmentsApi.list({ clinicId: activeClinicId }),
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
  const queueQ = useQuery({
    queryKey: ['clinic-queue', activeClinicId],
    queryFn: () => queueApi.list(activeClinicId),
    enabled: Boolean(activeClinicId),
  });
  const invoicesQ = useQuery({
    queryKey: ['clinic-invoices', activeClinicId],
    queryFn: () => invoicesApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });
  const analyticsQ = useQuery({
    queryKey: ['clinic-analytics', activeClinicId],
    queryFn: () => analyticsApi.getClinicAnalytics(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const apts = aptsQ.data ?? [];
  const todayApts = apts.filter((a) => a.date === selectedDate);
  const upcomingCount = apts.filter((a) => a.date > selectedDate && a.status === 'CONFIRMED').length;
  const completedCount = apts.filter((a) => a.status === 'COMPLETED').length;
  const cancelledCount = apts.filter((a) => a.status === 'CANCELLED').length;
  const waitingCount = (queueQ.data ?? []).filter((q) => q.status === 'WAITING').length;
  const pendingInvoices = (invoicesQ.data ?? []).filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL');
  const todayRevenue = todayApts
    .filter((a) => a.status !== 'CANCELLED' && a.status !== 'NO_SHOW')
    .reduce((sum, a) => sum + a.consultationFee, 0);

  return (
    <ClinicLayout title="Overview">
      <div className="space-y-6">
        <PageHeader
          title={activeClinic ? `${activeClinic.clinicName} — Overview` : 'Clinic Overview'}
          description="Daily OPD throughput, doctor performance, and clinic revenue (Demo clinic data)."
          actions={
            <>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Filter dashboard metrics by date"
                className="min-h-[38px] px-3 text-xs bg-white border border-[#E5EBE7] rounded-lg"
              />
              <Button size="sm" onClick={() => navigate('/clinic/appointments')}>
                <Plus className="h-4 w-4" />
                New Appointment
              </Button>
            </>
          }
        />

        {aptsQ.isLoading || analyticsQ.isLoading ? (
          <LoadingSkeleton rows={5} />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Selected Date Appointments"
                value={todayApts.length}
                detail={`${upcomingCount} upcoming · ${completedCount} completed · ${cancelledCount} cancelled`}
                icon={<Calendar className="h-4 w-4" />}
              />
              <StatCard
                label="Waiting in Queue"
                value={waitingCount}
                detail={`${(docsQ.data ?? []).length} active doctors assigned`}
                icon={<Clock className="h-4 w-4" />}
              />
              <StatCard
                label="Clinic Patients"
                value={(patientsQ.data ?? []).length}
                detail="Isolated to this clinic branch"
                icon={<Users className="h-4 w-4" />}
              />
              <StatCard
                label="Projected Day Revenue (Demo)"
                value={formatINR(todayRevenue)}
                detail={`${pendingInvoices.length} pending clinic invoices`}
                icon={<IndianRupee className="h-4 w-4" />}
              />
            </div>

            {analyticsQ.data && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ChartCard
                  title="Weekly Appointment Trends"
                  subtitle="Scheduled vs completed consultations"
                  isDemo={analyticsQ.data.isDemoData}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsQ.data.appointmentTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" />
                      <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#66736D' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#66736D' }} />
                      <Tooltip />
                      <Bar dataKey="scheduled" name="Scheduled" fill="#123B32" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="completed" name="Completed" fill="#45A88D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  title="Clinic Revenue Trend (INR)"
                  subtitle="Monthly OPD & diagnostic billing"
                  isDemo={analyticsQ.data.isDemoData}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analyticsQ.data.revenueTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#66736D' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#66736D' }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="amountInr"
                        name="Revenue (INR)"
                        stroke="#1D5B4A"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  title="Doctor Consultation Performance"
                  subtitle="Consultations by practitioner"
                  isDemo={analyticsQ.data.isDemoData}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsQ.data.doctorPerformance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" />
                      <XAxis dataKey="doctorName" tick={{ fontSize: 12, fill: '#66736D' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#66736D' }} />
                      <Tooltip />
                      <Bar dataKey="consultations" name="Consultations" fill="#45A88D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  title="Appointment Status Distribution"
                  subtitle="Current clinic workflow breakdown"
                  isDemo={analyticsQ.data.isDemoData}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analyticsQ.data.statusDistribution}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {analyticsQ.data.statusDistribution.map((_, idx) => (
                          <Cell key={idx} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>
            )}

            <div className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Stethoscope className="h-5 w-5 text-[#1D5B4A]" />
                <div>
                  <p className="text-sm font-semibold text-[#17231F]">Quick Clinic Shortcuts</p>
                  <p className="text-xs text-[#66736D]">
                    Jump directly to live OPD queue, doctor roster, or clinic settings.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => navigate('/clinic/queue')}>
                  Open Live Queue
                </Button>
                <Button variant="secondary" size="sm" onClick={() => navigate('/clinic/doctors')}>
                  Manage Doctors
                </Button>
                <Button variant="secondary" size="sm" onClick={() => navigate('/clinic/settings')}>
                  Clinic Hours & Holidays
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </ClinicLayout>
  );
}
