import { useState } from 'react';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { useToast } from '@/src/app/providers/ToastProvider';
import { PageHeader } from '@/src/components/ui/DataState';
import { Button } from '@/src/components/ui/Button';
import { ROLE_LABELS } from '@/src/lib/constants';
import { formatDateDisplay } from '@/src/utils/format';

export function SharedProfilePage() {
  const { user, updateCurrentUser } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');

  if (!user) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentUser({ fullName, phone });
    showToast({
      tone: 'success',
      title: 'Profile updated',
      description: 'Your contact details have been saved in this session.',
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="My Account Profile"
        description="Manage your MediSlot account contact information and clinic memberships."
      />

      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E5EBE7] rounded-xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-[#17231F] mb-1.5">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#123B32]"
            />
          </div>
          <div>
            <label htmlFor="profile-phone" className="block text-xs font-medium text-[#17231F] mb-1.5">
              Phone Number
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#123B32]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#66736D] mb-1.5">Email</label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#E5EBE7] rounded-lg bg-[#F7F9F7] text-[#66736D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#66736D] mb-1.5">Platform Role</label>
            <input
              type="text"
              value={ROLE_LABELS[user.role]}
              disabled
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#E5EBE7] rounded-lg bg-[#F7F9F7] text-[#66736D]"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between border-t border-[#E5EBE7]">
          <span className="text-xs text-[#66736D]">
            Member since {formatDateDisplay(user.createdAt)}
          </span>
          <Button type="submit">Save Changes</Button>
        </div>
      </form>

      {user.clinicMemberships.length > 0 && (
        <div className="bg-white border border-[#E5EBE7] rounded-xl p-6">
          <h2 className="text-sm font-semibold text-[#17231F] mb-4">Authorized Clinic Memberships</h2>
          <div className="divide-y divide-[#E5EBE7]">
            {user.clinicMemberships.map((m) => (
              <div key={m.clinicId} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#17231F]">{m.clinicName}</p>
                  <p className="text-xs text-[#66736D]">
                    {m.city} · {ROLE_LABELS[m.role]}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#1D5B4A]">
                  {m.isPrimary ? 'Primary Clinic' : 'Authorized'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
