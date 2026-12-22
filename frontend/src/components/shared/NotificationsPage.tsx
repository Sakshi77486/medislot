import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { notificationsApi } from '@/src/api/notifications.api';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/src/components/ui/DataState';
import { formatDateTimeDisplay } from '@/src/utils/format';

export function SharedNotificationsPage() {
  const { user, activeClinicId } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', user?.role, activeClinicId],
    queryFn: () => notificationsApi.list(user!.role, activeClinicId || undefined),
    enabled: Boolean(user),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Notifications"
        description="Operational alerts, appointment updates, and billing reminders."
      />

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : !data || data.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="You are all caught up. Updates for appointments, queues, and billing will appear here."
        />
      ) : (
        <div className="bg-white border border-[#E5EBE7] rounded-xl divide-y divide-[#E5EBE7]">
          {data.map((item) => (
            <div
              key={item.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                item.isRead ? 'bg-white' : 'bg-[#F7F9F7]/70'
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-[#66736D]">
                  <span className="font-medium text-[#1D5B4A]">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatDateTimeDisplay(item.createdAt)}</span>
                  {!item.isRead && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#123B32]">Unread</span>
                    </>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-[#17231F] mt-1">{item.title}</h3>
                <p className="text-sm text-[#66736D] mt-0.5">{item.message}</p>
              </div>
              {!item.isRead && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => markRead.mutate(item.id)}
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark Read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
