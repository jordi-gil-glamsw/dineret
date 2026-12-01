import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { ReceiptImage } from '@/features/receipts/ReceiptImage';
import { t as tc } from '@/i18n/messages/common';
import { t } from '@/i18n/messages/receiptViewer';
import { darkColors, space, touchTarget } from '@/theme/tokens';

/** Full-screen receipt photo. Always black, like a photo viewer, so its chrome uses the dark palette. */
export default function ReceiptViewer() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={tc('close')} hitSlop={8} style={styles.close}>
          <Icon name="close" size={22} color={darkColors.text} />
        </Pressable>
        <AppText variant="bodyStrong" color={darkColors.text}>
          {t('title')}
        </AppText>
        <View style={styles.close} />
      </View>
      {name ? <ReceiptImage name={name} style={styles.image} contentFit="contain" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg },
  close: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  image: { flex: 1, width: '100%' },
});
