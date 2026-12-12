import { Image } from 'expo-image';
import { Linking, Platform, Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { glam } from '@/config/glam';
import { t } from '@/i18n/messages/glam';
import { useScheme } from '@/theme/theme';

/**
 * "Powered by Glam Software" badge (Glam Apps badge guide, v1.7).
 *
 * - `inline` (16 high): desktop sidebar footer and Ajustos › About.
 * - `stacked` (160 wide): welcome and sign-in screens.
 *
 * The official SVGs from Figma (assets/glam/) are used unchanged: colour on light backgrounds, white
 * on dark ones (the guide asks to swap the file, never to recolour it). Tapping opens the Glam Apps
 * page in the system browser (a new tab on web). The touch area is at least 44 pt / 48 dp even
 * though the badge itself is smaller.
 */

const SOURCES = {
  inline: {
    light: require('../../assets/glam/powered-by-glam-inline-color.svg'),
    dark: require('../../assets/glam/powered-by-glam-inline-white.svg'),
  },
  stacked: {
    light: require('../../assets/glam/powered-by-glam-stacked-color.svg'),
    dark: require('../../assets/glam/powered-by-glam-stacked-white.svg'),
  },
} as const;

// Artboard sizes of the Figma components, scaled to the guide's recommended size.
const SIZES = {
  inline: { width: 195, height: 16 },
  stacked: { width: 160, height: (160 * 24) / 136 },
} as const;

const MIN_TOUCH = Platform.OS === 'android' ? 48 : 44;
const LABEL = 'Powered by Glam Software';

export function PoweredByGlam({
  variant,
  style,
}: {
  variant: keyof typeof SOURCES;
  style?: StyleProp<ViewStyle>;
}) {
  const scheme = useScheme();
  return (
    <Pressable
      onPress={() => Linking.openURL(glam.poweredByUrl)}
      accessibilityRole="link"
      accessibilityLabel={Platform.OS === 'web' ? t('a11yLabelWeb') : LABEL}
      style={[{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center' }, style]}>
      <Image
        source={SOURCES[variant][scheme]}
        style={SIZES[variant]}
        contentFit="contain"
        alt={LABEL}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </Pressable>
  );
}
