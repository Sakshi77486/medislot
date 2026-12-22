import { useQuery } from '@tanstack/react-query';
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
import { Building2, Calendar, CreditCard, Stethoscope, Users } from 'lucide-react';
import { analyticsApi } from '@/src/api/analytics.api';
import { appointmentsApi } from '@/src/api/appointments.api';
import { clinicsApi } from '@/src/api/clinics.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { patientsApi } from '@/src/api/patients.api';
import { paymentsApi } from '@/src/api/payments.api';
import { subscriptionsApi } from '@/src/api/subscriptions.api';
import { formatINR } from '@/src/utils/format';
import { ChartCard } from '@/src/components/shared/ChartCard';
import { LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { StatCard } from '@/src/components/ui/StatCard';
import { SuperAdminLayout } from './SuperAdminLayout';

const CHART_COLORS = ['#123B32', '#45A88D', '#C7A96B', '#1D5B4A'];

export function SuperAdminDashboard() {
  const clinicsQ = useQuery({
    queryKey: ['sa-clinics'],
    queryFn: () => clinicsApi.listAllAdmin(),
  });
  const usersQ = useQuery({
    queryKey: ['sa-users'],
    queryFn: () => clinicsApi.listPlatformUsers(),
  });
  const doctorsQ = useQuery({
    queryKey: ['sa-doctors'],
    queryFn: () => doctorsApi.listPublic(),
  });
  const patientsQ = useQuery({
    queryKey: ['sa-patients'],
    queryFn: () => patientsApi.listAllAdmin(),
  });
  const aptsQ = useQuery({
    queryKey: ['sa-apts'],
    queryFn: () => appointmentsApi.list(),
  });
  const subsQ = useQuery({
    queryKey: ['sa-subs'],
    queryFn: () => subscriptionsApi.listClinicSubscriptions(),
  });
  const paymentsQ = useQuery({
    queryKey: ['sa-payments'],
    queryFn: () => paymentsApi.list(),
  });
  const analyticsQ = useQuery({
    queryKey: ['sa-analytics'],
    queryFn: () => analyticsApi.getPlatformAnalytics(),
  });

  const clinics = clinicsQ.data ?? [];
  const activeClinics = clinics.filter((c) => c.status === 'ACTIVE').length;
  const pendingClinics = clinics.filter((c) => c.status === 'PENDING_APPROVAL').length;
  const suspendedClinics = clinics.filter((c) => c.status === 'SUSPENDED').length;
  const activeSubs = (subsQ.data ?? []).filter((s) => s.status === 'ACTIVE');
  const mrr = activeSubs.reduce(
    (sum, s) => sum + (s.billingCycle === 'ANNUAL' ? Math.round(s.amountInr / 12) : s.amountInr),
    0
  );
  const collected = (paymentsQ.data ?? [])
    .filter((p) => p.status === 'SUCCEEDED')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <SuperAdminLayout title="Overview">
      <div className="space-y-6">
        <PageHeader
          title="Platform Overview"
          description="SaaS tenant health, clinic onboarding queue, and subscription revenue (Demo metrics)."
        />

        {clinicsQ.isLoading || analyticsQ.isLoading ? (
          <LoadingSkeleton rows={5} />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Total Clinics"
                value={clinics.length}
                detail={`${activeClinics} active · ${pendingClinics} pending · ${suspendedClinics} suspended`}
                icon={<Building2 className="h-4 w-4" />}
              />
              <StatCard
                label="Platform Users & Doctors"
                value={`${(usersQ.data ?? []).length} / ${(doctorsQ.data ?? []).length}`}
                detail={`${(patientsQ.data ?? []).length} registered patients`}
                icon={<Users className="h-4 w-4" />}
              />
              <StatCard
                label="Total Appointments"
                value={(aptsQ.data ?? []).length}
                detail={`${activeSubs.length} active clinic subscriptions`}
                icon={<Calendar className="h-4 w-4" />}
              />
              <StatCard
                label="Monthly Recurring Revenue (Demo)"
                value={formatINR(mrr)}
                detail={`Collected payments: ${formatINR(collected)}`}
                icon={<CreditCard className="h-4 w-4" />}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                label="Active Clinics"
                value={activeClinics}
                icon={<Building2 className="h-4 w-4" />}
              />
              <StatCard
                label="Pending Approvals"
                value={pendingClinics}
                icon={<Stethoscope className="h-4 w-4" />}
              />
              <StatCard
                label="Suspended Clinics"
                value={suspendedClinics}
                icon={<Building2 className="h-4 w-4" />}
              />
            </div>

            {analyticsQ.data && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ChartCard
                  title="Monthly Platform Revenue (INR)"
                  subtitle="MRR vs collected SaaS billing"
                  isDemo={analyticsQ.data.isDemoData}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsQ.data.monthlyRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#66736D' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#66736D' }} />
                      <Tooltip />
                      <Bar dataKey="mrrInr" name="MRR (INR)" fill="#123B32" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="collectedInr" name="Collected (INR)" fill="#45A88D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  title="Clinic Registration Growth"
                  subtitle="Active & onboarding clinics"
                  isDemo={analyticsQ.data.isDemoData}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analyticsQ.data.clinicGrowth}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#66736D' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#66736D' }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="clinics"
                        name="Clinics"
                        stroke="#123B32"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  title="Platform Appointment Growth"
                  subtitle="Monthly appointment volume across tenants"
                  isDemo={analyticsQ.data.isDemoData}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analyticsQ.data.appointmentVolume}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#66736D' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#66736D' }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="appointments"
                        name="Appointments"
                        stroke="#45A88D"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  title="Subscription Plan Distribution"
                  subtitle="Clinics by plan tier"
                  isDemo={analyticsQ.data.isDemoData}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analyticsQ.data.subscriptionMix}
                        dataKey="count"
                        nameKey="plan"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {analyticsQ.data.subscriptionMix.map((_, idx) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>
            )}
          </>
        )}
      </div>
    </SuperAdminLayout>
  );
}
