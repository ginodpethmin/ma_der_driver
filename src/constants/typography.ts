import { StyleSheet, TextStyle } from 'react-native';

export const APP_FONTS = {
  outfit: 'Outfit-Regular',
  outfitLight: 'Outfit-Light',
  outfitRegular: 'Outfit-Regular',
  outfitMedium: 'Outfit-Medium',
  outfitSemiBold: 'Outfit-SemiBold',
  outfitBold: 'Outfit-Bold',
  outfitExtraBold: 'Outfit-ExtraBold',
  outfitBlack: 'Outfit-Black',
  gevora: 'Gevora',
} as const;

const TEXT_INDICATOR_KEYS = [
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'textTransform',
  'fontStyle',
  'includeFontPadding',
] as const;

function resolveOutfitFontForWeight(weight?: TextStyle['fontWeight']): string {
  const normalized = String(weight ?? '400').toLowerCase().trim();
  switch (normalized) {
    case '100':
    case '200':
    case '300':
    case 'light':
      return APP_FONTS.outfitLight;
    case '500':
    case 'medium':
      return APP_FONTS.outfitMedium;
    case '600':
    case 'semibold':
      return APP_FONTS.outfitSemiBold;
    case '700':
    case 'bold':
      return APP_FONTS.outfitBold;
    case '800':
    case 'heavy':
      return APP_FONTS.outfitExtraBold;
    case '900':
    case 'black':
      return APP_FONTS.outfitBlack;
    default:
      return APP_FONTS.outfitRegular;
  }
}

let isPatched = false;

/**
 * Installs Outfit as the default React Native StyleSheet font family across all text styles
 * so StyleSheet-based components match NativeWind Outfit/Gevora typography consistently.
 */
export function installDefaultAppFont(): void {
  if (isPatched) return;
  isPatched = true;

  const originalCreate = StyleSheet.create.bind(StyleSheet);
  (StyleSheet as any).create = <T extends Record<string, any>>(stylesObj: T): T => {
    if (!stylesObj || typeof stylesObj !== 'object') {
      return originalCreate(stylesObj);
    }

    const mapped: Record<string, any> = {};
    for (const [key, value] of Object.entries(stylesObj)) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const hasTextProp = TEXT_INDICATOR_KEYS.some((prop) => prop in value);
        const explicitFont = value.fontFamily;

        if (explicitFont || hasTextProp) {
          const cloned: Record<string, any> = { ...value };
          if (!cloned.fontFamily) {
            cloned.fontFamily = resolveOutfitFontForWeight(cloned.fontWeight);
          }
          // Avoid CoreText font-weight fallback overrides when explicitttf postscript font is specified.
          if ('fontWeight' in cloned) {
            delete cloned.fontWeight;
          }
          mapped[key] = cloned;
          continue;
        }
      }
      mapped[key] = value;
    }

    return originalCreate(mapped as T);
  };
}

// Execute immediately on module load before screen StyleSheets evaluate.
installDefaultAppFont();
