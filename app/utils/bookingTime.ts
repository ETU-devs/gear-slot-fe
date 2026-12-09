import { fromDate, getLocalTimeZone, Time, toCalendarDate, toCalendarDateTime } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'

export function bookingDayKey(timestamp: string, timeZone: string) {
  return toCalendarDate(fromDate(new Date(timestamp), timeZone)).toString()
}

export function bookingTimeFields(timestamp: string, timeZone = getLocalTimeZone()) {
  const local = fromDate(new Date(timestamp), timeZone)
  return { date: toCalendarDate(local), time: new Time(local.hour, local.minute) }
}

export function bookingTimestamp(date?: CalendarDate, time?: Time, original?: string, timeZone = getLocalTimeZone()) {
  if (!date || !time) return null
  if (original) {
    const saved = bookingTimeFields(original, timeZone)
    // Keep saved sub-minute precision and the original occurrence of a repeated hour.
    if (date.compare(saved.date) === 0 && time.compare(saved.time) === 0) return original
  }
  return localBookingDate(date, time, timeZone)?.toISOString() ?? null
}

export function bookingIntervalInOrder(start: string, end: string) {
  const startMs = Date.parse(start)
  const endMs = Date.parse(end)
  if (startMs !== endMs) return startMs < endMs

  // Go preserves microseconds, while Date.parse only preserves milliseconds.
  const fraction = (timestamp: string) => timestamp.match(/\.\d{3}(\d+)/)?.[1]?.padEnd(6, '0') ?? '000000'
  return fraction(start) < fraction(end)
}

export function localBookingDate(date?: CalendarDate, time?: Time, timeZone = getLocalTimeZone()) {
  if (!date || !time || date.era !== 'AD' || date.year > 9999) return null

  const local = toCalendarDateTime(date, time)
  // A repeated hour at the end of DST refers to its first occurrence.
  const instant = local.toDate(timeZone, 'earlier')
  // A skipped hour at the start of DST cannot round-trip.
  if (toCalendarDateTime(fromDate(instant, timeZone)).compare(local) !== 0) return null
  const year = instant.getUTCFullYear()
  return year >= 1 && year <= 9999 ? instant : null
}
