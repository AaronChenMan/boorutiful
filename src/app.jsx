import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { GlassScene, GlassTab, GlassTabBar, preloadGlassEngine, useGlassScene } from "@moerat/liquid-glass/react";
import { POSTS, matches, tagTitle, tagsOf } from "./posts.js";

preloadGlassEngine();

const byId = (id) => POSTS.find((p) => p.id === id);
const full = (p) => `img/${p.id}.jpg`, thumb = (p) => `img/${p.id}-t.jpg`;
const stillMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const PATHS = {
  house: "M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21",
  bookmark: "M6 3h12v18l-6-5-6 5z",
  gear: "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2 19 19M19 5l-2.8 2.8M7.8 16.2 5 19",
  bubble: "M4 4h16v12h-9l-5 4v-4H4z", down: "M12 4v15M6 13l6 6 6-6", sort: "M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4",
  back: "M15 4 7 12l8 8", plus: "M12 4v16M4 12h16", check: "M4 12l6 6L20 6", more: "M5 11.3v1.4M12 11.3v1.4M19 11.3v1.4", widget: "M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM7.5 7.5h4v4h-4z", eye: "M3 3l18 18M4 12s3-6 8-6 8 6 8 6-3 6-8 6-8-6-8-6", photo: "M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5", crop: "M7 2v15h15M2 7h15v15",
};
const Icon = ({ n, fill, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[n]} /></svg>
);

const ago = (date) => {
  const days = (Date.now() - new Date(date)) / 864e5, f = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  return days > 365 ? f.format(-Math.round(days / 365), "year") : f.format(-Math.max(1, Math.round(days / 30)), "month");
};

/** Posts by the same uploader with matching tags become one post you swipe through, like in the app. */
const grouped = (posts) => {
  const pair = posts.filter((p) => p.id === "16" || p.id === "17");
  return posts.flatMap((p) => (pair.length < 2 || !pair.includes(p) ? [[p]] : p === pair[0] ? [pair] : []));
};

const SORTS = { "Most recent": (p) => p.date ?? "", Width: (p) => p.w / p.h, Height: (p) => p.h / p.w };

