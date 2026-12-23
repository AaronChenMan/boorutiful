import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { GlassScene, GlassTab, GlassTabBar, preloadGlassEngine, useGlassScene } from "@moerat/liquid-glass/react";

preloadGlassEngine();

const WALLS = [["sakura", "Sakura"], ["sail", "Sea"], ["sunset", "Sunset"], ["stars", "Stars"], ["aurora", "Aurora"]];
const wall = document.getElementById("wall");
const portrait = matchMedia("(orientation: portrait)");

let latest = "sakura";
async function show(name) {
  latest = name;
  const img = new Image();
  img.alt = "";
  img.src = `img/${name}-${portrait.matches ? "p" : "w"}.jpg`;
  try { await img.decode(); } catch { return; }
  if (latest !== name) return; // A newer pick won while this one loaded.
  const old = [...wall.children];
  wall.append(img);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still) await img.animate({ opacity: [0, 1] }, { duration: 500, easing: "ease-out" }).finished;
  old.forEach((el) => el.remove());
}
portrait.addEventListener("change", () => show(latest));

/** Turns the static page's [data-glass] elements into surfaces of the same scene. */
function PageGlass() {
  const scene = useGlassScene();
  useEffect(() => {
    if (!scene) return;
    const surfaces = [...document.querySelectorAll("[data-glass]")].map((el) =>
      scene.addSurface(el, el.dataset.glass === "panel"
        ? { radius: 36, floating: true, specular: true, tint: "rgb(10 10 22 / .28)" }
        : { radius: "capsule", specular: true }));
    // The glass is dark until the wallpaper reaches its renderer, so the CSS look stays until then.
    Promise.race([scene.drawn(), new Promise((done) => setTimeout(done, 8000))]).then(() => {
      document.body.classList.add("glass");
      performance.mark("glass-shown");
    });
    return () => surfaces.forEach((s) => s.remove());
  }, [scene]);
  return null;
}

function App() {
  const [value, setValue] = useState("sakura");
  return (
    <GlassScene captureRoot={document.body} appearance="dark" tintAmount="tinted">
      <PageGlass />
      {/* Labels stay in the DOM: drawn in the glass, a selected tab's photo is filled with one flat color. */}
      <GlassTabBar labelsInGlass={false} aria-label="Wallpaper" value={value} onValueChange={(v) => { setValue(v); show(v); }}>
        {WALLS.map(([id, label]) => (
          <GlassTab key={id} value={id} label={label} icon={<img src={`img/${id}-t.jpg`} alt="" />} />
        ))}
      </GlassTabBar>
    </GlassScene>
  );
}

createRoot(document.getElementById("tabs")).render(<App />);
