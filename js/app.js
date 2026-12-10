import { STRINGS, MEMES, STAMP_LABELS, FILENAMES } from './i18n.js?v=2';
import { cutout, distanceField, preload, sessionReady } from './segment.js?v=2';
import { STAMPS, stampCanvas } from './stamps.js?v=2';

const $ = (sel) => document.querySelector(sel);
const els = {
  stage: $('#stage'),
  preview: $('#preview'),
  plate: $('#plate'),
  ring: $('#ring'),
  stageNote: $('#stageNote'),
  canvas: $('#canvas'),
  empty: $('#empty'),
  loading: $('#loading'),
  loadBar: $('#loadBar'),
  loadText: $('#loadText'),
  bgDots: $('#bgDots'),
  tabs: $('#tabs'),
  borderRange: $('#borderRange'),
  borderVal: $('#borderVal'),
  swatches: $('#swatches'),
  stampGrid: $('#stampGrid'),
  selectedTools: $('#selectedTools'),
  stampSize: $('#stampSize'),
  stampSizeVal: $('#stampSizeVal'),
  deleteStamp: $('#deleteStamp'),
  memeChips: $('#memeChips'),
  customText: $('#customText'),
  textPos: $('#textPos'),
  textSize: $('#textSize'),
  textSizeVal: $('#textSizeVal'),
  saveBtn: $('#saveBtn'),
  shareBtn: $('#shareBtn'),
  newBtn: $('#newBtn'),
  fileInput: $('#fileInput'),
  keyringSwitch: $('#keyringSwitch'),
  keyringHint: $('#keyringHint'),
  ringStyleField: $('#ringStyleField'),
  ringStyle: $('#ringStyle'),
  keyringOrder: $('#keyringOrder'),
};

const state = {
  lang: 'ko',
  cutout: null,
  field: null,
  stamps: [],
  selected: null,
  border: 28,
  color: '#ffffff',
  text: '',
  textPos: 'bottom',
  textScale: 1,
  bg: 'checker',
  keyring: false,
  ring: 'd',
};

const FONT_STACK = "'Pretendard', 'Pretendard Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'Noto Sans CJK KR', sans-serif";
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ------------------------------------------------------------------ i18n */

function t(key) {
  return STRINGS[state.lang][key] ?? STRINGS.ko[key] ?? key;
}

function applyLang(lang, { rebuild = true } = {}) {
  state.lang = lang;
  document.documentElement.lang = lang;
  const title = STRINGS[lang]?.docTitle || STRINGS.ko.docTitle;
  if (title) document.title = title;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = t(el.dataset.i18n);
    // keep the markup's own text if a string is missing (e.g. a cached older bundle)
    if (value && value !== el.dataset.i18n) el.textContent = value;
  });
  els.customText.placeholder = t('customPlaceholder');
  els.saveBtn.textContent = t('save');
  els.shareBtn.textContent = t('share');
  els.newBtn.setAttribute('aria-label', t('newPhoto'));
  els.newBtn.title = t('newPhoto');

  document.querySelectorAll('.lang button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  });

  updateBorderLabel();
  updateKeyring();
  if (rebuild) {
    buildMemeChips();
    buildStampGrid();
    if (state.selected) showStampTools();
    render();
  }
  try {
    localStorage.setItem('dogsticker.lang', lang);
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ tools */

function toast(message, ms = 2600) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('show'), ms);
}

function showLoading(phase, progress) {
  els.loading.hidden = false;
  const track = els.loadBar.parentElement;
  if (phase === 'model' && typeof progress === 'number') {
    track.classList.remove('indeterminate');
    els.loadBar.style.width = Math.round(progress * 100) + '%';
    els.loadText.textContent = t('loadingModelPct').replace('{pct}', Math.round(progress * 100));
  } else {
    track.classList.add('indeterminate');
    els.loadBar.style.width = '40%';
    els.loadText.textContent = phase === 'cut' ? t('loadingCut') : t('loadingEngine');
  }
}

function hideLoading() {
  els.loading.hidden = true;
}

/* ------------------------------------------------------------------ chips */

