import * as Notifications from 'expo-notifications';

const DEFAULT_REMINDER_HOUR = 20;
const DEFAULT_REMINDER_MINUTE = 30;

export function formatReminderTime(hour: number, minute: number): string {
  const safeHour = Number.isFinite(hour) ? Math.min(23, Math.max(0, Math.trunc(hour))) : DEFAULT_REMINDER_HOUR;
  const safeMinute = Number.isFinite(minute) ? Math.min(59, Math.max(0, Math.trunc(minute))) : DEFAULT_REMINDER_MINUTE;
  const period = safeHour >= 12 ? 'PM' : 'AM';
  const displayHour = safeHour % 12 === 0 ? 12 : safeHour % 12;
  return `${displayHour}:${String(safeMinute).padStart(2, '0')} ${period}`;
}

/**
 * Syncs the local Smart Daily Log Reminder:
 * - Cancels any pending daily log reminder first.
 * - If disabled, leaves reminders cleared.
 * - If enabled and the user already logged today (`hasLoggedToday`), skips today
 *   and schedules for tomorrow at the chosen local time.
 */
export async function syncSmartDailyReminder(opts: {
  enabled: boolean;
  hasLoggedToday: boolean;
  hour?: number;
  minute?: number;
  requestPermission?: boolean;
}): Promise<boolean> {
  if (process.env.EXPO_OS !== 'ios' && process.env.EXPO_OS !== 'android') {
    return false;
  }

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (!opts.enabled) {
      return false;
    }

    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted && opts.requestPermission) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.granted;
    }

    if (!granted) {
      return false;
    }

    const safeHour =
      typeof opts.hour === 'number' && Number.isFinite(opts.hour)
        ? Math.min(23, Math.max(0, Math.trunc(opts.hour)))
        : DEFAULT_REMINDER_HOUR;
    const safeMinute =
      typeof opts.minute === 'number' && Number.isFinite(opts.minute)
        ? Math.min(59, Math.max(0, Math.trunc(opts.minute)))
        : DEFAULT_REMINDER_MINUTE;

    const now = new Date();
    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      safeHour,
      safeMinute,
      0,
      0
    );

    if (opts.hasLoggedToday || target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Quick 5-second check-in',
        body: 'Log today’s spends or tap No-Spend Day to keep your streak alive.',
        sound: false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: target,
      },
    });

    return true;
  } catch {
    return false;
  }
}
