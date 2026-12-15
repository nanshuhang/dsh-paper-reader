/**
 * All visual styles for the reader. Everything chrome-shaped uses the host's
 * `--dsw-alias-*` tokens so light/dark themes switch with the rest of DSH;
 * the paper page itself stays white (it is document artwork), and highlight
 * colors are intentionally literal because they mark the document.
 */
export const STYLES = `
.pr-root {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
}
.pr-root *, .pr-root *::before, .pr-root *::after { box-sizing: border-box; }
.pr-root button, .pr-root input, .pr-root textarea { font: inherit; }
.pr-root button { cursor: pointer; }
.pr-root button:disabled { cursor: default; opacity: .45; }

.pr-toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  min-height: 42px;
  padding: 5px 7px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-specific-sidebar-fill);
}
.pr-toolbar-title {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0 3px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: .01em;
}
.pr-toolgroup { display: inline-flex; align-items: center; gap: 1px; flex: 0 0 auto; }
.pr-divider { width: 1px; height: 17px; margin: 0 3px; background: var(--dsw-alias-border-l1); flex: 0 0 auto; }
.pr-iconbtn {
  display: inline-grid;
  place-items: center;
  width: 27px;
  height: 27px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
}
.pr-iconbtn:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.pr-iconbtn:focus-visible, .pr-primary:focus-visible, .pr-ghost:focus-visible, .pr-count:focus-visible, .pr-drop:focus-visible, .pr-pageinput:focus-visible, .pr-textarea:focus-visible, .pr-anno-item:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.pr-pagetext { min-width: 0; font-size: 10.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.pr-pageinput {
  width: 30px;
  height: 22px;
  padding: 0 2px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  text-align: center;
  font-size: 10.5px;
  outline: none;
}
.pr-pageinput:focus { border-color: var(--dsw-alias-brand-primary); }
.pr-zoomtext { min-width: 34px; text-align: center; font-size: 10px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.pr-count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 6px;
  border-radius: 6px;
  font-size: 10.5px;
  color: var(--dsw-alias-label-secondary);
}
.pr-count:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.pr-count-label { display: none; }
.pr-root:not(.is-narrow-440) .pr-count-label { display: inline; }

.pr-scroller {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  background: var(--dsw-alias-bg-base);
}
.pr-pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-height: 100%;
  padding: 14px 12px 28px;
}
.pr-page {
  position: relative;
  flex: 0 0 auto;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, .14), 0 10px 28px rgba(15, 23, 42, .07);
}
.pr-page canvas { position: absolute; inset: 0; display: block; }
.pr-status {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #fff;
  color: #697386;
  font-size: 11px;
  text-align: center;
}
.pr-status-error { color: var(--dsw-alias-state-error-primary); }
.pr-spinner {
  width: 17px;
  height: 17px;
  border: 2px solid rgba(100, 116, 139, .22);
  border-top-color: var(--dsw-alias-brand-primary);
  border-radius: 50%;
  animation: pr-spin .75s linear infinite;
}
@keyframes pr-spin { to { transform: rotate(360deg); } }

/* PDF.js text layer: transparent glyphs over the canvas so native selection
   stays aligned with the rendered page. */
.pr-textlayer {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  line-height: 1;
  text-align: initial;
  text-size-adjust: none;
  forced-color-adjust: none;
  transform-origin: 0 0;
  caret-color: transparent;
}
.pr-textlayer span, .pr-textlayer br {
  position: absolute;
  color: transparent;
  white-space: pre;
  cursor: text;
  transform-origin: 0% 0%;
}
.pr-textlayer span::selection, .pr-textlayer br::selection { background: rgba(47, 111, 237, .28); }
.pr-textlayer .endOfContent { display: block; position: absolute; inset: 100% 0 0; z-index: -1; cursor: default; user-select: none; }
.pr-textlayer:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }

.pr-annolayer { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.pr-anno {
  position: absolute;
  border-radius: 2px;
  background: rgba(255, 207, 32, .38);
  mix-blend-mode: multiply;
}
.pr-anno.is-note { background: rgba(74, 144, 226, .25); border-bottom: 1.5px solid rgba(47, 111, 237, .55); }
.pr-anno.is-selected { background: rgba(255, 173, 20, .55); }
.pr-anno.is-flash { background: rgba(47, 111, 237, .42); animation: pr-flash 1.5s ease-out; }
@keyframes pr-flash { 0%, 35% { box-shadow: 0 0 0 2px rgba(47, 111, 237, .8); } 100% { box-shadow: 0 0 0 0 rgba(47, 111, 237, 0); } }

.pr-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 320px;
  padding: 28px 18px;
  text-align: center;
}
.pr-empty-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 13px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-brand-primary);
}
.pr-empty h3 { margin: 2px 0 0; font-size: 13.5px; font-weight: 650; }
.pr-empty p { max-width: 310px; margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.6; }
.pr-drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  max-width: 360px;
  min-height: 120px;
  padding: 18px;
  border: 1.5px dashed var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: var(--dsw-specific-sidebar-fill);
  color: var(--dsw-alias-label-secondary);
  text-align: center;
  transition: border-color .12s ease, background .12s ease;
}
.pr-drop.is-drag { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); }
.pr-drop strong { font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-primary); }

.pr-primary, .pr-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 29px;
  padding: 4px 11px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}
.pr-primary { border: 1px solid transparent; background: var(--dsw-alias-brand-primary); color: #fff; }
.pr-primary:hover { filter: brightness(1.05); }
.pr-ghost { border: 1px solid var(--dsw-alias-border-l1); background: transparent; color: var(--dsw-alias-label-primary); }
.pr-ghost:hover { background: var(--dsw-alias-bg-layer-2); }

.pr-lib { display: flex; flex: 1; flex-direction: column; min-height: 0; }
.pr-lib-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 0 0 auto;
  padding: 9px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-specific-sidebar-fill);
}
.pr-lib-title { display: flex; align-items: center; gap: 7px; min-width: 0; font-size: 12.5px; font-weight: 650; }
.pr-lib-body { flex: 1; min-height: 0; overflow: auto; padding: 10px; }
.pr-lib-body.is-empty { display: flex; flex-direction: column; justify-content: center; }
.pr-recent {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  text-align: left;
}
.pr-recent:hover { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l2); }
.pr-recent:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.pr-recent-icon { display: grid; place-items: center; width: 32px; height: 36px; flex: 0 0 auto; border-radius: 7px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary); }
.pr-recent-main { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 1px; }
.pr-recent-label { font-size: 9px; font-weight: 650; letter-spacing: .05em; text-transform: uppercase; color: var(--dsw-alias-brand-primary); }
.pr-recent-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 600; }
.pr-recent-desc { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; color: var(--dsw-alias-label-secondary); }
.pr-list { display: flex; flex-direction: column; gap: 7px; margin-top: 10px; }
.pr-paper {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  text-align: left;
}
.pr-paper:hover { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l2); }
.pr-paper-open { display: flex; align-items: center; gap: 9px; flex: 1; min-width: 0; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; }
.pr-paper-open:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; border-radius: 6px; }
.pr-paper-cover {
  display: grid;
  place-items: center;
  width: 30px;
  height: 36px;
  flex: 0 0 auto;
  border-radius: 4px;
  background: #fff;
  color: #5b6b86;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, .09);
}
.pr-paper-main { display: flex; flex: 1; min-width: 0; flex-direction: column; }
.pr-paper-title { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 600; }
.pr-paper-meta { display: block; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; color: var(--dsw-alias-label-secondary); }
.pr-paper-actions { display: flex; align-items: center; gap: 1px; flex: 0 0 auto; }
.pr-empty-library { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 18px 8px; text-align: center; }
.pr-empty-library h3 { margin: 0; font-size: 13px; }
.pr-empty-library p { max-width: 300px; margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.6; }
.pr-warning {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 0 9px;
  padding: 7px 8px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, transparent);
  border-radius: 7px;
  color: var(--dsw-alias-state-warn-primary);
  font-size: 10.5px;
  line-height: 1.45;
}
.pr-reader-warning { flex: 0 0 auto; margin: 6px 8px 0; }
.pr-drop-overlay { position: absolute; inset: 42px 8px 8px; z-index: 60; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; border: 2px dashed var(--dsw-alias-brand-primary); border-radius: 12px; background: color-mix(in srgb, var(--dsw-alias-bg-overlay) 92%, transparent); color: var(--dsw-alias-brand-primary); font-size: 12px; pointer-events: none; }

.pr-menu {
  position: fixed;
  z-index: 10050;
  display: flex;
  align-items: center;
  gap: 1px;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-overlay);
  box-shadow: 0 10px 30px rgba(15, 23, 42, .22), 0 1px 3px rgba(15, 23, 42, .16);
  backdrop-filter: blur(10px);
}
.pr-menu button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  white-space: nowrap;
}
.pr-menu button:hover { background: var(--dsw-alias-bg-layer-2); }
.pr-menu button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -1px; }
.pr-menu-sep { width: 1px; height: 16px; margin: 0 2px; background: var(--dsw-alias-border-l1); }

.pr-backdrop {
  position: absolute;
  inset: 0;
  z-index: 10060;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, .38);
}
.pr-modal {
  display: flex;
  flex-direction: column;
  gap: 9px;
  width: min(420px, 100%);
  max-height: min(560px, 90vh);
  padding: 14px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 24px 60px rgba(15, 23, 42, .3);
}
.pr-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.pr-modal h3 { margin: 0; font-size: 13px; font-weight: 650; }
.pr-modal-label { font-size: 10px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--dsw-alias-label-secondary); }
.pr-quote {
  max-height: 96px;
  overflow: auto;
  padding: 8px 9px;
  border-left: 3px solid var(--dsw-alias-brand-primary);
  border-radius: 0 6px 6px 0;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.pr-textarea {
  width: 100%;
  min-height: 112px;
  max-height: 40vh;
  padding: 8px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  resize: vertical;
  outline: none;
  font-size: 12px;
  line-height: 1.55;
}
.pr-textarea:focus { border-color: var(--dsw-alias-brand-primary); }
.pr-modal-actions { display: flex; justify-content: flex-end; gap: 7px; margin-top: 1px; }

.pr-sheet {
  position: absolute;
  top: 42px;
  right: 0;
  bottom: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  width: min(315px, 100%);
  border-left: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: -10px 0 28px rgba(15, 23, 42, .14);
}
.pr-sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.pr-sheet-title { font-size: 12px; font-weight: 650; }
.pr-sheet-tabs { display: flex; gap: 3px; flex: 0 0 auto; padding: 5px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.pr-sheet-tabs button { flex: 1; height: 26px; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 10.5px; }
.pr-sheet-tabs button:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.pr-sheet-tabs button.is-active { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font-weight: 600; }
.pr-sheet-tabs button:focus-visible, .pr-outline-item:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -1px; }
.pr-sheet-body { flex: 1; min-height: 0; overflow: auto; }
.pr-outline-item { display: flex; align-items: flex-start; gap: 8px; width: 100%; padding: 7px 10px; border: 0; border-bottom: 1px solid var(--dsw-alias-border-l1); background: transparent; color: var(--dsw-alias-label-primary); text-align: left; font-size: 10.5px; line-height: 1.45; }
.pr-outline-item:hover, .pr-outline-item.is-active { background: var(--dsw-alias-bg-layer-2); }
.pr-outline-item > span:first-child { flex: 0 0 auto; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.pr-outline-item > span:last-child { min-width: 0; overflow-wrap: anywhere; }
.pr-anno-item { display: flex; gap: 8px; padding: 9px 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); cursor: pointer; }
.pr-anno-item:hover { background: var(--dsw-alias-bg-layer-2); }
.pr-anno-open { display: flex; align-items: flex-start; gap: 8px; flex: 1; min-width: 0; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; }
.pr-anno-open:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; border-radius: 6px; }
.pr-anno-swatch { width: 3px; flex: 0 0 auto; border-radius: 3px; background: #f2c200; }
.pr-anno-swatch.is-note { background: #4a90e2; }
.pr-anno-main { display: flex; flex: 1; min-width: 0; flex-direction: column; }
.pr-anno-meta { display: flex; align-items: center; gap: 5px; font-size: 9.5px; color: var(--dsw-alias-label-secondary); }
.pr-anno-quote { display: -webkit-box; overflow: hidden; margin-top: 3px; -webkit-line-clamp: 3; -webkit-box-orient: vertical; font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-primary); white-space: pre-wrap; overflow-wrap: anywhere; }
.pr-anno-note { display: -webkit-box; overflow: hidden; margin-top: 4px; -webkit-line-clamp: 3; -webkit-box-orient: vertical; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary); white-space: pre-wrap; overflow-wrap: anywhere; }
.pr-anno-del { flex: 0 0 auto; align-self: flex-start; color: var(--dsw-alias-label-secondary); }
.pr-anno-del:hover { color: var(--dsw-alias-state-error-primary); background: transparent; }
.pr-sheet-empty { padding: 30px 18px; text-align: center; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.6; }

.pr-toast {
  position: absolute;
  left: 50%;
  bottom: 16px;
  z-index: 10070;
  max-width: calc(100% - 28px);
  padding: 7px 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 10px 28px rgba(15, 23, 42, .22);
  font-size: 11px;
  line-height: 1.45;
  text-align: center;
  transform: translateX(-50%);
  animation: pr-toast-in .16s ease-out;
}
.pr-toast.is-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent); color: var(--dsw-alias-state-error-primary); }
@keyframes pr-toast-in { from { opacity: 0; transform: translate(-50%, 5px); } to { opacity: 1; transform: translate(-50%, 0); } }

.pr-loading {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 240px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
}
.pr-error {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 260px;
  padding: 24px;
  text-align: center;
}
.pr-error-icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 11px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-state-error-primary); }
.pr-error h3 { margin: 0; font-size: 13px; }
.pr-error p { max-width: 310px; margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.6; }
.pr-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

.pr-root.is-narrow-440 .pr-zoomtext, .pr-root.is-narrow-440 .pr-pagetext { display: none; }
.pr-root.is-narrow-380 .pr-zoomgroup .pr-iconbtn:last-child, .pr-root.is-narrow-380 .pr-toolbar-upload { display: none; }
.pr-root.is-narrow-360 .pr-toolbar { gap: 1px; padding-inline: 4px; }
.pr-root.is-narrow-360 .pr-toolbar-title { font-size: 12px; }
.pr-root.is-narrow-360 .pr-menu button span { display: none; }
.pr-root.is-narrow-360 .pr-menu button { width: 28px; justify-content: center; padding: 0; }
@media (prefers-reduced-motion: reduce) {
  .pr-root *, .pr-root *::before, .pr-root *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
`

