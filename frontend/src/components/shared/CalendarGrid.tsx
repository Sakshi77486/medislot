import { useState } from 'react';
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Appointment } from '@/src/types';
import { formatTime12h } from '@/src/utils/format';
import { StatusBadge } from '@/src/components/ui/StatusBadge';
import { Button } from '@/src/components/ui/Button';

type CalendarMode = 'DAY' | 'WEEK' | 'MONTH';

export function AppointmentCalendar({
  appointments,
  onSelectAppointment,
}: {
  appointments: Appointment[];
  onSelectAppointment?: (apt: Appointment) => void;
}) {
  const [mode, setMode] = useState<CalendarMode>('WEEK');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());

  const stepDate = (dir: -1 | 1) => {
    if (mode === 'DAY') setCursorDate((d) => addDays(d, dir));
    else if (mode === 'WEEK') setCursorDate((d) => addDays(d, dir * 7));
    else setCursorDate((d) => addDays(d, dir * 30));
  };

  const monthStart = startOfMonth(cursorDate);
  const monthEnd = endOfMonth(cursorDate);
  const weekStart = startOfWeek(mode === 'MONTH' ? monthStart : cursorDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(mode === 'MONTH' ? monthEnd : cursorDate, { weekStartsOn: 1 });

  const days: Date[] = [];
  if (mode === 'DAY') {
    days.push(cursorDate);
  } else {
    let curr = weekStart;
    while (curr <= weekEnd) {
      days.push(curr);
      curr = addDays(curr, 1);
    }
  }

  return (
    <div className="bg-white border border-[#E5EBE7] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E5EBE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => stepDate(-1)} aria-label="Previous period">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCursorDate(new Date())}>
            Today
          </Button>
          <Button variant="secondary" size="sm" onClick={() => stepDate(1)} aria-label="Next period">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="text-sm font-semibold text-[#17231F] ml-2">
            {mode === 'DAY'
              ? format(cursorDate, 'EEEE, dd MMM yyyy')
              : mode === 'WEEK'
              ? `${format(weekStart, 'dd MMM')} – ${format(addDays(weekStart, 6), 'dd MMM yyyy')}`
              : format(cursorDate, 'MMMM yyyy')}
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg self-start sm:self-auto">
          {(['DAY', 'WEEK', 'MONTH'] as CalendarMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === m
                  ? 'bg-white text-[#123B32] shadow-xs border border-[#E5EBE7]'
                  : 'text-[#66736D] hover:text-[#17231F]'
              }`}
            >
              {m === 'DAY' ? 'Day' : m === 'WEEK' ? 'Week' : 'Month'}
            </button>
          ))}
        </div>
      </div>

      {mode === 'DAY' && (
        <div className="divide-y divide-[#E5EBE7]">
          {appointments
            .filter((a) => isSameDay(parseISO(a.date), cursorDate))
            .sort((a, b) => a.startTime.localeCompare(b.startTime))
            .map((apt) => (
              <div
                key={apt.id}
                onClick={() => onSelectAppointment?.(apt)}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F7F9F7] cursor-pointer"
              >
                <div className="flex items-start gap-4">
                  <span className="font-mono text-xs font-semibold text-[#123B32] tabular-nums w-24 shrink-0 pt-0.5">
                    {formatTime12h(apt.startTime)}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#17231F]">{apt.patientName}</p>
                    <p className="text-xs text-[#66736D] mt-0.5">
                      {apt.doctorName} · {apt.reasonForVisit}
                    </p>
                  </div>
                </div>
                <StatusBadge status={apt.status} />
              </div>
            ))}
          {appointments.filter((a) => isSameDay(parseISO(a.date), cursorDate)).length === 0 && (
            <div className="p-8 text-center text-sm text-[#66736D]">
              No appointments scheduled for {format(cursorDate, 'dd MMM yyyy')}.
            </div>
          )}
        </div>
      )}

      {(mode === 'WEEK' || mode === 'MONTH') && (
        <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-[#E5EBE7]">
          {days.map((day) => {
            const dayApts = appointments
              .filter((a) => isSameDay(parseISO(a.date), day))
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            const isToday = isSameDay(day, new Date());
            const inMonth = mode === 'WEEK' || isSameMonth(day, cursorDate);

            return (
              <div
                key={day.toISOString()}
                className={`min-h-[120px] p-3 border-b border-[#E5EBE7] ${
                  !inMonth ? 'bg-[#F7F9F7]/60 opacity-60' : 'bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-[#66736D]">
                    {format(day, 'EEE')}
                  </span>
                  <span
                    className={`text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                      isToday ? 'bg-[#123B32] text-white' : 'text-[#17231F]'
                    }`}
                  >
                    {format(day, 'dd')}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {dayApts.map((apt) => (
                    <button
                      key={apt.id}
                      type="button"
                      onClick={() => onSelectAppointment?.(apt)}
                      className="w-full text-left p-2 rounded-md border border-[#E5EBE7] bg-[#F7F9F7] hover:border-[#45A88D] transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-mono font-medium text-[#123B32] tabular-nums">
                        {formatTime12h(apt.startTime)}
                      </div>
                      <div className="text-xs font-medium text-[#17231F] truncate">
                        {apt.patientName}
                      </div>
                      <div className="text-[11px] text-[#66736D] truncate">
                        {apt.doctorName}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
