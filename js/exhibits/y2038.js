import { INT32_MAX, toInt32, binary32, Y2038 } from "../bugs.js";
import { bitsHtml, loop } from "../ui.js";

const fmtDate = (d) => d.toUTCString().replace("GMT", "UTC");

export default {
  id: "year-2038",
  year: "2038",
  title: "The Year 2038 Problem",
  summary: "The next big one. At 03:14:07 UTC on 19 January 2038, 32-bit clocks run out of seconds.",
  cause: "Integer overflow (time)",
  costShort: "Not yet…",
  wing: "numbers",
  tint: "#1d3d5a",
  art: `<svg viewBox="0 0 100 100"><circle cx="50" cy="48" r="32" fill="#10263a" stroke="#69b7ff" stroke-width="3"/><path d="M50 26v22l14 9" stroke="#69b7ff" stroke-width="4" stroke-linecap="round" fill="none"/><text x="50" y="94" text-anchor="middle" font-family="monospace" font-size="11" fill="#f0c674">2038</text></svg>`,
  lede: "Many computers count time as <b>seconds since 1 January 1970</b>, stored in a signed 32-bit integer. That number runs out at <b>03:14:07 UTC on 19 January 2038</b>. One second later, those clocks jump back to <b>1901</b>.",
  facts: [
    ["When", "19 January 2038, 03:14:07 UTC"],
    ["Limit", "2,147,483,647 seconds after 1970"],
    ["At risk", "Systems storing time in 32 bits"],
    ["Status", "Not happened yet"],
    ["Cause", "Signed 32-bit Unix time"],
  ],
  instructions: "Jump to a few seconds before the deadline and watch a 32-bit clock roll over. Then switch to 64-bit.",
  story: `
    <p>Unix and many systems built on its ideas measure time as a single number: the <b>seconds since midnight UTC on 1 January 1970</b>. For decades, that number was stored in a <b>signed 32-bit integer</b>.</p>
    <p>The biggest value that fits is <b>2,147,483,647</b>. That moment is <b>03:14:07 UTC on 19 January 2038</b>. One second later, the value wraps to −2,147,483,648, which a 32-bit clock reads as <b>20:45:52 UTC on 13 December 1901</b>.</p>
    <p>Most modern computers and phones already use <b>64-bit time</b>, which won't run out for billions of years. The risk is everything else: embedded devices that run for decades, file formats, databases and network protocols that store 32-bit timestamps, and software that calculates dates far in the future.</p>
    <p>It's the only exhibit in the museum that hasn't happened yet. Whether it does depends on the code being written and maintained now.</p>`,
  code: {
    source: `// Unix time stored as a signed 32-bit integer
const now = new Int32Array(1);

now[0] = 2147483647;             // 2038-01-19 03:14:07 UTC
new Date(now[0] * 1000);         // ✓ Tue, 19 Jan 2038 03:14:07 GMT

now[0] += 1;                     // ❌ wraps to -2147483648
new Date(now[0] * 1000);         // Fri, 13 Dec 1901 20:45:52 GMT`,
    highlight: [7],
    note: "Run it in your browser console. JavaScript's own <code>Date</code> is safe (it uses 64-bit floating point), but anything that squeezes time into 32 bits isn't.",
  },
  fix: "Store time in 64 bits everywhere: in code, databases, file formats and protocols. Then test by setting a system clock past 2038 before 2038 does it for you.",
  lesson: "Every counter has a ceiling. The only question is whether you hit it in testing or in production.",
  sources: [
    { title: "Wikipedia: Year 2038 problem", url: "https://en.wikipedia.org/wiki/Year_2038_problem" },
    { title: "MDN: Int32Array (how 32-bit values wrap)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Int32Array" },
  ],

  mount(stage) {
    stage.innerHTML = `
      <div class="sim">
        <div class="screen" style="min-height:360px;background:#060b12;padding:18px;display:flex;flex-direction:column;gap:12px">
          <div style="font:600 12px var(--mono);color:#6f8fb3" id="y-mode">32-BIT CLOCK</div>
          <div id="y-date" style="font:700 clamp(20px,3.6vw,30px) var(--mono);color:#e7f1ff">—</div>
          <div style="font:13px var(--mono);color:#8fb0d6">seconds since 1970: <b id="y-secs" style="color:#cfe3ff"></b></div>
          <div class="bits" id="y-bits"></div>
          <div id="y-count" style="margin-top:auto;font:600 14px var(--mono);color:#f0c674"></div>
        </div>
        <div class="panel">
          <div class="seg" role="group" aria-label="Clock size">
            <button data-bits="32" aria-pressed="true">32-bit time</button>
            <button data-bits="64" aria-pressed="false">64-bit time</button>
          </div>
          <div class="controls">
            <button class="btn primary" id="y-jump">⏩ Jump to 10 seconds before</button>
            <button class="btn" id="y-live">● Back to now</button>
          </div>
          <div class="verdict" id="y-verdict" aria-live="polite">Showing the real time right now.</div>
        </div>
      </div>`;

    const $ = (s) => stage.querySelector(s);
    let bits = 32;
    let offset = 0; // simulated seconds ahead of real time
    let wrapped = false;

    stage.querySelectorAll("[data-bits]").forEach((b) =>
      b.addEventListener("click", () => {
        bits = +b.dataset.bits;
        stage.querySelectorAll("[data-bits]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        wrapped = false;
      }),
    );
    $("#y-jump").addEventListener("click", () => {
      offset = INT32_MAX - 10 - Date.now() / 1000;
      wrapped = false;
    });
    $("#y-live").addEventListener("click", () => {
      offset = 0;
      wrapped = false;
    });

    return loop(() => {
      const secs = Math.floor(Date.now() / 1000 + offset);
      const stored = bits === 32 ? toInt32(secs) : secs;
      const shown = new Date(stored * 1000);
      $("#y-mode").textContent = bits === 32 ? "32-BIT CLOCK" : "64-BIT CLOCK";
      $("#y-date").textContent = fmtDate(shown);
      $("#y-date").style.color = stored < 0 ? "var(--danger)" : "#e7f1ff";
      $("#y-secs").textContent = stored.toLocaleString("en-US");
      $("#y-bits").innerHTML = bits === 32 ? bitsHtml(binary32(secs)) : '<span style="width:auto;padding:0 8px;background:rgba(95,211,148,.15);color:var(--ok)">64 bits: safe for about 292 billion years</span>';
      const left = Y2038.getTime() / 1000 - secs;
      const days = Math.floor(left / 86400);
      $("#y-count").textContent = left > 0 ? (days > 0 ? `${days.toLocaleString("en-US")} days until 32-bit time runs out` : `${Math.ceil(left)} seconds until 32-bit time runs out`) : "";
      const v = $("#y-verdict");
      if (bits === 32 && stored < 0) {
        if (!wrapped) stage.querySelector(".screen").classList.add("shake");
        wrapped = true;
        v.className = "verdict bad";
        v.innerHTML = "<b>Back to 1901 ✗</b>The seconds counter wrapped to a huge negative number. Certificates look expired, timers fire wrongly, and anything sorted by time breaks.";
      } else if (secs > INT32_MAX) {
        v.className = "verdict good";
        v.innerHTML = "<b>Still 2038 ✓</b>A 64-bit clock just keeps counting.";
      } else if (offset) {
        v.className = "verdict";
        v.textContent = "Watch the last seconds tick down…";
      } else {
        v.className = "verdict";
        v.textContent = "Showing the real time right now.";
      }
    });
  },
};
