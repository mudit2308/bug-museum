import { EXHIBITS, WINGS } from "./exhibits/index.js";
import { highlight, esc } from "./ui.js";

const main = document.getElementById("main");
let cleanup = null;

function route() {
  if (cleanup) {
    try {
      cleanup();
    } catch {}
    cleanup = null;
  }
  const hash = location.hash || "#/";
  const m = hash.match(/^#\/exhibit\/([\w-]+)/);
  const ex = m && EXHIBITS.find((e) => e.id === m[1]);
  if (ex) renderExhibit(ex);
  else renderLobby();
  for (const a of document.querySelectorAll("[data-nav]")) {
    if (a.dataset.nav === "lobby" && !ex) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}

function renderLobby() {
  document.title = "The Bug Museum: software disasters you can run yourself";
  const total = EXHIBITS.length;
  main.innerHTML = `
    <section class="hero">
      <p class="eyebrow">Admission free · Open 24/7 · ${total} exhibits</p>
      <h1>The Bug <em>Museum</em></h1>
      <p class="sub">Some of the most expensive mistakes in history were a single line of code. Here they are, rebuilt so you can <b>trigger each bug yourself</b>, watch it happen, and then apply the fix.</p>
      <div class="hero-cta">
        <a class="btn primary" href="#/exhibit/ariane-5">See the famous one: Ariane 5 →</a>
        <a class="btn" href="#/exhibit/${EXHIBITS[0].id}">Walk through in order</a>
      </div>
      <div class="ticket" aria-label="Museum facts">
        <div><b>$955M+</b><span>damage on display</span></div>
        <div><b>1985 → 2038</b><span>from the past to the future</span></div>
        <div><b>${total}</b><span>bugs you can run</span></div>
      </div>
    </section>
    <div class="wrap">
      ${WINGS.map((w) => `
        <section class="wing" aria-labelledby="wing-${w.id}">
          <div class="wing-head"><h2 id="wing-${w.id}">${w.title}</h2><p>${w.note}</p></div>
          <div class="frames">${EXHIBITS.filter((e) => e.wing === w.id).map(frameHtml).join("")}</div>
        </section>`).join("")}
      <section aria-labelledby="common-title">
        <div class="wing-head" style="margin-top:46px"><h2 id="common-title">What every exhibit has in common</h2><p>The patterns that keep coming back</p></div>
        <div class="common" style="margin-top:0">
          <div><h3>It worked before</h3><p>Ariane 5 reused Ariane 4's code. Knight reused an old flag. Code that was correct in one context broke in another.</p></div>
          <div><h3>Numbers have limits</h3><p>16 bits, 24 bits, 32 bits. Every number in a computer has a size, and the world eventually exceeds it.</p></div>
          <div><h3>The warning was there</h3><p>97 unread emails. A "Malfunction 54" nobody could explain. Systems often tell us, and we don't listen.</p></div>
          <div><h3>Software alone isn't safety</h3><p>The older Therac-20 had hardware interlocks. When software became the only guard, one bug was enough.</p></div>
        </div>
      </section>
    </div>`;
}

function frameHtml(e) {
  return `
    <a class="frame" href="#/exhibit/${e.id}" style="--tint:${e.tint}">
      <div class="art" aria-hidden="true">${e.art}</div>
      <div class="label">
        <span class="no">No. ${String(e.number).padStart(2, "0")} · ${esc(e.year)}</span>
        <h3>${esc(e.title)}</h3>
        <p>${esc(e.summary)}</p>
        <div class="meta"><span>${esc(e.cause)}</span><span>${esc(e.costShort)}</span></div>
      </div>
    </a>`;
}

function renderExhibit(e) {
  document.title = `${e.title} · The Bug Museum`;
  const i = EXHIBITS.indexOf(e);
  const prev = EXHIBITS[i - 1];
  const next = EXHIBITS[i + 1];
  const wing = WINGS.find((w) => w.id === e.wing);
  main.innerHTML = `
    <article class="wrap exhibit" aria-labelledby="ex-title">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">← Lobby</a><span>Exhibit ${e.number} of ${EXHIBITS.length} · ${esc(wing.title)}</span></nav>
      <header class="ex-head">
        <div>
          <p class="eyebrow">${esc(e.cause)}</p>
          <h1 id="ex-title" tabindex="-1">${esc(e.title)}</h1>
          <p class="lede">${e.lede}</p>
        </div>
        <aside class="plaque" aria-label="Exhibit facts">
          <dl>${e.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
          ${e.memorial ? `<p class="memorial">${esc(e.memorial)}</p>` : ""}
        </aside>
      </header>
      <section class="case" aria-labelledby="try-title">
        <div class="case-head"><h2 id="try-title">Try it yourself</h2><p>${e.instructions}</p></div>
        <div class="stage" id="stage"></div>
      </section>
      <div class="two">
        <section class="prose" aria-labelledby="story-title"><h2 id="story-title">What happened</h2>${e.story}</section>
        <section class="codebox" aria-labelledby="code-title">
          <h2 id="code-title">The bug</h2>
          <pre class="code" tabindex="0" aria-label="Code that caused the bug"><code>${highlight(e.code.source, e.code.highlight)}</code></pre>
          <p class="code-note">${e.code.note}</p>
        </section>
      </div>
      <div class="fl">
        <section class="fixbox" aria-labelledby="fix-title"><h2 id="fix-title">The fix</h2><p>${e.fix}</p></section>
        <section class="lessonbox" aria-labelledby="lesson-title"><h2 id="lesson-title">The lesson</h2><p>${e.lesson}</p></section>
      </div>
      <section class="sources" aria-labelledby="src-title">
        <h2 id="src-title">Sources</h2>
        <ol>${e.sources.map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join("")}</ol>
      </section>
      <nav class="ex-nav" aria-label="More exhibits">
        ${prev ? `<a href="#/exhibit/${prev.id}"><small>← Previous</small><b>${esc(prev.title)}</b></a>` : `<a href="#/"><small>← Back to</small><b>The lobby</b></a>`}
        ${next ? `<a class="next" href="#/exhibit/${next.id}"><small>Next exhibit →</small><b>${esc(next.title)}</b></a>` : `<a class="next" href="#/"><small>You've seen it all →</small><b>Back to the lobby</b></a>`}
      </nav>
    </article>`;
  cleanup = e.mount(document.getElementById("stage")) || null;
  document.getElementById("ex-title").focus({ preventScroll: true });
}

window.addEventListener("hashchange", route);
route();
