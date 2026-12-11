import { INT32_MAX, toInt32, binary32 } from "../bugs.js";
import { bitsHtml, loop } from "../ui.js";

export default {
  id: "gangnam-style",
  year: "2014",
  title: "The Gangnam Style counter",
  summary: "A music video watched so many times it hit the biggest number a 32-bit integer can hold.",
  cause: "Integer overflow (32-bit)",
  costShort: "A near miss",
  wing: "numbers",
  tint: "#5a1d4a",
  art: `<svg viewBox="0 0 100 100"><rect x="12" y="24" width="76" height="46" rx="8" fill="#2a1030" stroke="#d65db1" stroke-width="2"/><path d="M44 36l18 11-18 11z" fill="#ffd6f2"/><rect x="18" y="76" width="64" height="9" rx="3" fill="#1b0b1f"/><text x="50" y="83.5" text-anchor="middle" font-family="monospace" font-size="7.5" fill="#ff8a80">-2147483648</text></svg>`,
  lede: "In December 2014, YouTube said PSY's <b>“Gangnam Style”</b> was close to <b>2,147,483,647 views</b>, the largest number a signed 32-bit integer can store. One more view and a 32-bit counter goes negative.",
  facts: [
    ["Date", "1 December 2014"],
    ["Where", "YouTube"],
    ["Video", "PSY, “Gangnam Style” (2012)"],
    ["The limit", "2,147,483,647 (2³¹ − 1)"],
    ["Damage", "None: the counter was upgraded in time"],
  ],
  instructions: "Push the views past 2,147,483,647 and watch what a 32-bit counter does. Then switch to 64-bit.",
  story: `
    <p>In 2012, “Gangnam Style” became the first video on YouTube to pass one billion views. By late 2014 it was heading for a number every programmer recognises: <b>2,147,483,647</b>.</p>
    <p>That's the largest value of a <b>signed 32-bit integer</b>. One bit stores the sign, 31 bits store the number. Add 1 to the maximum and the bits roll over to <b>−2,147,483,648</b>, like a car's odometer, but with a minus sign.</p>
    <p>On 1 December 2014, YouTube posted that it had never imagined a video would be watched more times than a 32-bit integer can count, and that it had upgraded the counter to <b>64 bits</b>. It even hid a joke on the video's page.</p>
    <p>Many headlines said Gangnam Style “broke YouTube”. It didn't: YouTube later said it had made the change months earlier and the post was an Easter egg. It's in the museum anyway, as the best-known reminder that every counter has a ceiling.</p>`,
  code: {
    source: `// A view counter stored in a signed 32-bit integer
const views = new Int32Array(1);
views[0] = 2147483647;      // the biggest value 32 bits can hold

function onView() {
  views[0] += 1;            // ❌ wraps around to -2147483648
}

// 64-bit: room for 9,223,372,036,854,775,807 views
let views64 = 2147483647n;
views64 += 1n;              // 2147483648n ✓`,
    highlight: [6],
    note: "JavaScript's <code>Int32Array</code> wraps around exactly like a 32-bit integer in C, Java or a database column. Try it in your browser console.",
  },
  fix: "Use a 64-bit counter, which YouTube did. A signed 64-bit integer tops out at about 9.2 quintillion, enough for every person on Earth to watch a video over a billion times.",
  lesson: "Choose the size of a number for the success you hope for, not the traffic you have today.",
  sources: [
    { title: "BBC News: Gangnam Style music video 'broke' YouTube view limit (December 2014)", url: "https://bbc.in/2JjbUmQ" },
    { title: "CBC News: Psy's Gangnam Style breaks the limit of YouTube's video counter", url: "https://www.cbc.ca/1.2860186" },
    { title: "Guinness World Records: First YouTube video to require a 64-bit counter", url: "https://guinnessworldrecords.com/world-records/381953-first-youtube-video-to-require-a-64-bit-counter" },
  ],

  mount(stage) {
    stage.innerHTML = `
      <div class="sim">
        <div class="screen" style="min-height:360px;background:#0f0a10;padding:18px;display:flex;flex-direction:column;gap:14px">
          <div style="aspect-ratio:16/8;border-radius:10px;background:radial-gradient(circle at 30% 30%,#ff7ac3,#5b1f7a 60%,#1a0b22);display:grid;place-items:center;position:relative;overflow:hidden">
            <div id="gs-dance" style="font-size:54px;transition:transform .15s">🕺</div>
            <div style="position:absolute;left:12px;bottom:10px;font:600 12px var(--sans);color:#ffe6f6;opacity:.85">PSY · GANGNAM STYLE (simulation)</div>
          </div>
          <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap">
            <span id="gs-views" style="font:700 clamp(26px,5vw,40px) var(--mono);color:#fff">2,147,483,600</span>
            <span style="color:#d9b6cf">views</span>
          </div>
          <div class="bits" id="gs-bits" aria-label="32 bits of the counter"></div>
          <div style="font:12px var(--mono);color:#a98aa0">↑ the leftmost bit is the sign bit. When it flips to 1, the number becomes negative.</div>
        </div>
        <div class="panel">
          <div class="seg" role="group" aria-label="Counter size">
            <button data-bits="32" aria-pressed="true">32-bit counter</button>
            <button data-bits="64" aria-pressed="false">64-bit counter</button>
          </div>
          <div class="controls">
            <button class="btn" data-add="1">+1 view</button>
            <button class="btn" data-add="10">+10</button>
            <button class="btn" data-add="1000">+1,000</button>
          </div>
          <button class="btn primary" id="gs-play">▶ Let the world keep watching</button>
          <button class="btn small" id="gs-reset">↺ Back to 2,147,483,600</button>
          <div class="verdict" id="gs-verdict" aria-live="polite">${(INT32_MAX - 2147483600).toLocaleString("en-US")} views to go before the limit.</div>
        </div>
      </div>`;

    const $ = (s) => stage.querySelector(s);
    let real = 2147483600; // true number of views
    let bits = 32;
    let playing = false;

    function render() {
      const shown = bits === 32 ? toInt32(real) : real;
      const el = $("#gs-views");
      el.textContent = shown.toLocaleString("en-US");
      el.style.color = shown < 0 ? "var(--danger)" : "#fff";
      $("#gs-bits").innerHTML = bits === 32 ? bitsHtml(binary32(real)) : `<span style="width:auto;padding:0 8px;background:rgba(95,211,148,.15);color:var(--ok)">64 bits: room up to 9,223,372,036,854,775,807</span>`;
      const v = $("#gs-verdict");
      if (bits === 32 && real > INT32_MAX) {
        v.className = "verdict bad";
        v.innerHTML = `<b>Overflow ✗</b>The counter wrapped to ${toInt32(real).toLocaleString("en-US")}. The sign bit flipped, so a huge positive number became a huge negative one.`;
      } else if (real > INT32_MAX) {
        v.className = "verdict good";
        v.innerHTML = "<b>Still counting ✓</b>A 64-bit counter has billions of times more room. This is what YouTube switched to.";
      } else {
        v.className = "verdict";
        v.textContent = `${(INT32_MAX - real).toLocaleString("en-US")} views to go before the 32-bit limit.`;
      }
    }

    function add(n) {
      real += n;
      const d = $("#gs-dance");
      d.style.transform = `translateY(-6px) rotate(${(Math.random() - 0.5) * 20}deg)`;
      setTimeout(() => (d.style.transform = ""), 140);
      if (bits === 32 && real > INT32_MAX && real - n <= INT32_MAX) stage.querySelector(".screen").classList.add("shake");
      render();
    }

    stage.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => add(+b.dataset.add)));
    stage.querySelectorAll("[data-bits]").forEach((b) =>
      b.addEventListener("click", () => {
        bits = +b.dataset.bits;
        stage.querySelectorAll("[data-bits]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        render();
      }),
    );
    $("#gs-play").addEventListener("click", () => {
      playing = !playing;
      $("#gs-play").textContent = playing ? "❚❚ Pause" : "▶ Let the world keep watching";
    });
    $("#gs-reset").addEventListener("click", () => {
      real = 2147483600;
      stage.querySelector(".screen").classList.remove("shake");
      render();
    });

    let acc = 0;
    const stop = loop((dt) => {
      if (!playing) return;
      acc += dt * 12;
      if (acc >= 1) {
        add(Math.floor(acc));
        acc %= 1;
      }
    });
    render();
    return stop;
  },
};
