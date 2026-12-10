// On-device background removal.
// Everything runs in the browser: a U2Net-family model (silueta) executed by
// onnxruntime-web (wasm). No server, no upload, no API key.

const MODEL_URL = new URL('../models/silueta.onnx', import.meta.url).href;
const ORT_DIR = new URL('../vendor/ort/', import.meta.url).href;
const MODEL_CACHE = 'dog-sticker-model-v2';
const INPUT_SIZE = 320;
const MAX_WORK = 900;

let ortLib = null;
let sessionPromise = null;
let modelPromise = null;
let sessionReadyFlag = false;
let modelProgress = 0;
let progressListener = null;

async function getOrt() {
  if (ortLib) return ortLib;
  const mod = await import(ORT_DIR + 'ort.wasm.min.mjs');
  const env = mod.env;
  env.wasm.wasmPaths = ORT_DIR;
  env.wasm.numThreads = self.crossOriginIsolated
    ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 2))
    : 1;
  env.logLevel = 'error';
  ortLib = mod;
  return mod;
}

async function cachedBlob(url) {
  if (!('caches' in self)) return null;
  try {
    const cache = await caches.open(MODEL_CACHE);
    const hit = await cache.match(url);
    return hit ? await hit.blob() : null;
  } catch {
    return null;
  }
}

async function saveToCache(url, blob) {
  if (!('caches' in self)) return;
  try {
    const cache = await caches.open(MODEL_CACHE);
    await cache.put(url, new Response(blob));
  } catch {
    /* quota or private mode: just skip caching */
  }
}

async function downloadWithProgress(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const total = Number(res.headers.get('content-length') || 0);
  if (!res.body || !total) {
    const blob = await res.blob();
    onProgress?.(1);
    return blob;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress?.(Math.min(0.999, received / total));
  }
  onProgress?.(1);
  return new Blob(chunks);
}

async function loadModel() {
  const blob = (await cachedBlob(MODEL_URL)) || (await downloadWithProgress(MODEL_URL, reportModelProgress));
  if (!blob.size) throw new Error('empty model');
  modelProgress = 1;
  return blob;
}

function reportModelProgress(p) {
  modelProgress = p;
  progressListener?.(p);
}

/** Sessions are shared between the idle preload and the first real cutout. */
async function prepareSession(onProgress) {
  const ort = await getOrt();
  if (!modelPromise) {
    modelPromise = loadModel().catch((err) => {
      modelPromise = null;
      throw err;
    });
  }
  const blob = await modelPromise;
  if (!sessionPromise) {
    sessionPromise = makeSession(ort, await blob.arrayBuffer()).catch((err) => {
      sessionPromise = null;
      throw err;
    });
    saveToCache(MODEL_URL, blob);
  }
  const session = await sessionPromise;
  sessionReadyFlag = true;
  onProgress?.(1);
  return { ort, session };
}

/** True once the model is loaded and a session exists (i.e. failures now come from inference). */
export function sessionReady() {
  return sessionReadyFlag;
}

/** Warm the engine in the background so the first photo feels instant. */
export function preload() {
  if (modelPromise || sessionPromise) return;
  const conn = navigator.connection || {};
  if (conn.saveData) return;
  if (/2g|3g/.test(conn.effectiveType || '')) return;
  prepareSession().catch(() => {});
}

function makeSession(ort, buffer) {
  return ort.InferenceSession.create(new Uint8Array(buffer), {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
}

/** Turn the model's 320×320 output into a soft alpha mask (0..1). */
function maskFromTensor(tensor) {
  const [, , h, w] = tensor.dims;
  const raw = tensor.data;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] < min) min = raw[i];
    if (raw[i] > max) max = raw[i];
  }
  const span = max - min || 1;
  const mask = new Float32Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = (raw[i] - min) / span;
  return { mask, w, h };
}

/** Drop speckles: keep the main blob and any other blob that is not tiny. */
function keepMainBlobs(mask, w, h) {
  const bin = new Uint8Array(w * h);
  for (let i = 0; i < bin.length; i++) bin[i] = mask[i] > 0.3 ? 1 : 0;

  const labels = new Int32Array(w * h);
  const areas = [0];
  const stack = new Int32Array(w * h);
  let next = 0;

  for (let start = 0; start < bin.length; start++) {
    if (!bin[start] || labels[start]) continue;
    next += 1;
    let sp = 0;
    stack[sp++] = start;
    labels[start] = next;
    let area = 0;
    while (sp > 0) {
      const p = stack[--sp];
      area++;
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0 && bin[p - 1] && !labels[p - 1]) { labels[p - 1] = next; stack[sp++] = p - 1; }
      if (x < w - 1 && bin[p + 1] && !labels[p + 1]) { labels[p + 1] = next; stack[sp++] = p + 1; }
      if (y > 0 && bin[p - w] && !labels[p - w]) { labels[p - w] = next; stack[sp++] = p - w; }
      if (y < h - 1 && bin[p + w] && !labels[p + w]) { labels[p + w] = next; stack[sp++] = p + w; }
    }
    areas[next] = area;
  }

  if (next <= 1) return mask;

  let largest = 0;
  for (let i = 1; i <= next; i++) largest = Math.max(largest, areas[i]);
  const keep = new Uint8Array(next + 1);
  for (let i = 1; i <= next; i++) keep[i] = areas[i] >= Math.max(48, largest * 0.02) ? 1 : 0;

  const out = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    const l = labels[i];
    if (l && keep[l]) out[i] = mask[i];
  }
  return out;
}

