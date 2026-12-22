import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { appointmentsApi } from '@/src/api/appointments.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { invoicesApi } from '@/src/api/invoices.api';
import { patientsApi } from '@/src/api/patients.api';
import { paymentsApi } from '@/src/api/payments.api';
import { queueApi } from '@/src/api/queue.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { AppointmentStatus, Invoice, PaymentMethod, QueueStatus } from '@/src/types';
import { formatDateDisplay, formatINR, formatTime12h, getWaitingDuration } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
} from '@/src/components/ui/DataState';
import { Modal } from '@/src/components/ui/Modal';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { ReceptionLayout } from './ReceptionLayout';

export function ReceptionAppointmentsPage() {
  const { activeClinicId, user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [dateFilter, setDateFilter] = useState(format(new Date(), 'yyyy-MM-dd'));

  const aptsQ = useQuery({
    queryKey: ['rec-apts', activeClinicId, dateFilter],
    queryFn: () =>
      appointmentsApi.list({ clinicId: activeClinicId, date: dateFilter || undefined }),
    enabled: Boolean(activeClinicId),
  });

  const transitionMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStatus }) =>
      appointmentsApi.transitionStatus(id, status, {
        name: user?.fullName ?? 'Receptionist',
        role: 'RECEPTIONIST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rec-apts'] });
      queryClient.invalidateQueries({ queryKey: ['rec-queue'] });
      showToast({ tone: 'success', title: 'Appointment updated' });
    },
  });

  return (
    <ReceptionLayout title="Today's Appointments">
      <div className="space-y-6">
        <PageHeader
          title="Appointments & Check-In"
          description="Check in arriving patients, mark no-shows, or inspect daily clinic schedule."
          actions={
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="min-h-[38px] px-3 text-xs bg-white border border-[#E5EBE7] rounded-lg"
            />
          }
        />

        {aptsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !aptsQ.data || aptsQ.data.length === 0 ? (
          <EmptyState title="No appointments for selected date" description="Adjust the date picker or book a new appointment." />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Time / Code</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {aptsQ.data.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3.5 px-4 tabular-nums">
                      <span className="font-mono text-xs font-semibold text-[#123B32]">{formatTime12h(a.startTime)}</span>
                      <span className="block text-xs text-[#66736D]">{a.bookingCode}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium">{a.patientName}</p>
                      <p className="text-xs text-[#66736D]">{a.patientPhone}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D]">{a.doctorName}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={a.status} /></td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex gap-2">
                        {a.status === 'CONFIRMED' && (
                          <>
                            <Button size="sm" onClick={() => transitionMut.mutate({ id: a.id, status: 'CHECKED_IN' })}>
                              Check In
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => transitionMut.mutate({ id: a.id, status: 'NO_SHOW' })}>
                              No Show
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ReceptionLayout>
  );
}

export function ReceptionWalkInPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState('');
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [notes, setNotes] = useState('');

  const patientsQ = useQuery({
    queryKey: ['rec-walkin-patients', activeClinicId, query],
    queryFn: () => patientsApi.listByClinic(activeClinicId, query || undefined),
    enabled: Boolean(activeClinicId),
  });

  const docsQ = useQuery({
    queryKey: ['rec-walkin-docs', activeClinicId],
    queryFn: () => doctorsApi.listByClinic(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const walkInMut = useMutation({
    mutationFn: () =>
      queueApi.addWalkIn({
        clinicId: activeClinicId,
        doctorId: doctorId || docsQ.data![0].id,
        patientId: patientId || patientsQ.data![0].id,
        notes,
      }),
    onSuccess: (entry) => {
      queryClient.invalidateQueries({ queryKey: ['rec-queue'] });
      showToast({
        tone: 'success',
        title: `Token ${entry.tokenCode} issued`,
        description: `${entry.patientName} added to ${entry.doctorName}'s waiting queue.`,
      });
      setNotes('');
    },
  });

  return (
    <ReceptionLayout title="Walk-in Registration">
      <div className="space-y-6 max-w-3xl">
        <PageHeader
          title="Walk-in Patient Queue Registration"
          description="Issue an immediate OPD queue token for walk-in arrivals."
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            walkInMut.mutate();
          }}
          className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4"
        >
          <SearchInput value={query} onChange={setQuery} placeholder="Filter patients by name or phone" />
          <div>
            <label className="block text-xs font-medium mb-1">Select Patient</label>
            <select
              value={patientId || patientsQ.data?.[0]?.id || ''}
              onChange={(e) => setPatientId(e.target.value)}
              required
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            >
              {(patientsQ.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.patientNumber} · {p.phone})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Assign Doctor</label>
            <select
              value={doctorId || docsQ.data?.[0]?.id || ''}
              onChange={(e) => setDoctorId(e.target.value)}
              required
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
            <label className="block text-xs font-medium mb-1">Visit Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Brief reason for walk-in visit"
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
          </div>
          <Button type="submit" isLoading={walkInMut.isPending}>
            Assign Queue Token & Check In
          </Button>
        </form>
      </div>
    </ReceptionLayout>
  );
}

export function ReceptionPatientsPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    dateOfBirth: '1990-01-01',
    gender: 'MALE' as 'MALE' | 'FEMALE' | 'OTHER',
    bloodGroup: 'O+',
    city: 'Bengaluru',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  const patientsQ = useQuery({
    queryKey: ['rec-patients', activeClinicId, query],
    queryFn: () => patientsApi.listByClinic(activeClinicId, query || undefined),
    enabled: Boolean(activeClinicId),
  });

  const createMut = useMutation({
    mutationFn: () => patientsApi.create({ clinicId: activeClinicId, ...form }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['rec-patients'] });
      showToast({ tone: 'success', title: 'Patient registered', description: created.patientNumber });
      setModalOpen(false);
    },
  });

  return (
    <ReceptionLayout title="Patient Search">
      <div className="space-y-6">
        <PageHeader
          title="Patient Directory"
          description="Search clinic patients or register a new walk-in patient profile."
          actions={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Patient
            </Button>
          }
        />
        <SearchInput value={query} onChange={setQuery} placeholder="Search name, phone, or patient ID" />
        <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Blood Group</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EBE7] text-sm">
              {(patientsQ.data ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#123B32]">{p.patientNumber}</td>
                  <td className="py-3.5 px-4 font-medium">{p.fullName}</td>
                  <td className="py-3.5 px-4 font-mono text-xs tabular-nums">{p.phone}</td>
                  <td className="py-3.5 px-4 text-xs">{p.bloodGroup}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Clinic Patient">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate();
            }}
            className="space-y-3"
          >
            <input placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
            <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
            <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={createMut.isPending}>Register</Button>
            </div>
          </form>
        </Modal>
      </div>
    </ReceptionLayout>
  );
}

