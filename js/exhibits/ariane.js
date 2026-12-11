import { horizontalBias, toInt16, toInt16Saturated, OperandError, INT16_MAX, ARIANE5_FAIL_TIME } from "../bugs.js";
import { crispCanvas, loop, fmt, reduceMotion } from "../ui.js";

const SPEED = 4.5; // flight seconds per real second
const BACKUP_FAIL = ARIANE5_FAIL_TIME - 0.072; // one 72 ms data cycle earlier
const BREAKUP = 38.6;

export default {
  id: "ariane-5",
  year: "1996",
  title: "Ariane 5, Flight 501",
  summary: "A brand-new rocket destroyed 37 seconds after launch, because one number didn't fit in 16 bits.",
  cause: "Integer overflow",
  costShort: "≈ $370M",
  wing: "numbers",
  tint: "#7a3b1d",
  art: `<svg viewBox="0 0 100 100"><defs><linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#ff6a00" stop-opacity="0"/></linearGradient></defs><path d="M50 8c7 8 9 20 9 34v30H41V42c0-14 2-26 9-34z" fill="#f4efe6"/><path d="M41 52h18v6H41z" fill="#1b1b1b"/><rect x="31" y="38" width="8" height="36" rx="4" fill="#e9e2d6"/><rect x="61" y="38" width="8" height="36" rx="4" fill="#e9e2d6"/><path d="M42 72h16l-4 22h-8z" fill="url(#fl)"/><path d="M32 74h6l-3 14zM62 74h6l-3 14z" fill="url(#fl)"/></svg>`,
  lede: "On its first flight, Europe's new rocket <b>veered off course and was destroyed about 40 seconds after lift-off</b>. The cause was a single number that got too big for the space it was stored in.",
  facts: [
    ["Date", "4 June 1996"],
    ["Place", "Kourou, French Guiana"],
    ["Rocket", "Ariane 5, maiden flight 501"],
    ["Cost", "≈ $370 million (widely cited)"],
    ["Cause", "64-bit float → 16-bit integer overflow"],
  ],
  instructions: "Launch Ariane 5 and watch the horizontal bias. Then try Ariane 4, or turn on the protection.",
  story: `
    <p>On 4 June 1996, Europe's new <b>Ariane 5</b> lifted off from Kourou on its first flight, carrying four science satellites. About 40 seconds later, at an altitude of roughly 3,700 metres, it veered off its flight path, broke up and was destroyed.</p>
    <p>The cause was inside the <b>Inertial Reference System (SRI)</b>, whose software was reused from Ariane 4. One function converted a 64-bit floating-point value, the <b>horizontal bias (BH)</b>, into a 16-bit signed integer. Ariane 5 flew faster sideways than Ariane 4 ever did, so BH grew past <b>32,767</b>, the largest number 16 bits can hold.</p>
    <p>That conversion wasn't protected. It raised an <b>operand error</b> and the SRI shut itself down. The backup SRI ran identical software, so it had already failed the same way one data cycle (72 ms) earlier. The flight computer then read the SRI's diagnostic output <b>as if it were flight data</b> and swung the engine nozzles to full deflection.</p>
    <p>The saddest detail: this alignment code <b>had no purpose after lift-off</b> on Ariane 5. It kept running for about 40 seconds only because Ariane 4 had needed it.</p>`,
  code: {
    source: `// Reused from Ariane 4, where this value could never get this big
function alignment(horizontalVelocity) {
  const bias = computeHorizontalBias(horizontalVelocity); // 64-bit float
  const bh = toInt16(bias); // ❌ no range check on this one
  sendToGuidance(bh);
}

function toInt16(x) {
  if (x > 32767 || x < -32768) throw new OperandError(); // never caught
  return Math.trunc(x);
}`,
    highlight: [4],
    note: "Simplified in JavaScript; the real code was Ada. Other conversions in the same code <b>were</b> protected. This one was left out because analysis showed it couldn't overflow… on Ariane 4's trajectory.",
  },
  fix: "Protect the conversion: check the range or clamp the value, like the other variables in the same code. Better still, don't run code that has no job: the alignment function wasn't needed after lift-off. And test reused code against the new rocket's real flight profile, not the old one's.",
  lesson: "Reusing code means reusing its assumptions. Ariane 4's code was correct for Ariane 4.",
  sources: [
    { title: "Ariane 5 Flight 501 Failure: Report by the Inquiry Board (Paris, 19 July 1996)", url: "https://www-users.cse.umn.edu/~arnold/disasters/ariane5rep.html" },
    { title: "ESA press release: Ariane 501, presentation of Inquiry Board report", url: "https://www.esa.int/Newsroom/Press_Releases/Ariane_501_-_Presentation_of_Inquiry_Board_report" },
    { title: "Wikipedia: Ariane flight V88", url: "https://en.wikipedia.org/wiki/Ariane_flight_V88" },
  ],

  mount(stage) {
    stage.innerHTML = `
      <div class="sim">
        <div class="screen" style="height:440px"><canvas aria-label="Rocket launch animation" role="img"></canvas></div>
        <div class="panel">
          <div class="controls">
            <div class="seg" role="group" aria-label="Rocket">
              <button data-rocket="ariane4" aria-pressed="false">Ariane 4</button>
              <button data-rocket="ariane5" aria-pressed="true">Ariane 5</button>
            </div>
            <label class="switch"><input type="checkbox" id="ar-fix"> Protect the conversion</label>
          </div>
          <button class="btn primary" id="ar-launch">🚀 Launch</button>
          <div class="readout">
            <div class="row"><span>Mission time</span><span id="ar-t">T+0.0 s</span></div>
            <div class="row"><span>Altitude</span><span id="ar-alt">0 m</span></div>
            <div class="row"><span>Horizontal bias (BH)</span><span id="ar-bh">0</span></div>
            <div class="meter" style="margin:8px 0 4px"><i id="ar-meter"></i></div>
            <div class="row"><span>Largest 16-bit number</span><span>32,767</span></div>
          </div>
          <div class="readout" aria-label="Inertial reference systems">
            <div class="row"><span>SRI 1 (backup)</span><span id="ar-sri1" class="good">● OK</span></div>
            <div class="row"><span>SRI 2 (active)</span><span id="ar-sri2" class="good">● OK</span></div>
            <div class="row"><span>Engine nozzles</span><span id="ar-noz">Normal</span></div>
          </div>
          <div class="verdict" id="ar-verdict" aria-live="polite">Pick a rocket and launch. Keep an eye on the horizontal bias.</div>
          <p class="hint">BH values are illustrative (the real numbers weren't published). The timing follows the inquiry: the inertial systems failed at T+36.7 s.</p>
        </div>
      </div>`;

    const $ = (s) => stage.querySelector(s);
    const canvas = crispCanvas(stage.querySelector("canvas"));
    let rocket = "ariane5";
    let sim = null;
    const smoke = [];
    const debris = [];
    const clouds = Array.from({ length: 14 }, (_, i) => ({ x: Math.random(), alt: 600 + i * 420 + Math.random() * 300, s: 0.6 + Math.random() * 0.8 }));

    const reset = () => {
      sim = { t: 0, running: false, sri1: true, sri2: true, angle: 0, drift: 0, exploded: false, done: false, saturated: false };
      smoke.length = 0;
      debris.length = 0;
      updatePanel();
      $("#ar-verdict").className = "verdict";
      $("#ar-verdict").textContent = "Pick a rocket and launch. Keep an eye on the horizontal bias.";
    };

    for (const b of stage.querySelectorAll("[data-rocket]")) {
      b.addEventListener("click", () => {
        if (sim.running) return;
        rocket = b.dataset.rocket;
        for (const x of stage.querySelectorAll("[data-rocket]")) x.setAttribute("aria-pressed", String(x === b));
        reset();
      });
    }
    $("#ar-fix").addEventListener("change", () => !sim.running && reset());
    $("#ar-launch").addEventListener("click", () => {
      reset();
      sim.running = true;
      $("#ar-launch").disabled = true;
      $("#ar-verdict").textContent = "Lift-off…";
    });

    const altitudeAt = (t) => 2.72 * t * t; // ≈ 3,700 m at T+36.9 s

    function updatePanel() {
      const t = sim.t;
      const bh = horizontalBias(rocket, t);
      $("#ar-t").textContent = `T+${t.toFixed(1)} s`;
      $("#ar-alt").textContent = `${fmt(altitudeAt(Math.min(t, BREAKUP)))} m`;
      const over = bh > INT16_MAX;
      $("#ar-bh").textContent = over && !$("#ar-fix").checked ? `${fmt(bh)} ⚠` : fmt(Math.min(bh, $("#ar-fix").checked ? INT16_MAX : bh));
      $("#ar-bh").className = over ? "bad" : bh > INT16_MAX * 0.8 ? "warnc" : "";
      const m = $("#ar-meter");
      m.style.width = `${Math.min(100, (bh / INT16_MAX) * 100)}%`;
      m.style.background = over ? "var(--danger)" : bh > INT16_MAX * 0.8 ? "var(--brass-2)" : "var(--ok)";
      const status = (ok) => (ok ? ["good", "● OK"] : ["bad", "● FAILED (operand error)"]);
      [$("#ar-sri1").className, $("#ar-sri1").textContent] = status(sim.sri1);
      [$("#ar-sri2").className, $("#ar-sri2").textContent] = status(sim.sri2);
      $("#ar-noz").textContent = sim.sri2 ? "Normal" : "FULL DEFLECTION";
      $("#ar-noz").className = sim.sri2 ? "" : "bad";
    }

    function finish(ok) {
      sim.running = false;
      sim.done = true;
      $("#ar-launch").disabled = false;
      $("#ar-launch").textContent = "🚀 Launch again";
      const v = $("#ar-verdict");
      if (ok) {
        v.className = "verdict good";
        v.innerHTML = rocket === "ariane4"
          ? "<b>Nominal flight ✓</b>Ariane 4 never flew sideways fast enough for BH to pass 32,767. That's why the code had always worked."
          : "<b>Nominal flight ✓</b>BH was clamped at 32,767 instead of crashing the system. And the alignment function wasn't even needed after lift-off.";
      } else {
        v.className = "verdict bad";
        v.innerHTML = "<b>Launcher destroyed 💥</b>BH passed 32,767, the conversion threw an operand error, both inertial systems shut down, and the flight computer steered on garbage.";
      }
    }

    function step(dt) {
      if (!sim.running) return;
      sim.t += dt * SPEED;
      const t = sim.t;
      const bh = horizontalBias(rocket, t);
      if ($("#ar-fix").checked) {
        if (bh > INT16_MAX) sim.saturated = true;
        toInt16Saturated(bh);
      } else {
        try {
          toInt16(bh);
        } catch (err) {
          if (!(err instanceof OperandError)) throw err;
          if (t >= BACKUP_FAIL) sim.sri1 = false;
          if (t >= ARIANE5_FAIL_TIME) sim.sri2 = false;
        }
      }
      if (!sim.sri2 && !sim.alerted) {
        sim.alerted = true;
        $("#ar-verdict").className = "verdict bad";
        $("#ar-verdict").innerHTML = "<b>Operand error at T+36.7 s</b>Both inertial units just shut down. The flight computer is now reading their diagnostic data as if it were flight data…";
      } else if (sim.sri2 && sim.t > 25 && !sim.alerted && rocket === "ariane5" && !$("#ar-fix").checked) {
        $("#ar-verdict").textContent = "Climbing… BH is getting close to the 16-bit limit.";
      }
      if (!sim.sri2) {
        sim.angle = Math.min(1.5, sim.angle + dt * SPEED * 0.9);
        sim.drift += Math.sin(sim.angle) * dt * SPEED * 90;
      }
      if (!sim.sri2 && t >= BREAKUP && !sim.exploded) explode();
      if (sim.exploded && t > BREAKUP + 3) finish(false);
      if (sim.sri2 && t >= 42) finish(true);
      updatePanel();
    }

    function explode() {
      sim.exploded = true;
      stage.querySelector(".screen").classList.add("shake");
      const n = reduceMotion ? 40 : 140;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 30 + Math.random() * 160;
        debris.push({ x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + Math.random(), r: 2 + Math.random() * 5, hot: Math.random() < 0.6 });
      }
    }

    function draw() {
      const { ctx, w, h } = canvas;
      const t = sim.t;
      const alt = altitudeAt(Math.min(t, BREAKUP + 0.5));
      const dark = Math.min(1, alt / 9000);
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, `rgb(${20 - dark * 14}, ${80 - dark * 64}, ${150 - dark * 110})`);
      sky.addColorStop(1, `rgb(${140 - dark * 110}, ${190 - dark * 150}, ${230 - dark * 170})`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      const pxPerM = 0.09;
      const rx = w / 2 + sim.drift * 0.4;
      const ry = h * 0.62;

      // clouds
      for (const c of clouds) {
        const y = ry - (c.alt - alt) * pxPerM * 1.4;
        if (y < -40 || y > h + 40) continue;
        ctx.fillStyle = `rgba(255,255,255,${0.55 - dark * 0.3})`;
        const cx = c.x * w;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.ellipse(cx + k * 18 * c.s, y + (k % 2) * 6, 26 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ground and pad
      const groundY = ry + 46 + alt * pxPerM * 1.4;
      if (groundY < h + 10) {
        ctx.fillStyle = "#1f3a1e";
        ctx.fillRect(0, groundY, w, h - groundY);
        ctx.fillStyle = "#3d3d3d";
        ctx.fillRect(w / 2 - 40, groundY - 6, 80, 6);
        ctx.fillStyle = "#555";
        ctx.fillRect(w / 2 + 26, groundY - 120, 8, 114);
      }

      // smoke trail
      if (sim.running && !sim.exploded) {
        smoke.push({ x: rx - Math.sin(sim.angle) * -40, y: ry + 50, alt, r: 6, life: 1 });
      }
      for (let i = smoke.length - 1; i >= 0; i--) {
        const s = smoke[i];
        s.life -= 0.012;
        s.r += 0.5;
        const y = s.y + (alt - s.alt) * pxPerM * 1.4;
        if (s.life <= 0 || y > h + 50) {
          smoke.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(235,232,225,${s.life * 0.35})`;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!sim.exploded) drawRocket(ctx, rx, ry, sim.angle, rocket, sim.running);

      // explosion
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.x += d.vx * 0.016;
        d.y += d.vy * 0.016 + 0.4;
        d.life -= 0.012;
        if (d.life <= 0) {
          debris.splice(i, 1);
          continue;
        }
        ctx.fillStyle = d.hot ? `rgba(255,${120 + Math.random() * 120},40,${d.life})` : `rgba(90,85,80,${d.life * 0.8})`;
        ctx.beginPath();
        ctx.arc(rx + d.x, ry + d.y, d.r * (d.hot ? 1 : 2.2), 0, Math.PI * 2);
        ctx.fill();
      }
      if (sim.exploded && t < BREAKUP + 0.6) {
        ctx.fillStyle = `rgba(255,230,160,${1 - (t - BREAKUP) / 0.6})`;
        ctx.fillRect(0, 0, w, h);
      }
      if (sim.exploded) {
        ctx.fillStyle = "rgba(255,90,80,0.95)";
        ctx.font = "700 15px JetBrains Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText("LAUNCHER DESTROYED · T+39 s", w / 2, 34);
      } else if (!sim.sri2) {
        ctx.fillStyle = "rgba(255,90,80,0.95)";
        ctx.font = "700 14px JetBrains Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText("OPERAND ERROR · SRI 1 + SRI 2 DOWN", w / 2, 34);
      }
    }

    function drawRocket(ctx, x, y, angle, kind, firing) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      if (firing) {
        const len = 34 + Math.random() * 16;
        const g = ctx.createLinearGradient(0, 40, 0, 40 + len);
        g.addColorStop(0, "#fff6c2");
        g.addColorStop(0.4, "#ffb020");
        g.addColorStop(1, "rgba(255,80,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-7, 40);
        ctx.lineTo(7, 40);
        ctx.lineTo(0, 40 + len);
        ctx.fill();
        if (kind === "ariane5") {
          for (const s of [-15, 15]) {
            ctx.beginPath();
            ctx.moveTo(s - 4, 34);
            ctx.lineTo(s + 4, 34);
            ctx.lineTo(s, 34 + len * 0.9);
            ctx.fill();
          }
        }
      }
      ctx.fillStyle = "#f3efe8";
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      const bodyW = kind === "ariane5" ? 14 : 10;
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.quadraticCurveTo(bodyW / 2 + 2, -40, bodyW / 2, -30);
      ctx.lineTo(bodyW / 2, 40);
      ctx.lineTo(-bodyW / 2, 40);
      ctx.lineTo(-bodyW / 2, -30);
      ctx.quadraticCurveTo(-bodyW / 2 - 2, -40, 0, -52);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1e1e1e";
      ctx.fillRect(-bodyW / 2, -4, bodyW, 5);
      if (kind === "ariane5") {
        ctx.fillStyle = "#e7e1d6";
        for (const s of [-15, 15]) {
          ctx.beginPath();
          ctx.roundRect(s - 4, -10, 8, 44, 4);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = "#d9d2c5";
        for (const s of [-10, 10]) {
          ctx.beginPath();
          ctx.roundRect(s - 3, 14, 6, 26, 3);
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "600 12px Inter, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(kind === "ariane5" ? "Ariane 5" : "Ariane 4", x - 26, y - 30);
    }

    reset();
    const stop = loop((dt) => {
      step(dt);
      draw();
    });
    return () => {
      stop();
      canvas.destroy();
    };
  },
};
