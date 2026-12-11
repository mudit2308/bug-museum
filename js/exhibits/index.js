import therac from "./therac.js";
import patriot from "./patriot.js";
import ariane from "./ariane.js";
import mco from "./mco.js";
import knight from "./knight.js";
import gangnam from "./gangnam.js";
import leftpad from "./leftpad.js";
import y2038 from "./y2038.js";

// The tour runs in chronological order, ending with the one that hasn't happened yet.
export const EXHIBITS = [therac, patriot, ariane, mco, knight, gangnam, leftpad, y2038].map((e, i) => ({ ...e, number: i + 1 }));

export const WINGS = [
  { id: "numbers", title: "Hall of Numbers", note: "When a number doesn't fit in the space it was given" },
  { id: "timing", title: "Hall of Timing", note: "When things happen in the wrong order, or on the wrong machine" },
  { id: "assumptions", title: "Hall of Assumptions", note: "When two pieces of software quietly disagree" },
];