function buildMemeChips() {
  const items = [{ text: '', label: state.lang === 'ko' ? '없음' : 'None' }].concat(
    MEMES[state.lang].map((text) => ({ text, label: text })),
  );
  els.memeChips.innerHTML = '';
  for (const item of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (item.text === state.text ? ' active' : '');
    b.textContent = item.label;
    b.dataset.text = item.text;
    b.addEventListener('click', () => {
      state.text = item.text;
      els.customText.value = item.text;
      buildMemeChips();
      render();
    });
    els.memeChips.appendChild(b);
  }
  const active = els.memeChips.querySelector('.chip.active');
  if (active) {
    els.memeChips.scrollLeft = active.offsetLeft - (els.memeChips.clientWidth - active.clientWidth) / 2;
  }
}

function buildStampGrid() {
  els.stampGrid.innerHTML = '';
  const labels = STAMP_LABELS[state.lang];
  for (const stamp of STAMPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stamp-btn';
    btn.dataset.id = stamp.id;
    const thumb = document.createElement('canvas');
    thumb.width = 60;
    thumb.height = 60;
    thumb.getContext('2d').drawImage(stampCanvas(stamp.id, 128), 0, 0, 60, 60);
    const label = document.createElement('span');
    label.textContent = labels[stamp.id] || stamp.id;
    btn.appendChild(thumb);
    btn.appendChild(label);
    btn.addEventListener('click', () => addStamp(stamp));
    els.stampGrid.appendChild(btn);
  }
}

/* ------------------------------------------------------------------ stamps */

function addStamp(def) {
  if (!state.cutout) {
    toast(t('noSticker'));
    return;
  }
  const stamp = {
    id: def.id,
    x: def.defaultX,
    y: def.defaultY,
    scale: 1,
    base: def.defaultSize,
  };
  state.stamps.push(stamp);
  state.selected = stamp;
  showStampTools();
  render();
  if (state.stamps.length === 1) toast(t('hintDrag'));
}

/* ------------------------------------------------------------------ keyring mockup */

const PLATE_PAD = { x: 12, top: 26, bottom: 14 };

function layoutPlate() {
  if (!state.cutout || !state.keyring) {
    els.plate.style.width = '';
    els.plate.style.height = '';
    els.plate.style.padding = '';
    return;
  }
  const cs = getComputedStyle(els.preview);
  const availW = els.preview.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const availH = els.preview.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (availW <= 0 || availH <= 0) return;

  const geo = geometry();
  const innerW = availW - PLATE_PAD.x * 2;
  const innerH = availH - PLATE_PAD.top - PLATE_PAD.bottom;
  const ratio = geo.W / geo.H;
  let w = innerW;
  let h = w / ratio;
  if (h > innerH) {
    h = innerH;
    w = h * ratio;
  }

  els.plate.style.width = `${Math.round(w + PLATE_PAD.x * 2)}px`;
  els.plate.style.height = `${Math.round(h + PLATE_PAD.top + PLATE_PAD.bottom)}px`;
  els.plate.style.padding = `${PLATE_PAD.top}px ${PLATE_PAD.x}px ${PLATE_PAD.bottom}px`;
}

function updateKeyring() {
  const on = state.keyring && !!state.cutout;
  els.stage.classList.toggle('is-keyring', on);
  els.preview.classList.toggle('is-keyring', on);
  els.ring.hidden = !on;
  els.ring.dataset.style = state.ring;
  els.stageNote.hidden = !on;
  els.ringStyleField.hidden = !on;
  els.ringStyle.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.ring === state.ring);
  });
  els.keyringSwitch.setAttribute('aria-checked', String(on));
  els.keyringSwitch.setAttribute('aria-label', t('keyringPreview'));
  els.keyringSwitch.disabled = !state.cutout;
  els.keyringOrder.disabled = !state.cutout;
  els.keyringHint.textContent = state.cutout ? t('keyringHint') : t('keyringNoPhoto');
  layoutPlate();
}

function showStampTools() {
  els.selectedTools.hidden = !state.selected;
  if (state.selected) {
    els.stampSize.value = String(Math.round(state.selected.scale * 100));
    els.stampSizeVal.textContent = Math.round(state.selected.scale * 100) + '%';
  }
}

function stampSizePx(stamp) {
  return stamp.base * stamp.scale * state.cutout.width;
}

/* ------------------------------------------------------------------ geometry */

