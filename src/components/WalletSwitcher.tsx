import type { WalletView } from '@/domain/types';
import { WALLET_LABELS } from '@/domain/types';
import { t } from '@/i18n/messages/components';
import { updateSettings, useSettings, useWalletView } from '@/store/store';

import { SegmentedControl } from './SegmentedControl';


/** Switches every screen between personal money, the family card or both. Hidden while wallets are off. */
export function WalletSwitcher() {
  const { wallets } = useSettings();
  const view = useWalletView();
  if (!wallets) return null;
  const options: { value: WalletView; label: string }[] = [
    { value: 'all', label: t('allWallets') },
    { value: 'personal', label: WALLET_LABELS.personal },
    { value: 'familia', label: WALLET_LABELS.familia },
  ];
  return (
    <SegmentedControl
      accessibilityLabel={t('wallet')}
      value={view}
      onChange={(walletView) => updateSettings({ walletView })}
      options={options}
    />
  );
}
