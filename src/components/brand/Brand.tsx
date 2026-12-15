// The participant's RUVIA logo files, used as supplied (cropped only; never recoloured or regenerated).
// RUVIA-005 (owner-approved D4): the app loads proportional downscales of the masters, sized for 3× screens:
// symbol 120×95 (shown at 40×32), full logo 336×313 (shown at most 103×96). The masters stay unchanged in
// public/brand/ (ruvia-symbol.png 320×254, ruvia-full-logo.png 560×522) and at the repository root.
// The full logo has a white background, so it always sits on a white plate, in dark mode too (V2.1 treatment).
// Dark-mode navigation shows the symbol only.
export const SYMBOL_SRC = '/brand/ruvia-symbol-120.png';
export const FULL_LOGO_SRC = '/brand/ruvia-full-logo-336.png';

export function BrandSymbol({ width = 40, height = 32 }: { width?: number; height?: number }) {
  return <img src={SYMBOL_SRC} alt="RUVIA" width={width} height={height} />;
}

// RUVIA-003: the full logo appears only in the landing footer and in Settings, so it loads when it nears the
// viewport instead of competing with the hero for bandwidth.
export function FullLogo({ width, height }: { width: number; height: number }) {
  return <img src={FULL_LOGO_SRC} alt="RUVIA logo" width={width} height={height} loading="lazy" decoding="async" />;
}
