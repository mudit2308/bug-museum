// The actual mechanics of each bug, as small pure functions.
// The exhibits animate these; the tests check them against the published numbers.

// ---------- Ariane 5: a 64-bit float that doesn't fit in a 16-bit integer ----------

export const INT16_MAX = 32767;
export const INT16_MIN = -32768;

export class OperandError extends Error {
  constructor(value) {
    super(`Operand error: ${Math.round(value)} does not fit in a 16-bit signed integer`);
    this.name = "OperandError";
  }
}

// Unprotected conversion, as in the reused Ariane 4 code.
export function toInt16(x) {
  if (x > INT16_MAX || x < INT16_MIN) throw new OperandError(x);
  return Math.trunc(x);
}

// Protected conversion: what the other, protected variables in the same code did.
export function toInt16Saturated(x) {
  return Math.trunc(Math.max(INT16_MIN, Math.min(INT16_MAX, x)));
}

// Horizontal bias over the first 40 s of flight. The real values aren't public, so these
// curves are illustrative, shaped so Ariane 4 stays in range and Ariane 5 crosses the
// 16-bit limit at T+36.7 s, when the inquiry says the inertial reference systems failed.
export const ARIANE5_FAIL_TIME = 36.7;
export function horizontalBias(rocket, t) {
  const peak = rocket === "ariane5" ? INT16_MAX / Math.pow(ARIANE5_FAIL_TIME / 40, 2.2) : 21000;
  return peak * Math.pow(Math.max(0, t) / 40, 2.2);
}

// ---------- Patriot: 0.1 can't be stored exactly in binary ----------

// 0.1 chopped to the 23 fractional bits a 24-bit fixed-point register keeps.
export const TENTH_24BIT = Math.floor(0.1 * 2 ** 23) / 2 ** 23; // 0.099999904632568...
export const ERROR_PER_TICK = 0.1 - TENTH_24BIT; // ≈ 0.000000095 s

// The clock counts tenths of a second as an integer; time = ticks × 0.1 (as stored).
export function patriotClockError(hours) {
  const ticks = Math.round(hours * 3600 * 10);
  return ticks * 0.1 - ticks * TENTH_24BIT;
}

// The GAO's table pairs each time error with a range-gate shift of about 2,000 m per second
// of error (0.3433 s → 687 m), the closing speed it used for the Scud.
export const SCUD_CLOSING_SPEED = 2000;
export function rangeGateShift(hours) {
  return patriotClockError(hours) * SCUD_CLOSING_SPEED;
}

export const GAO_TABLE = [
  { hours: 0, error: 0, shift: 0 },
  { hours: 1, error: 0.0034, shift: 7 },
  { hours: 8, error: 0.0275, shift: 55 },
  { hours: 20, error: 0.0687, shift: 137 },
  { hours: 48, error: 0.1648, shift: 330 },
  { hours: 72, error: 0.2472, shift: 494 },
  { hours: 100, error: 0.3433, shift: 687 },
];

export function binaryFraction(x, bits) {
  let out = "0.";
  let v = x;
  for (let i = 0; i < bits; i++) {
    v *= 2;
    const bit = v >= 1 ? 1 : 0;
    out += bit;
    v -= bit;
  }
  return out;
}

// ---------- Therac-25: a race between the keyboard and the setup task ----------

export const MAGNET_SETUP_SECONDS = 8;

// events: [{ t, type: "mode", value: "X" | "E" } | { t, type: "beam" }]
// The setup task reads the mode once when it starts and takes ~8 s to position the
// bending magnets. An edit that arrives while it's busy is never re-checked.
export function runTherac(events, { interlock = false } = {}) {
  let mode = null;
  let setupMode = null;
  let setupStart = null;
  let setupDoneAt = null;
  for (const ev of [...events].sort((a, b) => a.t - b.t)) {
    if (ev.type === "mode") {
      mode = ev.value;
      if (setupStart === null || ev.t >= setupDoneAt) {
        // Setup is idle, so it starts (or restarts) with the current mode.
        setupMode = mode;
        setupStart = ev.t;
        setupDoneAt = ev.t + MAGNET_SETUP_SECONDS;
      }
      // Otherwise: setup is mid-way through and silently keeps the old mode.
    }
    if (ev.type === "beam") {
      if (mode === null) return { outcome: "idle", message: "Select a mode first." };
      const mismatch = mode === "E" && setupMode === "X";
      if (mismatch && interlock) {
        return { outcome: "blocked", mode, setupMode, message: "Hardware interlock: the beam is set for X-ray power but the target isn't in place. Beam blocked." };
      }
      if (mismatch) {
        return { outcome: "overdose", mode, setupMode, message: "MALFUNCTION 54. The screen showed electron mode, but the machine fired its high-power X-ray beam with nothing in the way." };
      }
      if (ev.t < setupDoneAt) return { outcome: "wait", mode, setupMode, message: "Setup still in progress." };
      return { outcome: "safe", mode, setupMode, message: `Treatment delivered correctly in ${mode === "X" ? "X-ray" : "electron"} mode.` };
    }
  }
  return { outcome: "idle", mode, setupMode, message: "" };
}

// ---------- Mars Climate Orbiter: pound-force seconds read as newton-seconds ----------

export const LBF_S_TO_N_S = 4.44822;
export const MCO = { planned: 226, actual: 57, survivable: 80 };

// Periapsis altitude after `fraction` of the cruise, with or without the unit mix-up.
// Endpoints are the investigation's figures; the path between is illustrative.
export function mcoAltitude(fraction, converted) {
  const f = Math.max(0, Math.min(1, fraction));
  return converted ? MCO.planned : MCO.planned - (MCO.planned - MCO.actual) * f;
}

export function newtonSecondsFromPounds(lbfs) {
  return lbfs * LBF_S_TO_N_S;
}

// ---------- Knight Capital: one server didn't get the new code ----------

export const KNIGHT = { minutes: 45, loss: 460e6, servers: 8, emails: 97 };
export const LOSS_PER_SERVER_MINUTE = KNIGHT.loss / KNIGHT.minutes; // one rogue server

export function knightLoss(rogueServerMinutes) {
  return rogueServerMinutes * LOSS_PER_SERVER_MINUTE;
}

// ---------- left-pad: the 11 lines (v0.0.3) ----------

export function leftpad(str, len, ch) {
  str = String(str);
  var i = -1;
  if (!ch && ch !== 0) ch = " ";
  len = len - str.length;
  while (++i < len) {
    str = ch + str;
  }
  return str;
}

// ---------- Gangnam Style and 2038: 32-bit signed integers ----------

export const INT32_MAX = 2147483647;

export function toInt32(n) {
  return Number(BigInt.asIntN(32, BigInt(n)));
}

export function time32(unixSeconds) {
  return new Date(toInt32(unixSeconds) * 1000);
}

export const Y2038 = new Date(INT32_MAX * 1000); // 2038-01-19T03:14:07Z

export function binary32(n) {
  return (BigInt.asUintN(32, BigInt(n))).toString(2).padStart(32, "0");
}
