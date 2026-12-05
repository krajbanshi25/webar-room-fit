import { describe, expect, it } from "vitest";
import { unsupportedNote } from "../src/lib/ar-note";

const UA = {
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidSamsung:
    "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  androidFirefox: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
  androidWebView:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  ipadAsMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15",
  windowsTablet:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

describe("unsupportedNote", () => {
  it("doesn't tell Chrome on Android to try Chrome", () => {
    const note = unsupportedNote(UA.androidChrome, 5);
    expect(note).not.toMatch(/Chrome/);
    expect(note).toMatch(/Google Play Services for AR/);
  });

  it("sends other Android browsers to Chrome", () => {
    for (const ua of [UA.androidSamsung, UA.androidFirefox, UA.androidWebView]) {
      expect(unsupportedNote(ua, 5)).toBe("To place it in your room, open this page in Chrome.");
    }
  });

  it("sends iPhone and iPad browsers to Safari", () => {
    expect(unsupportedNote(UA.iphoneChrome, 5)).toMatch(/in Safari\.$/);
    expect(unsupportedNote(UA.ipadAsMac, 5)).toMatch(/in Safari\.$/);
  });

  it("keeps the general advice for a Mac without touch and other devices", () => {
    expect(unsupportedNote(UA.ipadAsMac, 0)).toMatch(/Try Chrome on Android, or Safari on iPhone/);
    expect(unsupportedNote(UA.windowsTablet, 10)).toMatch(/Try Chrome on Android, or Safari on iPhone/);
  });
});
