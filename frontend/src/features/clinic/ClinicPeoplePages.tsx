import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { appointmentsApi } from '@/src/api/appointments.api';
import { clinicsApi } from '@/src/api/clinics.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { medicalRecordsApi } from '@/src/api/medical-records.api';
import { patientsApi } from '@/src/api/patients.api';
import { prescriptionsApi } from '@/src/api/prescriptions.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import { POPULAR_SPECIALIZATIONS } from '@/src/lib/constants';
import type { Doctor, Patient } from '@/src/types';
import { calculateAge, formatDateDisplay, formatINR } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
} from '@/src/components/ui/DataState';
import { ImageWithFallback } from '@/src/components/ui/ImageWithFallback';
import { Modal } from '@/src/components/ui/Modal';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { ClinicLayout } from './ClinicLayout';

export function ClinicDoctorsPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [editDoc, setEditDoc] = useState<Doctor | null>(null);
  const [feeInput, setFeeInput] = useState('800');
  const [durInput, setDurInput] = useState('20');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    qualification: 'MBBS, MD',
    specialization: 'General Medicine',
    registrationNumber: '',
    experienceYears: '6',
    consultationFee: '700',
    slotDurationMin: '20',
  });

  const docsQ = useQuery({
    queryKey: ['clinic-docs', activeClinicId],
    queryFn: () => doctorsApi.listByClinic(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      doctorsApi.createOrAssignDoctor({
        clinicId: activeClinicId,
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        qualification: form.qualification,
        specialization: form.specialization,
        registrationNumber: form.registrationNumber,
        experienceYears: Number(form.experienceYears),
        consultationFee: Number(form.consultationFee),
        slotDurationMin: Number(form.slotDurationMin),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-docs'] });
      showToast({ tone: 'success', title: 'Doctor added to clinic' });
      setAddOpen(false);
    },
  });

  const updateAffMutation = useMutation({
    mutationFn: ({
      doctorId,
      patch,
    }: {
      doctorId: string;
      patch: { consultationFee?: number; slotDurationMin?: number; isActive?: boolean };
    }) => doctorsApi.updateAffiliation(doctorId, activeClinicId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-docs'] });
      showToast({ tone: 'success', title: 'Doctor clinic settings updated' });
      setEditDoc(null);
    },
  });

  return (
    <ClinicLayout title="Doctors">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Doctors"
          description="Assign doctors, set clinic-specific consultation fees and slot durations, and manage activation."
          actions={
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Add / Invite Doctor
            </Button>
          }
        />

        {docsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(docsQ.data ?? []).map((doc) => {
              const aff = doc.affiliations.find((a) => a.clinicId === activeClinicId);
              return (
                <div
                  key={doc.id}
                  className="bg-white border border-[#E5EBE7] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <ImageWithFallback
                      src={doc.avatarUrl}
                      alt={doc.fullName}
                      fallbackType="doctor"
                      className="w-16 h-16 rounded-lg object-cover border border-[#E5EBE7]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-semibold text-[#17231F]">{doc.fullName}</h2>
                        <StatusBadge status={aff?.isActive ? 'ACTIVE' : 'INACTIVE'} />
                      </div>
                      <p className="text-xs text-[#1D5B4A] font-medium">
                        {doc.specialization} · {doc.experienceYears} yrs
                      </p>
                      <p className="text-xs text-[#66736D] mt-0.5">{doc.qualification}</p>
                      <p className="text-xs text-[#66736D] font-mono mt-1">
                        Reg: {doc.registrationNumber}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5EBE7] flex items-center justify-between text-xs">
                    <div className="tabular-nums text-[#66736D]">
                      Fee: <strong className="text-[#17231F]">{formatINR(aff?.consultationFee ?? 0)}</strong> · Slot:{' '}
                      <strong className="text-[#17231F]">{aff?.slotDurationMin ?? 20} min</strong>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditDoc(doc);
                          setFeeInput(String(aff?.consultationFee ?? 700));
                          setDurInput(String(aff?.slotDurationMin ?? 20));
                        }}
                      >
                        Configure Fee
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          updateAffMutation.mutate({
                            doctorId: doc.id,
                            patch: { isActive: !aff?.isActive },
                          })
                        }
                      >
                        {aff?.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Doctor to Clinic">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addMutation.mutate();
            }}
            className="space-y-3"
          >
            <input
              placeholder="Doctor Full Name (e.g. Dr. Kavya Menon)"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              <input
                placeholder="Phone (+91...)"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="Qualification"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              <select
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              >
                {POPULAR_SPECIALIZATIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                placeholder="Reg. No"
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              <input
                type="number"
                placeholder="Fee (INR)"
                value={form.consultationFee}
                onChange={(e) => setForm({ ...form, consultationFee: e.target.value })}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              <input
                type="number"
                placeholder="Slot (min)"
                value={form.slotDurationMin}
                onChange={(e) => setForm({ ...form, slotDurationMin: e.target.value })}
                required
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={addMutation.isPending}>Assign Doctor</Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={Boolean(editDoc)}
          onClose={() => setEditDoc(null)}
          title={`Configure ${editDoc?.fullName ?? ''}`}
        >
          {editDoc && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateAffMutation.mutate({
                  doctorId: editDoc.id,
                  patch: {
                    consultationFee: Number(feeInput),
                    slotDurationMin: Number(durInput),
                  },
                });
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium mb-1">Consultation Fee (INR)</label>
                <input
                  type="number"
                  value={feeInput}
                  onChange={(e) => setFeeInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Slot Duration (minutes)</label>
                <select
                  value={durInput}
                  onChange={(e) => setDurInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                >
                  <option value="15">15 minutes</option>
                  <option value="20">20 minutes</option>
                  <option value="30">30 minutes</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setEditDoc(null)}>Cancel</Button>
                <Button type="submit" isLoading={updateAffMutation.isPending}>Save Changes</Button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    </ClinicLayout>
  );
}

export function ClinicStaffPage() {
  const { activeClinicId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: 'RECEPTIONIST' as 'RECEPTIONIST' | 'CLINIC_MANAGER',
    shift: 'Morning Shift (09:00 AM – 05:00 PM)',
  });

  const staffQ = useQuery({
    queryKey: ['clinic-staff', activeClinicId],
    queryFn: () => clinicsApi.listStaff(activeClinicId),
    enabled: Boolean(activeClinicId),
  });

  const addMutation = useMutation({
    mutationFn: () => clinicsApi.addStaff({ ...form, clinicId: activeClinicId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-staff'] });
      showToast({ tone: 'success', title: 'Staff member added' });
      setAddOpen(false);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => clinicsApi.toggleStaffStatus(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-staff'] });
      showToast({ tone: 'success', title: 'Staff status updated' });
    },
  });

  return (
    <ClinicLayout title="Receptionists & Staff">
      <div className="space-y-6">
        <PageHeader
          title="Receptionists & Clinic Staff"
          description="Invite and manage front-desk receptionists and branch managers for this clinic."
          actions={
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Staff Member
            </Button>
          }
        />

        {staffQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !staffQ.data || staffQ.data.length === 0 ? (
          <EmptyState
            title="No staff members added"
            description="Invite front-desk receptionists to handle walk-ins and billing."
          />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Shift</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {staffQ.data.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#17231F]">{s.fullName}</p>
                      <p className="text-xs text-[#66736D]">{s.email} · {s.phone}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#1D5B4A]">
                      {s.role.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D]">{s.shift}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={s.status} /></td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => toggleMutation.mutate(s.id)}
                      >
                        {s.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Invite Receptionist or Staff">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addMutation.mutate();
            }}
            className="space-y-3"
          >
            <input
              placeholder="Full Name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            <input
              type="email"
              placeholder="Work Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            <input
              placeholder="Phone (+91...)"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              required
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as 'RECEPTIONIST' | 'CLINIC_MANAGER' })}
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            >
              <option value="RECEPTIONIST">Receptionist</option>
              <option value="CLINIC_MANAGER">Clinic Manager</option>
            </select>
            <input
              placeholder="Shift timing"
              value={form.shift}
              onChange={(e) => setForm({ ...form, shift: e.target.value })}
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={addMutation.isPending}>Add Staff</Button>
            </div>
          </form>
        </Modal>
      </div>
    </ClinicLayout>
  );
}

export function ClinicPatientsPage() {
  const { activeClinicId } = useAuth();
  const [query, setQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  const patientsQ = useQuery({
    queryKey: ['clinic-patients', activeClinicId, query],
    queryFn: () => patientsApi.listByClinic(activeClinicId, query || undefined),
    enabled: Boolean(activeClinicId),
  });

  const patAptsQ = useQuery({
    queryKey: ['clinic-pat-apts', activeClinicId, selectedPatient?.id],
    queryFn: () =>
      appointmentsApi.list({ clinicId: activeClinicId, patientId: selectedPatient!.id }),
    enabled: Boolean(selectedPatient),
  });

  const patRecsQ = useQuery({
    queryKey: ['clinic-pat-recs', activeClinicId, selectedPatient?.id],
    queryFn: () =>
      medicalRecordsApi.list({ clinicId: activeClinicId, patientId: selectedPatient!.id }),
    enabled: Boolean(selectedPatient),
  });

  const patRxQ = useQuery({
    queryKey: ['clinic-pat-rx', activeClinicId, selectedPatient?.id],
    queryFn: () =>
      prescriptionsApi.list({ clinicId: activeClinicId, patientId: selectedPatient!.id }),
    enabled: Boolean(selectedPatient),
  });

  return (
    <ClinicLayout title="Patients">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Patients"
          description="Tenant-isolated patient directory for the active clinic branch only."
        />
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search patient name, patient ID, or phone"
        />
        {patientsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !patientsQ.data || patientsQ.data.length === 0 ? (
          <EmptyState
            title="No patients found"
            description="Patients registered at or visiting this clinic will appear here."
          />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Patient ID</th>
                  <th className="py-3 px-4">Patient Name</th>
                  <th className="py-3 px-4">Age / Blood</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {patientsQ.data.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F9F7]/60">
                    <td className="py-3.5 px-4 font-mono text-xs text-[#123B32]">{p.patientNumber}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#17231F]">{p.fullName}</p>
                      <p className="text-xs text-[#66736D]">{p.city}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D] tabular-nums">
                      {calculateAge(p.dateOfBirth) ?? '—'} yrs · {p.bloodGroup}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#66736D] tabular-nums">
                      {p.phone}
                    </td>
                    <td className="py-3.5 px-4"><StatusBadge status={p.status} /></td>
                    <td className="py-3.5 px-4 text-right">
                      <Button variant="secondary" size="sm" onClick={() => setSelectedPatient(p)}>
                        View History
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Modal
          open={Boolean(selectedPatient)}
          onClose={() => setSelectedPatient(null)}
          title={selectedPatient ? `${selectedPatient.fullName} (${selectedPatient.patientNumber})` : ''}
          maxWidthClass="max-w-2xl"
        >
          {selectedPatient && (
            <div className="space-y-5 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pb-4 border-b border-[#E5EBE7] text-xs">
                <div>
                  <span className="text-[#66736D]">Blood Group</span>
                  <p className="font-semibold text-[#17231F]">{selectedPatient.bloodGroup}</p>
                </div>
                <div>
                  <span className="text-[#66736D]">Allergies</span>
                  <p className="font-semibold text-[#17231F]">
                    {selectedPatient.allergies.join(', ') || 'None reported'}
                  </p>
                </div>
                <div>
                  <span className="text-[#66736D]">Emergency Contact</span>
                  <p className="font-semibold text-[#17231F]">
                    {selectedPatient.emergencyContactName} ({selectedPatient.emergencyContactPhone})
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#17231F] mb-2">
                  Appointments at this Clinic ({(patAptsQ.data ?? []).length})
                </h3>
                <ul className="space-y-1.5 text-xs text-[#66736D]">
                  {(patAptsQ.data ?? []).map((a) => (
                    <li key={a.id} className="flex items-center justify-between">
                      <span>{formatDateDisplay(a.date)} · {a.doctorName}</span>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#17231F] mb-2">
                  Medical Records ({(patRecsQ.data ?? []).length})
                </h3>
                {(patRecsQ.data ?? []).map((r) => (
                  <div key={r.id} className="p-3 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] text-xs mb-2">
                    <p className="font-semibold text-[#17231F]">{r.diagnosis}</p>
                    <p className="text-[#66736D] mt-0.5">{r.visitDate} · {r.doctorName}</p>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#17231F] mb-2">
                  Prescriptions ({(patRxQ.data ?? []).length})
                </h3>
                {(patRxQ.data ?? []).map((rx) => (
                  <div key={rx.id} className="p-3 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] text-xs">
                    <p className="font-mono font-semibold text-[#123B32]">{rx.prescriptionCode}</p>
                    <p className="text-[#66736D]">{rx.items.map((i) => i.medicineName).join(', ')}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Modal>
      </div>
    </ClinicLayout>
  );
}