function geometry() {
  const cut = state.cutout;
  const maxSide = Math.max(cut.width, cut.height);
  const thickness = state.border > 0 ? Math.round((state.border / 60) * 0.085 * maxSide) : 0;
  const gap = Math.max(4, Math.round(maxSide * 0.012));
  const pad = thickness + gap;

  let fontSize = 0;
  let textH = 0;
  const text = state.text.trim();
  if (text) {
    fontSize = Math.round(Math.min(maxSide * 0.21, Math.max(cut.width * 0.165, 14)) * state.textScale);
    textH = Math.round(fontSize * 1.42);
  }

  const W = cut.width + pad * 2;
  const H = cut.height + pad * 2 + textH;
  const subjY = pad + (state.textPos === 'top' ? textH : 0);
  return { thickness, gap, pad, fontSize, textH, W, H, subjY, maxSide, text };
}

/* ------------------------------------------------------------------ painting */

function paintBorder(ctx, geo) {
  const cut = state.cutout;
  const t = geo.thickness;
  if (t <= 0 || !state.field) return;

  const { dist, w, h } = state.field;
  const img = ctx.createImageData(cut.width, cut.height);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const a = t + 0.5 - dist[i];
    const v = a <= 0 ? 0 : a >= 1 ? 255 : Math.round(a * 255);
    d[i * 4] = 255;
    d[i * 4 + 1] = 255;
    d[i * 4 + 2] = 255;
    d[i * 4 + 3] = v;
  }

  const layer = document.createElement('canvas');
  layer.width = cut.width + t * 2;
  layer.height = cut.height + t * 2;
  const lctx = layer.getContext('2d');
  lctx.putImageData(img, t, t);
  lctx.globalCompositeOperation = 'source-in';
  lctx.fillStyle = state.color;
  lctx.fillRect(0, 0, layer.width, layer.height);

  ctx.drawImage(layer, geo.gap, geo.subjY - t);
}

function paintText(ctx, geo) {
  if (!geo.text) return;
  const cut = state.cutout;
  const maxWidth = cut.width * 1.02;

  let size = geo.fontSize;
  ctx.font = `800 ${size}px ${FONT_STACK}`;
  let measured = ctx.measureText(geo.text).width;
  if (measured > maxWidth) {
    size = Math.max(10, Math.floor((size * maxWidth) / measured));
    ctx.font = `800 ${size}px ${FONT_STACK}`;
    measured = ctx.measureText(geo.text).width;
  }

  const cx = geo.W / 2;
  const cy =
    state.textPos === 'top'
      ? geo.pad + geo.textH * 0.5
      : geo.H - geo.pad - geo.textH * 0.5 + size * 0.06;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(4, Math.round(size * 0.2));
  ctx.strokeStyle = '#111114';
  ctx.strokeText(geo.text, cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(geo.text, cx, cy);
  ctx.restore();
}

function paintStamps(ctx, geo, withSelection) {
  for (const stamp of state.stamps) {
    const size = stampSizePx(stamp);
    const x = geo.pad + stamp.x * state.cutout.width;
    const y = geo.subjY + stamp.y * state.cutout.height;
    const img = stampCanvas(stamp.id, 256);
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);

    if (withSelection && stamp === state.selected) {
      const pad = size * 0.06;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 7]);
      ctx.strokeRect(x - size / 2 - pad, y - size / 2 - pad, size + pad * 2, size + pad * 2);
      ctx.strokeStyle = 'rgba(17,17,20,0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([9, 7]);
      ctx.strokeRect(x - size / 2 - pad, y - size / 2 - pad, size + pad * 2, size + pad * 2);
      ctx.restore();
    }
  }
}

function paint(target, { selection = true } = {}) {
  if (!state.cutout) return null;
  const geo = geometry();
  target.width = geo.W;
  target.height = geo.H;
  const ctx = target.getContext('2d');
  ctx.clearRect(0, 0, geo.W, geo.H);

  paintBorder(ctx, geo);
  ctx.drawImage(state.cutout, geo.pad, geo.subjY);
  paintStamps(ctx, geo, selection);
  paintText(ctx, geo);
  return geo;
}

function render() {
  if (!state.cutout) {
    els.canvas.classList.add('hide');
    return;
  }
  els.canvas.classList.remove('hide');
  paint(els.canvas, { selection: true });
  layoutPlate();
}