function canvasFromImage(image, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const w = Math.max(1, Math.round(image.width * scale));
  const h = Math.max(1, Math.round(image.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, w, h);
  return c;
}

function cropToSubject(canvas, pad = 4) {
  const w = canvas.width;
  const h = canvas.height;
  const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return canvas;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  out.getContext('2d').drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);
  return out;
}

/**
 * @param {HTMLImageElement|ImageBitmap} image
 * @param {(stage: {phase: string, progress?: number}) => void} onProgress
 * @returns {Promise<HTMLCanvasElement>} transparent, cropped subject
 */
export async function cutout(image, onProgress = () => {}) {
  onProgress({ phase: 'engine' });
  progressListener = (p) => onProgress({ phase: 'model', progress: p });
  if (modelProgress > 0 && modelProgress < 1) progressListener(modelProgress);
  let prepared;
  try {
    prepared = await prepareSession();
  } finally {
    progressListener = null;
  }
  const { ort, session } = prepared;

  onProgress({ phase: 'cut' });
  const size = INPUT_SIZE;
  const src = document.createElement('canvas');
  src.width = size;
  src.height = size;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(image, 0, 0, size, size);
  const px = sctx.getImageData(0, 0, size, size).data;

  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * size * size);
  for (let i = 0; i < size * size; i++) {
    for (let c = 0; c < 3; c++) {
      input[c * size * size + i] = (px[i * 4 + c] / 255 - mean[c]) / std[c];
    }
  }

  // let the loading bar paint before the (blocking) inference call
  await new Promise((r) => requestAnimationFrame(() => r()));

  const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, size, size]) };
  const results = await session.run(feeds);
  const out = results[session.outputNames[0]];
  let { mask, w: mw, h: mh } = maskFromTensor(out);
  mask = keepMainBlobs(mask, mw, mh);

  // mask → alpha canvas at model resolution
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = mw;
  maskCanvas.height = mh;
  const mctx = maskCanvas.getContext('2d');
  const mdata = mctx.createImageData(mw, mh);
  for (let i = 0; i < mask.length; i++) {
    const v = Math.round(mask[i] * 255);
    mdata.data[i * 4] = 255;
    mdata.data[i * 4 + 1] = 255;
    mdata.data[i * 4 + 2] = 255;
    mdata.data[i * 4 + 3] = v;
  }
  mctx.putImageData(mdata, 0, 0);

  // upscale to working resolution and use as the alpha channel
  const work = canvasFromImage(image, MAX_WORK);
  const w = work.width;
  const h = work.height;
  const wctx = work.getContext('2d', { willReadFrequently: true });

  const alphaLayer = document.createElement('canvas');
  alphaLayer.width = w;
  alphaLayer.height = h;
  const actx = alphaLayer.getContext('2d');
  actx.imageSmoothingEnabled = true;
  actx.imageSmoothingQuality = 'high';
  actx.drawImage(maskCanvas, 0, 0, w, h);
  const alpha = actx.getImageData(0, 0, w, h).data;

  const img = wctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const a = alpha[i * 4 + 3] / 255;
    // slight contrast so fur edges stay crisp but not crunchy
    const t = Math.min(1, Math.max(0, (a - 0.14) / 0.66));
    d[i * 4 + 3] = Math.round((t * t * (3 - 2 * t)) * 255);
  }
  wctx.putImageData(img, 0, 0);

  return cropToSubject(work);
}

/** Chamfer distance (in px) from every background pixel to the nearest subject pixel. */
export function distanceField(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const INF = 1e6;
  const dist = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) dist[i] = data[i * 4 + 3] > 120 ? 0 : INF;

  const A = 1;
  const B = Math.SQRT2;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      let v = dist[i];
      if (v === 0) continue;
      if (x > 0) { const c = dist[i - 1] + A; if (c < v) v = c; }
      if (y > 0) {
        const up = i - w;
        let c = dist[up] + A; if (c < v) v = c;
        if (x > 0) { c = dist[up - 1] + B; if (c < v) v = c; }
        if (x < w - 1) { c = dist[up + 1] + B; if (c < v) v = c; }
      }
      dist[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      const i = row + x;
      let v = dist[i];
      if (v === 0) continue;
      if (x < w - 1) { const c = dist[i + 1] + A; if (c < v) v = c; }
      if (y < h - 1) {
        const dn = i + w;
        let c = dist[dn] + A; if (c < v) v = c;
        if (x < w - 1) { c = dist[dn + 1] + B; if (c < v) v = c; }
        if (x > 0) { c = dist[dn - 1] + B; if (c < v) v = c; }
      }
      dist[i] = v;
    }
  }
  return { dist, w, h };
}
