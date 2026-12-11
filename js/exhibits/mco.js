import { mcoAltitude, MCO, LBF_S_TO_N_S } from "../bugs.js";
import { crispCanvas, loop, fmt } from "../ui.js";

const MONTHS = ["Dec 1998", "Jan 1999", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep 23"];

export default {
  id: "mars-climate-orbiter",
  year: "1999",
  title: "Mars Climate Orbiter",
  summary: "One team used pound-force seconds, the other expected newton-seconds. The spacecraft flew too low into Mars.",
  cause: "Unit mismatch",
  costShort: "$125M orbiter",
  wing: "assumptions",
  tint: "#7a2e17",
  art: `<svg viewBox="0 0 100 100"><circle cx="58" cy="60" r="30" fill="#c1440e"/><circle cx="58" cy="60" r="34" fill="none" stroke="#ff9a6b" stroke-opacity=".35" stroke-width="3"/><path d="M8 18C40 22 60 40 66 46" stroke="#f0c674" stroke-width="2" stroke-dasharray="4 3" fill="none"/><path d="M8 18C34 26 46 40 48 52" stroke="#ff5a4f" stroke-width="2.5" fill="none"/><rect x="4" y="12" width="10" height="7" fill="#d9d9d9"/><path d="M1 15h3M14 15h4" stroke="#7fb3ff" stroke-width="3"/></svg>`,
  lede: "After a <b>nine-month trip</b>, NASA's orbiter arrived at Mars far lower than planned and was never heard from again. One piece of software reported thrust in <b>imperial units</b>; the software reading it expected <b>metric</b>.",
  facts: [
    ["Launched", "11 December 1998"],
    ["Lost", "23 September 1999"],
    ["Agency", "NASA / JPL, built by Lockheed Martin"],
    ["Cost", "$125 million orbiter (widely reported)"],
    ["Cause", "lbf·s read as N·s (4.45× off)"],
  ],
  instructions: "Fly the cruise to Mars. Every small thruster firing adds a little error. Then switch on the unit conversion and fly again.",
  story: `
    <p>On its way to Mars, the spacecraft regularly fired small thrusters to unload momentum from its reaction wheels. Each firing nudged its path a tiny bit, so the navigation team on the ground needed to know exactly how much.</p>
    <p>Ground software built by <b>Lockheed Martin</b> calculated those small forces and wrote them to a file in <b>pound-force seconds</b>. The interface specification said <b>newton-seconds</b>, and JPL's navigation software read the numbers as newton-seconds. Every value was too small by a factor of about <b>4.45</b>.</p>
    <p>Each error was tiny. Over nine months of firings they added up, and the trajectory drifted. The orbiter was meant to pass about <b>226 km</b> above Mars. Afterwards, the investigation estimated it actually came within about <b>57 km</b>, far below the roughly <b>80 km</b> it could survive.</p>
    <p>On 23 September 1999 it went behind Mars to fire its engine and enter orbit. It never came back out.</p>`,
  code: {
    source: `// Ground software (Lockheed Martin): small forces file
function writeThrusterImpulse(file, event) {
  const impulse = event.impulse_lbf_s;   // ❌ pound-force seconds
  file.write({ time: event.time, impulse });
}

// Navigation software (JPL): reads the same file
function readThrusterImpulse(record) {
  const impulse_N_s = record.impulse;    // assumes newton-seconds
  updateTrajectory(record.time, impulse_N_s);
}`,
    highlight: [3, 9],
    note: "Simplified. The specification required metric units; the bug is that one side didn't follow it, and nothing checked. A bare number like <code>2.5</code> carries no unit, so both sides were sure they were right.",
  },
  fix: "Convert to newton-seconds (multiply by 4.45) before writing the file. Better: put units in the data itself (<code>{ value: 2.5, unit: \"N·s\" }</code>) or in the type system, and test the interface end to end with real files from both teams.",
  lesson: "A number without its unit is half a fact. Interfaces between teams are where assumptions go to die.",
  sources: [
    { title: "NASA JPL: Mars Climate Orbiter team finds likely cause of loss (1999)", url: "https://www.jpl.nasa.gov/news/mars-climate-orbiter-team-finds-likely-cause-of-loss/" },
    { title: "Mars Climate Orbiter Mishap Investigation Board, Phase I Report (10 November 1999)", url: "https://llis.nasa.gov/llis_lib/pdf/1009464main1_0641-mr.pdf" },
    { title: "NASA APPEL: The Mars Climate Orbiter mishap", url: "https://appel.nasa.gov/2010/02/14/aa_2-9_sf_history-html/" },
  ],

  mount(stage) {
    stage.innerHTML = `
      <div class="sim">
        <div class="screen" style="height:430px;background:#03040a"><canvas aria-label="Trajectory to Mars" role="img"></canvas></div>
        <div class="panel">
          <label class="switch"><input type="checkbox" id="mc-fix"> Convert lbf·s → N·s (× ${LBF_S_TO_N_S.toFixed(2)})</label>
          <button class="btn primary" id="mc-go">🛰️ Fly to Mars</button>
          <div class="readout">
            <div class="row"><span>Date</span><span id="mc-date">Dec 1998</span></div>
            <div class="row"><span>Thruster firings</span><span id="mc-fires">0</span></div>
            <div class="row"><span>Value written</span><span id="mc-written">—</span></div>
            <div class="row"><span>Value read as</span><span id="mc-read">—</span></div>
          </div>
          <div class="readout">
            <div class="row"><span>Planned closest approach</span><span class="good">${MCO.planned} km</span></div>
            <div class="row"><span>Lowest survivable</span><span class="warnc">${MCO.survivable} km</span></div>
            <div class="row"><span>Actual closest approach</span><span id="mc-alt" class="big">${MCO.planned} km</span></div>
          </div>
          <div class="verdict" id="mc-verdict" aria-live="polite">Start the nine-month cruise.</div>
          <p class="hint">Start and end altitudes are from the investigation. The drift in between is illustrative.</p>
        </div>
      </div>`;

    const $ = (s) => stage.querySelector(s);
    const canvas = crispCanvas(stage.querySelector("canvas"));
    const stars = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 }));
    let run = null;
    const puffs = [];

    $("#mc-go").addEventListener("click", () => {
      run = { p: 0, fires: 0, nextFire: 0.06, done: false, lost: false };
      $("#mc-go").disabled = true;
      $("#mc-fix").disabled = true;
      $("#mc-verdict").className = "verdict";
      $("#mc-verdict").textContent = "Cruising… every thruster firing is reported to navigation.";
    });

    function update() {
      if (!run) return;
      const fixed = $("#mc-fix").checked;
      const alt = mcoAltitude(Math.min(1, run.p / 0.92), fixed);
      $("#mc-date").textContent = MONTHS[Math.min(MONTHS.length - 1, Math.floor(run.p * (MONTHS.length - 0.01)))];
      $("#mc-fires").textContent = fmt(run.fires);
      const lbf = 0.42 + (run.fires % 5) * 0.07;
      $("#mc-written").textContent = run.fires ? (fixed ? `${(lbf * LBF_S_TO_N_S).toFixed(2)} N·s` : `${lbf.toFixed(2)} (lbf·s)`) : "—";
      $("#mc-read").textContent = run.fires ? (fixed ? `${(lbf * LBF_S_TO_N_S).toFixed(2)} N·s ✓` : `${lbf.toFixed(2)} N·s ✗ (really ${(lbf * LBF_S_TO_N_S).toFixed(2)})`) : "—";
      $("#mc-read").className = run.fires ? (fixed ? "good" : "bad") : "";
      $("#mc-alt").textContent = `${Math.round(alt)} km`;
      $("#mc-alt").className = `big ${alt < MCO.survivable ? "bad" : alt < 150 ? "warnc" : "good"}`;
    }

    function finish() {
      run.done = true;
      $("#mc-go").disabled = false;
      $("#mc-fix").disabled = false;
      $("#mc-go").textContent = "🛰️ Fly again";
      const v = $("#mc-verdict");
      if ($("#mc-fix").checked) {
        v.className = "verdict good";
        v.innerHTML = `<b>Orbit insertion ✓</b>With both sides using newton-seconds, the trajectory stayed on target at ${MCO.planned} km.`;
      } else {
        v.className = "verdict bad";
        v.innerHTML = `<b>Signal lost ✗</b>The orbiter dipped to about ${MCO.actual} km, deep into the atmosphere, and was never heard from again.`;
      }
    }

    function draw(dt) {
      const { ctx, w, h } = canvas;
      ctx.fillStyle = "#03040a";
      ctx.fillRect(0, 0, w, h);
      for (const s of stars) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + s.r * 0.4})`;
        ctx.fillRect(s.x * w, s.y * h, s.r, s.r);
      }
      const mx = w * 0.72;
      const my = h * 0.62;
      const mr = Math.min(w, h) * 0.26;
      // atmosphere band (drawn exaggerated so the altitudes are visible)
      const kmToPx = (mr * 0.9) / 300;
      const atm = ctx.createRadialGradient(mx, my, mr, mx, my, mr + MCO.survivable * kmToPx);
      atm.addColorStop(0, "rgba(255,120,80,0.45)");
      atm.addColorStop(1, "rgba(255,120,80,0)");
      ctx.fillStyle = atm;
      ctx.beginPath();
      ctx.arc(mx, my, mr + MCO.survivable * kmToPx, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
      g.addColorStop(0, "#e2763c");
      g.addColorStop(1, "#7a2a10");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "600 11px JetBrains Mono, monospace";
      ctx.fillStyle = "rgba(255,180,150,0.9)";
      ctx.fillText("MARS", mx - 16, my + 4);
      // survivable line and planned orbit
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(240,198,116,0.7)";
      ctx.beginPath();
      ctx.arc(mx, my, mr + MCO.survivable * kmToPx, Math.PI * 0.9, Math.PI * 1.6);
      ctx.stroke();
      ctx.strokeStyle = "rgba(95,211,148,0.75)";
      ctx.beginPath();
      ctx.arc(mx, my, mr + MCO.planned * kmToPx, Math.PI * 0.8, Math.PI * 1.7);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(95,211,148,0.9)";
      ctx.fillText(`planned ${MCO.planned} km`, mx - mr - MCO.planned * kmToPx - 10, my - mr * 0.95);
      ctx.fillStyle = "rgba(240,198,116,0.9)";
      ctx.fillText(`${MCO.survivable} km limit`, mx - mr - 40, my + mr * 0.62);
      // Earth
      ctx.fillStyle = "#3b82f6";
      ctx.beginPath();
      ctx.arc(w * 0.08, h * 0.16, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(160,200,255,0.9)";
      ctx.fillText("EARTH", w * 0.08 - 16, h * 0.16 + 24);

      if (!run) return;
      if (!run.done) {
        run.p = Math.min(1, run.p + dt / 9);
        if (run.p >= run.nextFire && run.p < 0.9) {
          run.fires++;
          run.nextFire += 0.045;
          puffs.push({ life: 1 });
        }
      }
      const fixed = $("#mc-fix").checked;
      const alt = mcoAltitude(Math.min(1, run.p / 0.92), fixed);
      // trajectory: a curve from Earth to the closest-approach point at the current predicted altitude
      const target = { x: mx - (mr + alt * kmToPx) * Math.cos(0.5), y: my - (mr + alt * kmToPx) * Math.sin(0.5) };
      const start = { x: w * 0.08, y: h * 0.16 };
      const ctrl = { x: w * 0.42, y: h * 0.05 };
      const pt = (q) => ({ x: (1 - q) ** 2 * start.x + 2 * (1 - q) * q * ctrl.x + q * q * target.x, y: (1 - q) ** 2 * start.y + 2 * (1 - q) * q * ctrl.y + q * q * target.y });
      ctx.strokeStyle = fixed ? "rgba(95,211,148,0.6)" : "rgba(255,120,100,0.6)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let q = 0; q <= 1.001; q += 0.02) {
        const p = pt(q);
        q === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      const sc = pt(Math.min(1, run.p));
      for (let i = puffs.length - 1; i >= 0; i--) {
        const pf = puffs[i];
        pf.life -= dt * 2;
        if (pf.life <= 0) {
          puffs.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(150,200,255,${pf.life})`;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 6 + (1 - pf.life) * 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      const burning = run.p >= 1 && !fixed;
      ctx.fillStyle = burning ? `rgba(255,${100 + Math.random() * 100},60,1)` : "#e6e6e6";
      ctx.fillRect(sc.x - 4, sc.y - 3, 8, 6);
      if (!burning) {
        ctx.fillStyle = "#7fb3ff";
        ctx.fillRect(sc.x - 11, sc.y - 1, 6, 2);
        ctx.fillRect(sc.x + 5, sc.y - 1, 6, 2);
      } else {
        ctx.fillStyle = "rgba(255,160,90,0.5)";
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 10 + Math.random() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      update();
      if (run.p >= 1 && !run.done) finish();
    }

    const stop = loop((dt) => draw(dt));
    return () => {
      stop();
      canvas.destroy();
    };
  },
};