function Card({ group, saved, onSave, onOpen, onHide, crop, zoomable, zoom, setZoom, menu, setMenu }) {
  const [index, setIndex] = useState(0);
  const [more, setMore] = useState(false);
  const post = group[Math.min(index, group.length - 1)];
  const isSaved = Boolean(saved[post.id]);
  const drag = useRef(null);

  const toggleZoom = (e) => {
    if (zoom.s > 1) return setZoom({ s: 1, x: 0, y: 0 });
    const r = e.currentTarget.getBoundingClientRect(), s = 2.4;
    const at = (c, start, size) => (e.detail ? 0.5 - (c - start) / size : 0) * (s - 1);
    setZoom({ s, x: at(e.clientX, r.left, r.width), y: at(e.clientY, r.top, r.height) });
  };
  const pan = {
    onPointerDown: (e) => { drag.current = { x: e.clientX, y: e.clientY, zoom, moved: false }; if (zoom.s > 1) e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d || zoom.s === 1) return;
      const r = e.currentTarget.getBoundingClientRect(), edge = (zoom.s - 1) / 2;
      const clamp = (v) => Math.min(edge, Math.max(-edge, v));
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
      if (d.moved) setZoom({ s: zoom.s, x: clamp(d.zoom.x + (e.clientX - d.x) / r.width), y: clamp(d.zoom.y + (e.clientY - d.y) / r.height) });
    },
    onPointerUp: () => { setTimeout(() => { drag.current = null; }); },
    onPointerCancel: () => { drag.current = null; },
    onClick: (e) => { if (!drag.current?.moved) toggleZoom(e); },
  };
  const shift = (z) => (z ? { transform: `translate(${z.x * 100}%, ${z.y * 100}%) scale(${z.s})` } : undefined);

  return (
    <article className="card">
      <header>
        <span className="g who"><b className="avatar">{post.owner[0]}</b><span>{post.owner}<small>{post.date ? ago(post.date) : "Wikimedia Commons"}</small></span></span>
        {group.length > 1 && <span className="g count">{index + 1}/{group.length}</span>}
      </header>
      {zoomable ? (
        <button className="media" style={{ aspectRatio: post.w / post.h, touchAction: zoom.s > 1 ? "none" : "auto" }} aria-label={zoom.s > 1 ? "Zoom out" : "Zoom in on this picture"} {...pan}>
          <img src={full(post)} alt={`${post.title} by ${post.owner}`} style={shift(zoom)} draggable="false" />
        </button>
      ) : (
        <div className="media pages" style={{ aspectRatio: post.w / post.h }} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {group.map((p) => (
            <button key={p.id} onClick={() => onOpen(p.id)} aria-label={`Open ${p.title} by ${p.owner}`}><img src={full(p)} alt="" loading="lazy" style={shift(crop)} draggable="false" /></button>
          ))}
        </div>
      )}
      <footer>
        {onHide && <button className="g round more" aria-label="More" aria-expanded={more} onClick={() => setMore(!more)}><Icon n="more" /></button>}
        {more && <div className="menu left"><button onClick={() => onHide(group)}><Icon n="eye" />Hide this post</button></div>}
        <a className="g round" href={full(post)} download={`${post.title}.jpg`} aria-label="Download"><Icon n="down" /></a>
        <button className="g round" aria-label={isSaved ? "Remove from saved" : "Save"} aria-pressed={isSaved}
          onClick={() => (!isSaved && zoomable && zoom.s > 1 ? setMenu(!menu) : onSave(post.id, null))}><Icon n="bookmark" fill={isSaved} /></button>
        {menu && (
          <div className="menu">
            <button onClick={() => onSave(post.id, null)}><Icon n="photo" />Save original image</button>
            <button onClick={() => onSave(post.id, zoom)}><Icon n="crop" />Save zoomed position</button>
          </div>
        )}
      </footer>
    </article>
  );
}

const Empty = ({ icon, children }) => <div className="empty"><Icon n={icon} size={44} /><p>{children}</p></div>;

