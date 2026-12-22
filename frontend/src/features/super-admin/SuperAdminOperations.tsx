import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Plus } from 'lucide-react';
import { analyticsApi } from '@/src/api/analytics.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { notificationsApi } from '@/src/api/notifications.api';
import { patientsApi } from '@/src/api/patients.api';
import { paymentsApi } from '@/src/api/payments.api';
import { subscriptionsApi } from '@/src/api/subscriptions.api';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { SubscriptionPlan } from '@/src/types';
import { formatDateDisplay, formatDateTimeDisplay, formatINR } from '@/src/utils/format';
import { ChartCard } from '@/src/components/shared/ChartCard';
import { Button } from '@/src/components/ui/Button';
import { LoadingSkeleton, PageHeader, SearchInput } from '@/src/components/ui/DataState';
import { Modal } from '@/src/components/ui/Modal';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { SuperAdminLayout } from './SuperAdminLayout';

export function SuperAdminDoctorsPage() {
  const [query, setQuery] = useState('');
  const doctorsQ = useQuery({
    queryKey: ['sa-all-doctors', query],
    queryFn: () => doctorsApi.listPublic({ query: query || undefined }),
  });

  return (
    <SuperAdminLayout title="Doctors">
      <div className="space-y-6">
        <PageHeader
          title="Platform Doctors Directory"
          description="Registered doctors and their active clinic affiliations across MediSlot."
        />
        <SearchInput value={query} onChange={setQuery} placeholder="Search doctor or specialty" />
        {doctorsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Specialization</th>
                  <th className="py-3 px-4">Reg. No</th>
                  <th className="py-3 px-4">Clinics</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {(doctorsQ.data ?? []).map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#17231F]">{doc.fullName}</p>
                      <p className="text-xs text-[#66736D]">{doc.qualification}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#17231F]">{doc.specialization}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#66736D]">
                      {doc.registrationNumber}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D]">
                      {doc.affiliations.map((a) => `${a.clinicName} (${formatINR(a.consultationFee)})`).join(', ')}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={doc.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}

export function SuperAdminPatientsPage() {
  const [query, setQuery] = useState('');
  const patientsQ = useQuery({
    queryKey: ['sa-all-patients', query],
    queryFn: () => patientsApi.listAllAdmin(query || undefined),
  });

  return (
    <SuperAdminLayout title="Patients">
      <div className="space-y-6">
        <PageHeader
          title="Platform Patient Accounts"
          description="Directory-level account metadata only (clinical records remain tenant-isolated)."
        />
        <SearchInput value={query} onChange={setQuery} placeholder="Search patient name or ID" />
        {patientsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[650px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Patient ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Clinics Visited</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {(patientsQ.data ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#123B32]">{p.patientNumber}</td>
                    <td className="py-3.5 px-4 font-medium text-[#17231F]">{p.fullName}</td>
                    <td className="py-3.5 px-4 text-[#66736D]">{p.city}</td>
                    <td className="py-3.5 px-4 tabular-nums">{p.clinicIds.length}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}

export function SuperAdminSubscriptionsPage() {
  const subsQ = useQuery({
    queryKey: ['sa-subscriptions'],
    queryFn: () => subscriptionsApi.listClinicSubscriptions(),
  });

  return (
    <SuperAdminLayout title="Subscriptions">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Subscriptions"
          description="Active and trial subscription billing cycles across tenant clinics."
        />
        {subsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Clinic</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Cycle</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {(subsQ.data ?? []).map((s) => (
                  <tr key={s.id}>
                    <td className="py-3.5 px-4 font-medium text-[#17231F]">{s.clinicName}</td>
                    <td className="py-3.5 px-4 text-[#1D5B4A] font-medium">{s.planName}</td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D]">{s.billingCycle}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {formatINR(s.amountInr)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D] tabular-nums">
                      {formatDateDisplay(s.currentPeriodStart)} – {formatDateDisplay(s.currentPeriodEnd)}
                    </td>
                    <td className="py-3.5 px-4"><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}

export function SuperAdminPlansPage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubscriptionPlan | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [tagline, setTagline] = useState('');
  const [monthlyPriceInr, setMonthlyPriceInr] = useState('2499');
  const [annualPriceInr, setAnnualPriceInr] = useState('24990');
  const [maxDoctors, setMaxDoctors] = useState('5');
  const [maxStaff, setMaxStaff] = useState('4');
  const [maxClinics, setMaxClinics] = useState('1');

  const plansQ = useQuery({
    queryKey: ['sa-plans'],
    queryFn: () => subscriptionsApi.listPlans(),
  });

  const savePlanMutation = useMutation({
    mutationFn: () =>
      subscriptionsApi.savePlan({
        id: editing?.id,
        name,
        code: code || name.toUpperCase().replace(/\s+/g, '_'),
        tagline,
        monthlyPriceInr: Number(monthlyPriceInr),
        annualPriceInr: Number(annualPriceInr),
        maxDoctors: Number(maxDoctors),
        maxStaff: Number(maxStaff),
        maxClinics: Number(maxClinics),
        features: editing?.features ?? ['Up to configured doctors & staff', 'Tenant-isolated records'],
        isActive: editing?.isActive ?? true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sa-plans'] });
      showToast({ tone: 'success', title: editing ? 'Plan updated' : 'Plan created' });
      setModalOpen(false);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => subscriptionsApi.togglePlanActive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sa-plans'] });
      showToast({ tone: 'success', title: 'Plan availability updated' });
    },
  });

  const openEditor = (plan?: SubscriptionPlan) => {
    setEditing(plan ?? null);
    setName(plan?.name ?? '');
    setCode(plan?.code ?? '');
    setTagline(plan?.tagline ?? '');
    setMonthlyPriceInr(String(plan?.monthlyPriceInr ?? 2499));
    setAnnualPriceInr(String(plan?.annualPriceInr ?? 24990));
    setMaxDoctors(String(plan?.maxDoctors ?? 5));
    setMaxStaff(String(plan?.maxStaff ?? 4));
    setMaxClinics(String(plan?.maxClinics ?? 1));
    setModalOpen(true);
  };

  return (
    <SuperAdminLayout title="Subscription Plans">
      <div className="space-y-6">
        <PageHeader
          title="Subscription Plans"
          description="Configure SaaS tiers, doctor/staff limits, and INR billing rates."
          actions={
            <Button onClick={() => openEditor()}>
              <Plus className="h-4 w-4" />
              Create Plan
            </Button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(plansQ.data ?? []).map((plan) => (
            <div key={plan.id} className="bg-white border border-[#E5EBE7] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#17231F]">{plan.name}</h2>
                  <StatusBadge status={plan.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>
                <p className="text-xs text-[#66736D] mt-1">{plan.tagline}</p>
                <p className="text-2xl font-bold text-[#123B32] mt-4 tabular-nums">
                  {formatINR(plan.monthlyPriceInr)}
                  <span className="text-xs font-normal text-[#66736D]"> / mo</span>
                </p>
                <div className="mt-4 pt-4 border-t border-[#E5EBE7] text-xs text-[#66736D] space-y-1 tabular-nums">
                  <p>Doctors: {plan.maxDoctors} · Staff: {plan.maxStaff} · Branches: {plan.maxClinics}</p>
                  <p>Annual: {formatINR(plan.annualPriceInr)}</p>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-2">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => openEditor(plan)}>
                  Edit Plan
                </Button>
                <Button variant="ghost" size="sm" onClick={() => toggleMutation.mutate(plan.id)}>
                  {plan.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </div>
          ))}
        </div>

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? `Edit ${editing.name}` : 'Create Subscription Plan'}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePlanMutation.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Plan Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tagline</label>
              <input
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Monthly INR</label>
                <input
                  type="number"
                  value={monthlyPriceInr}
                  onChange={(e) => setMonthlyPriceInr(e.target.value)}
                  required
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Annual INR</label>
                <input
                  type="number"
                  value={annualPriceInr}
                  onChange={(e) => setAnnualPriceInr(e.target.value)}
                  required
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Max Doctors</label>
                <input
                  type="number"
                  value={maxDoctors}
                  onChange={(e) => setMaxDoctors(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Max Staff</label>
                <input
                  type="number"
                  value={maxStaff}
                  onChange={(e) => setMaxStaff(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Max Clinics</label>
                <input
                  type="number"
                  value={maxClinics}
                  onChange={(e) => setMaxClinics(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={savePlanMutation.isPending}>Save Plan</Button>
            </div>
          </form>
        </Modal>
      </div>
    </SuperAdminLayout>
  );
}

export function SuperAdminPaymentsPage() {
  const paymentsQ = useQuery({
    queryKey: ['sa-all-payments'],
    queryFn: () => paymentsApi.list(),
  });

  return (
    <SuperAdminLayout title="Payments">
      <div className="space-y-6">
        <PageHeader
          title="Platform Payments Ledger"
          description="Demo payment records with provider references. Live gateway settlement requires backend integration."
        />
        {paymentsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Clinic</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Provider Ref</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {(paymentsQ.data ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 px-4 font-mono text-xs">{p.paymentRef}</td>
                    <td className="py-3.5 px-4">{p.clinicName}</td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D]">{p.type.replace('_', ' ')}</td>
                    <td className="py-3.5 px-4 text-xs">{p.method}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatINR(p.amount)}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#66736D]">{p.providerReference}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}

export function SuperAdminAnalyticsPage() {
  const { showToast } = useToast();
  const analyticsQ = useQuery({
    queryKey: ['sa-analytics-detail'],
    queryFn: () => analyticsApi.getPlatformAnalytics(),
  });

  const exportCsv = () => {
    if (!analyticsQ.data) return;
    const rows = [
      ['Month', 'MRR (INR)', 'Collected (INR)'],
      ...analyticsQ.data.monthlyRevenue.map((r) => [r.month, String(r.mrrInr), String(r.collectedInr)]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'medislot-platform-revenue-demo.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast({ tone: 'success', title: 'CSV exported', description: 'Demo revenue report downloaded.' });
  };

  return (
    <SuperAdminLayout title="Revenue Analytics">
      <div className="space-y-6">
        <PageHeader
          title="Revenue Analytics"
          description="Monthly subscription revenue and tenant volume trends (Demo figures)."
          actions={
            <Button variant="secondary" onClick={exportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          }
        />
        {analyticsQ.data && (
          <ChartCard title="Monthly Platform Revenue (INR)" isDemo={analyticsQ.data.isDemoData}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsQ.data.monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#66736D' }} />
                <YAxis tick={{ fontSize: 12, fill: '#66736D' }} />
                <Tooltip />
                <Bar dataKey="mrrInr" name="MRR" fill="#123B32" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collectedInr" name="Collected" fill="#45A88D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}
      </div>
    </SuperAdminLayout>
  );
}

export function SuperAdminAuditLogsPage() {
  const logsQ = useQuery({
    queryKey: ['sa-audit-logs'],
    queryFn: () => notificationsApi.listAuditLogs(),
  });

  return (
    <SuperAdminLayout title="Audit Logs">
      <div className="space-y-6">
        <PageHeader
          title="Audit Logs"
          description="Read-only operational security log of administrative and clinical mutations."
        />
        {logsQ.isLoading ? (
          <LoadingSkeleton rows={5} />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">Clinic</th>
                  <th className="py-3 px-4">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {(logsQ.data ?? []).map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 font-mono text-xs text-[#66736D] tabular-nums">
                      {formatDateTimeDisplay(log.timestamp)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-[#17231F]">{log.actorName}</span>
                      <span className="block text-[11px] text-[#66736D]">{log.actorRole}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#123B32]">{log.action}</td>
                    <td className="py-3 px-4 text-xs text-[#66736D]">
                      {log.entity} ({log.entityId})
                    </td>
                    <td className="py-3 px-4 text-xs text-[#66736D]">{log.clinicName ?? 'Platform'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#66736D]">{log.ipAddress}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}

export function SuperAdminSettingsPage() {
  const { showToast } = useToast();
  const settingsQ = useQuery({
    queryKey: ['sa-settings'],
    queryFn: () => subscriptionsApi.getPlatformSettings(),
  });

  const [supportEmail, setSupportEmail] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [gstRate, setGstRate] = useState('18');
  const [requireApproval, setRequireApproval] = useState(true);

  const mutation = useMutation({
    mutationFn: () =>
      subscriptionsApi.updatePlatformSettings({
        supportEmail: supportEmail || settingsQ.data?.supportEmail,
        supportPhone: supportPhone || settingsQ.data?.supportPhone,
        gstRatePercent: Number(gstRate),
        requireClinicApproval: requireApproval,
      }),
    onSuccess: () => {
      showToast({ tone: 'success', title: 'Platform settings saved' });
    },
  });

  return (
    <SuperAdminLayout title="Platform Settings">
      <div className="space-y-6 max-w-2xl">
        <PageHeader
          title="Platform Settings"
          description="Global SaaS defaults for onboarding, GST tax rate, and support."
        />
        {settingsQ.data && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Support Email</label>
              <input
                defaultValue={settingsQ.data.supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Support Phone</label>
              <input
                defaultValue={settingsQ.data.supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Default Timezone</label>
                <input
                  value={settingsQ.data.defaultTimezone}
                  disabled
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg bg-[#F7F9F7] text-[#66736D]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Default GST Rate (%)</label>
                <input
                  type="number"
                  defaultValue={settingsQ.data.gstRatePercent}
                  onChange={(e) => setGstRate(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-sm text-[#17231F] pt-2 cursor-pointer">
              <input
                type="checkbox"
                defaultChecked={settingsQ.data.requireClinicApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
              />
              <span>Require manual Super Admin approval before new clinics go live</span>
            </label>
            <div className="pt-3 border-t border-[#E5EBE7] flex justify-end">
              <Button type="submit" isLoading={mutation.isPending}>Save Settings</Button>
            </div>
          </form>
        )}
      </div>
    </SuperAdminLayout>
  );
}
