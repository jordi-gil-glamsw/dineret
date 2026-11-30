import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { SheetHeader } from '@/components/SheetHeader';
import { useEncryptionStatus } from '@/crypto/encryption';
import { formatRecoveryCode } from '@/crypto/envelope';
import { useSession } from '@/features/account/session';
import { beginNewCode, beginSetup, resetAndBeginSetup, unlock, type PendingCode } from '@/features/encryption/flows';
import { confirm, shareText } from '@/lib/dialogs';
import { syncNow } from '@/sync/sync';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, space, sheetMaxWidth } from '@/theme/tokens';

/** Showing a new code, then checking it was saved, before it takes effect. */
type NewCode = { pending: PendingCode; step: 'show' | 'check'; purpose: 'setup' | 'replace' };

const lastGroup = (code: string) => code.slice(-4);

/** Ajustos → Xifratge: set up, unlock, or replace the recovery code of the account's encryption. */
export default function EncryptionSheet() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const userId = session?.user.id;
  const status = useEncryptionStatus(userId);
  const [newCode, setNewCode] = useState<NewCode | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // The status comes from the sync: make sure one has run.
  useEffect(() => {
    if (userId && status === 'unknown') void syncNow();
  }, [userId, status]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const show = (pending: PendingCode, purpose: NewCode['purpose']) => {
    setInput('');
    setDone(null);
    setNewCode({ pending, step: 'show', purpose });
  };

  if (!userId) {
    return (
      <Shell insets={insets.bottom}>
        <Intro title="Xifratge" text="Inicia sessió per xifrar les dades del teu compte." />
      </Shell>
    );
  }

  // ── A new code: show it, then check it was saved ──
  if (newCode) {
    const { pending, step, purpose } = newCode;
    if (step === 'show') {
      return (
        <Shell insets={insets.bottom} onCancel={() => setNewCode(null)}>
          <Intro
            title="El teu codi de recuperació"
            text="Desa’l en un lloc segur (un gestor de contrasenyes, o en paper). El necessitaràs per veure les dades en un dispositiu nou."
          />
          <View style={styles.codeBox}>
            <AppText selectable style={styles.code} accessibilityLabel={`Codi: ${pending.code.split('').join(' ')}`}>
              {pending.code}
            </AppText>
          </View>
          <Warning text="Ningú més el té, ni nosaltres. Si el perds i no tens cap dispositiu amb la sessió oberta, no podràs recuperar les dades." />
          <View style={styles.actions}>
            <Button label="Desa o comparteix el codi" variant="secondary" icon="share" onPress={() => shareText(`Codi de recuperació d’Ovia: ${pending.code}`)} />
            <Button label="Ja l’he desat" onPress={() => setNewCode({ ...newCode, step: 'check' })} />
          </View>
        </Shell>
      );
    }

    const matches = input.trim().toUpperCase() === lastGroup(pending.code);
    const commit = () =>
      run(async () => {
        const result = await pending.commit();
        setNewCode(null);
        if (result === 'exists') {
          setError('Un altre dispositiu ha activat el xifratge mentrestant. Introdueix el codi que hi vas obtenir.');
          return;
        }
        setDone(purpose === 'setup' ? 'Xifratge activat. Les dades s’estan tornant a desar xifrades.' : 'Codi nou desat. L’anterior ja no funciona.');
      });
    return (
      <Shell insets={insets.bottom} onCancel={() => setNewCode({ ...newCode, step: 'show' })} cancelLabel="Enrere">
        <Intro title="Comprova el codi" text="Escriu els 4 últims caràcters del codi que acabes de desar." />
        <TextInput
          value={input}
          onChangeText={(t) => setInput(t.replace(/[^0-9a-z]/gi, '').slice(0, 4))}
          placeholder="XXXX"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Els 4 últims caràcters del codi"
          autoFocus
          style={styles.codeInput}
        />
        <Button
          label={purpose === 'setup' ? 'Activa el xifratge' : 'Fes servir aquest codi'}
          onPress={commit}
          disabled={busy || !matches}
        />
        <ErrorText text={error} />
      </Shell>
    );
  }

  // ── Status ──
  let body: ReactNode;
  if (status === 'unknown') {
    body = <ActivityIndicator color={colors.textMuted} style={{ marginTop: space.xxl }} />;
  } else if (status === 'unavailable') {
    body = <Intro title="Xifratge" text="El servidor encara no està preparat per xifrar les dades." />;
  } else if (status === 'off') {
    body = (
      <>
        <Intro
          title="Xifra les teves dades"
          text="Els noms, imports, conceptes i notes es xifraran en aquest dispositiu abans d’enviar-los. Al servidor només hi haurà dades il·legibles: ni nosaltres les podrem veure."
        />
        <Warning text="Obtindràs un codi de recuperació. Sense el codi no podràs obrir les dades en un dispositiu nou. Un cop activat, el xifratge no es pot desactivar." />
        <Button
          label="Activa el xifratge"
          icon="lock"
          disabled={busy}
          onPress={async () => {
            const ok = await confirm(
              'Activar el xifratge',
              'Un cop activat no es pot desactivar. Si perds el codi de recuperació i no tens cap dispositiu amb la sessió oberta, les dades del núvol no es podran recuperar.',
              'Activa',
            );
            if (ok) await run(async () => show(await beginSetup(userId), 'setup'));
          }}
        />
      </>
    );
  } else if (status === 'locked') {
    const code = formatRecoveryCode(input);
    body = (
      <>
        <Intro
          title="Introdueix el codi de recuperació"
          text="Les dades del teu compte estan xifrades. Escriu el codi que vas desar quan vas activar el xifratge per veure-les en aquest dispositiu."
        />
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Codi de recuperació"
          style={[styles.codeInput, styles.codeInputLong]}
        />
        <Button
          label="Desbloqueja"
          onPress={() =>
            run(async () => {
              if (!code || !(await unlock(userId, code))) throw new Error('El codi no és correcte.');
              setInput('');
              setDone('Dispositiu desbloquejat. S’estan carregant les dades.');
            })
          }
          disabled={busy || !code}
        />
        <Button
          label="He perdut el codi"
          variant="ghost"
          disabled={busy}
          onPress={async () => {
            const ok = await confirm(
              'Començar de nou',
              'S’esborraran totes les dades del teu compte al núvol i es crearà un codi nou. Les dades que hi hagi en aquest dispositiu es tornaran a desar. Si tens un altre dispositiu amb la sessió oberta, millor genera-hi un codi nou des d’Ajustos → Xifratge.',
              'Esborra i comença de nou',
              true,
            );
            if (ok) await run(async () => show(await resetAndBeginSetup(userId), 'setup'));
          }}
        />
      </>
    );
  } else {
    body = (
      <>
        <Intro
          title="Dades xifrades"
          text="Les dades del teu compte es xifren en aquest dispositiu abans d’enviar-les. Al servidor no es poden llegir."
        />
        <Button
          label="Genera un codi de recuperació nou"
          variant="secondary"
          disabled={busy}
          onPress={async () => {
            const ok = await confirm(
              'Codi nou',
              'Es crearà un codi de recuperació nou i l’actual deixarà de funcionar.',
              'Continua',
            );
            if (ok) await run(async () => show(await beginNewCode(userId), 'replace'));
          }}
        />
      </>
    );
  }

  return (
    <Shell insets={insets.bottom}>
      {body}
      {done ? (
        <AppText variant="caption" color={colors.success} accessibilityRole="alert" style={styles.center}>
          {done}
        </AppText>
      ) : null}
      <ErrorText text={error} />
    </Shell>
  );
}

