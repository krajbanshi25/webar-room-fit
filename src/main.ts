import "@fontsource/instrument-serif/400.css";
import "./style.css";
import { openQuickLook, quickLookSupported } from "./ar/quicklook";
import { startPlacement, webxrSupported, type Placement } from "./ar/webxr";
import { unsupportedNote } from "./lib/ar-note";
import { CATALOG, type Piece } from "./lib/catalog";
import { dimensionLabel } from "./lib/recolor";
import { loadPiece, type LoadedPiece } from "./scene/models";
import { Viewer } from "./scene/viewer";
import { watchNetlifyBadge } from "./ui/badge";
import { $ } from "./ui/dom";
import { renderQr } from "./ui/qr";

watchNetlifyBadge();

const viewer = new Viewer($("viewport"));
void viewer.loadEnvironment(`${import.meta.env.BASE_URL}env/studio.jpg`);

// The chosen piece and fabric live in the URL, so a link (or the desktop QR
// code) opens the same thing on a phone.
const params = new URLSearchParams(location.search);
let index = Math.max(0, CATALOG.findIndex((p) => p.id === params.get("piece")));
const fabricChoice = new Map<string, number>();
if (params.has("fabric")) fabricChoice.set(CATALOG[index]!.id, Number(params.get("fabric")) || 0);

const size = (l: LoadedPiece) => dimensionLabel(l.size.x, l.size.z, l.size.y);

function syncUrl() {
  const piece = CATALOG[index]!;
  const q = new URLSearchParams({ piece: piece.id });
  const f = fabricChoice.get(piece.id);
  if (f) q.set("fabric", String(f));
  history.replaceState(null, "", `?${q}`);
}

// ---------- catalogue ----------

const list = $("pieces");
CATALOG.forEach((piece, i) => {
  const li = document.createElement("li");
  const b = document.createElement("button");
  b.type = "button";
  b.innerHTML = `<span class="num">${String(i + 1).padStart(2, "0")}</span><span class="pname">${piece.name}</span><span class="pcat">${piece.category}</span>`;
  b.onclick = () => void select(i);
  li.append(b);
  list.append(li);
});

let loadToken = 0;
async function select(i: number) {
  index = i;
  const piece = CATALOG[i]!;
  [...list.querySelectorAll("button")].forEach((b, j) => b.setAttribute("aria-current", String(j === i)));
  $("piece-category").textContent = piece.category;
  $("piece-name").textContent = piece.name;
  $("piece-blurb").textContent = piece.blurb;
  $("credit-author").textContent = piece.author;
  renderFabric(piece, null);
  syncUrl();

  const token = ++loadToken;
  const bar = $("viewer-loading");
  const timer = setTimeout(() => (bar.hidden = false), 150); // no flash for cached pieces
  try {
    const loaded = await loadPiece(piece, (f) => ($("viewer-progress").style.width = `${Math.round(f * 100)}%`));
    if (token !== loadToken) return;
    loaded.fabric?.set(fabricColor(piece));
    viewer.show(loaded);
    $("piece-size").textContent = size(loaded);
    renderFabric(piece, loaded);
  } catch (err) {
    console.error(err);
    if (token === loadToken) $("piece-size").textContent = "Couldn't load this one. Check your connection and pick it again.";
  } finally {
    clearTimeout(timer);
    if (token === loadToken) bar.hidden = true;
  }
}

function fabricColor(piece: Piece): string | null {
  return piece.fabric?.options[fabricChoice.get(piece.id) ?? 0]?.color ?? null;
}

function renderFabric(piece: Piece, loaded: LoadedPiece | null) {
  const set = $<HTMLFieldSetElement>("fabric");
  set.hidden = !piece.fabric;
  if (!piece.fabric) return;
  const chosen = fabricChoice.get(piece.id) ?? 0;
  $("fabric-label").textContent = piece.fabric.label;
  $("fabric-name").textContent = piece.fabric.options[chosen]!.name;
  const box = $("swatches");
  box.innerHTML = "";
  piece.fabric.options.forEach((opt, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch";
    b.title = opt.name;
    b.setAttribute("aria-label", opt.name);
    b.setAttribute("aria-pressed", String(i === chosen));
    b.dataset.original = String(opt.color === null);
    if (opt.color) b.style.setProperty("--c", opt.color);
    b.disabled = !loaded;
    b.onclick = () => {
      fabricChoice.set(piece.id, i);
      loaded?.fabric?.set(opt.color);
      renderFabric(piece, loaded);
      syncUrl();
    };
    box.append(b);
  });
}