export function ReceptionQueuePage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const queueQ = useQuery({
    queryKey: ['rec-queue', activeClinicId],
    queryFn: () => queueApi.list(activeClinicId),
    enabled: Boolean(activeClinicId),
    refetchInterval: 15000,
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: QueueStatus }) =>
      queueApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rec-queue'] });
      queryClient.invalidateQueries({ queryKey: ['rec-apts'] });
      showToast({ tone: 'success', title: 'Queue token updated' });
    },
  });

  return (
    <ReceptionLayout title="Queue Management">
      <div className="space-y-6">
        <PageHeader
          title="Live OPD Queue Board"
          description="Call patients, initiate consultation hand-off, skip, or mark completed. Refreshes automatically."
        />

        {queueQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !queueQ.data || queueQ.data.length === 0 ? (
          <EmptyState title="No tokens in queue" description="Check in an appointment or register a walk-in patient." />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Token #</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Waiting</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Queue Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {queueQ.data.map((q) => (
                  <tr key={q.id}>
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#123B32]">{q.tokenCode}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium">{q.patientName}</p>
                      <p className="text-xs text-[#66736D]">{q.isWalkIn ? 'Walk-In' : 'Booked'}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D]">{q.doctorName}</td>
                    <td className="py-3.5 px-4 text-xs tabular-nums text-[#66736D]">
                      {getWaitingDuration(q.checkInTime)}
                    </td>
                    <td className="py-3.5 px-4"><StatusBadge status={q.status} /></td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                        {q.status === 'WAITING' && (
                          <>
                            <Button size="sm" variant="secondary" onClick={() => updateMut.mutate({ id: q.id, status: 'CALLED' })}>
                              Call
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => updateMut.mutate({ id: q.id, status: 'SKIPPED' })}>
                              Skip
                            </Button>
                          </>
                        )}
                        {(q.status === 'WAITING' || q.status === 'CALLED') && (
                          <Button size="sm" onClick={() => updateMut.mutate({ id: q.id, status: 'IN_CONSULTATION' })}>
                            Start Consult
                          </Button>
                        )}
                        {q.status === 'IN_CONSULTATION' && (
                          <Button size="sm" variant="accent" onClick={() => updateMut.mutate({ id: q.id, status: 'COMPLETED' })}>
                            Complete
                          </Button>
                        )}
                        {q.status !== 'COMPLETED' && q.status !== 'CANCELLED' && (
                          <Button size="sm" variant="ghost" onClick={() => updateMut.mutate({ id: q.id, status: 'CANCELLED' })}>
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ReceptionLayout>
  );
}

export function ReceptionBillingPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [patientId, setPatientId] = useState('');
  const [items, setItems] = useState([{ description: 'OPD Consultation', quantity: 1, unitPrice: 900 }]);
  const [taxPercent, setTaxPercent] = useState('0');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [payModalInv, setPayModalInv] = useState<Invoice | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');

  const patientsQ = useQuery({
    queryKey: ['rec-billing-patients', activeClinicId],
    queryFn: () => patientsApi.listByClinic(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const invoicesQ = useQuery({
    queryKey: ['rec-invoices', activeClinicId],
    queryFn: () => invoicesApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });

  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const taxAmt = Math.round((subtotal * Number(taxPercent || 0)) / 100);
  const total = Math.max(0, subtotal + taxAmt - Number(discountAmount || 0));

  const createInvMut = useMutation({
    mutationFn: () =>
      invoicesApi.create({
        clinicId: activeClinicId,
        patientId: patientId || patientsQ.data![0].id,
        items,
        taxPercent: Number(taxPercent || 0),
        discountAmount: Number(discountAmount || 0),
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['rec-invoices'] });
      showToast({ tone: 'success', title: `Invoice ${created.invoiceNumber} generated` });
    },
  });

  const payMut = useMutation({
    mutationFn: (inv: Invoice) =>
      paymentsApi.recordPayment({
        invoiceId: inv.id,
        amount: inv.totalAmount - inv.paidAmount,
        method: payMethod,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rec-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['rec-payments'] });
      showToast({
        tone: 'info',
        title: 'Payment recorded',
        description: 'The clinic payment has been recorded in the ledger.',
      });
      setPayModalInv(null);
    },
  });

  return (
    <ReceptionLayout title="Billing">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Billing & Payment Desk"
          description="Create itemized invoices and record clinic payment settlements."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createInvMut.mutate();
            }}
            className="lg:col-span-6 bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4"
          >
            <h2 className="text-sm font-semibold text-[#17231F]">Create New Invoice</h2>
            <div>
              <label className="block text-xs font-medium mb-1">Patient</label>
              <select
                value={patientId || patientsQ.data?.[0]?.id || ''}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              >
                {(patientsQ.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName} ({p.patientNumber})</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Line Items</span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setItems([...items, { description: '', quantity: 1, unitPrice: 500 }])}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Item
                </Button>
              </div>
              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    placeholder="Service description"
                    value={item.description}
                    onChange={(e) =>
                      setItems(items.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))
                    }
                    required
                    className="col-span-6 min-h-[38px] px-2.5 text-xs border border-[#E5EBE7] rounded-lg"
                  />
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) =>
                      setItems(items.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))
                    }
                    className="col-span-2 min-h-[38px] px-2 text-xs border border-[#E5EBE7] rounded-lg tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.unitPrice}
                    onChange={(e) =>
                      setItems(items.map((x, i) => (i === idx ? { ...x, unitPrice: Number(e.target.value) } : x)))
                    }
                    className="col-span-3 min-h-[38px] px-2 text-xs border border-[#E5EBE7] rounded-lg tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    disabled={items.length <= 1}
                    className="col-span-1 text-[#DC4545] disabled:opacity-30"
                    aria-label="Remove line item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">GST Tax (%)</label>
                <input
                  type="number"
                  min={0}
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(e.target.value)}
                  className="w-full min-h-[38px] px-3 text-sm border border-[#E5EBE7] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Discount (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full min-h-[38px] px-3 text-sm border border-[#E5EBE7] rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#E5EBE7] space-y-1 text-xs tabular-nums">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(subtotal)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{formatINR(taxAmt)}</span></div>
              <div className="flex justify-between text-sm font-semibold text-[#123B32]"><span>Total Payable</span><span>{formatINR(total)}</span></div>
            </div>

            <Button type="submit" className="w-full" isLoading={createInvMut.isPending}>
              Generate Invoice
            </Button>
          </form>

          <div className="lg:col-span-6 bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#17231F]">Recent Clinic Invoices</h2>
            <div className="divide-y divide-[#E5EBE7]">
              {(invoicesQ.data ?? []).map((inv) => (
                <div key={inv.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#123B32]">{inv.invoiceNumber}</p>
                    <p className="text-sm font-medium text-[#17231F]">{inv.patientName}</p>
                    <p className="text-xs text-[#66736D] tabular-nums">
                      Total {formatINR(inv.totalAmount)} · Paid {formatINR(inv.paidAmount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    {inv.status !== 'PAID' && (
                      <Button size="sm" onClick={() => setPayModalInv(inv)}>
                        Record Payment
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <Modal
          open={Boolean(payModalInv)}
          onClose={() => setPayModalInv(null)}
          title={`Record Payment — ${payModalInv?.invoiceNumber ?? ''}`}
        >
          {payModalInv && (
            <div className="space-y-4">
              <p className="text-xs text-[#66736D]">
                Record a manual clinic settlement. Online gateway verification requires separate provider credentials.
              </p>
              <div>
                <label className="block text-xs font-medium mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                >
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="CASH">Cash</option>
                  <option value="NET_BANKING">Net Banking</option>
                </select>
              </div>
              <div className="flex justify-between text-sm font-semibold">
                <span>Balance Due</span>
                <span className="tabular-nums">{formatINR(payModalInv.totalAmount - payModalInv.paidAmount)}</span>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setPayModalInv(null)}>Cancel</Button>
                <Button onClick={() => payMut.mutate(payModalInv)} isLoading={payMut.isPending}>
                  Confirm Settlement
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </ReceptionLayout>
  );
}

export function ReceptionInvoicesPage() {
  const { activeClinicId } = useAuth();
  const invoicesQ = useQuery({
    queryKey: ['rec-invoices-list', activeClinicId],
    queryFn: () => invoicesApi.list({ clinicId: activeClinicId }),
    enabled: Boolean(activeClinicId),
  });

  return (
    <ReceptionLayout title="Invoices">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Invoices"
          description="Print or review patient invoices."
          actions={
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Ledger
            </Button>
          }
        />
        <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EBE7] text-sm">
              {(invoicesQ.data ?? []).map((inv) => (
                <tr key={inv.id}>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#123B32]">{inv.invoiceNumber}</td>
                  <td className="py-3.5 px-4">{inv.patientName}</td>
                  <td className="py-3.5 px-4 text-xs tabular-nums">{formatDateDisplay(inv.issueDate)}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatINR(inv.totalAmount)}</td>
                  <td className="py-3.5 px-4"><StatusBadge status={inv.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ReceptionLayout>
  );
}
