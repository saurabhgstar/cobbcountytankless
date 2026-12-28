import { FONTS } from "./defs";
/** Dark or white text, whichever is easier to read on the color. */
export const onColor = (hex: string) => { const l = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); const L = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; return 1.05 / (L + 0.05) >= (L + 0.05) / 0.06 ? "#ffffff" : "#0d1b2c"; };
export const themeVars = (t: any): Record<string, string> => ({
  "--dark": t.dark, "--on-dark": onColor(t.dark), "--light": t.light, "--tint": t.tint, "--accent": t.accent, "--on-accent": onColor(t.accent), "--cold": t.cold, "--ink": t.ink,
  "--head": `${FONTS[t.headFont] ?? FONTS.archivo}, system-ui, sans-serif`, "--text": `${FONTS[t.bodyFont] ?? FONTS.instrument}, system-ui, sans-serif`,
  "--hw": `${t.headWidth}%`, "--hb": String(t.headWeight), "--scale": String(t.scale / 100), "--base": `${t.base}px`, "--r": `${t.radius}px`, "--btn-r": t.buttonShape === "pill" ? "999px" : `${t.radius}px`, "--sp": String(t.space / 100),
});
