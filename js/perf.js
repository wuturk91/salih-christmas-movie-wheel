// "Lite" mode for TVs and slower devices: same look, fewer heavy effects.
// Turns on when the browser is a smart TV, or when the page is running at a
// low frame rate. Force it with ?lite=1 (or off with ?lite=0) in the address.

const listeners = new Set();
let lite = false;

export const isLite = () => lite;
export const onLite = (fn) => listeners.add(fn);

function setLite(reason) {
  if (lite) return;
  lite = true;
  document.documentElement.classList.add("lite");
  console.info(`Lite mode on (${reason})`);
  listeners.forEach((fn) => fn());
}

const forced = new URLSearchParams(location.search).get("lite");
const TV = /SmartTV|SMART-TV|Tizen|Web0S|webOS|NetCast|BRAVIA|HbbTV|AFT[A-Z]|CrKey|GoogleTV|Android TV|AndroidTV|Roku|PhilipsTV|VIDAA|Hisense/i;

if (forced === "1") setLite("forced");
else if (forced !== "0") {
  if (TV.test(navigator.userAgent)) setLite("TV browser");
  else measure();
}

// Count frames for a few seconds while the page is on screen.
function measure() {
  let frames = 0, start = 0, skip = 20;
  const step = (now) => {
    if (document.hidden) { frames = 0; start = 0; skip = 20; requestAnimationFrame(step); return; }
    if (skip > 0) { skip--; requestAnimationFrame(step); return; }
    if (!start) start = now;
    frames++;
    const elapsed = now - start;
    if (elapsed < 3000) { requestAnimationFrame(step); return; }
    const fps = (frames * 1000) / elapsed;
    if (fps < 40) setLite(`${Math.round(fps)} fps`);
  };
  requestAnimationFrame(step);
}
