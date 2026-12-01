import { View } from 'react-native';

import type { Wallet } from '@/domain/types';
import { WALLET_LABELS } from '@/domain/types';
import { WALLETS } from '@/domain/wallets';
import { t } from '@/i18n/messages/components';
import { useSettings } from '@/store/store';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { AppText } from './AppText';
import { SegmentedControl } from './SegmentedControl';

type Props = {
  value: Wallet;
  onChange: (wallet: Wallet) => void;
  /** Question above the control. */
  label?: string;
};

/** Picks the wallet of a debt, payment or expense. Hidden while wallets are off. */
export function WalletField({ value, onChange, label = t('wallet') }: Props) {
  const { wallets } = useSettings();
  const colors = useColors();
  if (!wallets) return null;
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="captionStrong" color={colors.textMuted}>
        {label}
      </AppText>
      <SegmentedControl
        accessibilityLabel={label}
        value={value}
        onChange={onChange}
        options={WALLETS.map((w) => ({ value: w, label: WALLET_LABELS[w] }))}
      />
    </View>
  );
}
