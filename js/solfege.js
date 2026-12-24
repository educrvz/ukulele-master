/* Portuguese-only note names for a learner whose saved state has `ptOnly: true`.
   The app writes every note as letter + Portuguese name, e.g. "A (Lá)", "Am (Lá menor)", "F9". For this learner the
   letters are removed from what is shown: "Lá", "Lá menor", "Fá9". Display only: saved data, ids and audio are untouched.
   Off for everyone else, so no other learner's screen changes. */
(() => {
  const NAME = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
  const ACC = { '#': '♯', '♯': '♯', b: '♭', '♭': '♭' };
  const PT = 'Dó|Ré|Mi|Fá|Sol|Lá|Si';
  // "A (Lá)", "Am (Lá menor)", "F9 (Fá com nona)", "C♯ (Dó sustenido)": keep what is inside the brackets.
  const PAIR = new RegExp('\\b[A-G][#♯b♭]?(?:m|maj7|add9|sus4|6|7|9)?\\s*\\(((?:' + PT + ')[^()]*)\\)', 'g');
  // A whole label that is just a chord or note symbol: "G", "F9", "Fadd9", "C7", "Am", "G6", "C♯".
  const SYMBOL = /^([A-G])([#♯b♭]?)(m(?!aj)|maj7|add9|sus4|6|7|9)?(6|7|9)?$/;
  // Letters in a row with separators: "G · C · E · A", "G–C–E–A", "F9 ↔ C7", "Blue + Green = F".
  const LIST = /(^|[\s(])((?:[A-G][#♯b♭]?(?:m|add9|6|7|9)?)(?:\s*[·•–—↔→+=,\/-]\s*(?:[A-G][#♯b♭]?(?:m|add9|6|7|9)?))+)(?=$|[\s).,:;!?])/g;
  // "corda A", "cordas G e C", "acorde F9", "nota E".
  const AFTER = /\b(cordas?|acordes?|notas?|tom de|em)\s+([A-G][#♯b♭]?(?:m|add9|6|7|9)?)(?![\wÀ-ÿ(])/g;

  const symbol = (s) => {
    const m = SYMBOL.exec(s);
    if (!m) return s;
    const [, letter, acc, q1, q2] = m;
    let out = NAME[letter] + (acc ? ACC[acc] : '');
    for (const q of [q1, q2]) {
      if (!q) continue;
      out += q === 'm' ? ' menor' : q === 'add9' ? '9' : q;
    }
    return out;
  };

  function convert(text) {
    if (!text || !/[A-G]/.test(text)) return text;
    let t = text.replace(PAIR, '$1');
    // The other order, "Sol (G)", "Mi (E)": drop the bracket.
    t = t.replace(new RegExp('((?:' + PT + ')[^()\\n]{0,14}?)\\s*\\([A-G][#♯b♭]?m?\\)', 'g'), '$1');
    if (/^\s*\([A-G][#♯b♭]?\)\s*$/.test(t)) return '';
    const bare = t.trim();
    if (SYMBOL.test(bare)) return t.replace(bare, symbol(bare));
    t = t.replace(LIST, (all, lead, run) => lead + run.replace(/[A-G][#♯b♭]?(?:m|add9|6|7|9)?/g, (x) => symbol(x)));
    t = t.replace(AFTER, (all, word, sym) => word + ' ' + symbol(sym));
    // Chord symbols that cannot be a Portuguese word, anywhere: "Verde · F9", "C7 · Dó com sétima". ("Em" is a word.)
    t = t.replace(/(^|[^\wÀ-ÿ])([A-G][#♯b♭]?(?:add9|maj7|m?[679]|(?<![E])m))(?![\wÀ-ÿ])/g, (all, lead, sym) => lead + symbol(sym));
    // A lone letter closing a label: "Azul + Verde = F".
    t = t.replace(/([=:]\s)([A-G][#♯b♭]?)$/, (all, lead, sym) => lead + symbol(sym));
    return t;
  }

  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE']);
  let observer = null;

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return fix(root);
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentNode && SKIP.has(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    const nodes = [];
    while (it.nextNode()) nodes.push(it.currentNode);
    nodes.forEach(fix);
  }

  // Diagrams print the letter and "(Sol)" as two separate labels; once the letter reads "Sol" the bracket is a repeat.
  const BRACKET = new RegExp('^\\s*\\((?:' + PT + ')[^()]*\\)\\s*$');

  function fix(node) {
    const before = node.nodeValue;
    const after = BRACKET.test(before) ? '' : convert(before);
    if (after !== before) node.nodeValue = after;
  }

  function set(on) {
    if (on && !observer) {
      observer = new MutationObserver((list) => {
        for (const m of list) {
          if (m.type === 'characterData') fix(m.target);
          else m.addedNodes.forEach(walk);
        }
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      document.documentElement.classList.add('pt-only');
      walk(document.body);
    } else if (!on && observer) {
      observer.disconnect();
      observer = null;
      document.documentElement.classList.remove('pt-only');
    }
  }

  window.UkeSolfege = { convert, set, active: () => Boolean(observer) };
})();
