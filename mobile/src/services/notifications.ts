import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { arrayUnion, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotificationsAsync(uid?: string): Promise<string | null> {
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

  const tokenData = await Notifications.getDevicePushTokenAsync();
  const fcmToken = String(tokenData.data);

  if (uid && fcmToken && auth.currentUser?.emailVerified) {
    await updateDoc(doc(db, 'users', uid), {
      fcmTokens: arrayUnion(fcmToken),
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
  }

  return fcmToken;
}
