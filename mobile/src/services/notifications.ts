import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { arrayUnion, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Ignore handler setup errors in unsupported environments
}

export async function registerForPushNotificationsAsync(uid?: string): Promise<string | null> {
  try {
    if (!Device.isDevice) {
      return null;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('aquapure-updates', {
        name: 'AquaPure Order & Service Updates',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#0284C7',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    let pushToken: string | null = null;
    try {
      const expoToken = await Notifications.getExpoPushTokenAsync({
        projectId: '99e438e3-2f2f-47e2-9390-429312bce690',
      });
      pushToken = expoToken.data;
    } catch {
      const deviceToken = await Notifications.getDevicePushTokenAsync().catch(() => null);
      pushToken = deviceToken ? String(deviceToken.data) : null;
    }

    if (uid && pushToken && auth.currentUser?.emailVerified) {
      await updateDoc(doc(db, 'users', uid), {
        fcmTokens: arrayUnion(pushToken),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }

    return pushToken;
  } catch {
    return null;
  }
}
