import * as Notifications from 'expo-notifications';

const REMINDER_HOUR = 20;
const REMINDER_MINUTE = 30;

/**
 * Syncs the local Smart Daily Log Reminder:
 * - Cancels any pending daily log reminder first.
 * - If disabled, leaves reminders cleared.
 * - If enabled and the user already logged today (`hasLoggedToday`), skips today
 *   and schedules for tomorrow at 20:30 local time.
 */
export async function syncSmartDailyReminder(opts: {
  enabled: boolean;
  hasLoggedToday: boolean;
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

    const now = new Date();
    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      REMINDER_HOUR,
      REMINDER_MINUTE,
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
