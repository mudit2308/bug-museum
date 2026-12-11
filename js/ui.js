// Small shared helpers for the exhibits.

export const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function money(n) {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)} billion`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)} million`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export const fmt = (n, digits = 0) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

// requestAnimationFrame loop with a capped delta. Returns a stop function.
export function loop(fn) {
  let last = performance.now();
  let id = 0;
  let stopped = false;
  const tick = (now) => {
    if (stopped) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    fn(dt, now);
    id = requestAnimationFrame(tick);
  };
  id = requestAnimationFrame(tick);
  return () => {
    stopped = true;
    cancelAnimationFrame(id);
  };
}

// A canvas that keeps itself sharp at any size. draw(ctx, w, h) is called by the caller.
export function crispCanvas(canvas) {
  const ctx = canvas.getContext("2d");
  const state = { ctx, w: 0, h: 0 };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    state.w = r.width;
    state.h = r.height;
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  state.destroy = () => ro.disconnect();
  return state;
}

// Tiny JavaScript highlighter: comments, strings, numbers, keywords, function calls.
const KW = new Set(["const", "let", "var", "function", "return", "if", "else", "while", "for", "throw", "new", "true", "false", "null", "class", "extends", "import", "export", "from", "of", "in", "typeof", "async", "await", "try", "catch", "module"]);
export function highlight(code, highlightLines = []) {
  const hl = new Set(highlightLines);
  return code
    .split("\n")
    .map((line, i) => {
      let out = "";
      const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d[\d_.]*(?:e-?\d+)?\b)|([A-Za-z_$][\w$]*)(\s*\()?/g;
      let last = 0;
      let m;
      while ((m = re.exec(line))) {
        out += esc(line.slice(last, m.index));
        if (m[1]) out += `<span class="tk-c">${esc(m[1])}</span>`;
        else if (m[2]) out += `<span class="tk-s">${esc(m[2])}</span>`;
        else if (m[3]) out += `<span class="tk-n">${esc(m[3])}</span>`;
        else if (m[4]) {
          if (KW.has(m[4])) out += `<span class="tk-k">${m[4]}</span>`;
          else if (m[5]) out += `<span class="tk-f">${m[4]}</span>`;
          else out += m[4];
          if (m[5]) out += esc(m[5]);
        }
        last = re.lastIndex;
      }
      out += esc(line.slice(last));
      return `<span class="ln${hl.has(i + 1) ? " hl" : ""}">${out || " "}</span>`;
    })
    .join("");
}

let toastTimer = 0;
export function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

export function bitsHtml(bitString, { signBit = true } = {}) {
  return [...bitString].map((b, i) => `<span class="${b === "1" ? "on" : ""}${signBit && i === 0 ? " sign" : ""}">${b}</span>`).join("");
}
