import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { medicalRecordsApi } from '@/src/api/medical-records.api';
import { patientsApi } from '@/src/api/patients.api';
import { prescriptionsApi } from '@/src/api/prescriptions.api';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { Appointment } from '@/src/types';
import { calculateAge, formatDateDisplay, formatTime12h } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';

interface RxDraftItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export function DoctorConsultationModal({
  appointment,
  onClose,
}: {
  appointment: Appointment | null;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [chiefComplaint, setChiefComplaint] = useState('');
  const [bp, setBp] = useState('');
  const [pulse, setPulse] = useState('');
  const [temp, setTemp] = useState('');
  const [spo2, setSpo2] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [followUpRec, setFollowUpRec] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [generalAdvice, setGeneralAdvice] = useState('');
  const [rxItems, setRxItems] = useState<RxDraftItem[]>([]);
  const [reviewStep, setReviewStep] = useState(false);

  const patientsQ = useQuery({
    queryKey: ['consult-patient', appointment?.clinicId],
    queryFn: () => patientsApi.listByClinic(appointment!.clinicId),
    enabled: Boolean(appointment),
  });

  const prevRecordsQ = useQuery({
    queryKey: ['consult-prev-recs', appointment?.clinicId, appointment?.patientId],
    queryFn: () =>
      medicalRecordsApi.list({
        clinicId: appointment!.clinicId,
        patientId: appointment!.patientId,
      }),
    enabled: Boolean(appointment),
  });

  const prevRxQ = useQuery({
    queryKey: ['consult-prev-rx', appointment?.clinicId, appointment?.patientId],
    queryFn: () =>
      prescriptionsApi.list({
        clinicId: appointment!.clinicId,
        patientId: appointment!.patientId,
      }),
    enabled: Boolean(appointment),
  });

  const patient = (patientsQ.data ?? []).find((p) => p.id === appointment?.patientId);

  const saveMutation = useMutation({
    mutationFn: () =>
      medicalRecordsApi.saveConsultation({
        appointmentId: appointment!.id,
        chiefComplaint: chiefComplaint || appointment!.reasonForVisit,
        vitals: {
          bp: bp || undefined,
          pulse: pulse || undefined,
          temp: temp || undefined,
          spo2: spo2 || undefined,
        },
        diagnosis,
        clinicalNotes,
        followUpRecommendation: followUpRec || undefined,
        followUpDate: followUpDate || undefined,
        prescriptionItems: rxItems.filter((i) => i.medicineName.trim().length > 0),
        generalAdvice: generalAdvice || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doc-apts'] });
      queryClient.invalidateQueries({ queryKey: ['doc-queue'] });
      queryClient.invalidateQueries({ queryKey: ['doc-records'] });
      queryClient.invalidateQueries({ queryKey: ['doc-rx'] });
      showToast({
        tone: 'success',
        title: 'Consultation completed',
        description: 'Medical record and prescription saved for this clinic visit.',
      });
      setReviewStep(false);
      onClose();
    },
  });

  const addMedicine = () => {
    setRxItems((prev) => [
      ...prev,
      {
        medicineName: '',
        dosage: '1 tablet',
        frequency: 'Once daily',
        duration: '7 days',
        instructions: 'After food',
      },
    ]);
  };

  if (!appointment) return null;

  return (
    <Modal
      open={Boolean(appointment)}
      onClose={onClose}
      title={`Consultation Workspace — ${appointment.patientName}`}
      description={`${appointment.patientNumber} · ${formatDateDisplay(appointment.date)} at ${formatTime12h(appointment.startTime)}`}
      maxWidthClass="max-w-4xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Patient Summary & Prior Records */}
        <div className="lg:col-span-4 space-y-4 border-b lg:border-b-0 lg:border-r border-[#E5EBE7] pb-4 lg:pb-0 lg:pr-5">
          <div>
            <h3 className="text-xs font-semibold text-[#17231F]">Patient Demographics</h3>
            <p className="text-xs text-[#66736D] mt-1">
              Age: {patient ? calculateAge(patient.dateOfBirth) ?? '—' : '—'} yrs · Blood Group:{' '}
              {patient?.bloodGroup ?? '—'}
            </p>
            <p className="text-xs text-[#66736D] mt-1">
              Allergies:{' '}
              <strong className="text-[#DC4545]">
                {patient?.allergies.join(', ') || 'None recorded'}
              </strong>
            </p>
            <p className="text-xs text-[#66736D] mt-1">
              Conditions: {patient?.chronicConditions.join(', ') || 'None recorded'}
            </p>
          </div>

          <div className="pt-3 border-t border-[#E5EBE7]">
            <h3 className="text-xs font-semibold text-[#17231F] mb-2">
              Prior Clinic Records ({(prevRecordsQ.data ?? []).length})
            </h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {(prevRecordsQ.data ?? []).map((r) => (
                <div key={r.id} className="p-2.5 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] text-xs">
                  <p className="font-semibold text-[#17231F]">{r.diagnosis}</p>
                  <p className="text-[#66736D]">{formatDateDisplay(r.visitDate)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5EBE7]">
            <h3 className="text-xs font-semibold text-[#17231F] mb-2">
              Existing Prescriptions ({(prevRxQ.data ?? []).length})
            </h3>
            <div className="space-y-2 max-h-36 overflow-y-auto">
              {(prevRxQ.data ?? []).map((rx) => (
                <div key={rx.id} className="p-2.5 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] text-xs">
                  <p className="font-mono font-semibold text-[#123B32]">{rx.prescriptionCode}</p>
                  <p className="text-[#66736D]">{rx.items.map((i) => i.medicineName).join(', ')}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Clinical Form & Save/Review Workflow */}
        <div className="lg:col-span-8">
          {reviewStep ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F7F9F7] border border-[#E5EBE7] space-y-2 text-sm">
                <h3 className="font-semibold text-[#123B32]">Review Clinical Entry Before Saving</h3>
                <p><strong>Diagnosis:</strong> {diagnosis}</p>
                <p><strong>Clinical Notes:</strong> {clinicalNotes}</p>
                {rxItems.length > 0 && (
                  <div>
                    <strong>Prescription ({rxItems.length} items):</strong>
                    <ul className="list-disc pl-5 mt-1 text-xs text-[#66736D]">
                      {rxItems.map((i, idx) => (
                        <li key={idx}>
                          {i.medicineName} — {i.dosage}, {i.frequency} for {i.duration} ({i.instructions})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setReviewStep(false)}>
                  Back to Edit
                </Button>
                <Button onClick={() => saveMutation.mutate()} isLoading={saveMutation.isPending}>
                  Confirm & Complete Consultation
                </Button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setReviewStep(true);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium mb-1">Chief Complaint</label>
                <input
                  value={chiefComplaint || appointment.reasonForVisit}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  required
                  className="w-full min-h-[38px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input placeholder="BP (120/80)" value={bp} onChange={(e) => setBp(e.target.value)} className="min-h-[38px] px-3 text-xs border border-[#E5EBE7] rounded-lg" />
                <input placeholder="Pulse (72 bpm)" value={pulse} onChange={(e) => setPulse(e.target.value)} className="min-h-[38px] px-3 text-xs border border-[#E5EBE7] rounded-lg" />
                <input placeholder="Temp (98.6 °F)" value={temp} onChange={(e) => setTemp(e.target.value)} className="min-h-[38px] px-3 text-xs border border-[#E5EBE7] rounded-lg" />
                <input placeholder="SpO2 (99%)" value={spo2} onChange={(e) => setSpo2(e.target.value)} className="min-h-[38px] px-3 text-xs border border-[#E5EBE7] rounded-lg" />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Diagnosis *</label>
                <input
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  required
                  placeholder="Enter clinical diagnosis"
                  className="w-full min-h-[38px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Consultation Notes *</label>
                <textarea
                  rows={3}
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  required
                  placeholder="Examination findings, clinical assessment..."
                  className="w-full p-3 text-sm border border-[#E5EBE7] rounded-lg"
                />
              </div>

              {/* Prescription Builder */}
              <div className="pt-3 border-t border-[#E5EBE7] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#17231F]">Prescription Items</span>
                  <Button type="button" variant="secondary" size="sm" onClick={addMedicine}>
                    <Plus className="h-3.5 w-3.5" />
                    Add Medicine
                  </Button>
                </div>
                {rxItems.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-[#F7F9F7] border border-[#E5EBE7] space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        placeholder="Medicine name & strength"
                        value={item.medicineName}
                        onChange={(e) =>
                          setRxItems((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, medicineName: e.target.value } : p))
                          )
                        }
                        required
                        className="flex-1 min-h-[36px] px-2.5 text-xs bg-white border border-[#E5EBE7] rounded-md"
                      />
                      <button
                        type="button"
                        onClick={() => setRxItems((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove medicine"
                        className="text-[#DC4545] p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        placeholder="Dosage"
                        value={item.dosage}
                        onChange={(e) =>
                          setRxItems((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, dosage: e.target.value } : p))
                          )
                        }
                        className="min-h-[34px] px-2 text-xs bg-white border border-[#E5EBE7] rounded-md"
                      />
                      <input
                        placeholder="Frequency"
                        value={item.frequency}
                        onChange={(e) =>
                          setRxItems((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, frequency: e.target.value } : p))
                          )
                        }
                        className="min-h-[34px] px-2 text-xs bg-white border border-[#E5EBE7] rounded-md"
                      />
                      <input
                        placeholder="Duration"
                        value={item.duration}
                        onChange={(e) =>
                          setRxItems((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, duration: e.target.value } : p))
                          )
                        }
                        className="min-h-[34px] px-2 text-xs bg-white border border-[#E5EBE7] rounded-md"
                      />
                    </div>
                    <input
                      placeholder="Instructions (e.g., After breakfast)"
                      value={item.instructions}
                      onChange={(e) =>
                        setRxItems((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, instructions: e.target.value } : p))
                        )
                      }
                      className="w-full min-h-[34px] px-2 text-xs bg-white border border-[#E5EBE7] rounded-md"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Follow-up Date</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full min-h-[38px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Follow-up / General Advice</label>
                  <input
                    value={followUpRec}
                    onChange={(e) => {
                      setFollowUpRec(e.target.value);
                      setGeneralAdvice(e.target.value);
                    }}
                    placeholder="e.g., Review in 2 weeks with CBC"
                    className="w-full min-h-[38px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button variant="secondary" type="button" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit">Review & Save Consultation</Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}
