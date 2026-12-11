export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function addDays(dateKey: string, offset: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + offset);
  return toDateKey(d);
}

export function getRecentDays(endDateKey: string, count: number): string[] {
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    days.push(addDays(endDateKey, -i));
  }
  return days;
}

export function getWeekDates(anchorDateKey: string): string[] {
  const anchor = parseDateKey(anchorDateKey);
  const dayOfWeek = anchor.getDay(); // 0 = Sun
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDays(anchorDateKey, mondayOffset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function getMonthCalendarDays(year: number, monthIndex: number): Array<{
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}> {
  const firstDay = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstDay.getDay(); // 0 = Sun
  const gridStart = new Date(year, monthIndex, 1 - startDayOfWeek);

  const cells: Array<{ dateKey: string; dayNumber: number; inCurrentMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart);
    cellDate.setDate(gridStart.getDate() + i);
    cells.push({
      dateKey: toDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function calculateHabitStreak(
  completedDates: string[],
  referenceDateKey: string = getTodayKey()
): { current: number; longest: number; completedOnRef: boolean } {
  const set = new Set(completedDates);
  const completedOnRef = set.has(referenceDateKey);

  // Current streak: counts backwards from referenceDateKey if completed today,
  // or from yesterday if not yet checked off today.
  let current = 0;
  let cursor = completedOnRef ? referenceDateKey : addDays(referenceDateKey, -1);
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }

  // Longest streak across all recorded dates
  const sorted = Array.from(set).sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev && addDays(prev, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = d;
  }

  return { current, longest, completedOnRef };
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDisplayDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatShortDay(dateKey: string): { dow: string; day: string } {
  const d = parseDateKey(dateKey);
  return {
    dow: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
    day: String(d.getDate()),
  };
}

export function formatDateTimeReadable(dateTime: string): string {
  const parsed = new Date(dateTime);
  if (Number.isNaN(parsed.getTime())) return dateTime;
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
