// Override detection for hybrids, desktop previews and browser checks.
const override = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('touch');
export const touchMode = override !== null ? override === '1' :
  typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 &&
      (matchMedia('(hover: none)').matches || /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent))));

// Resolve before setting the temporary recovery URL. This never changes controls or game rules.
export const compact3D = touchMode && typeof location !== 'undefined' && new URLSearchParams(location.search).get('lite') === '1';
