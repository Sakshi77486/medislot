import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { appointmentsApi } from '@/src/api/appointments.api';
import { clinicsApi } from '@/src/api/clinics.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { invoicesApi } from '@/src/api/invoices.api';
import { medicalRecordsApi } from '@/src/api/medical-records.api';
import { patientsApi } from '@/src/api/patients.api';
import { paymentsApi } from '@/src/api/payments.api';
import { prescriptionsApi } from '@/src/api/prescriptions.api';
import { followUpsApi } from '@/src/api/follow-ups.api';
import { medicineRemindersApi } from '@/src/api/medicine-reminders.api';
import { supportApi } from '@/src/api/support.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { Appointment, Invoice, Prescription } from '@/src/types';
import { formatDateDisplay, formatINR, formatTime12h } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { ImageWithFallback } from '@/src/components/ui/ImageWithFallback';
import { Modal } from '@/src/components/ui/Modal';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { PatientLayout } from './PatientLayout';

function usePatientMe() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['pat-me', user?.id],
    queryFn: () => patientsApi.getByUserId(user!.id),
    enabled: Boolean(user),
  });
}

export function PatientFindDoctorsPage() {
  const navigate = useNavigate();
  const docsQ = useQuery({
    queryKey: ['pat-find-docs'],
    queryFn: () => doctorsApi.listPublic(),
  });

  return (
    <PatientLayout title="Find Doctors">
      <div className="space-y-6">
        <PageHeader title="Find Doctors" description="Choose a specialist to book an in-clinic appointment." />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(docsQ.data ?? []).map((d) => (
            <div key={d.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <ImageWithFallback src={d.avatarUrl} alt={d.fullName} fallbackType="doctor" className="w-16 h-16 rounded-lg object-cover border border-[#E5EBE7]" />
                <div>
                  <h2 className="text-base font-semibold text-[#17231F]">{d.fullName}</h2>
                  <p className="text-xs text-[#1D5B4A] font-medium">{d.specialization}</p>
                  <p className="text-xs text-[#66736D] mt-0.5">{d.affiliations[0]?.clinicName} · {formatINR(d.affiliations[0]?.consultationFee ?? 0)}</p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() =>
                  navigate(`/patient/book-appointment?doctorId=${d.id}&clinicId=${d.affiliations[0]?.clinicId ?? ''}`)
                }
              >
                Book
              </Button>
            </div>
          ))}
        </div>
      </div>
    </PatientLayout>
  );
}

export function PatientFindClinicsPage() {
  const navigate = useNavigate();
  const clinicsQ = useQuery({
    queryKey: ['pat-find-clinics'],
    queryFn: () => clinicsApi.listPublic(),
  });

  return (
    <PatientLayout title="Find Clinics">
      <div className="space-y-6">
        <PageHeader title="Find Clinics" description="Select a clinic branch to schedule your visit." />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(clinicsQ.data ?? []).map((c) => (
            <div key={c.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#17231F]">{c.name}</h2>
                <p className="text-xs text-[#66736D] mt-1">{c.address}, {c.city}</p>
                <p className="text-xs text-[#1D5B4A] mt-2">{c.specializations.join(' · ')}</p>
              </div>
              <Button size="sm" onClick={() => navigate(`/patient/book-appointment?clinicId=${c.id}`)}>
                Book at Clinic
              </Button>
            </div>
          ))}
        </div>
      </div>
    </PatientLayout>
  );
}

