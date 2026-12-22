import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clinicsApi } from '@/src/api/clinics.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import type { Clinic, ClinicStatus, UserRole } from '@/src/types';
import { ROLE_LABELS } from '@/src/lib/constants';
import { formatDateDisplay } from '@/src/utils/format';
import { Button } from '@/src/components/ui/Button';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
} from '@/src/components/ui/DataState';
import { Modal } from '@/src/components/ui/Modal';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { SuperAdminLayout } from './SuperAdminLayout';

export function SuperAdminClinicsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ClinicStatus | ''>('');
  const [inspectClinic, setInspectClinic] = useState<Clinic | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    clinic: Clinic;
    nextStatus: ClinicStatus;
    label: string;
  } | null>(null);

  const clinicsQ = useQuery({
    queryKey: ['sa-clinics', query, statusFilter],
    queryFn: () =>
      clinicsApi.listAllAdmin({
        query: query || undefined,
        status: statusFilter || undefined,
      }),
  });

  const clinicDoctorsQ = useQuery({
    queryKey: ['sa-clinic-docs', inspectClinic?.id],
    queryFn: () => doctorsApi.listByClinic(inspectClinic!.id),
    enabled: Boolean(inspectClinic),
  });

  const clinicStaffQ = useQuery({
    queryKey: ['sa-clinic-staff', inspectClinic?.id],
    queryFn: () => clinicsApi.listStaff(inspectClinic!.id),
    enabled: Boolean(inspectClinic),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ClinicStatus }) =>
      clinicsApi.updateStatus(id, status, user?.fullName ?? 'Super Admin'),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['sa-clinics'] });
      queryClient.invalidateQueries({ queryKey: ['sa-audit-logs'] });
      showToast({
        tone: 'success',
        title: `Clinic status updated`,
        description: `${updated.name} is now ${updated.status.replace('_', ' ')}.`,
      });
      setPendingAction(null);
    },
  });

  return (
    <SuperAdminLayout title="Clinics">
      <div className="space-y-6">
        <PageHeader
          title="Clinic Tenants"
          description="Approve new clinic registrations, inspect memberships, or suspend non-compliant tenants."
        />

        <div className="bg-white border border-[#E5EBE7] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search clinic name, city, or owner"
            className="flex-1"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ClinicStatus | '')}
            aria-label="Filter clinics by status"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        {clinicsQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !clinicsQ.data || clinicsQ.data.length === 0 ? (
          <EmptyState
            title="No clinics found"
            description="No registered clinics match your search criteria."
          />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">Clinic</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {clinicsQ.data.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F7F9F7]/60">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#17231F]">{c.name}</p>
                      <p className="text-xs text-[#66736D]">
                        {c.city}, {c.state} · {c.email}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#17231F]">{c.ownerName}</td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-medium text-[#17231F]">{c.subscriptionPlanName}</p>
                      <p className="text-[11px] text-[#66736D]">{c.subscriptionStatus}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setInspectClinic(c)}
                        >
                          Details
                        </Button>
                        {c.status === 'PENDING_APPROVAL' && (
                          <>
                            <Button
                              variant="accent"
                              size="sm"
                              onClick={() =>
                                setPendingAction({
                                  clinic: c,
                                  nextStatus: 'ACTIVE',
                                  label: 'Approve Clinic',
                                })
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() =>
                                setPendingAction({
                                  clinic: c,
                                  nextStatus: 'REJECTED',
                                  label: 'Reject Clinic',
                                })
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {c.status === 'ACTIVE' && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() =>
                              setPendingAction({
                                clinic: c,
                                nextStatus: 'SUSPENDED',
                                label: 'Suspend Clinic',
                              })
                            }
                          >
                            Suspend
                          </Button>
                        )}
                        {(c.status === 'SUSPENDED' || c.status === 'REJECTED') && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              setPendingAction({
                                clinic: c,
                                nextStatus: 'ACTIVE',
                                label: 'Reactivate Clinic',
                              })
                            }
                          >
                            Reactivate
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

        <Modal
          open={Boolean(inspectClinic)}
          onClose={() => setInspectClinic(null)}
          title={inspectClinic?.name ?? 'Clinic Details'}
          description={
            inspectClinic ? `${inspectClinic.address}, ${inspectClinic.city}` : undefined
          }
          maxWidthClass="max-w-2xl"
        >
          {inspectClinic && (
            <div className="space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#E5EBE7]">
                <div>
                  <span className="text-xs text-[#66736D]">Owner</span>
                  <p className="font-medium text-[#17231F]">{inspectClinic.ownerName}</p>
                </div>
                <div>
                  <span className="text-xs text-[#66736D]">Subscription</span>
                  <p className="font-medium text-[#17231F]">
                    {inspectClinic.subscriptionPlanName} ({inspectClinic.subscriptionStatus})
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[#66736D]">Phone</span>
                  <p className="font-medium tabular-nums">{inspectClinic.phone}</p>
                </div>
                <div>
                  <span className="text-xs text-[#66736D]">Created</span>
                  <p className="font-medium tabular-nums">
                    {formatDateDisplay(inspectClinic.createdAt)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#17231F] mb-2">
                  Assigned Doctors ({(clinicDoctorsQ.data ?? []).length})
                </h3>
                {(clinicDoctorsQ.data ?? []).length === 0 ? (
                  <p className="text-xs text-[#66736D]">No doctors assigned yet.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[#66736D]">
                    {(clinicDoctorsQ.data ?? []).map((d) => (
                      <li key={d.id}>
                        <strong className="text-[#17231F]">{d.fullName}</strong> · {d.specialization}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#17231F] mb-2">
                  Clinic Staff ({(clinicStaffQ.data ?? []).length})
                </h3>
                {(clinicStaffQ.data ?? []).length === 0 ? (
                  <p className="text-xs text-[#66736D]">No receptionists or managers added yet.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[#66736D]">
                    {(clinicStaffQ.data ?? []).map((s) => (
                      <li key={s.id}>
                        <strong className="text-[#17231F]">{s.fullName}</strong> · {s.role}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Modal>

        <ConfirmDialog
          open={Boolean(pendingAction)}
          onClose={() => setPendingAction(null)}
          onConfirm={() => {
            if (pendingAction) {
              statusMutation.mutate({
                id: pendingAction.clinic.id,
                status: pendingAction.nextStatus,
              });
            }
          }}
          title={pendingAction?.label ?? 'Confirm Action'}
          message={
            pendingAction
              ? `Are you sure you want to change ${pendingAction.clinic.name} status to ${pendingAction.nextStatus.replace('_', ' ')}? This will be recorded in the platform audit log.`
              : ''
          }
          confirmLabel={pendingAction?.label ?? 'Confirm'}
          tone={
            pendingAction?.nextStatus === 'ACTIVE' ? 'primary' : 'danger'
          }
          isLoading={statusMutation.isPending}
        />
      </div>
    </SuperAdminLayout>
  );
}

export function SuperAdminUsersPage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');

  const usersQ = useQuery({
    queryKey: ['sa-users', query, roleFilter],
    queryFn: () =>
      clinicsApi.listPlatformUsers({
        query: query || undefined,
        role: roleFilter || undefined,
      }),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => clinicsApi.toggleUserStatus(id),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['sa-users'] });
      showToast({
        tone: 'success',
        title: 'User status updated',
        description: `${updated.fullName} is now ${updated.status}.`,
      });
    },
  });

  return (
    <SuperAdminLayout title="Users">
      <div className="space-y-6">
        <PageHeader
          title="Platform Users"
          description="Search platform accounts across roles, review clinic memberships, and manage activation."
        />

        <div className="bg-white border border-[#E5EBE7] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search user name or email"
            className="flex-1"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRole | '')}
            aria-label="Filter users by role"
            className="min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
          >
            <option value="">All Roles</option>
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="CLINIC_OWNER">Clinic Owner</option>
            <option value="DOCTOR">Doctor</option>
            <option value="RECEPTIONIST">Receptionist</option>
            <option value="PATIENT">Patient</option>
          </select>
        </div>

        {usersQ.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#66736D] bg-[#F7F9F7]">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Associated Clinics</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {(usersQ.data ?? []).map((u) => (
                  <tr key={u.id} className="hover:bg-[#F7F9F7]/60">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#17231F]">{u.fullName}</p>
                      <p className="text-xs text-[#66736D]">{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#1D5B4A]">
                      {ROLE_LABELS[u.role]}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66736D]">
                      {u.clinicMemberships.length === 0
                        ? '—'
                        : u.clinicMemberships.map((m) => m.clinicName).join(', ')}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={u.role === 'SUPER_ADMIN'}
                        onClick={() => toggleMutation.mutate(u.id)}
                      >
                        {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </Button>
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
