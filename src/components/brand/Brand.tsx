// The participant's RUVIA logo files, used as supplied (cropped only; never recoloured or regenerated).
// Symbol: transparent PNG, 320×254. Full logo: 560×522 with a white background, so it always sits on a
// white plate, in dark mode too (V2.1 treatment). Dark-mode navigation shows the symbol only.
export const SYMBOL_SRC = '/brand/ruvia-symbol.png';
export const FULL_LOGO_SRC = '/brand/ruvia-full-logo.png';

export function BrandSymbol({ width = 40, height = 32 }: { width?: number; height?: number }) {
  return <img src={SYMBOL_SRC} alt="RUVIA" width={width} height={height} />;
}

// RUVIA-003: the full logo appears only in the landing footer and in Settings, so it loads when it nears the
// viewport instead of competing with the hero for bandwidth (149 kB). The file itself is unchanged.
export function FullLogo({ width, height }: { width: number; height: number }) {
  return <img src={FULL_LOGO_SRC} alt="RUVIA logo" width={width} height={height} loading="lazy" decoding="async" />;
}
