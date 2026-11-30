import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { WebView } from 'react-native-webview';
import { auth, db } from '../../services/firebase';
import { COLORS, SPACING } from '../../theme/tokens';

export interface MobileProduct {
  id: string;
  sku: string;
  name: string;
  categoryName?: string;
  retailPrice: number;
  wholesalePrice: number;
  minBulkQty: number;
  stockQty: number;
  warrantyMonths: number;
  description: string;
}

export const OnboardingScreen: React.FC<{ onContinue: () => void }> = ({ onContinue }) => (
  <SafeAreaView style={styles.splashContainer}>
    <View style={styles.splashBody}>
      <Text style={styles.brandMark}>AquaPure</Text>
      <Text style={styles.splashTitle}>Precision Water Purification for Homes & Enterprises</Text>
      <Text style={styles.splashSubtitle}>
        Browse 50+ RO, UV-C, commercial systems, and OEM cartridges with real-time OpenStreetMap installation dispatch.
      </Text>
      <Pressable style={styles.primaryBtn} onPress={onContinue}>
        <Text style={styles.primaryBtnText}>Enter Customer Store</Text>
      </Pressable>
    </View>
  </SafeAreaView>
);

export const CustomerHomeScreen: React.FC<{ onSelectProduct: (p: MobileProduct) => void }> = ({
  onSelectProduct,
}) => {
  const [products, setProducts] = useState<MobileProduct[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'products'), where('isPublished', '==', true));
    return onSnapshot(q, (snap) => {
      setProducts(snap.docs.map((d) => d.data() as MobileProduct));
      setLoading(false);
    });
  }, []);

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>AquaPure Catalog</Text>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search purifiers, SKUs, filters..."
          style={styles.searchInput}
        />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.navy} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: SPACING.md, gap: 12 }}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => onSelectProduct(item)}>
              <Text style={styles.metaText}>
                {item.categoryName} · {item.sku}
              </Text>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <View style={styles.rowBetween}>
                <Text style={styles.priceText}>INR {item.retailPrice.toLocaleString('en-IN')}</Text>
                <Text style={styles.metaText}>{item.warrantyMonths} mo warranty</Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
};

export const ServiceMapScreen: React.FC = () => {
  const osmHtml = `
    <!DOCTYPE html><html><head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <style>html,body,#map{margin:0;padding:0;width:100%;height:100%;}</style></head>
    <body><div id="map"></div><script>
      const map = L.map('map').setView([12.9716, 77.5946], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
      const marker = L.marker([12.9716, 77.5946]).addTo(map);
      map.on('click', (e) => {
        marker.setLatLng(e.latlng);
        window.ReactNativeWebView.postMessage(JSON.stringify(e.latlng));
      });
    </script></body></html>
  `;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Technician Service Pin (OpenStreetMap)</Text>
      </View>
      <View style={{ flex: 1 }}>
        <WebView originWhitelist={['*']} source={{ html: osmHtml }} />
      </View>
    </SafeAreaView>
  );
};

export const CustomerOrdersScreen: React.FC = () => {
  const [orders, setOrders] = useState<Array<{ id: string; orderNumber: string; totalAmount: number; orderStatus: string }>>([]);
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    if (!uid) return;
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, (snap) => {
      setOrders(snap.docs.map((d) => d.data() as any));
    });
  }, [uid]);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Your Orders</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
        {orders.length === 0 ? (
          <Text style={styles.metaText}>Sign in and place an order to track live status here.</Text>
        ) : (
          orders.map((o) => (
            <View key={o.id} style={styles.card}>
              <Text style={styles.cardTitle}>{o.orderNumber}</Text>
              <Text style={styles.metaText}>
                Status: {o.orderStatus.toUpperCase()} · INR {o.totalAmount.toLocaleString('en-IN')}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export const CustomerAccountScreen: React.FC<{ onSwitchToDealer: () => void }> = ({
  onSwitchToDealer,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const user = auth.currentUser;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Account & Support</Text>
      </View>
      <View style={{ padding: SPACING.md, gap: 12 }}>
        {user ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{user.email}</Text>
            <Pressable style={styles.primaryBtn} onPress={() => signOut(auth)}>
              <Text style={styles.primaryBtnText}>Sign Out</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              autoCapitalize="none"
              style={styles.searchInput}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              secureTextEntry
              style={styles.searchInput}
            />
            <Pressable
              style={styles.primaryBtn}
              onPress={() => signInWithEmailAndPassword(auth, email.trim(), password)}
            >
              <Text style={styles.primaryBtnText}>Sign In</Text>
            </Pressable>
          </View>
        )}

        <Pressable style={styles.secondaryBtn} onPress={onSwitchToDealer}>
          <Text style={styles.secondaryBtnText}>Open Authorized Dealer Portal</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  splashContainer: { flex: 1, backgroundColor: COLORS.navy, justifyContent: 'center', padding: SPACING.lg },
  splashBody: { gap: 16 },
  brandMark: { color: '#38BDF8', fontSize: 18, fontWeight: '700' },
  splashTitle: { color: COLORS.white, fontSize: 28, fontWeight: '700', lineHeight: 34 },
  splashSubtitle: { color: '#CBD5E1', fontSize: 15, lineHeight: 22 },
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  header: { backgroundColor: COLORS.white, padding: SPACING.md, borderBottomWidth: 1, borderColor: COLORS.border, gap: 10 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: COLORS.navy },
  searchInput: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 10, fontSize: 14 },
  card: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 14, gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: COLORS.textPrimary },
  metaText: { fontSize: 12, color: COLORS.textMuted },
  priceText: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  primaryBtn: { backgroundColor: COLORS.navy, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 10, alignItems: 'center' },
  primaryBtnText: { color: COLORS.white, fontWeight: '600', fontSize: 14 },
  secondaryBtn: { backgroundColor: COLORS.aquaSoft, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 10, alignItems: 'center' },
  secondaryBtnText: { color: COLORS.navy, fontWeight: '600', fontSize: 14 },
});
