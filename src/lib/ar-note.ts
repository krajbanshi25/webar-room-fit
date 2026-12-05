/**
 * What to say under "View in your room" on a touch device that has neither
 * WebXR AR nor AR Quick Look. The advice depends on why it's missing: an
 * Android phone already in Chrome lacks ARCore, so "try Chrome" would be no
 * help there.
 */
export function unsupportedNote(userAgent: string, maxTouchPoints = 0): string {
  const android = /Android/i.test(userAgent);
  // iPadOS Safari reports itself as a Mac, so count touch points as well.
  const ios = /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

  if (android) {
    const otherBrowser = /SamsungBrowser|Firefox|EdgA|OPR\/|YaBrowser|UCBrowser|; wv\)/.test(userAgent);
    if (otherBrowser || !/Chrome\//.test(userAgent)) {
      return "To place it in your room, open this page in Chrome.";
    }
    return "This phone can't place things in your room from the browser. It needs Google Play Services for AR, which only some Android phones support.";
  }
  if (ios) return "To place it in your room, open this page in Safari.";
  return "This browser can't place things in your room. Try Chrome on Android, or Safari on iPhone.";
}
