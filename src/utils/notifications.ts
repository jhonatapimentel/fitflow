import { Platform } from 'react-native';
import Constants from 'expo-constants';

// expo-notifications push tokens crash in Expo Go on SDK 53+.
// Lazy-import the module and silently no-op when unavailable.
let Notifications: typeof import('expo-notifications') | null = null;

const isExpoGo = Constants.appOwnership === 'expo';

if (!isExpoGo) {
  try {
    Notifications = require('expo-notifications');
    Notifications!.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    Notifications = null;
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!Notifications) return false;

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function scheduleMealNotifications(
  meals: { name: string; scheduledTime: string }[],
  minutesBefore: number,
  title: string,
  bodyTemplate: string,
): Promise<void> {
  if (!Notifications) return;

  // Cancel all existing meal notifications first
  await cancelMealNotifications();

  if (minutesBefore <= 0) return;

  const hasPermission = await requestNotificationPermission();
  if (!hasPermission) return;

  const now = new Date();

  for (const meal of meals) {
    if (!meal.scheduledTime) continue;

    const [h, m] = meal.scheduledTime.split(':').map(Number);
    const mealDate = new Date();
    mealDate.setHours(h, m, 0, 0);

    // Subtract the reminder minutes
    const triggerDate = new Date(mealDate.getTime() - minutesBefore * 60 * 1000);

    // Only schedule if the trigger time is in the future
    if (triggerDate <= now) continue;

    const secondsFromNow = Math.floor((triggerDate.getTime() - now.getTime()) / 1000);

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: bodyTemplate.replace('{{meal}}', meal.name).replace('{{minutes}}', String(minutesBefore)),
        data: { type: 'meal_reminder', mealName: meal.name },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsFromNow,
      },
    });
  }
}

export async function cancelMealNotifications(): Promise<void> {
  if (!Notifications) return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const notif of scheduled) {
    if (notif.content.data?.type === 'meal_reminder') {
      await Notifications.cancelScheduledNotificationAsync(notif.identifier);
    }
  }
}
