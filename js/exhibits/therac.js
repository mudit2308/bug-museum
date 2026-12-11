import { runTherac, MAGNET_SETUP_SECONDS } from "../bugs.js";
import { loop } from "../ui.js";

export default {
  id: "therac-25",
  year: "1985–87",
  title: "Therac-25",
  summary: "A cancer-therapy machine whose software had a race condition. Fast, experienced operators triggered massive overdoses.",
  cause: "Race condition",
  costShort: "Lives lost",
  wing: "timing",
  tint: "#4a3a12",
  art: `<svg viewBox="0 0 100 100"><rect x="14" y="20" width="72" height="50" rx="6" fill="#1b1f1a" stroke="#6e7a5e" stroke-width="3"/><text x="22" y="40" font-family="monospace" font-size="9" fill="#9dff8a">MODE: X</text><text x="22" y="54" font-family="monospace" font-size="9" fill="#ff6b5f">MALFUNC 54</text><rect x="40" y="70" width="20" height="10" fill="#6e7a5e"/><rect x="26" y="80" width="48" height="6" rx="3" fill="#6e7a5e"/><path d="M78 12l6 10h-12z" fill="#f0c674"/></svg>`,
  lede: "A radiation therapy machine where software replaced the hardware safety locks. If an operator <b>edited the treatment too quickly</b>, the machine fired its most powerful beam with nothing in the way.",
  facts: [
    ["Dates", "June 1985 – January 1987"],
    ["Places", "Clinics in the US and Canada"],
    ["Machine", "Therac-25 medical linear accelerator"],
    ["Accidents", "Six known massive overdoses"],
    ["Cause", "Race condition in operator input"],
  ],
  memorial: "Patients died or were seriously injured. This exhibit is one of the most studied failures in software safety.",
  instructions: "You're the operator. Choose X-ray by mistake, then fix it to Electron. Do it fast, like an expert would, then turn the beam on.",
  story: `
    <p>The Therac-25 treated cancer with either a <b>low-power electron beam</b> or a <b>very high-power X-ray beam</b> that only became safe after passing through a metal target. Its predecessors had <b>hardware interlocks</b> that physically stopped the dangerous combination. The Therac-25 trusted the software to do that job.</p>
    <p>After the operator entered the treatment, a separate task spent about <b>8 seconds</b> moving the bending magnets into place. It read the treatment mode <b>once</b> when it started. If the operator noticed a typo and edited the mode during those 8 seconds, the edit appeared on screen, but the setup task never re-checked it.</p>
    <p>Experienced operators had become fast at the keyboard. Type "X" by mistake, quickly change it to "E", and the screen showed electron mode while the hardware was set for the X-ray power level <b>with the target out of the beam</b>.</p>
    <p>The machine then showed messages like <b>"MALFUNCTION 54"</b>, which the manuals didn't explain, and operators could continue with a single key. For a long time the manufacturer couldn't reproduce the problem, because it only happened when someone typed fast enough.</p>`,
  code: {
    source: `// Task 1: keyboard handler
function onEdit(field, value) {
  treatment[field] = value;          // screen updates instantly
  dataEntryComplete = true;          // shared flag, no lock
}

// Task 2: hardware setup, ~8 seconds
async function setupBeam() {
  const mode = treatment.mode;       // ❌ read once, never re-checked
  await moveBendingMagnets(mode);    // edits during this await are missed
  setPowerLevel(mode);
}`,
    highlight: [9],
    note: "A simplified model of what Leveson and Turner's investigation describes. The real software was written in assembly on a PDP-11, with tasks sharing variables and no proper locking.",
  },
  fix: "Make the setup task re-check the inputs after it finishes (or lock them while it runs), so the screen and the hardware can never disagree. Most importantly, keep independent hardware interlocks: no software bug should be able to fire a high-power beam with the target out of the way.",
  lesson: "Software can't be the only thing standing between a bug and a person. Safety needs layers.",
  sources: [
    { title: "Nancy Leveson and Clark Turner, An Investigation of the Therac-25 Accidents, IEEE Computer (1993)", url: "https://web.mit.edu/6.033/2004/wwwdocs/papers/Therac_1.html" },
    { title: "Full paper (PDF, RIT mirror)", url: "https://www.se.rit.edu/~swen-342/resources/Leveson,%20Turner%20-%20An%20Investigation%20of%20the%20Therac-25%20Accidents%20-%20IEEE%20Computer%20v26n7%20-%201993-07.pdf" },
    { title: "Wikipedia: Therac-25", url: "https://en.wikipedia.org/wiki/Therac-25" },
  ],

  mount(stage) {
    stage.innerHTML = `
      <div class="sim">
        <div class="screen" style="min-height:400px;background:#050805;padding:18px;font:14px/1.7 var(--mono);color:#9dff8a">
          <div style="color:#5f8f55">THERAC-25 TREATMENT CONSOLE (simulation)</div>
          <div>PATIENT NAME      : TEST PATIENT</div>
          <div>TREATMENT MODE    : <b id="tc-mode" style="color:#fff">_</b>   <span style="color:#5f8f55">(screen)</span></div>
          <div>BEAM HARDWARE     : <b id="tc-hw">IDLE</b>   <span style="color:#5f8f55">(actual)</span></div>
          <div>TARGET POSITION   : <b id="tc-target">—</b></div>
          <div style="margin-top:10px">MAGNET SETUP      : <span id="tc-setup">—</span></div>
          <div style="height:8px;background:#132313;border-radius:4px;margin:6px 0 10px;overflow:hidden"><i id="tc-bar" style="display:block;height:100%;width:0;background:#9dff8a"></i></div>
          <div id="tc-log" style="color:#7fbf73;white-space:pre-wrap;min-height:120px"></div>
          <div id="tc-alert" style="font-weight:700;font-size:18px;margin-top:8px"></div>
        </div>
        <div class="panel">
          <div class="controls">
            <button class="btn" data-key="X">Type <b>X</b> (X-ray)</button>
            <button class="btn" data-key="E">Type <b>E</b> (Electron)</button>
          </div>
          <button class="btn primary" id="tc-beam">☢ Beam on</button>
          <label class="switch"><input type="checkbox" id="tc-interlock"> Add a hardware interlock (like the older Therac-20)</label>
          <div class="controls">
            <button class="btn small" id="tc-auto-fast">▶ Watch a fast operator</button>
            <button class="btn small" id="tc-auto-slow">▶ Watch a slow operator</button>
            <button class="btn small" id="tc-reset">↺ Reset</button>
          </div>
          <div class="verdict" id="tc-verdict" aria-live="polite">The machine needs ${MAGNET_SETUP_SECONDS} seconds to set up after you choose a mode.</div>
          <p class="hint">Timing is real: you have ${MAGNET_SETUP_SECONDS} seconds. Edit within that window and the setup task never notices.</p>
        </div>
      </div>`;

    const $ = (s) => stage.querySelector(s);
    let start = 0;
    let events = [];
    let timers = [];
    let finished = false;
    const now = () => (performance.now() - start) / 1000;

    const log = (msg) => {
      $("#tc-log").textContent += `${now().toFixed(1).padStart(5)}s  ${msg}\n`;
    };

    function reset() {
      timers.forEach(clearTimeout);
      timers = [];
      events = [];
      start = 0;
      finished = false;
      $("#tc-mode").textContent = "_";
      $("#tc-hw").textContent = "IDLE";
      $("#tc-hw").style.color = "";
      $("#tc-target").textContent = "—";
      $("#tc-setup").textContent = "—";
      $("#tc-bar").style.width = "0";
      $("#tc-log").textContent = "";
      $("#tc-alert").textContent = "";
      $("#tc-verdict").className = "verdict";
      $("#tc-verdict").textContent = `The machine needs ${MAGNET_SETUP_SECONDS} seconds to set up after you choose a mode.`;
      stage.querySelectorAll("button").forEach((b) => (b.disabled = false));
    }

    function press(key) {
      if (finished) reset();
      if (!start) start = performance.now();
      events.push({ t: now(), type: "mode", value: key });
      $("#tc-mode").textContent = key === "X" ? "X  (X-RAY)" : "E  (ELECTRON)";
      log(`operator typed ${key}`);
    }

    function beam() {
      if (!start) return press("X");
      const r = runTherac([...events, { t: now(), type: "beam" }], { interlock: $("#tc-interlock").checked });
      const v = $("#tc-verdict");
      if (r.outcome === "wait") {
        log("BEAM ON refused: setup still in progress");
        v.className = "verdict";
        v.textContent = "Not ready yet: the magnets are still moving. Wait for setup to finish.";
        return;
      }
      if (r.outcome === "idle") return;
      finished = true;
      log("BEAM ON");
      if (r.outcome === "overdose") {
        $("#tc-alert").textContent = "MALFUNCTION 54";
        $("#tc-alert").style.color = "#ff6b5f";
        $("#tc-alert").classList.add("flash");
        v.className = "verdict bad";
        v.innerHTML = "<b>Massive overdose ✗</b>The screen said ELECTRON, but the hardware fired at the X-ray power level with the target out of the beam. All the operator saw was an unexplained error code.";
        stage.querySelector(".screen").classList.add("shake");
      } else if (r.outcome === "blocked") {
        $("#tc-alert").textContent = "INTERLOCK: BEAM BLOCKED";
        $("#tc-alert").style.color = "#f0c674";
        v.className = "verdict good";
        v.innerHTML = "<b>Saved by hardware ✓</b>The software still got it wrong, but an independent interlock saw the target was missing and refused to fire.";
      } else {
        $("#tc-alert").textContent = "TREATMENT COMPLETE";
        $("#tc-alert").style.color = "#9dff8a";
        v.className = "verdict good";
        v.innerHTML = `<b>Correct treatment ✓</b>${r.message} Because the edit came after setup finished, the setup task ran again with the right mode.`;
      }
      setTimeout(() => stage.querySelector(".screen").classList.remove("shake"), 600);
    }

    // Live view of the setup task, driven by the same model as the outcome.
    const stop = loop(() => {
      if (!start || finished) return;
      const t = now();
      let setupMode = null;
      let setupStart = null;
      for (const ev of events) {
        if (setupStart === null || ev.t >= setupStart + MAGNET_SETUP_SECONDS) {
          setupMode = ev.value;
          setupStart = ev.t;
        }
      }
      if (setupStart === null) return;
      const p = Math.min(1, (t - setupStart) / MAGNET_SETUP_SECONDS);
      $("#tc-bar").style.width = `${p * 100}%`;
      $("#tc-setup").textContent = p < 1 ? `moving magnets… ${(MAGNET_SETUP_SECONDS * (1 - p)).toFixed(1)} s` : "READY";
      $("#tc-hw").textContent = setupMode === "X" ? "X-RAY POWER (very high)" : "ELECTRON POWER (low)";
      $("#tc-hw").style.color = setupMode === "X" ? "#ffb347" : "";
      $("#tc-target").textContent = setupMode === "X" ? "IN BEAM" : "OUT OF BEAM";
      const screenMode = events[events.length - 1].value;
      if (screenMode === "E" && setupMode === "X") $("#tc-target").textContent = "OUT OF BEAM?  (screen says E)";
    });

    stage.querySelectorAll("[data-key]").forEach((b) => b.addEventListener("click", () => press(b.dataset.key)));
    $("#tc-beam").addEventListener("click", beam);
    $("#tc-reset").addEventListener("click", reset);
    const auto = (editAt, beamAt) => {
      reset();
      stage.querySelectorAll(".panel button").forEach((b) => (b.disabled = true));
      press("X");
      timers.push(setTimeout(() => press("E"), editAt * 1000));
      timers.push(setTimeout(() => {
        beam();
        stage.querySelectorAll(".panel button").forEach((b) => (b.disabled = false));
      }, beamAt * 1000));
    };
    $("#tc-auto-fast").addEventListener("click", () => auto(2, MAGNET_SETUP_SECONDS + 0.5));
    $("#tc-auto-slow").addEventListener("click", () => auto(MAGNET_SETUP_SECONDS + 1, MAGNET_SETUP_SECONDS * 2 + 1.5));

    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  },
};
