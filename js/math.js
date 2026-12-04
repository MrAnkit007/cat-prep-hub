// Maths rendering helper.
// Tries KaTeX when it loaded; otherwise falls back to clean styled
// plain text. Never shows raw LaTeX source on screen.
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Convert a plain formula string (x^2, sqrt(x), a/b, 1/2, x_1, unicode
  // superscripts) into LaTeX source for KaTeX.
  function plainToTex(s) {
    var t = String(s);
    t = t.replace(/√\s*\[([^\]]+)\]/g, '\\sqrt{$1}');
    t = t.replace(/√\(([^)]+)\)/g, '\\sqrt{$1}');
    t = t.replace(/√([A-Za-z0-9_^()]+)/g, '\\sqrt{$1}');
    t = t.replace(/([A-Za-z0-9\)\]])\^(\{[^}]+\}|[A-Za-z0-9])/g, '$1^{$2}');
    t = t.replace(/([A-Za-z0-9\)\]])_(\{[^}]+\}|[A-Za-z0-9])/g, '$1_{$2}');
    // simple fractions a/b where both sides are short tokens
    t = t.replace(/(\d+)\s*\/\s*(\d+)/g, '\\frac{$1}{$2}');
    t = t.replace(/([A-Za-z])\s*\/\s*([A-Za-z])/g, '\\frac{$1}{$2}');
    var sup = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
    t = t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, function (m) { return '^{' + m.split('').map(function (c) { return sup[c] || c; }).join('') + '}'; });
    t = t.replace(/½/g, '\\frac{1}{2}').replace(/¼/g, '\\frac{1}{4}').replace(/¾/g, '\\frac{3}{4}');
    t = t.replace(/%/g, '\\%');
    t = t.replace(/π/g, '\\pi').replace(/×/g, '\\times').replace(/÷/g, '\\div');
    t = t.replace(/≥/g, '\\ge').replace(/≤/g, '\\le').replace(/≠/g, '\\ne');
    t = t.replace(/∪/g, '\\cup').replace(/∩/g, '\\cap').replace(/∞/g, '\\infty');
    t = t.replace(/→/g, '\\to').replace(/±/g, '\\pm').replace(/−/g, '-').replace(/°/g, '^\\circ');
    return t;
  }

  // Turn LaTeX source into clean readable plain text (used only when
  // KaTeX did not load). Never leaves a backslash command on screen.
  function latexToPlain(tex) {
    var t = String(tex);
    // Keep multi-char superscripts/subscripts through the cleanup.
    t = t.replace(/\^\{([^{}]*)\}/g, '\u0001$1\u0002').replace(/_\{([^{}]*)\}/g, '\u0003$1\u0004');
    t = t.replace(/\\ /g, ' ');
    t = t.replace(/\\text\{([^{}]*)\}/g, '$1');
    t = t.replace(/\\mathrm\{([^{}]*)\}/g, '$1');
    t = t.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2');
    t = t.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');
    t = t.replace(/\\left\(/g, '(').replace(/\\right\)/g, ')');
    t = t.replace(/\\left\[/g, '[').replace(/\\right\]/g, ']');
    t = t.replace(/\\qquad|\\quad|\\,/g, ' ');
    t = t.replace(/\\%/g, '%').replace(/\\times/g, '×').replace(/\\div/g, '÷');
    t = t.replace(/\\ge/g, '≥').replace(/\\le/g, '≤').replace(/\\ne/g, '≠');
    t = t.replace(/\\pm/g, '±').replace(/\\pi/g, 'π').replace(/\\infty/g, '∞');
    t = t.replace(/\\cup/g, '∪').replace(/\\cap/g, '∩').replace(/\\to/g, '→');
    t = t.replace(/\\rightarrow/g, '→').replace(/\\downarrow/g, '↓');
    t = t.replace(/\\circ/g, '°').replace(/\\log/g, 'log');
    t = t.replace(/\\[a-zA-Z]+/g, '');
    t = t.replace(/[{}]/g, '');
    t = t.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return t;
  }

  // Fallback when KaTeX did not load: styled plain text, with real
  // superscripts/subscripts and fraction slashes — never raw source.
  function plainHtml(s) {
    var t = esc(latexToPlain(String(s)));
    t = t.replace(/\u0001([^\u0002]*)\u0002/g, '<sup>$1</sup>').replace(/\u0003([^\u0004]*)\u0004/g, '<sub>$1</sub>');
    t = t.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>').replace(/\^([A-Za-z0-9])/g, '<sup>$1</sup>');
    t = t.replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>');
    var sup = { '⁰': '<sup>0</sup>', '¹': '<sup>1</sup>', '²': '<sup>2</sup>', '³': '<sup>3</sup>', '⁴': '<sup>4</sup>', '⁵': '<sup>5</sup>', '⁶': '<sup>6</sup>', '⁷': '<sup>7</sup>', '⁸': '<sup>8</sup>', '⁹': '<sup>9</sup>' };
    t = t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function (c) { return sup[c]; });
    return '<span class="math-fallback">' + t + '</span>';
  }

  function renderTex(tex, display) {
    if (window.katex && window.katex.renderToString) {
      try { return window.katex.renderToString(tex, { displayMode: !!display, throwOnError: false }); } catch (e) {}
    }
    return plainHtml(tex);
  }

  // Render one LaTeX source string (no $ delimiters) as display maths.
  function display(tex) { return '<div class="math-display">' + renderTex(tex, true) + '</div>'; }

  // Render text that may contain $...$ / $$...$$ LaTeX, or a plain formula.
  // Used for lesson text, quiz questions, explanations, hints and sheets.
  function renderMath(text) {
    var s = String(text == null ? '' : text);
    if (/\$\$[\s\S]+?\$\$|\$[^$\n]+\$/.test(s)) {
      var out = '', last = 0, re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/g, m;
      while ((m = re.exec(s))) {
        out += esc(s.slice(last, m.index));
        var tex = m[1] || m[2], disp = !!m[1];
        out += disp ? '<span class="math-display">' + renderTex(tex, true) + '</span>' : renderTex(tex, false);
        last = re.lastIndex;
      }
      out += esc(s.slice(last));
      return out;
    }
    // Plain formula-like text: only short strings with a real maths symbol
    // and no sentence words or currency — everything else stays plain text.
    // (Multi-letter English words would render as math-italic soup, e.g.
    // "Area of a circle" — so any remaining 2+ letter word blocks the path.)
    var words = s.replace(/\b(log|sin|cos|tan|lim|max|min|lcm|hcf|ln|pi)\b/gi, '');
    if (/[\^_√½¼¾π∪∩]/.test(s) && s.length < 200 && !/[.!?]\s/.test(s) && !/₹/.test(s) &&
        !/\b(so|because|means|when|then|is|are|the|you|your|this|that|with|from)\b/i.test(s) &&
        !/[A-Za-z]{2,}/.test(words)) {
      return renderTex(plainToTex(s), false);
    }
    return esc(s);
  }

  // Render a module formula: prefer its LaTeX source, fall back to plain.
  function formula(module) {
    if (module.tex) return display(module.tex);
    return '<div class="math-display">' + renderTex(plainToTex(module.formula || ''), true) + '</div>';
  }

  window.CatMath = { renderMath: renderMath, display: display, formula: formula, plainToTex: plainToTex, esc: esc };
})();
