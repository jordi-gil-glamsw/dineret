import { Link, router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { AppLogo } from '@/components/AppLogo';
import { AppText } from '@/components/AppText';
import { BalanceBar } from '@/components/BalanceBar';
import { Button } from '@/components/Button';
import { PersonRow } from '@/components/PersonRow';
import { EmptyState, ListGroup, Screen, SectionHeader } from '@/components/Screen';
import { WalletSwitcher } from '@/components/WalletSwitcher';
import { sortNewestFirst } from '@/domain/balances';
import { formatMoney } from '@/domain/money';
import { DesktopHome } from '@/features/desktop/DesktopHome';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import { t } from '@/i18n/messages/home';
import { useContactsWithBalance, useMovements, useTotals } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

export default function HomeScreen() {
  const desktop = useIsDesktop();
  return desktop ? <DesktopHome /> : <MobileHome />;
}

function MobileHome() {
  const totals = useTotals();
  const people = useContactsWithBalance();
  const movements = useMovements();
  const colors = useColors();
  const styles = useStyles();

  const pending = useMemo(() => people.filter((p) => p.balance !== 0), [people]);
  const lastConcept = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of sortNewestFirst(movements)) if (!map.has(m.contactId)) map.set(m.contactId, m.concept);
    return map;
  }, [movements]);

  const [netInt, netDec] = formatMoney(totals.net, { sign: 'always', currency: false }).split(',');

  return (
    <Screen
      title="dineret"
      titleLeading={<AppLogo />}>
      <WalletSwitcher />

      {/* Hero card: tinted with the brand lime in both modes. */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <AppText variant="captionStrong" color={colors.heroMuted}>
            {t('netBalance')}
          </AppText>
          <View style={styles.badge}>
            <AppText variant="captionStrong" color={colors.onAccent}>
              {t('pendingPeople', { count: pending.length })}
            </AppText>
          </View>
        </View>
        <AppText
          variant="hero"
          color={colors.heroText}
          accessibilityLabel={t('netBalanceA11y', { amount: formatMoney(totals.net, { sign: 'always' }) })}>
          {netInt}
          <AppText variant="hero" color={colors.heroMuted}>
            ,{netDec} €
          </AppText>
        </AppText>
        <BalanceBar owedToMe={totals.owedToMe} iOwe={totals.iOwe} onHero />
        <View style={styles.splitLabels}>
          <View style={styles.splitItem}>
            <AppText variant="caption" color={colors.heroMuted}>
              {t('owedToMe')}
            </AppText>
            <AppText variant="heading" color={colors.heroOwedToMe}>
              {formatMoney(totals.owedToMe)}
            </AppText>
          </View>
          <View style={[styles.splitItem, styles.splitRight]}>
            <AppText variant="caption" color={colors.heroMuted}>
              {t('iOwe')}
            </AppText>
            <AppText variant="heading" color={colors.heroIOwe}>
              {formatMoney(totals.iOwe)}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          label={t('owedToMe')}
          icon="owedToMe"
          style={styles.action}
          onPress={() => router.push({ pathname: '/nou', params: { direction: 'owed' } })}
        />
        <Button
          label={t('iOwe')}
          icon="iOwe"
          variant="secondary"
          style={styles.action}
          onPress={() => router.push({ pathname: '/nou', params: { direction: 'owe' } })}
        />
      </View>

      <SectionHeader
        title={t('pending')}
        accessory={
          <Link href="/persones">
            <AppText variant="captionStrong" color={colors.accentText}>
              {t('seeAll')}
            </AppText>
          </Link>
        }
      />

      {pending.length === 0 ? (
        <EmptyState
          title={t('allClearTitle')}
          message={t('allClearMessage')}
        />
      ) : (
        <ListGroup>
          {pending.map((p) => (
            <PersonRow key={p.id} id={p.id} name={p.name} balance={p.balance} subtitle={lastConcept.get(p.id)} />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  hero: {
    backgroundColor: colors.hero,
    borderWidth: 1,
    borderColor: colors.heroBorder,
    borderRadius: radius.xxl,
    padding: space.xl + 2,
    gap: space.lg,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  splitLabels: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.md },
  splitItem: { gap: 2 },
  splitRight: { alignItems: 'flex-end' },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
}));
