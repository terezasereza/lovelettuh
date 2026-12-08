// Manual smoke check for Stage 1 acceptance: start/stop flood 10x with no leftovers.
// Usage: open physics-test.html in a browser, then run in console:
//   import('./core/flood-smoke.js').then(m => m.smokeFlood(document.getElementById('play-area')))
import { startFlood } from "./flood.js";

export async function smokeFlood(container, runs = 10) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < runs; i += 1) {
    const f = startFlood(container, { spawnCount: 20, spawnIntervalMs: 10, spawnBatchSize: 5, maxBubbles: 30 });
    await sleep(250);
    f.stopFlood();
    const leftover = container.querySelectorAll(".message-bubble").length;
    console.log(`run ${i + 1}/${runs}: bubbles left=${leftover}, cleared=${f.getClearedCount()}`);
    if (leftover !== 0) throw new Error(`Leftover bubbles after run ${i + 1}`);
  }
  console.log("smokeFlood OK: no leftovers");
  return "ok";
}
