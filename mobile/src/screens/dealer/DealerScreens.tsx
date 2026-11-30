import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '../../services/firebase';
import { COLORS, SPACING } from '../../theme/tokens';
import type { MobileProduct } from '../customer/CustomerScreens';

export const DealerWholesaleScreen: React.FC<{ onBackToCustomer: () => void }> = ({
  onBackToCustomer,
}) => {
  const [dealerStatus, setDealerStatus] = useState<string>('loading');
  const [products, setProducts] = useState<MobileProduct[]>([]);
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    if (!uid) {
      setDealerStatus('unauthenticated');
      return;
    }
    const unsubDealer = onSnapshot(doc(db, 'dealers', uid), (snap) => {
      if (!snap.exists()) setDealerStatus('not_dealer');
      else setDealerStatus((snap.data().status as string) || 'pending');
    });
    const unsubProds = onSnapshot(
      query(collection(db, 'products'), where('isPublished', '==', true)),
      (snap) => setProducts(snap.docs.map((d) => d.data() as MobileProduct))
    );
    return () => {
      unsubDealer();
      unsubProds();
    };
  }, [uid]);

  if (dealerStatus !== 'approved') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.gateCard}>
          <Text style={styles.title}>Dealer B2B Verification Gate</Text>
          <Text style={styles.subtitle}>
            Status: {dealerStatus.toUpperCase()}. Wholesale pricing and bulk MOQ ordering are unlocked once an administrator approves your dealership profile.
          </Text>
          <Pressable style={styles.btn} onPress={onBackToCustomer}>
            <Text style={styles.btnText}>Return to Customer App</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Authorized Wholesale Catalog</Text>
        <Pressable onPress={onBackToCustomer}>
          <Text style={{ color: COLORS.aqua, fontWeight: '600' }}>Exit Dealer Mode</Text>
        </Pressable>
      </View>
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: SPACING.md, gap: 12 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.sku}>{item.sku} · Min Bulk Qty: {item.minBulkQty}</Text>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.wholesale}>
              Wholesale INR {item.wholesalePrice.toLocaleString('en-IN')} (MRP INR {item.retailPrice.toLocaleString('en-IN')})
            </Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.canvas },
  header: { padding: SPACING.md, backgroundColor: COLORS.white, borderBottomWidth: 1, borderColor: COLORS.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gateCard: { margin: SPACING.lg, padding: SPACING.lg, backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, gap: 12 },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.navy },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  card: { padding: 14, backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, gap: 6 },
  sku: { fontSize: 12, color: COLORS.textMuted },
  name: { fontSize: 15, fontWeight: '600', color: COLORS.textPrimary },
  wholesale: { fontSize: 14, fontWeight: '700', color: COLORS.aqua },
  btn: { backgroundColor: COLORS.navy, padding: 14, borderRadius: 10, alignItems: 'center' },
  btnText: { color: COLORS.white, fontWeight: '600' },
});
