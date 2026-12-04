import * as Linking from 'expo-linking';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { createSessionFromUrl } from '@/features/account/oauth';
import { completeOnboarding } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';

/** Gives up waiting for the link after this long and just goes home. */
const TIMEOUT_MS = 4000;

/**
 * Target of pagaret://auth/callback: an email link or the Google redirect opening the app.
 * Reads the session from the URL, then goes home (SyncManager takes over from there).
 * On web the Supabase client reads the URL by itself.
 */
export default function AuthCallback() {
  const url = Linking.useURL();
  const colors = useColors();
  const styles = useStyles();
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      if (!cancelled) setDone(true);
    };
    const timer = setTimeout(finish, TIMEOUT_MS);
    if (url) {
      // Signed in from an email link: the welcome screen is over. Errors (e.g. the Google flow already
      // used these tokens, and the account sheet finishes it) are not fatal: just go home.
      createSessionFromUrl(url)
        .then(completeOnboarding)
        .catch(() => {})
        .finally(finish);
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url]);

  if (done) return <Redirect href="/" />;
  return (
    <View style={styles.root}>
      <ActivityIndicator color={colors.accentText} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
}));