$<HTMLInputElement>("show-dims").addEventListener("change", (e) => {
  viewer.setDimensionsVisible((e.target as HTMLInputElement).checked);
});

// ---------- view in your room ----------

const roomButton = $<HTMLButtonElement>("view-in-room");
const note = $("ar-note");
let mode: "webxr" | "quicklook" | "qr" = "qr";

async function detectMode() {
  if (await webxrSupported()) mode = "webxr";
  else if (quickLookSupported()) mode = "quicklook";
  else mode = "qr";
  const phone = matchMedia("(pointer: coarse)").matches;
  note.textContent = {
    webxr: "Opens your camera. Find a clear patch of floor first.",
    quicklook: "Opens in AR Quick Look. Point your iPhone at the floor.",
    qr: phone
      ? unsupportedNote(navigator.userAgent, navigator.maxTouchPoints)
      : "Room view needs a phone. You'll get a code to scan.",
  }[mode];
  // The QR code is for moving from a desktop to a phone. On a phone that
  // can't do AR it leads nowhere, so the note above is all it gets.
  roomButton.hidden = mode === "qr" && phone;
}
void detectMode();

let placement: Placement | null = null;

async function enterRoom() {
  const loaded = viewer.current;
  if (!loaded) return;
  if (mode === "quicklook") {
    roomButton.disabled = true;
    roomButton.textContent = "Preparing…";
    try {
      await openQuickLook(loaded.root, loaded.piece.id);
    } catch (err) {
      console.error(err);
      note.textContent = "Couldn't prepare the AR file. Try again, or reload the page.";
    } finally {
      roomButton.disabled = false;
      roomButton.textContent = "View in your room";
    }
    return;
  }
  if (mode === "qr") {
    renderQr($("qr"), location.href);
    $<HTMLDialogElement>("qr-dialog").showModal();
    return;
  }

  const overlay = $("xr-overlay");
  const hint = $("xr-hint");
  $("xr-name").textContent = loaded.piece.name;
  $("xr-size").textContent = size(loaded);
  overlay.hidden = false;
  viewer.setDimensionsVisible(false);
  viewer.pause(true);
  let placed = false;
  try {
    placement = await startPlacement({
      renderer: viewer.renderer,
      scene: viewer.scene,
      camera: viewer.camera,
      stage: viewer.stage,
      overlay,
      callbacks: {
        onSurface: (found) => {
          if (!placed) hint.textContent = found ? "Tap to put it here" : "Point your phone at the floor and move it slowly";
        },
        onPlaced: () => {
          placed = true;
          hint.textContent = "Tap somewhere else to move it. Twist with two fingers to turn it.";
        },
        onEnd: () => {
          overlay.hidden = true;
          placement = null;
          viewer.pause(false);
          viewer.setDimensionsVisible($<HTMLInputElement>("show-dims").checked);
          viewer.frameView(loaded.size);
        },
      },
    });
  } catch (err) {
    console.error(err);
    overlay.hidden = true;
    viewer.pause(false);
    note.textContent = "The AR session didn't start. Check that Chrome has camera access, then try again.";
  }
}

roomButton.addEventListener("click", () => void enterRoom());
$("xr-close").addEventListener("click", () => placement?.end());
$("xr-left").addEventListener("click", () => placement?.rotate(Math.PI / 12));
$("xr-right").addEventListener("click", () => placement?.rotate(-Math.PI / 12));

void select(index);

// Warm the cache with the rest of the catalogue once the first piece is up.
// Skipped when the browser asks to save data.
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
if (!saveData) {
  window.addEventListener("load", () => {
    setTimeout(() => CATALOG.forEach((p) => void loadPiece(p).catch(() => undefined)), 1500);
  });
}
