/* GOAT r180 bootstrap (WebGL variant) — sets up window.THREE / renderer / shader
   factory, then injects the classic game script (assets/game-*.js) unchanged in
   global semantics. Renderer params are exact copies of the original r128
   construction arguments in world.html / golf.html. */
/* v4.9: アセット版数トークン。firebase の assets 30日キャッシュに対し、版上げ時は
   この値と HTML 側の ?v= を差し替えることで全アセットを確実に入れ替える（単一の変更点）。
   v4.89: 版数を種類ごとに分離した。従来は版上げのたびに無変更のテクスチャ/GLB
   （読み込み分で約13MB）まで ?v= が変わって再ダウンロードされていたため、
   無変更ファイルの URL は前版と同一に保ってキャッシュを効かせる
   （three 本体の ?v=4.81 凍結と同型）。運用ルール:
   - ASSET_V : リリース版数。boot-common.js 自体の変更に伴い毎版上げる。
   - BIN_V   : テクスチャ/GLB 用。テクスチャ/GLB を変更した版でのみ上げる。
   - SCRIPT_V: game-*.js 用。変更したファイルの値だけ上げる。
   - diag-overlay.js の ?v=（HTML 側）も、変更した版でのみ上げる。 */
const ASSET_V = '4.94'; /* v4.94: リリース版数（キャッシュ分離） */
const BIN_V = '4.88'; /* v4.91: GLB と無変更テクスチャは v4.88 と同一 URL のまま（無変更） */
const SCRIPT_V = { 'assets/game-golf.js': '4.93', 'assets/game-world.js': '4.93' }; /* v4.93: 両ファイルとも重複テクスチャ共有化で変更 */
/* v4.91: テクスチャ別の版数上書き。再圧縮などで中身を変えたテクスチャだけを
   ここに載せ、そのファイルだけ URL を変える（他は BIN_V のままキャッシュ命中）。
   運用ルール: テクスチャを変更した版では、その名前の値をその版数に更新する。
   GLB を変更した場合は従来どおり BIN_V を上げる。 */
const TEX_V = { 'ball_nrm': '4.91', 'bark_map': '4.91', 'bark_nrm': '4.91', 'cloud': '4.91', 'eye': '4.91', 'grass_detail': '4.91', 'grass_nrm': '4.91', 'grass_rgh': '4.91', 'head_decham': '4.91', 'head_junbo': '4.91', 'head_map': '4.91', 'head_matuya': '4.91', 'head_mcilro': '4.91', 'head_tiiger': '4.91', 'head_watu': '4.91', 'leaf_map': '4.91', 'leaf_nrm': '4.91', 'pants_map': '4.91', 'pants_nrm': '4.91', 'pants_rgh': '4.91', 'sand_detail': '4.91', 'sand_nrm': '4.91', 'shirt_nrm': '4.91', 'shirt_rgh': '4.91', 'skin_decham': '4.91', 'skin_junbo': '4.91', 'skin_map': '4.91', 'skin_matuya': '4.91', 'skin_mcilro': '4.91', 'skin_nrm': '4.91', 'skin_rgh': '4.91', 'skin_tiiger': '4.91', 'skin_watu': '4.91', 'stone_map': '4.91', 'stone_nrm': '4.91', 'stone_rgh': '4.91', 'water_nrm': '4.91' };
window.__GOAT_AV__ = ASSET_V;
window.__GOAT_BV__ = BIN_V;
window.__GOAT_SV__ = SCRIPT_V;
window.__GOAT_TV__ = TEX_V;

import * as THREE_NS from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// r128 color-pipeline parity: see boot-common-webgpu.js note.
THREE_NS.ColorManagement.enabled = false;

function inject(src) {
  const s = document.createElement('script');
  /* v4.89: game-*.js はファイルごとの SCRIPT_V で読み込む（無変更なら前版と同一 URL） */
  const sv = SCRIPT_V[src] || ASSET_V;
  s.src = src + (src.indexOf('?') === -1 ? '?v=' : '&v=') + sv;
  s.onload = function () {
    // The game script was injected after parsing; if lifecycle events already
    // fired, re-dispatch so game listeners registered late are not lost.
    if (document.readyState === 'complete') {
      document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true }));
      window.dispatchEvent(new Event('load'));
    } else if (document.readyState === 'interactive') {
      document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true }));
    }
  };
  document.body.appendChild(s);
}

/* Small on-screen badge so the player can see which backend is actually
   live (added for the WebGPU/WebGL comparison builds). World pages centre
   it (their top-left is occupied by the area panel); golf pages pin it to
   the top-left (their top-centre carries the hole banner). */
function engineLabel(backend) {
  if (backend === 'webgpu') return '描画: WebGPU';
  if (backend && backend.indexOf('explicit') >= 0) return '描画: WebGL（フォールバック）';
  if (backend && backend.indexOf('auto-fallback') >= 0) return '描画: WebGL（自動切替）';
  if (backend === 'webgl') return '描画: WebGL';
  return '描画: ' + backend;
}
function showEngineBadge(info, gameSrc) {
  try {
    var d = document.createElement('div');
    d.id = 'engineBadge';
    d.textContent = engineLabel(info.backend);
    var world = (gameSrc || '').indexOf('world') >= 0;
    d.style.cssText = 'position:fixed;top:6px;z-index:90;background:rgba(8,10,22,.72);color:#ffd875;border:1px solid rgba(255,216,117,.45);border-radius:999px;font-size:10.5px;font-weight:700;letter-spacing:.04em;padding:2px 8px;pointer-events:none;font-family:sans-serif;' +
      (world ? 'left:50%;transform:translateX(-50%);' : 'left:8px;');
    (document.body || document.documentElement).appendChild(d);
  } catch (e) {}
}

export async function boot(opts) {
  const THREE = Object.assign({}, THREE_NS, { GLTFLoader: GLTFLoader });
  window.THREE = THREE;
  window.MeshoptDecoder = MeshoptDecoder;
  window.__GOAT_ENGINE__ = { variant: 'webgl-r180', backend: 'webgl', adapter: null, error: null };
  /* v4.44: #engineBadge（「描画: WebGL」ピル）の常駐表示をやめる。
     ワールド（phone）で HUD に重なり、対戦（phone）では SCORE パネル左上に重なっていたため。
     同じ描画方式の情報はタイトル画面の #engineChip に残る。
     engineLabel / showEngineBadge の関数定義自体は残す（最小差分）。 */
  window.__GOAT_SHADER__ = function (name, desc) { return new THREE.ShaderMaterial(desc); };
  window.__GOAT_RENDERER__ = new THREE.WebGLRenderer(opts.params);
  console.log('[GOAT engine] variant=webgl-r180 backend=webgl');
  try { await Promise.race([MeshoptDecoder.ready, new Promise(function (r) { setTimeout(r, 3000); })]); } catch (e) {}
  inject(opts.gameSrc);
}
