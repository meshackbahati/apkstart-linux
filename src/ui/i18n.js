'use strict';
/**
 * Lightweight English UI layer for the Linux build.
 *
 * The original application ships Simplified Chinese strings in the markup and
 * in dynamically inserted messages. Rewriting every call site would touch
 * several thousand lines, so this module translates rendered text and the
 * common attributes after each DOM change. Identifiers, element ids and the
 * values sent to the main process are never modified.
 *
 * The dictionary lives in src/core/strings.js and is shared with the main
 * process (system notifications) and the command line, so the translations
 * cannot drift apart. Load strings.js before this script.
 */
(function () {
  const shared = window.ApkStartStrings;
  if (!shared) return;
  const translateText = (v) => shared.translate(v);

  const done = new WeakSet();
  const attrs = ['title', 'placeholder', 'aria-label', 'alt'];

  function walk(root) {
    if (!root || done.has(root)) return;
    done.add(root);
    const nodeIterator = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const targets = [];
    while (nodeIterator.nextNode()) targets.push(nodeIterator.currentNode);
    for (const node of targets) {
      if (node.nodeType === 3) {
        if (node.nodeValue && /[\u4e00-\u9fff]/.test(node.nodeValue)) {
          const next = translateText(node.nodeValue);
          if (next !== node.nodeValue) node.nodeValue = next;
        }
      } else if (node.nodeType === 1) {
        for (const a of attrs) {
          const v = node.getAttribute && node.getAttribute(a);
          if (v && /[\u4e00-\u9fff]/.test(v)) node.setAttribute(a, translateText(v));
        }
        if (node.tagName === 'BUTTON' && node.childNodes.length === 1
            && node.firstChild.nodeType === 3 && /[\u4e00-\u9fff]/.test(node.firstChild.nodeValue)) {
          node.firstChild.nodeValue = translateText(node.firstChild.nodeValue);
        }
      }
    }
  }

  function install() {
    document.documentElement.lang = 'en';
    walk(document.body);
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (n.nodeType === 1) walk(n);
          else if (n.nodeType === 3 && /[\u4e00-\u9fff]/.test(n.nodeValue || '')) {
            n.nodeValue = translateText(n.nodeValue);
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install);
  } else {
    install();
  }
  window.ApkStartI18n = { translateText, install };
})();