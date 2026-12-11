<p align="center">
  <img src="icon.svg" width="80" height="80" alt="The Bug Museum logo">
</p>

<h1 align="center">The Bug Museum</h1>

<p align="center">
  <b>Real software disasters. Run them yourself.</b><br>
  A museum of the most famous bugs in history, where every exhibit is interactive: trigger the bug, watch it happen, then apply the fix.
</p>

<p align="center">
  <a href="https://mudit2308.github.io/bug-museum/"><b>▶ Visit the museum</b></a> ·
  <a href="#the-exhibits">Exhibits</a> ·
  <a href="#how-its-built">How it's built</a>
</p>

<p align="center">
  <a href="https://github.com/mudit2308/bug-museum/actions/workflows/ci.yml"><img src="https://github.com/mudit2308/bug-museum/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/JavaScript-ES%20modules-f7df1e?logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/dependencies-0-2ea44f" alt="Zero runtime dependencies">
  <img src="https://img.shields.io/badge/tests-21%20passing-2ea44f" alt="21 tests">
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license">
</p>

![The Bug Museum lobby](docs/lobby.png)

## Why

Every programmer hears these stories: the rocket that exploded over an integer, the missile clock that drifted, the trading firm that lost $460 million in 45 minutes. But reading about a bug isn't the same as **watching it happen**. In this museum, each exhibit rebuilds the bug as a small interactive simulation, next to the story, the simplified code and the lesson.

![Exhibits arranged in halls, each in a gold frame](docs/halls.png)

## The exhibits

| # | Exhibit | Year | The bug | What you do |
| --- | --- | --- | --- | --- |
| 1 | **Therac-25** | 1985–87 | Race condition | Edit the treatment within 8 seconds, like a fast operator, and trigger the overdose. Then add a hardware interlock. |
| 2 | **Patriot missile at Dhahran** | 1991 | Floating-point precision | Slide the battery's uptime to 100 hours and watch the radar's range gate miss the Scud by 687 m. |
| 3 | **Ariane 5, Flight 501** | 1996 | Integer overflow | Launch the rocket and watch a 64-bit value overflow a 16-bit integer at T+36.7 s. Try Ariane 4, or protect the conversion. |
| 4 | **Mars Climate Orbiter** | 1999 | Unit mismatch | Fly the 9-month cruise with pound-force seconds read as newton-seconds, and arrive 57 km above Mars. |
| 5 | **Knight Capital** | 2012 | Bad deploy + dead code | Deploy to 8 servers (one gets skipped), open the market and find the rogue server before losses hit $460M. |
| 6 | **Gangnam Style counter** | 2014 | 32-bit overflow | Push the views past 2,147,483,647 and watch the sign bit flip. |
| 7 | **left-pad** | 2016 | Dependency chain | Unpublish an 11-line package and watch `npm install` fail all the way up the tree. |
| 8 | **The Year 2038 Problem** | 2038 | 32-bit time | Jump to 03:14:07 UTC on 19 January 2038 and watch a 32-bit clock fall back to 1901. |

Each exhibit page has the same structure, like a real museum label: **the facts** (date, place, cost), **try it yourself**, **what happened**, **the bug** (simplified code with the faulty line highlighted), **the fix**, **the lesson** and **sources**.

![Ariane 5 pitching over after both inertial units fail](docs/ariane.png)

![Knight Capital: one of eight servers running old code while losses climb](docs/knight.png)

## Accuracy

Every exhibit cites its sources: inquiry boards, the U.S. GAO, NASA, the SEC, npm's own blog, and the Leveson–Turner investigation of Therac-25. The simulations are simplified to make the bug visible. Where a number isn't public (for example, Ariane 5's actual horizontal-bias values), the exhibit says it's illustrative and anchors it to the published facts, such as the T+36.7 s failure time.

The Patriot exhibit doesn't just quote the GAO's table: it **recomputes it**. Chopping 0.1 to 24 bits loses 0.000000095 s per tick, and multiplying by 3.6 million ticks gives 0.3433 s and a 687 m range-gate shift after 100 hours, matching the report.

![Patriot radar: the range gate 687 m away from the Scud](docs/patriot.png)

## How it's built

No framework, no build step, no dependencies: plain JavaScript modules, Canvas and CSS.

```
js/
├── bugs.js            The mechanics of every bug as small pure functions (tested)
├── app.js             Lobby, exhibit pages and hash routing
├── ui.js              Canvas helpers, animation loop, tiny code highlighter
└── exhibits/          One module per exhibit: story, code, sources and its simulation
```

- `bugs.js` holds the real logic: the unprotected 16-bit conversion, the 24-bit chopped value of 0.1, the Therac-25 race between the keyboard and the setup task, 32-bit wraparound with `BigInt.asIntN`, and the original 11 lines of left-pad.
- Each exhibit is a self-contained module with a `mount()` function that builds its simulation and returns a cleanup function, so moving between rooms never leaks animations or timers.
- Animations run on `requestAnimationFrame`, respect `prefers-reduced-motion`, and every simulation is usable with a keyboard.

## Tests

```bash
npm install
npm test           # 11 tests: every bug's mechanics against the published numbers
npm run test:e2e   # 10 Playwright tests: trigger every bug in a real browser
```

The unit tests check the simulations against the record: the Patriot drift reproduces every row of the GAO table, the Mars orbiter ends at 57 km, a 32-bit clock wraps to 13 December 1901 at exactly 20:45:52 UTC. The browser tests visit every exhibit and trigger each bug like a visitor would. Both run on every push with GitHub Actions.

## Run it locally

```bash
git clone https://github.com/mudit2308/bug-museum.git
cd bug-museum
npm start          # then open http://localhost:3000
```

## License

[MIT](LICENSE) © 2026 [Mudit Pathak](https://github.com/mudit2308)
