import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { analyticsApi } from '@/src/api/analytics.api';
import { clinicsApi } from '@/src/api/clinics.api';
import { invoicesApi } from '@/src/api/invoices.api';
import { medicalRecordsApi } from '@/src/api/medical-records.api';
import { paymentsApi } from '@/src/api/payments.api';
import { prescriptionsApi } from '@/src/api/prescriptions.api';
import { queueApi } from '@/src/api/queue.api';
import { subscriptionsApi } from '@/src/api/subscriptions.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { QueueStatus } from '@/src/types';
import { formatDateDisplay, formatINR, getWaitingDuration } from '@/src/utils/format';
import { ChartCard } from '@/src/components/shared/ChartCard';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { ClinicLayout } from './ClinicLayout';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export function ClinicQueuePage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const queueQ = useQuery({
    queryKey: ['clinic-queue', activeClinicId],
    queryFn: () => queueApi.list(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: QueueStatus }) =>
      queueApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-queue'] });
      showToast({ tone: 'success', title: 'Queue updated' });
    },
  });

  return (
    <ClinicLayout title="Queue Management">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Live Queue"
          description="Monitor patient tokens, waiting durations, and consultation progress."
        />
        {queueQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !queueQ.data || queueQ.data.length === 0 ? (
          <EmptyState
            title="Queue is empty"
            description="Checked-in appointments and walk-in tokens appear here."
          />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Wait Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {queueQ.data.map((q) => (
                  <tr key={q.id}>
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#123B32]">{q.tokenCode}</td>
                    <td className="py-3.5 px-4 font-medium">{q.patientName}</td>
                    <td className="py-3.5 px-4 text-[#66736D]">{q.doctorName}</td>
                    <td className="py-3.5 px-4 tabular-nums text-xs text-[#66736D]">
                      {getWaitingDuration(q.checkInTime)}
                    </td>
                    <td className="py-3.5 px-4"><StatusBadge status={q.status} /></td>
                    <td className="py-3.5 px-4 text-right">
                      {q.status === 'WAITING' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => updateMut.mutate({ id: q.id, status: 'CALLED' })}
                        >
                          Call Patient
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ClinicLayout>
  );
}

export function ClinicMedicalRecordsPage() {
  const { activeClinicId } = useAuth();
  const recordsQ = useQuery({
    queryKey: ['clinic-records', activeClinicId],
    queryFn: () => medicalRecordsApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });

  return (
    <ClinicLayout title="Medical Records">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Medical Records"
          description="Clinical consultation summaries authored by doctors inside this clinic."
        />
        {recordsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !recordsQ.data || recordsQ.data.length === 0 ? (
          <EmptyState title="No medical records yet" description="Completed consultations appear here." />
        ) : (
          <div className="space-y-4">
            {recordsQ.data.map((r) => (
              <div key={r.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5EBE7]">
                  <div>
                    <h2 className="text-base font-semibold text-[#17231F]">{r.diagnosis}</h2>
                    <p className="text-xs text-[#66736D]">
                      {r.patientName} ({r.patientNumber}) · {r.doctorName} · {formatDateDisplay(r.visitDate)}
                    </p>
                  </div>
                  {r.vitals?.bp && (
                    <span className="text-xs font-mono text-[#123B32]">
                      BP {r.vitals.bp} · Pulse {r.vitals.pulse}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#66736D] mt-3">{r.clinicalNotes}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </ClinicLayout>
  );
}

export function ClinicPrescriptionsPage() {
  const { activeClinicId } = useAuth();
  const rxQ = useQuery({
    queryKey: ['clinic-rx', activeClinicId],
    queryFn: () => prescriptionsApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });

  return (
    <ClinicLayout title="Prescriptions">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Prescriptions"
          description="Issued prescriptions within this clinic branch."
        />
        {rxQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !rxQ.data || rxQ.data.length === 0 ? (
          <EmptyState title="No prescriptions issued" description="Doctor prescriptions appear here." />
        ) : (
          <div className="space-y-4">
            {rxQ.data.map((rx) => (
              <div key={rx.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5">
                <div className="flex items-center justify-between pb-3 border-b border-[#E5EBE7]">
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#123B32]">{rx.prescriptionCode}</span>
                    <h2 className="text-base font-semibold text-[#17231F]">{rx.patientName}</h2>
                    <p className="text-xs text-[#66736D]">{rx.doctorName} · {formatDateDisplay(rx.issueDate)}</p>
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[#17231F]">
                  {rx.items.map((item) => (
                    <li key={item.id}>
                      <strong>{item.medicineName}</strong> — {item.dosage}, {item.frequency} ({item.duration})
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </ClinicLayout>
  );
}

export function ClinicInvoicesPage() {
  const { activeClinicId } = useAuth();
  const invoicesQ = useQuery({
    queryKey: ['clinic-invoices', activeClinicId],
    queryFn: () => invoicesApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });

  return (
    <ClinicLayout title="Billing & Invoices">
      <div className="space-y-6">
        <PageHeader
          title="Billing & Invoices"
          description="Clinic-level patient billing ledger (Demo billing data)."
        />
        {invoicesQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {(invoicesQ.data ?? []).map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#123B32]">{inv.invoiceNumber}</td>
                    <td className="py-3.5 px-4 font-medium">{inv.patientName}</td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D] tabular-nums">{formatDateDisplay(inv.issueDate)}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatINR(inv.totalAmount)}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatINR(inv.paidAmount)}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={inv.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ClinicLayout>
  );
}

export function ClinicPaymentsPage() {
  const { activeClinicId } = useAuth();
  const paymentsQ = useQuery({
    queryKey: ['clinic-payments', activeClinicId],
    queryFn: () => paymentsApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });

  return (
    <ClinicLayout title="Payments">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Payments"
          description="Recorded patient collections and subscription settlements (Simulated demo transactions)."
        />
        <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Patient / Type</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EBE7] text-sm">
              {(paymentsQ.data ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="py-3.5 px-4 font-mono text-xs">{p.paymentRef}</td>
                  <td className="py-3.5 px-4">{p.patientName ?? 'SaaS Subscription'}</td>
                  <td className="py-3.5 px-4 text-xs">{p.method}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatINR(p.amount)}</td>
                  <td className="py-3.5 px-4"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ClinicLayout>
  );
}

export function ClinicSubscriptionPage() {
  const { activeClinicId } = useAuth();
  const subsQ = useQuery({
    queryKey: ['clinic-sub', activeClinicId],
    queryFn: () => subscriptionsApi.listClinicSubscriptions(activeClinicId),
    enabled: Boolean(activeClinicId),
  });
  const plansQ = useQuery({
    queryKey: ['clinic-plans'],
    queryFn: () => subscriptionsApi.listPlans(),
  });

  const currentSub = subsQ.data?.[0];

  return (
    <ClinicLayout title="Subscriptions">
      <div className="space-y-6 max-w-4xl">
        <PageHeader
          title="Clinic Subscription"
          description="Current SaaS plan limits and billing cycle for this clinic branch."
        />
        {currentSub && (
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs text-[#66736D]">Current Plan</span>
              <h2 className="text-xl font-semibold text-[#123B32] mt-0.5">{currentSub.planName}</h2>
              <p className="text-xs text-[#66736D] mt-1 tabular-nums">
                {formatINR(currentSub.amountInr)} / {currentSub.billingCycle.toLowerCase()} · Renews {formatDateDisplay(currentSub.currentPeriodEnd)}
              </p>
            </div>
            <StatusBadge status={currentSub.status} />
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(plansQ.data ?? []).map((p) => (
            <div key={p.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#17231F]">{p.name}</h3>
              <p className="text-lg font-bold text-[#123B32] mt-2 tabular-nums">
                {formatINR(p.monthlyPriceInr)}/mo
              </p>
              <p className="text-xs text-[#66736D] mt-2 tabular-nums">
                Up to {p.maxDoctors} doctors · {p.maxStaff} staff · {p.maxClinics} clinics
              </p>
            </div>
          ))}
        </div>
      </div>
    </ClinicLayout>
  );
}

export function ClinicReportsPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const analyticsQ = useQuery({
    queryKey: ['clinic-analytics-reports', activeClinicId],
    queryFn: () => analyticsApi.getClinicAnalytics(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const exportCsv = () => {
    if (!analyticsQ.data) return;
    const rows = [
      ['Doctor', 'Consultations', 'Estimated Revenue (INR)'],
      ...analyticsQ.data.doctorPerformance.map((d) => [
        d.doctorName,
        String(d.consultations),
        String(d.revenueInr),
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clinic-report-demo.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast({ tone: 'success', title: 'Report exported' });
  };

  return (
    <ClinicLayout title="Reports & Analytics">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Reports & Analytics"
          description="Doctor-wise volume and monthly billing reports (Demo data)."
          actions={
            <Button variant="secondary" onClick={exportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          }
        />
        {analyticsQ.data && (
          <ChartCard title="Doctor Performance & Revenue (INR)" isDemo={analyticsQ.data.isDemoData}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsQ.data.doctorPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" />
                <XAxis dataKey="doctorName" tick={{ fontSize: 12, fill: '#66736D' }} />
                <YAxis tick={{ fontSize: 12, fill: '#66736D' }} />
                <Tooltip />
                <Bar dataKey="revenueInr" name="Revenue (INR)" fill="#123B32" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}
      </div>
    </ClinicLayout>
  );
}

export function ClinicSettingsPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const clinicQ = useQuery({
    queryKey: ['clinic-settings', activeClinicId],
    queryFn: () => clinicsApi.getById(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const [holidayDate, setHolidayDate] = useState('');
  const [holidayName, setHolidayName] = useState('');

  const saveMutation = useMutation({
    mutationFn: (patch: Record<string, unknown>) => clinicsApi.updateClinic(activeClinicId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-settings'] });
      showToast({ tone: 'success', title: 'Clinic settings saved' });
    },
  });

  const clinic = clinicQ.data;

  return (
    <ClinicLayout title="Clinic Settings">
      <div className="space-y-6 max-w-3xl">
        <PageHeader
          title="Clinic Settings"
          description="Update contact details, working hours (IST), holidays, and cancellation policy."
        />
        {clinicQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : clinic ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              saveMutation.mutate({
                name: fd.get('name'),
                phone: fd.get('phone'),
                email: fd.get('email'),
                address: fd.get('address'),
                city: fd.get('city'),
                state: fd.get('state'),
                pinCode: fd.get('pinCode'),
                cancellationPolicy: fd.get('cancellationPolicy'),
                allowOnlineBooking: fd.get('allowOnlineBooking') === 'on',
              });
            }}
            className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Clinic Name</label>
                <input name="name" defaultValue={clinic.name} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Phone</label>
                <input name="phone" defaultValue={clinic.phone} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Email</label>
                <input name="email" defaultValue={clinic.email} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Timezone</label>
                <input value={clinic.timezone} disabled className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg bg-[#F7F9F7] text-[#66736D]" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Street Address</label>
                <input name="address" defaultValue={clinic.address} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">City</label>
                <input name="city" defaultValue={clinic.city} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">PIN Code</label>
                <input name="pinCode" defaultValue={clinic.pinCode} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Appointment Cancellation Policy</label>
              <textarea
                name="cancellationPolicy"
                rows={2}
                defaultValue={clinic.cancellationPolicy}
                className="w-full p-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" name="allowOnlineBooking" defaultChecked={clinic.allowOnlineBooking} />
              <span>Allow online patient appointment booking</span>
            </label>

            <div className="pt-3 border-t border-[#E5EBE7] flex justify-end">
              <Button type="submit" isLoading={saveMutation.isPending}>Save Clinic Settings</Button>
            </div>
          </form>
        ) : null}

        {clinic && (
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#17231F]">Clinic Holidays</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="date"
                value={holidayDate}
                onChange={(e) => setHolidayDate(e.target.value)}
                className="min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              <input
                placeholder="Holiday name (e.g., Diwali)"
                value={holidayName}
                onChange={(e) => setHolidayName(e.target.value)}
                className="flex-1 min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              <Button
                variant="secondary"
                onClick={() => {
                  if (!holidayDate || !holidayName) return;
                  saveMutation.mutate({
                    holidays: [
                      ...clinic.holidays,
                      { id: `hol_${Date.now()}`, date: holidayDate, name: holidayName },
                    ],
                  });
                  setHolidayDate('');
                  setHolidayName('');
                }}
              >
                Add Holiday
              </Button>
            </div>
            <ul className="divide-y divide-[#E5EBE7] text-xs">
              {clinic.holidays.map((h) => (
                <li key={h.id} className="py-2 flex items-center justify-between">
                  <span className="font-medium text-[#17231F]">{h.name}</span>
                  <span className="font-mono text-[#66736D] tabular-nums">{formatDateDisplay(h.date)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </ClinicLayout>
  );
}
