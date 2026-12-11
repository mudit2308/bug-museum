import { patriotClockError, rangeGateShift, TENTH_24BIT, ERROR_PER_TICK, GAO_TABLE, binaryFraction } from "../bugs.js";
import { crispCanvas, loop, fmt } from "../ui.js";

// The real range gate's size isn't public; tracking here fails past this shift (illustrative).
const GATE_TOLERANCE = 300;

export default {
  id: "patriot",
  year: "1991",
  title: "The Patriot Missile at Dhahran",
  summary: "A clock that drifted by a third of a second after 100 hours. The defence system looked in the wrong place.",
  cause: "Floating-point precision",
  costShort: "28 lives",
  wing: "numbers",
  tint: "#1d4a2a",
  art: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="none" stroke="#3ddc84" stroke-width="2" opacity=".6"/><circle cx="50" cy="50" r="24" fill="none" stroke="#3ddc84" stroke-width="1.5" opacity=".4"/><path d="M50 50L82 30" stroke="#3ddc84" stroke-width="2.5"/><path d="M50 50L82 30A38 38 0 0 1 88 50z" fill="#3ddc84" opacity=".25"/><circle cx="68" cy="34" r="4" fill="#ff5a4f"/><rect x="56" y="40" width="20" height="14" fill="none" stroke="#f0c674" stroke-width="2" stroke-dasharray="3 2"/></svg>`,
  lede: "A Patriot missile battery had been running for <b>over 100 hours</b>. Its clock had drifted by about <b>0.34 seconds</b>, and in that time an incoming Scud missile travels more than half a kilometre.",
  facts: [
    ["Date", "25 February 1991"],
    ["Place", "Dhahran, Saudi Arabia"],
    ["System", "Patriot air-defence battery"],
    ["Uptime", "Over 100 hours, without a restart"],
    ["Cause", "0.1 can't be stored exactly in binary"],
  ],
  memorial: "A Scud missile struck an Army barracks, killing 28 American soldiers. The corrected software arrived the next day.",
  instructions: "Set how long the battery has been running, then launch a Scud. Watch where the radar looks for it.",
  story: `
    <p>During the Gulf War, Patriot batteries defended against Iraqi Scud missiles. To find an incoming missile, the system predicts where it will be next and searches a small window of radar range, the <b>range gate</b>.</p>
    <p>That prediction depends on time. The system clock counted time in <b>tenths of a second</b>, as a whole number, and multiplied it by 0.1 to get seconds. But 0.1 has no exact binary form: like ⅓ in decimal, it repeats forever. Squeezed into a <b>24-bit register</b>, it was cut short, losing about <b>0.000000095</b> of a second on every tick.</p>
    <p>That's nothing at first. But it adds up: after 100 hours, the computed time was off by about <b>0.34 seconds</b>, and the range gate was off by about <b>687 metres</b>, according to the U.S. General Accounting Office. At Dhahran, on 25 February 1991, the battery had been running for over 100 hours. The incoming Scud fell outside the gate and wasn't tracked.</p>
    <p>The problem was already known. A software fix was on its way, and operators had been told that very long run times were a problem, but not exactly how long was too long. The fix reached Dhahran on 26 February, one day too late.</p>`,
  code: {
    source: `let tenths = 0;               // ticks every 0.1 s, as a whole number
const TENTH = 0.0999999046;   // 0.1 as stored in a 24-bit register

setInterval(() => tenths++, 100);

function now() {
  return tenths * TENTH;      // ❌ loses ~0.000000095 s every tick
}
// After 100 hours (3,600,000 ticks): about 0.34 s behind
const predicted = scud.position + scud.velocity * (now() - lastSeen);`,
    highlight: [7],
    note: "A simplified model of the calculation the GAO describes. The error per tick is tiny; it's the multiplication by millions of ticks that makes it deadly.",
  },
  fix: "Restarting the system resets the clock, so the error starts again from zero. The software fix used a more accurate time conversion. In general: never accumulate time by adding or multiplying an inexact value over and over, and be suspicious of any system that's only been tested for short runs.",
  lesson: "A tiny error times a big number is a big error. Floating-point bugs hide in systems that run longer than anyone tested.",
  sources: [
    { title: "U.S. GAO, IMTEC-92-26: Patriot Missile Defense, Software Problem Led to System Failure at Dhahran, Saudi Arabia (1992)", url: "https://www.gao.gov/products/imtec-92-26" },
    { title: "Robert Skeel, Roundoff Error and the Patriot Missile, SIAM News (1992)", url: "https://www-users.cse.umn.edu/~arnold/disasters/Patriot-dharan-skeel-siam.pdf" },
    { title: "Douglas N. Arnold, The Patriot Missile Failure", url: "https://www-users.cse.umn.edu/~arnold/disasters/patriot.html" },
  ],

  mount(stage) {
    stage.innerHTML = `
      <div class="sim">
        <div class="screen" style="height:430px;background:#020a05"><canvas aria-label="Radar screen" role="img"></canvas></div>
        <div class="panel">
          <label for="pt-hours" style="font-weight:600">Battery running for <span id="pt-hours-out" class="warnc">8 hours</span></label>
          <input type="range" id="pt-hours" min="0" max="100" step="1" value="8">
          <div class="controls">
            <button class="btn primary" id="pt-launch">🚀 Incoming Scud!</button>
            <button class="btn" id="pt-reboot">↺ Restart the battery</button>
          </div>
          <div class="readout">
            <div class="row"><span>Clock ticks</span><span id="pt-ticks">0</span></div>
            <div class="row"><span>Clock error</span><span id="pt-err">0 s</span></div>
            <div class="row"><span>Range gate off by</span><span id="pt-shift" class="big">0 m</span></div>
          </div>
          <div class="readout" aria-label="0.1 in binary">
            <div style="color:var(--dim)">0.1 in binary repeats forever:</div>
            <div style="overflow-wrap:anywhere"><span class="good" id="pt-kept"></span><span class="bad" style="text-decoration:line-through" id="pt-lost"></span>…</div>
            <div style="color:var(--dim);margin-top:4px">Stored as <span id="pt-stored"></span> (lost ${ERROR_PER_TICK.toExponential(2)} per tick)</div>
          </div>
          <div class="verdict" id="pt-verdict" aria-live="polite">Launch a Scud to see if the radar finds it.</div>
        </div>
      </div>
      <table class="readout" style="width:100%;margin-top:16px;border-collapse:collapse" aria-label="GAO table">
        <caption style="text-align:left;color:var(--dim);font-family:var(--sans);font-size:13px;padding-bottom:6px">The GAO's table, recomputed live from the 24-bit error. The highlighted row is closest to your setting.</caption>
        <thead><tr style="color:var(--dim)"><th style="text-align:left">Hours running</th><th style="text-align:right">Clock error</th><th style="text-align:right">Range gate shift</th></tr></thead>
        <tbody id="pt-table"></tbody>
      </table>`;

    const $ = (s) => stage.querySelector(s);
    const canvas = crispCanvas(stage.querySelector("canvas"));
    const bin = binaryFraction(0.1, 34);
    $("#pt-kept").textContent = bin.slice(0, 25);
    $("#pt-lost").textContent = bin.slice(25);
    $("#pt-stored").textContent = TENTH_24BIT.toFixed(10);

    let hours = 8;
    let sweep = 0;
    let run = null;

    function update() {
      hours = +$("#pt-hours").value;
      $("#pt-hours-out").textContent = `${hours} hour${hours === 1 ? "" : "s"}`;
      $("#pt-ticks").textContent = fmt(hours * 36000);
      $("#pt-err").textContent = `${patriotClockError(hours).toFixed(4)} s`;
      const shift = rangeGateShift(hours);
      $("#pt-shift").textContent = `${fmt(shift)} m`;
      $("#pt-shift").className = `big ${shift > GATE_TOLERANCE ? "bad" : shift > GATE_TOLERANCE * 0.5 ? "warnc" : "good"}`;
      let best = 0;
      GAO_TABLE.forEach((r, i) => {
        if (Math.abs(r.hours - hours) < Math.abs(GAO_TABLE[best].hours - hours)) best = i;
      });
      $("#pt-table").innerHTML = GAO_TABLE.map((r, i) => `<tr style="${i === best ? "background:rgba(240,198,116,.12)" : ""}"><td>${r.hours}</td><td style="text-align:right">${patriotClockError(r.hours).toFixed(4)} s</td><td style="text-align:right">${fmt(rangeGateShift(r.hours))} m</td></tr>`).join("");
    }

    $("#pt-hours").addEventListener("input", () => {
      update();
      run = null;
      $("#pt-verdict").className = "verdict";
      $("#pt-verdict").textContent = "Launch a Scud to see if the radar finds it.";
    });
    $("#pt-reboot").addEventListener("click", () => {
      $("#pt-hours").value = 0;
      $("#pt-hours").dispatchEvent(new Event("input"));
    });
    $("#pt-launch").addEventListener("click", () => {
      run = { t: 0, shift: rangeGateShift(hours), tracked: rangeGateShift(hours) <= GATE_TOLERANCE, done: false };
      $("#pt-launch").disabled = true;
      $("#pt-verdict").className = "verdict";
      $("#pt-verdict").textContent = "Scud detected. Predicting where to look next…";
    });

    function finish() {
      run.done = true;
      $("#pt-launch").disabled = false;
      const v = $("#pt-verdict");
      if (run.tracked) {
        v.className = "verdict good";
        v.innerHTML = `<b>Target tracked and intercepted ✓</b>The range gate was only ${fmt(run.shift)} m off, close enough to keep the Scud in view.`;
      } else {
        v.className = "verdict bad";
        v.innerHTML = `<b>Track lost ✗</b>The radar searched ${fmt(run.shift)} m away from the Scud, found nothing, and dropped it. ${hours >= 100 ? "This is what happened at Dhahran." : ""}`;
      }
    }

    function draw(dt) {
      const { ctx, w, h } = canvas;
      const cx = w / 2;
      const cy = h * 0.92;
      const R = Math.min(w * 0.48, h * 0.88);
      ctx.fillStyle = "#020a05";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(61,220,132,0.22)";
      ctx.lineWidth = 1;
      for (let k = 1; k <= 4; k++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (R * k) / 4, Math.PI, 2 * Math.PI);
        ctx.stroke();
      }
      for (let a = 0; a <= 6; a++) {
        const ang = Math.PI + (a / 6) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
        ctx.stroke();
      }
      sweep = (sweep + dt * 1.6) % Math.PI;
      const sa = Math.PI + sweep;
      const grad = ctx.createConicGradient ? ctx.createConicGradient(sa - 0.5, cx, cy) : null;
      if (grad) {
        grad.addColorStop(0, "rgba(61,220,132,0)");
        grad.addColorStop(0.08, "rgba(61,220,132,0.35)");
        grad.addColorStop(0.081, "rgba(61,220,132,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R, sa - 0.5, sa);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(61,220,132,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sa) * R, cy + Math.sin(sa) * R);
      ctx.stroke();

      ctx.fillStyle = "#3ddc84";
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "600 11px JetBrains Mono, monospace";
      ctx.fillText("PATRIOT", cx + 8, cy - 6);

      if (!run) return;
      if (!run.done) run.t += dt / 4.5;
      const p = Math.min(1, run.t);
      const path = (q) => ({ x: cx - R * 0.75 + R * 0.62 * q, y: cy - R * 0.9 + R * 0.86 * q });
      const scud = path(p);
      // trail
      ctx.strokeStyle = "rgba(255,90,79,0.5)";
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      const s0 = path(0);
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(scud.x, scud.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // range gate (predicted position), shifted by the clock error
      const pxPerM = (R * 0.62) / 3000;
      const gate = path(Math.min(1, p + 0.04));
      const gx = gate.x + run.shift * pxPerM;
      const gy = gate.y + run.shift * pxPerM * 1.38;
      if (p > 0.15 && p < 0.85) {
        ctx.strokeStyle = "#f0c674";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(gx - 22, gy - 16, 44, 32);
        ctx.setLineDash([]);
        ctx.fillStyle = "#f0c674";
        ctx.fillText("RANGE GATE", gx - 22, gy - 22);
      }
      if (!run.tracked || p < 0.82) {
        ctx.fillStyle = "#ff5a4f";
        ctx.beginPath();
        ctx.arc(scud.x, scud.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText("SCUD", scud.x + 9, scud.y + 4);
      }
      if (run.tracked && p >= 0.6) {
        const q = Math.min(1, (p - 0.6) / 0.22);
        const ix = cx + (scud.x - cx) * q;
        const iy = cy + (scud.y - cy) * q;
        ctx.strokeStyle = "rgba(240,198,116,0.8)";
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ix, iy);
        ctx.stroke();
        if (q >= 1) {
          ctx.fillStyle = "rgba(255,200,90,0.8)";
          ctx.beginPath();
          ctx.arc(scud.x, scud.y, 18 * Math.random() + 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (!run.tracked && p > 0.5 && p < 0.85) {
        ctx.fillStyle = "#ff5a4f";
        ctx.fillText("NO TARGET IN GATE · TRACK DROPPED", 14, 22);
      }
      if (p >= 1 && !run.done) finish();
    }

    update();
    const stop = loop((dt) => draw(dt));
    return () => {
      stop();
      canvas.destroy();
    };
  },
};
