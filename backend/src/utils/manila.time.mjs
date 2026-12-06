const MANILA_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MANILA_WEEKDAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  weekday: 'short',
});

const WEEKDAY_INDEX = Object.freeze({
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
});

export function getManilaDateString(date = new Date()) {
  return MANILA_DATE_FORMATTER.format(date);
}

export function getManilaDayOfWeek(date = new Date()) {
  const shortDay = MANILA_WEEKDAY_FORMATTER.format(date);
  return WEEKDAY_INDEX[shortDay] ?? date.getUTCDay();
}