/**
 * Styles for the “Ask in conversation” handover.
 *
 * They live outside `.pr-root` on purpose: the compact chip renders in the
 * host composer, which is not part of the reader's DOM, so these rules have
 * to stand on their own. They are injected by the component that uses them,
 * so they disappear with it.
 */
export const ASK_STYLES = `
.prx-chip, .prx-card { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; }
.prx-chip *, .prx-card * { box-sizing: border-box; }
.prx-chip button, .prx-card button { font: inherit; cursor: pointer; }

/* Compact chip under the conversation composer input. */
.prx-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 74%;
  margin: 0 10px 3px;
  padding: 4px 5px 4px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
}
.prx-chip-bar { flex: 0 0 auto; width: 2px; align-self: stretch; min-height: 14px; border-radius: 1px; background: rgba(74, 144, 226, .7); }
.prx-chip-title { flex: 0 1 auto; min-width: 0; max-width: 46%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.prx-chip-quote {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-secondary);
  font-family: Georgia, "Times New Roman", "Songti SC", serif;
}
.prx-chip-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
  padding: 2px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  white-space: nowrap;
}
.prx-chip-btn:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.prx-chip-btn.is-icon { min-width: 24px; min-height: 24px; padding: 3px; }
.prx-chip-btn:focus-visible, .prx-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }

/* Fuller card pinned inside the reader panel. */
.prx-card {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 4px 14px -6px rgba(0, 0, 0, .28);
  font-size: 11px;
}
.prx-bar { flex: 0 0 auto; width: 2px; align-self: stretch; min-height: 30px; border-radius: 1px; background: rgba(74, 144, 226, .7); }
.prx-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.prx-src { font-size: 9.5px; font-weight: 600; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.prx-quote {
  font-family: Georgia, "Times New Roman", "Songti SC", serif;
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--dsw-alias-label-primary);
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.prx-actions { flex: 0 0 auto; display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
.pr-root.is-narrow-440 .prx-card { flex-direction: column; }
.pr-root.is-narrow-440 .prx-actions { width: 100%; }
.prx-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 7px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  white-space: nowrap;
}
.prx-btn:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.prx-chip-btn, .prx-btn { min-height: 24px; }
.prx-btn.is-icon { min-width: 24px; min-height: 24px; padding: 4px; }

/* The strip that carries the card inside the reader. */
.prx-strip {
  flex: 0 0 auto;
  padding: 8px 10px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
}
`
