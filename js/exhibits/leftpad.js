import { leftpad } from "../bugs.js";
import { esc } from "../ui.js";

const TREE = [
  { id: "app", label: "your-app", level: 0 },
  { id: "react", label: "React build tools", level: 1 },
  { id: "babel", label: "Babel", level: 1 },
  { id: "more", label: "thousands more…", level: 1 },
  { id: "mid1", label: "some package", level: 2 },
  { id: "mid2", label: "another package", level: 2 },
  { id: "mid3", label: "a package you've never heard of", level: 3 },
  { id: "leftpad", label: "left-pad · 11 lines", level: 4 },
];

export default {
  id: "left-pad",
  year: "2016",
  title: "left-pad",
  summary: "A developer deleted an 11-line package from npm. Builds broke across the JavaScript world.",
  cause: "Dependency chain",
  costShort: "Thousands of builds",
  wing: "assumptions",
  tint: "#3b4a12",
  art: `<svg viewBox="0 0 100 100"><g fill="#2b3416" stroke="#9bc53d" stroke-width="2"><rect x="30" y="12" width="40" height="14" rx="3"/><rect x="14" y="36" width="30" height="14" rx="3"/><rect x="56" y="36" width="30" height="14" rx="3"/><rect x="30" y="60" width="40" height="14" rx="3"/></g><rect x="40" y="82" width="20" height="10" rx="2" fill="#ff5a4f"/><path d="M50 26v10M29 50l12 10M71 50L59 60M50 74v8" stroke="#9bc53d" stroke-width="2"/></svg>`,
  lede: "On 22 March 2016, one developer removed his packages from npm. One of them was <b>left-pad: 11 lines that add spaces to the start of a string</b>. Within hours, builds for huge projects were failing.",
  facts: [
    ["Date", "22 March 2016"],
    ["Where", "npm, the JavaScript package registry"],
    ["Package", "left-pad (11 lines of code)"],
    ["Removed", "273 packages unpublished at once"],
    ["Fix", "npm restored left-pad 0.0.3, a first"],
  ],
  instructions: "Install the project, then unpublish left-pad and watch the error climb the tree. Then let npm restore it.",
  story: `
    <p>A developer, Azer Koçulu, had published a package called <b>kik</b>. The messaging company Kik wanted the name. After a dispute, npm handed it to the company. In protest, he <b>unpublished all 273 of his packages</b>.</p>
    <p>One of them was <b>left-pad</b>, a tiny function that pads a string with spaces or zeros. Very few people used it directly, but it sat <b>a few levels deep</b> in the dependencies of huge projects, including Babel and tools used to build React apps.</p>
    <p>Every fresh install that needed it suddenly failed with <code>404 'left-pad' is not in the npm registry</code>. Around the world, continuous-integration builds and deploys turned red.</p>
    <p>npm took the unprecedented step of <b>restoring left-pad 0.0.3</b>, and later changed its rules so a widely used package can't simply vanish. The incident became shorthand for how fragile a web of tiny dependencies can be.</p>`,
  code: {
    source: `// Deep inside thousands of package.json files:
// "dependencies": { "left-pad": "^0.0.3" }

module.exports = leftpad;
function leftpad (str, len, ch) {
  str = String(str);
  var i = -1;
  if (!ch && ch !== 0) ch = ' ';
  len = len - str.length;
  while (++i < len) {
    str = ch + str;
  }
  return str;
}`,
    highlight: [2],
    note: "This is the entire package. There was nothing wrong with these lines. The bug was the assumption that something you don't control will always be there.",
  },
  fix: "npm restored the package and stopped authors from unpublishing widely used versions. As a developer: commit a lockfile, mirror or cache your dependencies, and think twice before adding a package for something the language can do. Today it can: <code>\"5\".padStart(3, \"0\")</code>.",
  lesson: "Every dependency is code you run but don't control. Small packages can carry big risks.",
  sources: [
    { title: "npm blog: kik, left-pad, and npm (March 2016)", url: "https://blog.npmjs.org/post/141577284765/kik-left-pad-and-npm" },
    { title: "The Register: How one developer just broke Node, Babel and thousands of projects in 11 lines of JavaScript", url: "https://www.theregister.com/2016/03/23/npm_left_pad_chaos/" },
    { title: "Wikipedia: npm left-pad incident", url: "https://en.wikipedia.org/wiki/Npm_left-pad_incident" },
  ],

  mount(stage) {
    stage.innerHTML = `
      <div class="sim">
        <div class="screen" style="min-height:380px;background:#0b0f08;padding:16px;display:flex;flex-direction:column;gap:8px" id="lp-tree" aria-label="Dependency tree"></div>
        <div class="panel">
          <div class="controls">
            <button class="btn" id="lp-install">$ npm install</button>
            <button class="btn danger" id="lp-unpublish">✂ Unpublish left-pad</button>
            <button class="btn" id="lp-restore" disabled>⟲ npm restores 0.0.3</button>
          </div>
          <div class="term" id="lp-term" aria-live="polite"><span class="dim">$ </span></div>
          <div class="readout">
            <div style="color:var(--dim);margin-bottom:6px">Try the 11 lines: leftpad(str, len, ch)</div>
            <div class="controls">
              <input id="lp-str" value="42" aria-label="String" style="width:80px;background:#1a1712;border:1px solid var(--line-2);border-radius:8px;padding:5px 8px">
              <input id="lp-len" type="number" value="6" aria-label="Length" style="width:64px;background:#1a1712;border:1px solid var(--line-2);border-radius:8px;padding:5px 8px">
              <input id="lp-ch" value="0" maxlength="1" aria-label="Pad character" style="width:44px;background:#1a1712;border:1px solid var(--line-2);border-radius:8px;padding:5px 8px">
            </div>
            <div style="margin-top:8px">→ "<span id="lp-out" class="good"></span>"</div>
          </div>
        </div>
      </div>`;

    const $ = (s) => stage.querySelector(s);
    let published = true;
    let broken = new Set();
    let timers = [];

    function renderTree() {
      $("#lp-tree").innerHTML = TREE.map((n) => {
        const gone = n.id === "leftpad" && !published;
        const bad = broken.has(n.id);
        const color = gone ? "#5b5b5b" : bad ? "#ff5a4f" : n.id === "leftpad" ? "#f0c674" : "#9bc53d";
        return `<div style="margin-left:${n.level * 26}px;display:flex;align-items:center;gap:8px;font:13px var(--mono)">
          <span style="color:#3f5a2a">${n.level ? "└─" : ""}</span>
          <span style="border:1px solid ${color};color:${color};background:${bad ? "rgba(255,90,79,.1)" : "transparent"};border-radius:7px;padding:5px 10px;${gone ? "text-decoration:line-through;border-style:dashed" : ""};transition:all .3s">${esc(n.label)}${bad ? " ✗" : ""}</span>
        </div>`;
      }).join("") + `<p class="hint" style="margin-top:auto">Most projects never installed left-pad themselves. It came in a few levels down.</p>`;
    }

    function term(lines) {
      $("#lp-term").innerHTML = lines.join("\n");
    }

    $("#lp-install").addEventListener("click", () => {
      timers.forEach(clearTimeout);
      broken = new Set();
      renderTree();
      if (published) {
        term(['<span class="dim">$</span> npm install', "added 1,327 packages in 14s", '<span class="dim">$</span> npm run build', "✓ Build succeeded"]);
        return;
      }
      term(['<span class="dim">$</span> npm install', '<span class="err">npm ERR! code E404</span>', '<span class="err">npm ERR! 404 \'left-pad\' is not in the npm registry.</span>', '<span class="err">✗ Build failed</span>']);
      const order = ["leftpad", "mid3", "mid1", "mid2", "babel", "react", "app"].filter((id) => id !== "leftpad");
      order.forEach((id, i) =>
        timers.push(
          setTimeout(() => {
            broken.add(id);
            renderTree();
          }, 250 * (i + 1)),
        ),
      );
    });

    $("#lp-unpublish").addEventListener("click", () => {
      published = false;
      $("#lp-unpublish").disabled = true;
      $("#lp-restore").disabled = false;
      renderTree();
      term(['<span class="dim">$</span> npm unpublish left-pad --force', "- left-pad", '<span class="dim">(and 272 other packages)</span>', "", '<span class="dim">Now run npm install again ↑</span>']);
    });

    $("#lp-restore").addEventListener("click", () => {
      published = true;
      broken = new Set();
      $("#lp-unpublish").disabled = false;
      $("#lp-restore").disabled = true;
      renderTree();
      term(['<span class="dim">npm:</span> restoring left-pad@0.0.3 (an unprecedented step)', '<span class="dim">$</span> npm install', "added 1,327 packages in 14s", "✓ Build succeeded"]);
    });

    const calc = () => {
      const out = leftpad($("#lp-str").value, Number($("#lp-len").value) || 0, $("#lp-ch").value || undefined);
      $("#lp-out").textContent = out;
    };
    ["#lp-str", "#lp-len", "#lp-ch"].forEach((s) => $(s).addEventListener("input", calc));

    renderTree();
    term(['<span class="dim">$ press "npm install" to build the project</span>']);
    calc();
    return () => timers.forEach(clearTimeout);
  },
};
