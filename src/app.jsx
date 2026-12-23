import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { GlassScene, GlassTab, GlassTabBar, preloadGlassEngine, useGlassScene } from "@moerat/liquid-glass/react";
import { PATHS } from "./icons.js";
import { POSTS, matches, tagTitle, tagsOf } from "./posts.js";

preloadGlassEngine();

const byId = (id) => POSTS.find((p) => p.id === id);
const full = (p) => `img/${p.id}.jpg`, thumb = (p) => `img/${p.id}-t.jpg`;
const stillMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const Icon = ({ n, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 56 56" fill="currentColor" aria-hidden="true"><path d={PATHS[n]} /></svg>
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
          onClick={() => (!isSaved && zoomable && zoom.s > 1 ? setMenu(!menu) : onSave(post.id, null))}><Icon n={isSaved ? "bookmarkFill" : "bookmark"} /></button>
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

function Search({ tags, setTags, text, setText, cards }) {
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
          <button key={t} className={"g chip" + (t[0] === "-" ? " not" : "")} onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove ${tagTitle(t)}`}>{tagTitle(t)} <Icon n="close" size={10} /></button>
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
  ["feed", "One post, full width", "No grid of stamps. Art fills the screen, sets by the same uploader become one post you swipe through, and the next page loads as you scroll.", "feed", 9],
  ["search", "Your tag search, minus the typing", "Tags autocomplete as you type and stay as chips. Start with a minus to leave one out. Save a search you use a lot as a category.", "search", 9],
  ["tags", "Build a search from any post", "Tap Select, then tap tags. Once includes a tag, twice leaves it out. Tags are sorted by artist, copyright and character, like on the site.", "tag", 10],
  ["crop", "Save only the good part", "Zoom in, tap the bookmark, and choose the zoomed position. Videos can be saved as a loop of a few seconds. Try it: tap the picture, then drag.", "crop", 9],
  ["albums", "Saves that stay organised", "Sort saved posts into albums. They live on your device, and you can back the whole library up to a file.", "stack", 7],
  ["sites", "Every booru behind one button", "Switch sites from the tab bar. Each one keeps its own tags, content rating and account.", "globe", 7],
  ["widget", "Your tags on your Home Screen", "Pick tags and how often it changes, and the widget keeps bringing you new art. Tap it to open the post.", "widget", 7],
];

function Widget() {
  const [i, setI] = useState(0);
  const show = ["23", "12", "22", "wt", "10"].map(byId);
  useEffect(() => { const t = setInterval(() => setI((n) => n + 1), 2200); return () => clearInterval(t); }, []);
  return (
    <div className="homescreen">
      <div className="widget">{show.map((p, n) => <img key={p.id} src={full(p)} alt={n === i % show.length ? `${p.title} by ${p.owner}` : ""} style={{ opacity: n === i % show.length ? 1 : 0 }} />)}</div>
      <p>Boorutiful</p>
      <div className="appicon"><img src="img/icon.svg" alt="" /><span>Boorutiful</span></div>
    </div>
  );
}

const DONE = Symbol("tour stopped");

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
  const [text, setText] = useState("");
  const [playing, setPlaying] = useState(() => !stillMotion()); // The tour. Using the phone yourself stops it.
  const [visible, setVisible] = useState(false);
  const [round, setRound] = useState(0);
  const scroller = useRef(null), phone = useRef(null), finger = useRef(null);

  const place = [tab, post, widget, tags.join(" "), section, album].join("|");
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo(0, 0);
    if (!stillMotion()) el.animate([{ opacity: 0, transform: post ? "translateX(48px)" : "scale(.965)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
  }, [place]);

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.6 });
    seen.observe(phone.current);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    const hand = finger.current;
    let over = false;
    const wait = (ms) => new Promise((ok, stop) => setTimeout(() => (over ? stop(DONE) : ok()), ms));
    const scroll = (top) => scroller.current?.scrollTo({ top, behavior: "smooth" });
    // Taps a real control, found by its label or words, with a finger you can see.
    const tap = async (name, x = 0.5, y = 0.5) => {
      const el = [...phone.current.querySelectorAll("button, a")].find((b) => (b.getAttribute("aria-label") ?? b.textContent).startsWith(name));
      if (!el) return;
      // Bring it clear of the status bar and tab bar first, as a person would.
      const list = scroller.current, off = list?.contains(el) && !el.closest(".bar, .back") ? el.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight * 0.45 : 0;
      if (Math.abs(off) > list?.clientHeight * 0.25) { list.scrollBy({ top: off, behavior: "smooth" }); await wait(500); }
      const at = el.getBoundingClientRect(), box = hand.offsetParent.getBoundingClientRect();
      const clientX = at.left + at.width * x, clientY = at.top + at.height * y;
      hand.style.translate = `${clientX - box.left}px ${clientY - box.top}px`;
      hand.dataset.on = "";
      await wait(620);
      hand.animate([{ scale: 1 }, { scale: 0.7 }, { scale: 1 }], 320);
      await wait(150);
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX, clientY, detail: 1 }));
      await wait(650);
    };
    const type = async (word) => { for (let i = 1; i <= word.length; i++) { setText(word.slice(0, i)); await wait(110); } await wait(250); };
    const acts = {
      async feed() {
        setTab("home");
        await wait(900);
        const pair = [...phone.current.querySelectorAll(".pages")].find((p) => p.children.length > 1);
        if (!pair) return;
        scroll(pair.closest(".card").offsetTop - 56);
        await wait(1300);
        pair.scrollTo({ left: pair.clientWidth, behavior: "smooth" });
        await wait(1700);
        scroll(scroller.current.scrollTop + 480);
        await wait(1500);
        scroll(scroller.current.scrollTop + 480);
      },
      async search() {
        setTab("search"); setTags([]);
        await wait(700);
        await type("witch"); await tap("witch hat");
        await type("-rain"); await tap("not rain");
        await wait(500);
        scroll(150);
      },
      async tags() {
        setTab("home"); setPost("18");
        await wait(700);
        scroll(260);
        await wait(700);
        for (const step of ["Select", "cat", "window", "window", "Search 2"]) await tap(step);
      },
      async crop() {
        setTab("home"); setPost("13"); setSaved(({ 13: _, ...rest }) => rest);
        await wait(800);
        await tap("Zoom in", 0.71, 0.33); await wait(300);
        await tap("Save"); await wait(300);
        await tap("Save zoomed");
        clear(); setTab("saved"); setSection("Posts");
      },
      async albums() {
        setTab("saved"); setSection("Albums");
        await wait(1300);
        await tap("Rainy days"); await wait(500);
        scroll(260);
      },
      async sites() {
        setTab("home");
        await wait(600);
        setSheet(true);
        await wait(900);
        const [name, letter] = SITES[(site + 1) % SITES.length];
        await tap(letter + name);
      },
      async widget() { setWidget(true); },
    };
    clear(); setText("");
    acts[feature]().catch((e) => { if (e !== DONE) throw e; }).finally(() => { delete hand.dataset.on; });
    return () => { over = true; delete hand.dataset.on; };
  }, [playing, visible, feature, round]);

  const next = () => { const i = FEATURES.findIndex(([id]) => id === feature); setFeature(FEATURES[(i + 1) % FEATURES.length][0]); setRound(round + 1); };
  const stop = () => { if (playing) setPlaying(false); };

  const clear = () => { setPost(null); setPicked([]); setSelecting(false); setZoom({ s: 1, x: 0, y: 0 }); setMenu(false); setSheet(false); setWidget(false); setAlbum(null); setSorting(false); };
  const open = (id) => { clear(); setPost(id); };
  const search = (t) => { clear(); setTags(t); setTab("search"); };
  const save = (id, crop) => { setMenu(false); setSaved(({ [id]: was, ...rest }) => (was && !crop ? rest : { ...rest, [id]: { crop } })); };

  const run = (f) => {
    setFeature(f);
    clear();
    setText("");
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
  else if (tab === "search") screen = <Search {...{ tags, setTags, text, setText, cards }} />;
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

  const now = FEATURES.find(([id]) => id === feature);
  return (
    <>
      <div className="features">
        <div className="picker" role="group" aria-label="Features">
          {FEATURES.map(([id, title, about, icon, seconds]) => (
            <div key={id} className="feature" data-on={feature === id || undefined}>
              <button aria-pressed={feature === id} onClick={() => { if (playing) { setFeature(id); setRound(round + 1); } else run(id); }}><Icon n={icon} size={22} /><span>{title}</span></button>
              <i className="meter">{feature === id && <i key={round + String(playing && visible)} style={{ animationDuration: seconds + "s" }} data-run={(playing && visible) || undefined} onAnimationEnd={next} />}</i>
              <div className="about"><p>{about}</p></div>
            </div>
          ))}
        </div>
        <div className="now" key={feature}><h3>{now[1]}</h3><p>{now[2]}</p></div>
        <button className="g tour" onClick={() => setPlaying(!playing)}><Icon n={playing ? "pause" : "play"} size={15} /><span>{playing ? "Pause the tour" : "Play the tour"}</span></button>
      </div>
      <div className="phone" ref={phone} role="region" aria-label="Working recreation of the Boorutiful app"
        onClickCapture={(e) => { if (e.isTrusted) stop(); }} onTouchMove={() => { if (visible) stop(); }} onKeyDown={stop}>
        <div className={widget ? "screen home" : "screen"}>
          <div className="status" aria-hidden="true"><span>9:41</span><span className="island" /><span className="battery" /></div>
          {widget ? <Widget /> : <div className="scroll" ref={scroller} tabIndex={-1}>{screen}</div>}
          <div className="finger" ref={finger} aria-hidden="true" />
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
                <GlassTab value="home" label="Home" icon={<Icon n="house" />} />
                <GlassTab value="search" label="Search" icon={<Icon n="search" />} />
                <GlassTab value="saved" label="Saved" icon={<Icon n="bookmarkFill" />} />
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
    // Once the search bar has typed "-pinch_zoom", the line wipes the old page away, then settles halfway.
    const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
    let frame, start;
    const step = (t) => {
      start ??= t;
      const ms = t - start - 2300, k = Math.min(1, Math.max(0, ms / 1100)), back = Math.min(1, Math.max(0, (ms - 1500) / 1100));
      const v = 100 - 94 * ease(k) + 44 * ease(back);
      range.current.value = v; set(v);
      if (back < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const stop = () => cancelAnimationFrame(frame);
    for (const e of ["pointerdown", "keydown"]) range.current.addEventListener(e, stop, { once: true });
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
        <div className="line" aria-hidden="true"><span data-glass="regular"><Icon n="back" size={17} /><Icon n="forward" size={17} /></span></div>
        <input ref={range} type="range" min="0" max="100" step="0.5" defaultValue="50" onInput={(e) => set(e.target.value)} aria-label="Compare a booru website on a phone with Boorutiful" />
      </div>
    </div>
  );
}

/** Scrolling pinch-zooms a page of thumbnails until one picture is the size the app shows it. */
function Zoom() {
  const stage = useRef(null);
  useEffect(() => {
    const section = stage.current.closest("section");
    if (stillMotion()) return;
    const move = () => {
      const { top, height } = section.getBoundingClientRect();
      if (top > innerHeight || top < -height) return;
      const k = Math.min(1, Math.max(0, -top / (height - innerHeight) / 0.8));
      section.style.setProperty("--z", (k * k * (3 - 2 * k)).toFixed(4));
    };
    move();
    addEventListener("scroll", move, { passive: true });
    addEventListener("resize", move);
    return () => { removeEventListener("scroll", move); removeEventListener("resize", move); };
  }, []);
  const hero = byId("wt"), others = POSTS.filter((p) => p !== hero);
  return (
    <div className="stage" ref={stage}>
      <div className="wall">{Array.from({ length: 45 }, (_, i) => (i === 22 ? <img key={i} className="hero-post" src={full(hero)} alt="" /> : <img key={i} src={thumb(others[(i * 5) % others.length])} alt="" />))}</div>
      <div className="chrome">
        <header><span className="g who"><b className="avatar">{hero.owner[0]}</b><span>{hero.owner}<small>Wikimedia Commons</small></span></span></header>
        <footer><span className="g round"><Icon n="down" /></span><span className="g round"><Icon n="bookmark" /></span></footer>
      </div>
    </div>
  );
}

// Both parts are on the page before the scene looks for its [data-glass] elements.
flushSync(() => createRoot(document.getElementById("compare")).render(<Compare />));
flushSync(() => createRoot(document.getElementById("wall")).render(<Zoom />));
createRoot(document.getElementById("demo")).render(
  <GlassScene className="demo" captureRoot={document.body} appearance="dark"><PageGlass /><Demo /></GlassScene>,
);