const ALL_TAGS = Object.entries(POSTS.flatMap(tagsOf).reduce((n, t) => ({ ...n, [t]: (n[t] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);

function Search({ tags, setTags, cards }) {
  const [text, setText] = useState("");
  const minus = text.trim().startsWith("-") ? "-" : "", word = text.trim().replace(/^-/, "").replaceAll(" ", "_").toLowerCase();
  const found = word ? ALL_TAGS.filter(([t]) => t.includes(word)).slice(0, 6) : [];
  const add = (t) => { setTags([...tags.filter((x) => x.replace(/^-/, "") !== t.replace(/^-/, "")), t]); setText(""); };
  const results = POSTS.filter((p) => matches(p, tags));
  return (
    <>
      <div className="bar">
        <strong className="title">Search</strong>
        <form onSubmit={(e) => { e.preventDefault(); if (found[0]) add(minus + found[0][0]); }}>
          <label className="g field"><Icon n="search" size={17} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a tag, or -tag to leave one out" aria-label="Add a tag" autoCapitalize="none" autoCorrect="off" spellCheck="false" enterKeyHint="search" /></label>
        </form>
        {tags.length > 0 && <div className="chips">{tags.map((t) => (
          <button key={t} className={"g chip" + (t[0] === "-" ? " not" : "")} onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove ${tagTitle(t)}`}>{tagTitle(t)} <i aria-hidden="true">✕</i></button>
        ))}</div>}
      </div>
      {found.length > 0 ? (
        <ul className="rows">{found.map(([t, n]) => <li key={t}><button onClick={() => add(minus + t)}>{tagTitle(minus + t)}<span>{n}</span></button></li>)}</ul>
      ) : word ? <Empty icon="search">No tag like that in this demo</Empty>
        : tags.length === 0 ? <Empty icon="search">Search by tag</Empty>
        : results.length ? cards(results) : <Empty icon="search">No posts</Empty>}
    </>
  );
}

const KINDS = [["Artist", (p) => [p.artist]], ["Copyright", (p) => p.copyright], ["Character", (p) => p.characters], ["General", (p) => p.general]];

function PostPage({ post, picked, setPicked, selecting, setSelecting, onSearch, ...card }) {
  const tap = (t) => {
    if (!selecting) return onSearch([t]);
    if (picked.includes(t)) setPicked(picked.map((x) => (x === t ? "-" + t : x)));
    else if (picked.includes("-" + t)) setPicked(picked.filter((x) => x !== "-" + t));
    else setPicked([...picked, t]);
  };
  return (
    <>
      <Card group={[post]} zoomable {...card} />
      <div className="tagshead"><h4>Tags</h4>
        {picked.length > 0 && <button className="chip on" onClick={() => onSearch(picked)}>Search {picked.length}</button>}
        <button className="g chip" onClick={() => { setSelecting(!selecting); setPicked([]); }}>{selecting ? "Cancel" : "Select"}</button>
      </div>
      {selecting && <p className="hint">Tap a tag to include it, again to leave it out, and again to clear it.</p>}
      {KINDS.map(([name, of]) => of(post).length > 0 && (
        <div key={name} className="kind"><h5>{name}</h5><div className="flow">
          {of(post).map((t) => {
            const on = picked.includes(t), off = picked.includes("-" + t);
            return <button key={t} className={`g chip${on ? " on" : off ? " off" : ""}`} aria-pressed={selecting ? on || off : undefined} aria-label={off ? `${tagTitle(t)}, left out` : undefined} onClick={() => tap(t)}>{tagTitle(t)}</button>;
          })}
        </div></div>
      ))}
    </>
  );
}

const ALBUMS = [["Witch hats", ["18", "24", "20"]], ["Rainy days", ["13", "22", "15"]], ["Carrot", ["12", "06", "09", "05"]], ["Lock screens", ["23", "10"]]];
const SITES = [["Safebooru", "S", "#1976f3"], ["Danbooru", "D", "#a5713f"], ["e621", "e", "#0f4a8a"], ["yande.re", "Y", "#c2516b"]];

const FEATURES = [
  ["feed", "One post, full width", "No grid of stamps. Art fills the screen, sets by the same uploader become one post you swipe through, and the next page loads as you scroll."],
  ["search", "Your tag search, minus the typing", "Tags autocomplete as you type and stay as chips. Start with a minus to leave one out. Save a search you use a lot as a category."],
  ["tags", "Build a search from any post", "Tap Select, then tap tags. Once includes a tag, twice leaves it out. Tags are sorted by artist, copyright and character, like on the site."],
  ["crop", "Save only the good part", "Zoom in, tap the bookmark, and choose the zoomed position. Videos can be saved as a loop of a few seconds. Try it: tap the picture, then drag."],
  ["albums", "Saves that stay organised", "Sort saved posts into albums. They live on your device, and you can back the whole library up to a file."],
  ["sites", "Every booru behind one button", "Switch sites from the tab bar. Each one keeps its own tags, content rating and account."],
  ["widget", "Your tags on your Home Screen", "Pick tags and how often it changes, and the widget keeps bringing you new art. Tap it to open the post."],
];

function Widget() {
  const [i, setI] = useState(0);
  const show = ["23", "12", "22", "wt", "10"].map(byId);
  useEffect(() => { const t = setInterval(() => setI((n) => n + 1), 3500); return () => clearInterval(t); }, []);
  return (
    <div className="homescreen">
      <div className="widget">{show.map((p, n) => <img key={p.id} src={full(p)} alt={n === i % show.length ? `${p.title} by ${p.owner}` : ""} style={{ opacity: n === i % show.length ? 1 : 0 }} />)}</div>
      <p>Boorutiful</p>
      <div className="appicon"><img src="img/icon.svg" alt="" /><span>Boorutiful</span></div>
    </div>
  );
}

function Demo() {
  const [feature, setFeature] = useState("feed");
  const [tab, setTab] = useState("home");
  const [post, setPost] = useState(null);
  const [tags, setTags] = useState([]);
  const [saved, setSaved] = useState({});
  const [section, setSection] = useState("Posts");
  const [album, setAlbum] = useState(null);
  const [picked, setPicked] = useState([]);
  const [selecting, setSelecting] = useState(false);
  const [zoom, setZoom] = useState({ s: 1, x: 0, y: 0 });
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [site, setSite] = useState(0);
  const [widget, setWidget] = useState(false);
  const [hidden, setHidden] = useState([]);
  const [sort, setSort] = useState(null);
  const [sorting, setSorting] = useState(false);
  const scroller = useRef(null);

  const place = [tab, post, widget, tags.join(" "), section, album].join("|");
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [place]);

  const clear = () => { setPost(null); setPicked([]); setSelecting(false); setZoom({ s: 1, x: 0, y: 0 }); setMenu(false); setSheet(false); setWidget(false); setAlbum(null); setSorting(false); };
  const open = (id) => { clear(); setPost(id); };
  const search = (t) => { clear(); setTags(t); setTab("search"); };
  const save = (id, crop) => { setMenu(false); setSaved(({ [id]: was, ...rest }) => (was && !crop ? rest : { ...rest, [id]: { crop } })); };

  const run = (f) => {
    setFeature(f);
    clear();
    if (f === "feed") setTab("home");
    if (f === "search") { setTab("search"); setTags(["witch_hat", "-rain", "cat"]); }
    if (f === "tags") { setTab("home"); setPost("18"); setSelecting(true); setPicked(["cat", "reading", "-pillow"]); requestAnimationFrame(() => setTimeout(() => scroller.current?.scrollTo({ top: 250, behavior: stillMotion() ? "auto" : "smooth" }), 60)); }
    if (f === "crop") { setTab("home"); setPost("13"); setZoom({ s: 2.6, x: -0.3, y: 0.24 }); setMenu(true); }
    if (f === "albums") { setTab("saved"); setSection("Albums"); }
    if (f === "sites") { setTab("home"); setSheet(true); }
    if (f === "widget") setWidget(true);
  };

  const cards = (posts) => grouped(posts.filter((p) => !hidden.includes(p.id))).map((g) => <Card key={g[0].id} group={g} saved={saved} onSave={save} onOpen={open} onHide={tab === "saved" ? null : (g) => setHidden([...hidden, ...g.map((p) => p.id)])} crop={tab === "saved" && album === null ? saved[g[0].id]?.crop : null} />);
  const savedPosts = Object.keys(saved).map(byId).reverse();

  let screen;
  if (post) screen = <><button className="g round back" onClick={clear} aria-label="Back"><Icon n="back" /></button><PostPage key={post} post={byId(post)} {...{ saved, zoom, setZoom, menu, setMenu, picked, setPicked, selecting, setSelecting }} onSave={save} onSearch={search} /></>;
  else if (tab === "home") {
    const posts = site % 2 ? [...POSTS].reverse() : POSTS, by = SORTS[sort];
    screen = (
      <>
        <div className="homebar">
          <button className="g round" aria-label="Widget" onClick={() => run("widget")}><Icon n="widget" /></button>
          <button className="g round" aria-label="Sort" aria-expanded={sorting} onClick={() => setSorting(!sorting)}><Icon n="sort" /></button>
          {sorting && <div className="menu down">{Object.keys(SORTS).map((s) => <button key={s} aria-pressed={sort === s} onClick={() => { setSort(s); setSorting(false); }}>{s}{sort === s && <Icon n="check" />}</button>)}</div>}
        </div>
        {cards(by ? posts.toSorted((a, b) => (by(a) < by(b) ? 1 : -1)) : posts)}
      </>
    );
  }
  else if (tab === "search") screen = <Search tags={tags} setTags={setTags} cards={cards} />;
  else if (tab === "saved") screen = album !== null ? (
    <><div className="navbar"><button className="g round" onClick={() => setAlbum(null)} aria-label="Back"><Icon n="back" /></button><strong>{ALBUMS[album][0]}</strong></div>{cards(ALBUMS[album][1].map(byId))}</>
  ) : (
    <>
      <strong className="title">Saved</strong>
      <div className="seg">{["Posts", "Albums"].map((s) => <button key={s} aria-pressed={section === s} onClick={() => setSection(s)}>{s}</button>)}</div>
      {section === "Posts" ? (savedPosts.length ? cards(savedPosts) : <Empty icon="bookmark">No saved posts. Tap a bookmark to add one.</Empty>) : (
        <div className="albums">{ALBUMS.map(([name, ids], i) => <button key={name} onClick={() => setAlbum(i)}><img src={full(byId(ids[0]))} alt="" /><b>{name}</b><small>{ids.length} posts</small></button>)}</div>
      )}
    </>
  );
  else screen = (
    <>
      <strong className="title">Settings</strong>
      <ul className="rows box">
        <li><span>{SITES[site][0]}</span><span>Content rating: Safe</span></li>
        <li><span>Global tags</span><span>Used everywhere</span></li>
        <li><span>Hidden users and posts</span><span>None</span></li>
        <li><span>Back up library</span><span>To a file</span></li>
      </ul>
    </>
  );

  return (
    <>
      <div className="features">
        <div className="picker" role="group" aria-label="Features">
          {FEATURES.map(([id, title]) => <button key={id} aria-pressed={feature === id} onClick={() => run(id)}>{title}</button>)}
        </div>
        <p aria-live="polite">{FEATURES.find(([id]) => id === feature)[2]}</p>
      </div>
      <div className="phone" role="region" aria-label="Working recreation of the Boorutiful app">
        <div className={widget ? "screen home" : "screen"}>
          <div className="status" aria-hidden="true"><span>9:41</span><span className="island" /><span className="battery" /></div>
          {widget ? <Widget /> : <div className="scroll" ref={scroller} tabIndex={-1}>{screen}</div>}
          {sheet && (
            <div className="shade" onClick={() => setSheet(false)}>
              <div className="sheet" role="dialog" aria-label="Endpoints" onClick={(e) => e.stopPropagation()}>
                <div className="navbar"><strong>Endpoints</strong><button className="g chip" onClick={() => setSheet(false)}>Done</button></div>
                <ul className="rows">{SITES.map(([name, letter, color], i) => (
                  <li key={name}><button onClick={() => { setSite(i); setSheet(false); }}><b className="siteicon" style={{ background: color }}>{letter}</b>{name}{i === site && <Icon n="check" />}</button></li>
                ))}<li><a href="#sites"><Icon n="plus" />Add endpoint</a></li></ul>
              </div>
            </div>
          )}
          {!widget && (
            <div className="tabbar">
              <GlassTabBar labelsInGlass={false} aria-label="App tabs" value={tab} onValueChange={(v) => { if (v === "site") return setSheet(true); clear(); setTab(v); }}>
                <GlassTab value="home" label="Home" icon={<Icon n="house" fill />} />
                <GlassTab value="search" label="Search" icon={<Icon n="search" />} />
                <GlassTab value="saved" label="Saved" icon={<Icon n="bookmark" fill />} />
                <GlassTab value="settings" label="Settings" icon={<Icon n="gear" />} />
                <GlassTab value="site" label={SITES[site][0]} icon={<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill={SITES[site][2]} /><text x="12" y="17" fill="#fff" fontSize="15" fontWeight="700" textAnchor="middle">{SITES[site][1]}</text></svg>} />
              </GlassTabBar>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/** The page's own [data-glass] elements join the same scene. */
function PageGlass() {
  const scene = useGlassScene();
  useEffect(() => {
    if (!scene) return;
    const surfaces = [...document.querySelectorAll("[data-glass]")].map((el) => scene.addSurface(el, { radius: "capsule", specular: true, material: el.dataset.glass }));
    // Glass is dark until its pictures reach the renderer, so the CSS look stays until then.
    Promise.race([scene.drawn(), new Promise((done) => setTimeout(done, 5000))]).then(() => document.body.classList.add("glass"));
    return () => surfaces.forEach((s) => s.remove());
  }, [scene]);
  return null;
}

/** The same posts on both sides of the line: a desktop booru page shrunk to a phone, and the app. */
function Compare() {
  const range = useRef(null), box = useRef(null);
  const set = (v) => box.current.style.setProperty("--x", v);
  useEffect(() => {
    if (stillMotion()) return;
    let frame, start;
    const step = (t) => {
      start ??= t;
      const k = Math.min(1, (t - start) / 1600), v = 92 - 42 * (1 - (1 - k) ** 4);
      range.current.value = v; set(v);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const stop = () => cancelAnimationFrame(frame);
    range.current.addEventListener("pointerdown", stop, { once: true });
    return stop;
  }, []);
  const side = ALL_TAGS.slice(0, 24);
  return (
    <div className="phone">
      <div className="screen compare" ref={box}>
        <div className="old" aria-hidden="true"><div className="oldpage">
          <h6>Booru <span>/1girl</span></h6>
          <p className="oldnav">{["My Account", "Posts", "Comments", "Notes", "Artists", "Tags", "Pools", "Wiki", "Forum", "Help", "More »"].map((t) => <a key={t}>{t}</a>)}</p>
          <div className="oldcols">
            <div className="oldside"><b>Search</b><i>1girl</i><b>Tags</b>{side.map(([t, n]) => <span key={t} className={POSTS.some((p) => p.artist === t) ? "ar" : t.includes("(") ? "ch" : POSTS.some((p) => p.copyright.includes(t)) ? "co" : ""}>? {t.replaceAll("_", " ")} <em>{n}</em></span>)}</div>
            <div className="oldgrid">{[...POSTS, ...POSTS].map((p, i) => <figure key={i}><img src={thumb(p)} alt="" /><figcaption>{p.w * 2} x {p.h * 2}</figcaption></figure>)}</div>
          </div>
        </div></div>
        <div className="new" aria-hidden="true"><div className="newpage">
          {["wt", "18"].map(byId).map((p) => (
            <div className="card" key={p.id}>
              <header><span className="g who"><b className="avatar">{p.owner[0]}</b><span>{p.owner}<small>{p.date ? ago(p.date) : "Wikimedia Commons"}</small></span></span></header>
              <div className="media" style={{ aspectRatio: p.w / p.h }}><img src={full(p)} alt="" /></div>
              <footer><span className="g round"><Icon n="down" /></span><span className="g round"><Icon n="bookmark" /></span></footer>
            </div>
          ))}
        </div></div>
        <div className="line" aria-hidden="true"><span data-glass="regular">‹ ›</span></div>
        <input ref={range} type="range" min="0" max="100" step="0.5" defaultValue="50" onInput={(e) => set(e.target.value)} aria-label="Compare a booru website on a phone with Boorutiful" />
      </div>
    </div>
  );
}

// Both parts are on the page before the scene looks for its [data-glass] elements.
flushSync(() => createRoot(document.getElementById("compare")).render(<Compare />));
createRoot(document.getElementById("demo")).render(
  <GlassScene className="demo" captureRoot={document.body} appearance="dark"><PageGlass /><Demo /></GlassScene>,
);
