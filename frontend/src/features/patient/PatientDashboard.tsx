import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CalendarPlus, FileText, Pill, Receipt } from 'lucide-react';
import { appointmentsApi } from '@/src/api/appointments.api';
import { invoicesApi } from '@/src/api/invoices.api';
import { medicalRecordsApi } from '@/src/api/medical-records.api';
import { patientsApi } from '@/src/api/patients.api';
import { prescriptionsApi } from '@/src/api/prescriptions.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { formatDateDisplay, formatINR, formatTime12h } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import { LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { StatCard } from '@/src/components/ui/StatCard';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { PatientLayout } from './PatientLayout';

export function PatientDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const patientQ = useQuery({
    queryKey: ['pat-me', user?.id],
    queryFn: () => patientsApi.getByUserId(user!.id),
    enabled: Boolean(user),
  });
  const patient = patientQ.data;

  const aptsQ = useQuery({
    queryKey: ['pat-apts', patient?.id],
    queryFn: () => appointmentsApi.list({ patientId: patient!.id }),
    enabled: Boolean(patient),
  });
  const recordsQ = useQuery({
    queryKey: ['pat-records', patient?.id],
    queryFn: () => medicalRecordsApi.list({ patientId: patient!.id }),
    enabled: Boolean(patient),
  });
  const rxQ = useQuery({
    queryKey: ['pat-rx', patient?.id],
    queryFn: () => prescriptionsApi.list({ patientId: patient!.id }),
    enabled: Boolean(patient),
  });
  const invQ = useQuery({
    queryKey: ['pat-invoices', patient?.id],
    queryFn: () => invoicesApi.list({ patientId: patient!.id }),
    enabled: Boolean(patient),
  });

  const apts = aptsQ.data ?? [];
  const upcoming = apts.filter(
    (a) => a.status === 'CONFIRMED' || a.status === 'CHECKED_IN' || a.status === 'PENDING'
  );
  const completed = apts.filter((a) => a.status === 'COMPLETED');
  const nextApt = upcoming[0];
  const outstanding = (invQ.data ?? []).filter((i) => i.status !== 'PAID');
  const outstandingAmt = outstanding.reduce((s, i) => s + (i.totalAmount - i.paidAmount), 0);

  return (
    <PatientLayout title="Overview">
      <div className="space-y-6">
        <PageHeader
          title={`Hello, ${patient?.fullName ?? user?.fullName ?? 'Patient'}`}
          description={
            patient
              ? `Patient ID: ${patient.patientNumber} · Manage bookings, prescriptions, and bills.`
              : 'Your personal healthcare appointments and records.'
          }
          actions={
            <Button onClick={() => navigate('/patient/book-appointment')}>
              <CalendarPlus className="h-4 w-4" />
              Book Appointment
            </Button>
          }
        />

        {aptsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Upcoming Visits"
                value={upcoming.length}
                detail={`${completed.length} completed visits`}
                icon={<Calendar className="h-4 w-4" />}
              />
              <StatCard
                label="Prescriptions"
                value={(rxQ.data ?? []).length}
                detail="Printable digital Rx"
                icon={<Pill className="h-4 w-4" />}
              />
              <StatCard
                label="Medical Records"
                value={(recordsQ.data ?? []).length}
                detail="Clinic visit summaries"
                icon={<FileText className="h-4 w-4" />}
              />
              <StatCard
                label="Outstanding Balance"
                value={formatINR(outstandingAmt)}
                detail={`${outstanding.length} unpaid invoice(s)`}
                icon={<Receipt className="h-4 w-4" />}
              />
            </div>

            {nextApt && (
              <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-[#1D5B4A]">Next Appointment</span>
                  <h2 className="text-lg font-semibold text-[#17231F] mt-0.5">
                    {nextApt.doctorName} · {nextApt.doctorSpecialization}
                  </h2>
                  <p className="text-sm text-[#66736D] mt-1">
                    {nextApt.clinicName} · {formatDateDisplay(nextApt.date)} at {formatTime12h(nextApt.startTime)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={nextApt.status} />
                  <Button variant="secondary" size="sm" onClick={() => navigate('/patient/appointments')}>
                    Manage
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E5EBE7] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#17231F]">Recent Prescriptions</h3>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/patient/prescriptions')}>
                    View All
                  </Button>
                </div>
                {(rxQ.data ?? []).length === 0 ? (
                  <p className="text-xs text-[#66736D]">No prescriptions recorded yet.</p>
                ) : (
                  (rxQ.data ?? []).slice(0, 3).map((rx) => (
                    <div key={rx.id} className="p-3 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] text-xs">
                      <div className="flex justify-between">
                        <strong className="font-mono text-[#123B32]">{rx.prescriptionCode}</strong>
                        <span className="text-[#66736D]">{formatDateDisplay(rx.issueDate)}</span>
                      </div>
                      <p className="font-medium text-[#17231F] mt-1">{rx.doctorName} · {rx.diagnosis}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white border border-[#E5EBE7] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#17231F]">Recent Medical Records</h3>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/patient/medical-records')}>
                    View All
                  </Button>
                </div>
                {(recordsQ.data ?? []).length === 0 ? (
                  <p className="text-xs text-[#66736D]">No clinical visit records yet.</p>
                ) : (
                  (recordsQ.data ?? []).slice(0, 3).map((rec) => (
                    <div key={rec.id} className="p-3 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] text-xs">
                      <div className="flex justify-between">
                        <strong className="text-[#17231F]">{rec.diagnosis}</strong>
                        <span className="text-[#66736D]">{formatDateDisplay(rec.visitDate)}</span>
                      </div>
                      <p className="text-[#66736D] mt-1">{rec.clinicName} · {rec.doctorName}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </PatientLayout>
  );
}