function Shell({
  children,
  insets,
  onCancel = () => router.back(),
  cancelLabel,
}: {
  children: ReactNode;
  insets: number;
  onCancel?: () => void;
  cancelLabel?: string;
}) {
  const styles = useStyles();
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title="Xifratge" onCancel={onCancel} cancelLabel={cancelLabel} />
      {children}
    </ScrollView>
  );
}

function Intro({ title, text }: { title: string; text: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.intro}>
      <AppText variant="largeTitle" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="body" color={colors.textMuted}>
        {text}
      </AppText>
    </View>
  );
}

function Warning({ text }: { text: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.warning}>
      <Icon name="lock" size={14} color={colors.textMuted} style={styles.warningIcon} />
      <AppText variant="small" color={colors.textMuted} style={{ flex: 1 }}>
        {text}
      </AppText>
    </View>
  );
}

function ErrorText({ text }: { text: string | null }) {
  const colors = useColors();
  const styles = useStyles();
  return text ? (
    <AppText variant="caption" color={colors.danger} accessibilityRole="alert" style={styles.center}>
      {text}
    </AppText>
  ) : null;
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  intro: { gap: space.sm },
  actions: { gap: space.md },
  center: { textAlign: 'center' },
  codeBox: { padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center' },
  code: { fontFamily: fonts.display, fontSize: 20, lineHeight: 30, letterSpacing: 1.5, textAlign: 'center', fontVariant: ['tabular-nums'] },
  warning: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingHorizontal: space.xs },
  warningIcon: { marginTop: 1 },
  codeInput: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 28,
    letterSpacing: 6,
    textAlign: 'center',
    paddingVertical: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  codeInputLong: { fontSize: 17, letterSpacing: 1 },
}));