/* ------------------------------------------------------------------ loading a photo */

function loadImage(file) {
  return new Promise((resolve, reject) => {
    if ('createImageBitmap' in window) {
      createImageBitmap(file, { imageOrientation: 'from-image' })
        .then(resolve)
        .catch(() => fallback());
    } else {
      fallback();
    }
    function fallback() {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('image'));
      };
      img.src = url;
    }
  });
}

async function useFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  els.empty.classList.add('hide');
  showLoading('engine');

  let image;
  try {
    image = await loadImage(file);
  } catch (err) {
    console.error(err);
    toast(t('imageError'), 3600);
    if (!state.cutout) els.empty.classList.remove('hide');
    hideLoading();
    els.fileInput.value = '';
    return;
  }

  try {
    const cutCanvas = await cutout(image, ({ phase, progress }) => showLoading(phase, progress));

    state.cutout = cutCanvas;
    state.field = distanceField(cutCanvas);
    state.stamps = [];
    state.selected = null;
    state.text = '';
    els.customText.value = '';

    els.saveBtn.disabled = false;
    els.newBtn.hidden = false;
    showStampTools();
    updateKeyring();
    buildMemeChips();
    render();
    updateShare();
  } catch (err) {
    console.error(err);
    const modelStage = !sessionReady();
    toast(modelStage ? t('modelError') : t('cutError'), 4000);
    if (!state.cutout) els.empty.classList.remove('hide');
  } finally {
    hideLoading();
    els.fileInput.value = '';
  }
}

/* ------------------------------------------------------------------ export */

async function buildBlob() {
  const canvas = document.createElement('canvas');
  paint(canvas, { selection: false });
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('encode');
  return blob;
}

function updateShare() {
  const canShare =
    typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && !!state.cutout;
  els.shareBtn.hidden = !canShare;
}

async function save() {
  if (!state.cutout) return;
  try {
    const blob = await buildBlob();
    const name = FILENAMES[state.lang];
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 8000);
    toast(IS_IOS ? t('saveHintIOS') : t('saved'));
  } catch (err) {
    console.error(err);
    toast(t('saveFail'));
  }
}

async function share() {
  if (!state.cutout) return;
  try {
    const blob = await buildBlob();
    const file = new File([blob], FILENAMES[state.lang], { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: t('appName') });
    } else {
      await save();
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.error(err);
    toast(t('saveFail'));
  }
}

/* ------------------------------------------------------------------ pointer: drag stamps */

let drag = null;

function canvasPoint(ev) {
  const rect = els.canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) * els.canvas.width) / rect.width,
    y: ((ev.clientY - rect.top) * els.canvas.height) / rect.height,
  };
}

function hitTest(pt) {
  const geo = geometry();
  for (let i = state.stamps.length - 1; i >= 0; i--) {
    const stamp = state.stamps[i];
    const size = stampSizePx(stamp);
    const x = geo.pad + stamp.x * state.cutout.width;
    const y = geo.subjY + stamp.y * state.cutout.height;
    if (Math.abs(pt.x - x) <= size / 2 && Math.abs(pt.y - y) <= size / 2) return stamp;
  }
  return null;
}

els.canvas.addEventListener('pointerdown', (ev) => {
  if (!state.cutout) return;
  const pt = canvasPoint(ev);
  const stamp = hitTest(pt);
  state.selected = stamp;
  showStampTools();
  if (stamp) {
    els.canvas.setPointerCapture(ev.pointerId);
    drag = { stamp, dx: pt.x - (geometry().pad + stamp.x * state.cutout.width), dy: pt.y - (geometry().subjY + stamp.y * state.cutout.height) };
  }
  render();
});

els.canvas.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const pt = canvasPoint(ev);
  const geo = geometry();
  drag.stamp.x = Math.min(1.2, Math.max(-0.2, (pt.x - drag.dx - geo.pad) / state.cutout.width));
  drag.stamp.y = Math.min(1.2, Math.max(-0.2, (pt.y - drag.dy - geo.subjY) / state.cutout.height));
  render();
});

function endDrag(ev) {
  if (!drag) return;
  drag = null;
  try {
    els.canvas.releasePointerCapture(ev.pointerId);
  } catch {
    /* ignore */
  }
}
els.canvas.addEventListener('pointerup', endDrag);
els.canvas.addEventListener('pointercancel', endDrag);