export function PatientAppointmentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const patientQ = usePatientMe();

  const [tab, setTab] = useState<'UPCOMING' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'>('UPCOMING');
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [detailTarget, setDetailTarget] = useState<Appointment | null>(null);

  const aptsQ = useQuery({
    queryKey: ['pat-apts', patientQ.data?.id],
    queryFn: () => appointmentsApi.list({ patientId: patientQ.data!.id }),
    enabled: Boolean(patientQ.data),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) =>
      appointmentsApi.transitionStatus(id, 'CANCELLED', {
        name: user?.fullName ?? 'Patient',
        role: 'PATIENT',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pat-apts'] });
      showToast({ tone: 'info', title: 'Appointment cancelled' });
      setCancelTarget(null);
    },
  });

  const acceptAlternativeMut = useMutation({
    mutationFn: (id: string) => appointmentsApi.acceptAlternative(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pat-apts'] });
      showToast({ tone: 'success', title: 'Alternative time confirmed' });
    },
  });

  const filtered = (aptsQ.data ?? []).filter((a) => {
    if (tab === 'UPCOMING') return a.status === 'PENDING' || a.status === 'CONFIRMED' || a.status === 'ALTERNATIVE_PROPOSED' || a.status === 'CHECKED_IN' || a.status === 'IN_CONSULTATION';
    if (tab === 'COMPLETED') return a.status === 'COMPLETED';
    if (tab === 'CANCELLED') return a.status === 'CANCELLED';
    return a.status === 'NO_SHOW';
  });

  return (
    <PatientLayout title="My Appointments">
      <div className="space-y-6">
        <PageHeader title="My Appointments" description="Track upcoming consultations, completed visits, and cancellations." />

        <div className="flex flex-wrap gap-1 p-1 bg-white border border-[#E5EBE7] rounded-lg self-start w-fit">
          {(['UPCOMING', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                tab === t ? 'bg-[#123B32] text-white' : 'text-[#66736D] hover:text-[#17231F]'
              }`}
            >
              {t.replace('_', ' ')}
            </button>
          ))}
        </div>

        {aptsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : filtered.length === 0 ? (
          <EmptyState title={`No ${tab.toLowerCase().replace('_', ' ')} appointments`} description="Appointments in this category will appear here." />
        ) : (
          <div className="space-y-3">
            {filtered.map((a) => (
              <div key={a.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#66736D]">
                    <span className="font-mono font-semibold text-[#123B32]">{a.bookingCode}</span>
                    <span>·</span>
                    <span className="tabular-nums">{formatDateDisplay(a.date)} at {formatTime12h(a.startTime)}</span>
                  </div>
                  <h2 className="text-base font-semibold text-[#17231F] mt-1">{a.doctorName}</h2>
                  <p className="text-xs text-[#66736D]">{a.clinicName} · {a.reasonForVisit}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={a.status} />
                  <Button variant="secondary" size="sm" onClick={() => setDetailTarget(a)}>
                    Details
                  </Button>
                  {a.status === 'ALTERNATIVE_PROPOSED' && (
                    <Button size="sm" onClick={() => acceptAlternativeMut.mutate(a.id)} isLoading={acceptAlternativeMut.isPending}>
                      Accept Alternative
                    </Button>
                  )}
                  {(a.status === 'PENDING' || a.status === 'CONFIRMED') && (
                    <Button variant="danger" size="sm" onClick={() => setCancelTarget(a)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <Modal open={Boolean(detailTarget)} onClose={() => setDetailTarget(null)} title="Appointment Details">
          {detailTarget && (
            <div className="space-y-3 text-sm">
              <p><strong>Code:</strong> <span className="font-mono">{detailTarget.bookingCode}</span></p>
              <p><strong>Clinic:</strong> {detailTarget.clinicName}</p>
              <p><strong>Doctor:</strong> {detailTarget.doctorName} ({detailTarget.doctorSpecialization})</p>
              <p><strong>Date & Time:</strong> {formatDateDisplay(detailTarget.date)} · {formatTime12h(detailTarget.startTime)}</p>
              <p><strong>Fee:</strong> {formatINR(detailTarget.consultationFee)}</p>
              <p><strong>Reason:</strong> {detailTarget.reasonForVisit}</p>
            </div>
          )}
        </Modal>

        <ConfirmDialog
          open={Boolean(cancelTarget)}
          onClose={() => setCancelTarget(null)}
          onConfirm={() => cancelTarget && cancelMut.mutate(cancelTarget.id)}
          title="Cancel Appointment"
          message={`Are you sure you want to cancel appointment ${cancelTarget?.bookingCode} with ${cancelTarget?.doctorName}?`}
          confirmLabel="Cancel Appointment"
          isLoading={cancelMut.isPending}
        />
      </div>
    </PatientLayout>
  );
}

export function PatientMedicalRecordsPage() {
  const patientQ = usePatientMe();
  const recordsQ = useQuery({
    queryKey: ['pat-records', patientQ.data?.id],
    queryFn: () => medicalRecordsApi.list({ patientId: patientQ.data!.id }),
    enabled: Boolean(patientQ.data),
  });

  return (
    <PatientLayout title="Medical Records">
      <div className="space-y-6">
        <PageHeader title="My Medical Records" description="Clinic-specific consultation summaries shared with your account." />
        {recordsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !recordsQ.data || recordsQ.data.length === 0 ? (
          <EmptyState title="No medical records available" description="Completed clinic visit summaries will appear here." />
        ) : (
          <div className="space-y-4">
            {recordsQ.data.map((r) => (
              <div key={r.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5 space-y-2">
                <div className="flex flex-wrap justify-between gap-2 pb-2 border-b border-[#E5EBE7]">
                  <div>
                    <h2 className="text-base font-semibold text-[#17231F]">{r.diagnosis}</h2>
                    <p className="text-xs text-[#66736D]">{r.clinicName} · {r.doctorName}</p>
                  </div>
                  <span className="text-xs text-[#66736D] tabular-nums">{formatDateDisplay(r.visitDate)}</span>
                </div>
                <p className="text-sm text-[#66736D]">{r.clinicalNotes}</p>
                {r.followUpRecommendation && (
                  <p className="text-xs font-medium text-[#1D5B4A]">Follow-up: {r.followUpRecommendation}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </PatientLayout>
  );
}

export function PatientPrescriptionsPage() {
  const { showToast } = useToast();
  const patientQ = usePatientMe();
  const [printRx, setPrintRx] = useState<Prescription | null>(null);
  const rxQ = useQuery({
    queryKey: ['pat-rx', patientQ.data?.id],
    queryFn: () => prescriptionsApi.list({ patientId: patientQ.data!.id }),
    enabled: Boolean(patientQ.data),
  });

  return (
    <PatientLayout title="Prescriptions">
      <div className="space-y-6">
        <PageHeader title="My Prescriptions" description="Digital prescriptions with dosage schedules and printable format." />
        {rxQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !rxQ.data || rxQ.data.length === 0 ? (
          <EmptyState title="No prescriptions found" description="Prescriptions issued by your consulting doctors appear here." />
        ) : (
          <div className="space-y-4">
            {rxQ.data.map((rx) => (
              <div key={rx.id} className="bg-white border border-[#E5EBE7] rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5EBE7]">
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#123B32]">{rx.prescriptionCode}</span>
                    <h2 className="text-base font-semibold text-[#17231F]">{rx.doctorName} · {rx.clinicName}</h2>
                    <p className="text-xs text-[#66736D]">Issued {formatDateDisplay(rx.issueDate)} · Diagnosis: {rx.diagnosis}</p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setPrintRx(rx)}>
                    <Printer className="h-4 w-4" />
                    Printable View
                  </Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[540px]">
                    <thead>
                      <tr className="text-[#66736D] border-b border-[#E5EBE7]">
                        <th className="py-2 pr-3">Medicine</th>
                        <th className="py-2 pr-3">Dosage</th>
                        <th className="py-2 pr-3">Frequency</th>
                        <th className="py-2 pr-3">Duration</th>
                        <th className="py-2">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5EBE7]">
                      {rx.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-3 font-semibold text-[#17231F]">{item.medicineName}</td>
                          <td className="py-2.5 pr-3">{item.dosage}</td>
                          <td className="py-2.5 pr-3">{item.frequency}</td>
                          <td className="py-2.5 pr-3">{item.duration}</td>
                          <td className="py-2.5 text-[#66736D]">{item.instructions}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        <Modal open={Boolean(printRx)} onClose={() => setPrintRx(null)} title="Printable Prescription" maxWidthClass="max-w-2xl">
          {printRx && (
            <div className="space-y-4 text-sm">
              <div className="border-b border-[#E5EBE7] pb-3">
                <h3 className="text-lg font-bold text-[#123B32]">{printRx.clinicName}</h3>
                <p className="text-xs text-[#66736D]">{printRx.clinicAddress} · {printRx.clinicPhone}</p>
              </div>
              <div className="flex justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#17231F]">{printRx.doctorName}</p>
                  <p className="text-[#66736D]">{printRx.doctorQualification} · Reg: {printRx.doctorRegNo}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono">{printRx.prescriptionCode}</p>
                  <p className="text-[#66736D]">{formatDateDisplay(printRx.issueDate)}</p>
                </div>
              </div>
              <div className="p-3 bg-[#F7F9F7] rounded-lg text-xs">
                <strong>Patient:</strong> {printRx.patientName} ({printRx.patientNumber}) · <strong>Diagnosis:</strong> {printRx.diagnosis}
              </div>
              <ul className="divide-y divide-[#E5EBE7] text-xs">
                {printRx.items.map((i) => (
                  <li key={i.id} className="py-2">
                    <strong>{i.medicineName}</strong> — {i.dosage}, {i.frequency} for {i.duration}
                    <p className="text-[#66736D]">{i.instructions}</p>
                  </li>
                ))}
              </ul>
              <div className="flex justify-end gap-2 no-print pt-3 border-t border-[#E5EBE7]">
                <Button variant="secondary" onClick={() => setPrintRx(null)}>Close</Button>
                <Button variant="secondary" onClick={() => prescriptionsApi.downloadPdf(printRx.id).catch((error) => showToast({
                  tone: 'error',
                  title: 'PDF unavailable',
                  description: error instanceof Error ? error.message : 'Unable to download PDF.',
                }))}>
                  Download PDF
                </Button>
                <Button onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Print Prescription
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </PatientLayout>
  );
}

export function PatientInvoicesPage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const patientQ = usePatientMe();
  const [selectedInv, setSelectedInv] = useState<Invoice | null>(null);

  const invQ = useQuery({
    queryKey: ['pat-invoices', patientQ.data?.id],
    queryFn: () => invoicesApi.list({ patientId: patientQ.data!.id }),
    enabled: Boolean(patientQ.data),
  });

  const payMut = useMutation({
    mutationFn: (inv: Invoice) =>
      paymentsApi.recordPayment({
        invoiceId: inv.id,
        amount: inv.totalAmount - inv.paidAmount,
        method: 'UPI',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pat-invoices'] });
      showToast({
        tone: 'info',
        title: 'Payment recorded',
        description: 'The clinic payment has been recorded in the ledger.',
      });
      setSelectedInv(null);
    },
  });

  return (
    <PatientLayout title="Invoices & Payments">
      <div className="space-y-6">
        <PageHeader title="Invoices & Payments" description="Review itemized clinic bills and simulated payment status." />
        <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Clinic</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EBE7] text-sm">
              {(invQ.data ?? []).map((inv) => (
                <tr key={inv.id}>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#123B32]">{inv.invoiceNumber}</td>
                  <td className="py-3.5 px-4">{inv.clinicName}</td>
                  <td className="py-3.5 px-4 text-xs tabular-nums">{formatDateDisplay(inv.issueDate)}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatINR(inv.totalAmount)}</td>
                  <td className="py-3.5 px-4"><StatusBadge status={inv.status} /></td>
                  <td className="py-3.5 px-4 text-right">
                    <Button variant="secondary" size="sm" onClick={() => setSelectedInv(inv)}>
                      {inv.status !== 'PAID' ? 'View & Pay' : 'View Receipt'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Modal open={Boolean(selectedInv)} onClose={() => setSelectedInv(null)} title={`Invoice ${selectedInv?.invoiceNumber ?? ''}`}>
          {selectedInv && (
            <div className="space-y-4 text-sm">
              <div className="divide-y divide-[#E5EBE7] text-xs">
                {selectedInv.items.map((item) => (
                  <div key={item.id} className="py-2 flex justify-between">
                    <span>{item.description} × {item.quantity}</span>
                    <span className="font-mono tabular-nums">{formatINR(item.total)}</span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-[#E5EBE7] flex justify-between font-semibold">
                <span>Total Amount</span>
                <span className="font-mono tabular-nums">{formatINR(selectedInv.totalAmount)}</span>
              </div>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => invoicesApi.downloadPdf(selectedInv.id).catch((error) => showToast({
                  tone: 'error',
                  title: 'PDF unavailable',
                  description: error instanceof Error ? error.message : 'Unable to download PDF.',
                }))}
              >
                Download Invoice PDF
              </Button>
              {selectedInv.status !== 'PAID' && (
                <div className="pt-2 space-y-2">
                  <p className="text-[11px] text-[#66736D]">
                    Online checkout will be available after Razorpay credentials are configured. Manual clinic payment settlement remains separate.
                  </p>
                  <Button className="w-full" onClick={() => payMut.mutate(selectedInv)} isLoading={payMut.isPending}>
                    Record Clinic Payment ({formatINR(selectedInv.totalAmount - selectedInv.paidAmount)})
                  </Button>
                </div>
              )}
            </div>
          )}
        </Modal>
      </div>
    </PatientLayout>
  );
}

export function PatientHealthSupportPage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [medicineName, setMedicineName] = useState('');
  const [schedule, setSchedule] = useState('09:00');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [beforeFood, setBeforeFood] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const followUpsQ = useQuery({
    queryKey: ['pat-follow-ups'],
    queryFn: () => followUpsApi.list(),
  });
  const remindersQ = useQuery({
    queryKey: ['pat-medicine-reminders'],
    queryFn: () => medicineRemindersApi.list(),
  });
  const ticketsQ = useQuery({
    queryKey: ['pat-support-tickets'],
    queryFn: () => supportApi.list(),
  });

  const reminderMut = useMutation({
    mutationFn: () => medicineRemindersApi.create({
      medicineName,
      schedule: [schedule],
      startDate,
      endDate,
      beforeFood,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pat-medicine-reminders'] });
      setMedicineName('');
      showToast({ tone: 'success', title: 'Medicine reminder created' });
    },
  });

  const toggleReminderMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      medicineRemindersApi.setActive(id, isActive),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pat-medicine-reminders'] }),
  });

  const ticketMut = useMutation({
    mutationFn: () => supportApi.create({ subject, description, priority: 'NORMAL' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pat-support-tickets'] });
      setSubject('');
      setDescription('');
      showToast({ tone: 'success', title: 'Support ticket submitted' });
    },
  });

  return (
    <PatientLayout title="Follow-ups & Support">
      <div className="space-y-6">
        <PageHeader title="Follow-ups, Reminders & Support" description="Manage follow-ups, medicine reminders and support requests." />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E5EBE7] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold">Follow-up recommendations</h2>
            {(followUpsQ.data ?? []).length === 0 ? (
              <p className="text-xs text-[#66736D]">No follow-up recommendations yet.</p>
            ) : (
              (followUpsQ.data ?? []).map((item) => (
                <div key={item.id} className="border border-[#E5EBE7] rounded-lg p-3">
                  <StatusBadge status={item.status} />
                  {item.instructions && <p className="text-xs mt-2 text-[#66736D]">{item.instructions}</p>}
                </div>
              ))
            )}
          </div>

          <form
            className="bg-white border border-[#E5EBE7] rounded-xl p-5 space-y-3"
            onSubmit={(event) => { event.preventDefault(); reminderMut.mutate(); }}
          >
            <h2 className="text-sm font-semibold">Medicine reminder</h2>
            <input value={medicineName} onChange={(e) => setMedicineName(e.target.value)} required placeholder="Medicine name" className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
            <div className="grid grid-cols-2 gap-3">
              <input type="time" value={schedule} onChange={(e) => setSchedule(e.target.value)} className="min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={beforeFood} onChange={(e) => setBeforeFood(e.target.checked)} /> Before food</label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required className="min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required className="min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
            </div>
            <Button type="submit" className="w-full" isLoading={reminderMut.isPending}>Create Reminder</Button>
          </form>
        </div>

        <div className="bg-white border border-[#E5EBE7] rounded-xl p-5">
          <h2 className="text-sm font-semibold mb-3">Active medicine reminders</h2>
          {(remindersQ.data ?? []).length === 0 ? (
            <p className="text-xs text-[#66736D]">No medicine reminders configured.</p>
          ) : (
            <div className="divide-y divide-[#E5EBE7]">
              {(remindersQ.data ?? []).map((item) => (
                <div key={item.id} className="py-3 flex justify-between gap-3">
                  <div><p className="text-sm font-medium">{item.medicineName}</p><p className="text-xs text-[#66736D]">{item.schedule.join(', ')}</p></div>
                  <Button size="sm" variant={item.isActive ? 'secondary' : 'primary'} onClick={() => toggleReminderMut.mutate({ id: item.id, isActive: !item.isActive })}>
                    {item.isActive ? 'Pause' : 'Activate'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <form className="bg-white border border-[#E5EBE7] rounded-xl p-5 space-y-3" onSubmit={(event) => { event.preventDefault(); ticketMut.mutate(); }}>
          <h2 className="text-sm font-semibold">Create support ticket</h2>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="Subject" className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="Describe the issue" rows={4} className="w-full px-3 py-2 text-sm border border-[#E5EBE7] rounded-lg" />
          <Button type="submit" isLoading={ticketMut.isPending}>Submit Ticket</Button>
        </form>

        <div className="bg-white border border-[#E5EBE7] rounded-xl p-5">
          <h2 className="text-sm font-semibold mb-3">My support tickets</h2>
          {(ticketsQ.data ?? []).length === 0 ? (
            <p className="text-xs text-[#66736D]">No support tickets submitted.</p>
          ) : (
            (ticketsQ.data ?? []).map((ticket) => (
              <div key={ticket.id} className="border-b border-[#E5EBE7] py-3">
                <p className="text-sm font-medium">{ticket.subject}</p>
                <p className="text-xs text-[#66736D]">{ticket.description}</p>
                <StatusBadge status={ticket.status} />
              </div>
            ))
          )}
        </div>
      </div>
    </PatientLayout>
  );
}

export function PatientProfilePage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const patientQ = usePatientMe();
  const patient = patientQ.data;

  const updateMut = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      patientsApi.updateProfile(patient!.id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pat-me'] });
      showToast({ tone: 'success', title: 'Patient profile updated' });
    },
  });

  return (
    <PatientLayout title="My Profile">
      <div className="space-y-6 max-w-3xl">
        <PageHeader
          title="My Health Profile"
          description="Keep your contact details, blood group, and emergency contact up to date."
        />
        {patientQ.isLoading || !patient ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              updateMut.mutate({
                fullName: fd.get('fullName'),
                phone: fd.get('phone'),
                dateOfBirth: fd.get('dateOfBirth'),
                gender: fd.get('gender'),
                bloodGroup: fd.get('bloodGroup'),
                emergencyContactName: fd.get('emergencyContactName'),
                emergencyContactPhone: fd.get('emergencyContactPhone'),
              });
            }}
            className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input name="fullName" defaultValue={patient.fullName} required className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Email</label>
                <input value={patient.email} disabled className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg bg-[#F7F9F7] text-[#66736D]" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Phone</label>
                <input name="phone" defaultValue={patient.phone} required className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date of Birth</label>
                <input type="date" name="dateOfBirth" defaultValue={patient.dateOfBirth} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Gender</label>
                <select name="gender" defaultValue={patient.gender} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg">
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Blood Group</label>
                <select name="bloodGroup" defaultValue={patient.bloodGroup} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg">
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Emergency Contact Name</label>
                <input name="emergencyContactName" defaultValue={patient.emergencyContactName} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Emergency Contact Phone</label>
                <input name="emergencyContactPhone" defaultValue={patient.emergencyContactPhone} className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg" />
              </div>
            </div>
            <div className="pt-3 border-t border-[#E5EBE7] flex justify-end">
              <Button type="submit" isLoading={updateMut.isPending}>Save Profile</Button>
            </div>
          </form>
        )}
      </div>
    </PatientLayout>
  );
}
