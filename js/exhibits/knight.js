import { KNIGHT, LOSS_PER_SERVER_MINUTE } from "../bugs.js";
import { loop, money } from "../ui.js";

const SECONDS_PER_MINUTE = 0.8; // real seconds per trading minute

export default {
  id: "knight-capital",
  year: "2012",
  title: "Knight Capital",
  summary: "One of eight servers missed a deployment. An old flag woke up dead code, and $460 million was gone in 45 minutes.",
  cause: "Bad deployment + dead code",
  costShort: "$460M+",
  wing: "timing",
  tint: "#173a5e",
  art: `<svg viewBox="0 0 100 100"><g fill="#22324a" stroke="#4f6b94" stroke-width="2">${[0, 1, 2, 3].map((i) => `<rect x="${12 + i * 20}" y="22" width="16" height="56" rx="2"/>`).join("")}</g>${[0, 1, 2, 3].map((i) => `<circle cx="${20 + i * 20}" cy="30" r="2.5" fill="${i === 3 ? "#ff5a4f" : "#5fd394"}"/>`).join("")}<path d="M10 88l18-8 14 6 18-14 14 4 16-20" stroke="#ff5a4f" stroke-width="3" fill="none"/></svg>`,
  lede: "A trading firm rolled out new code to 8 servers. <b>One server didn't get it.</b> When the market opened, a reused flag switched on code that had been dead for years, and it started buying and selling without stopping.",
  facts: [
    ["Date", "1 August 2012"],
    ["Place", "US stock market, New York"],
    ["Company", "Knight Capital Americas"],
    ["Loss", "Over $460 million in about 45 minutes (SEC)"],
    ["Cause", "Incomplete deployment, reused flag, dead code"],
  ],
  instructions: "Deploy the release, then open the market. Losses climb every minute. Can you find the bad server and stop it faster than Knight did?",
  story: `
    <p>Knight Capital was one of the biggest traders of US stocks. For a new NYSE program starting on 1 August 2012, it updated its order router, SMARS, on <b>eight servers</b>. The deployment was done by hand, and a technician <b>didn't copy the new code to the eighth server</b>. Nobody double-checked.</p>
    <p>The new code reused a flag that once switched on an old feature called <b>Power Peg</b>, unused since 2003 but never deleted. On seven servers, the flag now meant "use the new feature". On the eighth, it still meant <b>Power Peg</b>.</p>
    <p>Power Peg's safety check, which stopped it once an order was filled, had been moved elsewhere years earlier. So for each customer order, server eight kept sending more orders, forever. While handling <b>212 customer orders</b>, it produced over <b>4 million trades in 154 stocks</b>, about 397 million shares, in 45 minutes.</p>
    <p>Before the market opened, the system had sent <b>97 automated emails</b> flagging the problem. Nobody acted on them. During the chaos, the team rolled back the new code on the seven good servers, which made things worse: now every server ran Power Peg. Knight lost over $460 million and needed an emergency rescue by investors within days.</p>`,
  code: {
    source: `// 2012 release: reuse an "unused" flag for the new feature
function route(order) {
  if (order.flags.includes("POWER_PEG")) {   // ❌ old flag, new meaning
    return retailLiquidityProgram(order);    // on 7 servers
  }
  // ...
}

// Server 8 still had the old version, where the same flag ran this:
function powerPeg(order) {                   // dead code, unused since 2003
  while (true) sendChildOrder(order);        // "stop when filled" had moved away
}`,
    highlight: [3, 11],
    note: "Simplified from the SEC's description. No single line was the bug: it took a manual deploy, a repurposed flag, years-old dead code and ignored alerts, all at once.",
  },
  fix: "Automate deployments and verify every server runs the same version before going live. Delete dead code instead of leaving it switched off. Never give an old flag a new meaning. And build a kill switch, with someone watching the alerts, for systems that can lose money this fast.",
  lesson: "Dead code isn't dead until it's deleted. And a deployment isn't done until you've checked every machine.",
  sources: [
    { title: "SEC press release 2013-222: SEC charges Knight Capital with violations of market access rule", url: "https://www.sec.gov/news/press-release/2013-222" },
    { title: "SEC Order: In the Matter of Knight Capital Americas LLC (Release No. 34-70694, 16 October 2013)", url: "https://www.sec.gov/litigation/admin/2013/34-70694.pdf" },
    { title: "Wikipedia: Knight Capital Group", url: "https://en.wikipedia.org/wiki/Knight_Capital_Group" },
  ],

  mount(stage) {
    stage.innerHTML = `
      <div class="sim">
        <div class="screen" style="min-height:380px;background:#070b12;padding:16px">
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:12px;font:600 13px var(--mono);color:#8fa6c8">
            <span>SMARS ORDER ROUTER · 8 SERVERS</span>
            <span id="kn-clock">8:00 AM</span>
          </div>
          <div id="kn-servers" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px"></div>
          <div style="display:flex;justify-content:space-between;gap:10px;margin-top:16px;flex-wrap:wrap;font:13px var(--mono);color:#8fa6c8">
            <span>📧 Automated emails: <b id="kn-mail" style="color:#cfe0ff">0</b> unread</span>
            <span>Orders sent: <b id="kn-orders" style="color:#cfe0ff">0</b></span>
          </div>
        </div>
        <div class="panel">
          <div class="controls">
            <button class="btn primary" id="kn-deploy">1 · Deploy the new release</button>
            <button class="btn" id="kn-open" disabled>2 · Open the market, 9:30</button>
          </div>
          <div class="readout">
            <div class="row"><span>Loss so far</span><span id="kn-loss" class="big">$0</span></div>
            <div class="meter"><i id="kn-meter"></i></div>
            <div class="row"><span>Knight's real loss</span><span>$460 million+</span></div>
          </div>
          <button class="btn danger" id="kn-rollback" disabled>↩ Roll back the release on all servers</button>
          <div class="verdict" id="kn-verdict" aria-live="polite">Start by deploying the release.</div>
          <p class="hint">Once the market opens, click a server to pull its plug. Each trading minute runs in under a second.</p>
        </div>
      </div>`;

    const $ = (s) => stage.querySelector(s);
    let st;
    let stop = () => {};

    function reset() {
      st = {
        phase: "idle",
        servers: Array.from({ length: 8 }, (_, i) => ({ id: i + 1, version: "old", on: true })),
        minutes: 0,
        loss: 0,
        orders: 0,
        mail: 0,
        rolledBack: false,
      };
      $("#kn-deploy").disabled = false;
      $("#kn-open").disabled = true;
      $("#kn-rollback").disabled = true;
      $("#kn-clock").textContent = "8:00 AM";
      $("#kn-verdict").className = "verdict";
      $("#kn-verdict").textContent = "Start by deploying the release.";
      render();
    }

    const rogue = (s) => s.on && st.phase === "open" && (s.version === "old");

    function render() {
      $("#kn-servers").innerHTML = st.servers
        .map((s) => {
          const r = rogue(s);
          const label = !s.on ? "STOPPED" : s.version === "new" ? "new code · RLP" : s.version === "old" && st.phase !== "idle" ? "OLD CODE · Power Peg" : "old code";
          const color = !s.on ? "#5b6472" : r ? "#ff5a4f" : s.version === "new" ? "#5fd394" : st.phase === "idle" ? "#8fa6c8" : "#f0c674";
          return `<button class="srv" data-id="${s.id}" ${st.phase !== "open" || !s.on ? "disabled" : ""} aria-label="Server ${s.id}: ${label}${st.phase === "open" && s.on ? ". Click to stop it." : ""}"
            style="text-align:left;border:1px solid ${color}55;background:${r ? "rgba(255,90,79,.12)" : "#0d1420"};border-radius:10px;padding:10px;color:#cfe0ff;font:12px/1.4 var(--mono);min-height:92px;cursor:${st.phase === "open" && s.on ? "pointer" : "default"};opacity:1">
            <div style="display:flex;justify-content:space-between"><b>SRV ${s.id}</b><span style="color:${color}">●</span></div>
            <div style="color:${color};margin-top:6px">${label}</div>
            ${r ? `<div style="margin-top:6px;color:#ff8a80">orders/s ${"▮".repeat(3 + Math.floor(Math.random() * 5))}</div>` : ""}
          </button>`;
        })
        .join("");
    }

    $("#kn-servers").addEventListener("click", (e) => {
      const b = e.target.closest(".srv");
      if (!b || st.phase !== "open") return;
      const s = st.servers.find((x) => x.id === +b.dataset.id);
      s.on = false;
      render();
    });

    $("#kn-deploy").addEventListener("click", () => {
      $("#kn-deploy").disabled = true;
      let i = 0;
      st.phase = "deploying";
      const t = setInterval(() => {
        if (i < 7) st.servers[i].version = "new";
        i++;
        render();
        $("#kn-verdict").textContent = i <= 7 ? `Copying the release to server ${i}…` : "Server 8 was skipped. Nobody noticed.";
        if (i > 8) {
          clearInterval(t);
          st.phase = "deployed";
          $("#kn-open").disabled = false;
          let m = 0;
          const mt = setInterval(() => {
            m = Math.min(KNIGHT.emails, m + 7);
            st.mail = m;
            $("#kn-mail").textContent = m;
            if (m >= KNIGHT.emails) clearInterval(mt);
          }, 60);
          timers.push(mt);
        }
      }, 260);
      timers.push(t);
    });

    $("#kn-open").addEventListener("click", () => {
      $("#kn-open").disabled = true;
      $("#kn-rollback").disabled = false;
      st.phase = "open";
      $("#kn-verdict").className = "verdict bad";
      $("#kn-verdict").innerHTML = "<b>The market is open.</b>Orders are pouring out. Something is very wrong.";
      render();
    });

    $("#kn-rollback").addEventListener("click", () => {
      for (const s of st.servers) s.version = "old";
      st.rolledBack = true;
      $("#kn-rollback").disabled = true;
      render();
    });

    const timers = [];
    function endDay(reason) {
      st.phase = "closed";
      $("#kn-rollback").disabled = true;
      render();
      const v = $("#kn-verdict");
      const saved = KNIGHT.loss - st.loss;
      if (reason === "stopped") {
        v.className = saved > 0 ? "verdict good" : "verdict bad";
        v.innerHTML = `<b>Stopped after ${Math.round(st.minutes)} minutes: ${money(st.loss)} lost</b>${saved > 0 ? `You lost ${money(saved)} less than Knight did.` : "Even worse than the real day."} The real fix was boring: an automated deploy that checks all eight servers.`;
      } else {
        v.className = "verdict bad";
        v.innerHTML = `<b>10:15 AM: ${money(st.loss)} lost</b>${st.rolledBack ? "Rolling back put the old code on every server, exactly the mistake Knight made." : "45 minutes of runaway orders, just like the real day."}`;
      }
      const again = document.createElement("button");
      again.className = "btn small";
      again.style.marginTop = "10px";
      again.textContent = "↺ Try again";
      again.addEventListener("click", reset);
      v.appendChild(document.createElement("br"));
      v.appendChild(again);
    }

    reset();
    stop = loop((dt) => {
      if (st.phase !== "open") return;
      st.minutes += dt / SECONDS_PER_MINUTE;
      const bad = st.servers.filter(rogue).length;
      st.loss += bad * LOSS_PER_SERVER_MINUTE * (dt / SECONDS_PER_MINUTE);
      st.orders += bad * Math.round(1500 + Math.random() * 1500);
      const total = 9 * 60 + 30 + st.minutes;
      $("#kn-clock").textContent = `${Math.floor(total / 60)}:${String(Math.floor(total % 60)).padStart(2, "0")} AM`;
      $("#kn-loss").textContent = money(st.loss);
      $("#kn-loss").className = "big bad";
      $("#kn-orders").textContent = st.orders.toLocaleString("en-US");
      $("#kn-meter").style.width = `${Math.min(100, (st.loss / KNIGHT.loss) * 100)}%`;
      $("#kn-meter").style.background = "var(--danger)";
      if (Math.random() < 0.15) render();
      if (bad === 0) endDay("stopped");
      else if (st.minutes >= KNIGHT.minutes) endDay("time");
    });

    return () => {
      stop();
      timers.forEach(clearInterval);
    };
  },
};