/* ------------------------------------------------------------------ ui wiring */

els.empty.addEventListener('click', () => els.fileInput.click());
els.newBtn.addEventListener('click', () => els.fileInput.click());
els.fileInput.addEventListener('change', () => useFile(els.fileInput.files?.[0]));

els.tabs.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-tab]');
  if (!btn) return;
  els.tabs.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b === btn);
    b.setAttribute('aria-selected', String(b === btn));
  });
  document.querySelectorAll('.panel').forEach((p) => {
    p.hidden = p.dataset.panel !== btn.dataset.tab;
  });
});

els.bgDots.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-bg]');
  if (!btn) return;
  state.bg = btn.dataset.bg;
  els.stage.dataset.bg = state.bg;
  els.bgDots.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
});

function updateBorderLabel() {
  els.borderVal.textContent = state.border === 0 ? (state.lang === 'ko' ? '없음' : 'None') : String(state.border);
}

els.borderRange.addEventListener('input', () => {
  state.border = Number(els.borderRange.value);
  updateBorderLabel();
  render();
});

els.swatches.addEventListener('click', (ev) => {
  const btn = ev.target.closest('.swatch');
  if (!btn) return;
  state.color = btn.dataset.color;
  els.swatches.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s === btn));
  render();
});

els.stampSize.addEventListener('input', () => {
  if (!state.selected) return;
  state.selected.scale = Number(els.stampSize.value) / 100;
  els.stampSizeVal.textContent = Math.round(state.selected.scale * 100) + '%';
  render();
});

els.deleteStamp.addEventListener('click', () => {
  if (!state.selected) return;
  state.stamps = state.stamps.filter((s) => s !== state.selected);
  state.selected = null;
  showStampTools();
  render();
});

els.customText.addEventListener('input', () => {
  state.text = els.customText.value.slice(0, 18);
  els.memeChips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.dataset.text === state.text));
  render();
});

els.textPos.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-pos]');
  if (!btn) return;
  state.textPos = btn.dataset.pos;
  els.textPos.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
  render();
});

els.keyringSwitch.addEventListener('click', () => {
  if (!state.cutout) return;
  state.keyring = !state.keyring;
  updateKeyring();
});

els.ringStyle.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-ring]');
  if (!btn) return;
  state.ring = btn.dataset.ring;
  updateKeyring();
});

els.keyringOrder.addEventListener('click', () => {
  if (!state.cutout) {
    toast(t('keyringNoPhoto'));
    return;
  }
  toast(t('keyringSoon'), 3800);
});

els.textSize.addEventListener('input', () => {
  state.textScale = Number(els.textSize.value) / 100;
  els.textSizeVal.textContent = Math.round(state.textScale * 100) + '%';
  render();
});

els.saveBtn.addEventListener('click', save);
els.shareBtn.addEventListener('click', share);

let plateTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(plateTimer);
  plateTimer = setTimeout(layoutPlate, 80);
});

document.querySelectorAll('.lang button').forEach((btn) => {
  btn.addEventListener('click', () => applyLang(btn.dataset.lang));
});

// drag & drop / paste on desktop
['dragover', 'drop'].forEach((type) => {
  document.addEventListener(type, (ev) => {
    ev.preventDefault();
    if (type === 'drop') useFile(ev.dataTransfer?.files?.[0]);
  });
});
document.addEventListener('paste', (ev) => {
  const item = Array.from(ev.clipboardData?.items || []).find((i) => i.type.startsWith('image/'));
  if (item) useFile(item.getAsFile());
});

/* ------------------------------------------------------------------ boot */

(function boot() {
  let saved = null;
  try {
    saved = localStorage.getItem('dogsticker.lang');
  } catch {
    /* ignore */
  }
  const nav = (navigator.language || 'en').toLowerCase();
  const initial = saved || (nav.startsWith('ko') ? 'ko' : 'en');
  els.borderVal.textContent = String(state.border);
  applyLang(initial);
  updateShare();

  // warm the cutout engine while the user is still picking a photo
  setTimeout(() => preload(), 1800);
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
    // a freshly installed worker reloads the page once, so a new version shows straight away
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
  }
})();
