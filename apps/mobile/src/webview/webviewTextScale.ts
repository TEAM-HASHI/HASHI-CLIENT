export const normalizeWebViewTextScale = (fontScale: number) =>
  Number.isFinite(fontScale) ? Math.max(1, fontScale) : 1

export const getWebViewTextScaleScript = (
  webUrl: string,
  fontScale: number,
) => {
  const origin = new URL(webUrl).origin
  const scale = normalizeWebViewTextScale(fontScale)

  return `
    (function () {
      if (window.top !== window || location.origin !== ${JSON.stringify(origin)}) return;
      function applyScale() {
        const root = document.documentElement;
        root.style.setProperty('--hashi-ios-webview-text-scale', '${scale}');
        root.toggleAttribute('data-hashi-ios-large-text', ${scale > 1});
      }
      if (document.documentElement) applyScale();
      else document.addEventListener('DOMContentLoaded', applyScale, { once: true });
    })();
    true;
  `
}
