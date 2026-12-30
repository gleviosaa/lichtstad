// Override detection for hybrids, desktop previews and browser checks.
const override = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('touch');
export const touchMode = override !== null ? override === '1' :
  typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches));
