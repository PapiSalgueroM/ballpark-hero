import assert from 'node:assert/strict';

// WebKit can paint white native chrome over a dark theme background even
// when the computed foreground and background pass contrast checks.
export async function checkPickers(list) {
  const results = await list.evaluateAll(nodes => nodes.map(el => {
    const style = getComputedStyle(el);
    const luminance = color => {
      const [red, green, blue] = color.match(/[\d.]+/g).map(component => {
        const n = Number(component) / 255;
        return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      });
      return red * 0.2126 + green * 0.7152 + blue * 0.0722;
    };
    const bg = luminance(style.backgroundColor);
    const fg = luminance(style.color);
    return {
      painted: (style.appearance || style.webkitAppearance) === 'none' && !style.backgroundColor.startsWith('rgba'),
      contrast: (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05),
    };
  }));
  assert.ok(results.length > 0 && results.every(r => r.painted && r.contrast >= 4.5), JSON.stringify(results));
  return results.length;
}
