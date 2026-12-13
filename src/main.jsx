import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const copy = {
  en: {
    headline: ["A home for", "your gear."],
    description: "Build a digital wall for the gear you own. Keep photos, prices and a record of every outing together.",
    download: "Download on the App Store",
    demo: "Try the gear wall",
    instructions: "Tap or drag gear onto the wall. Select gear on the wall to move it or put it back.",
    chosen: (name) => `${name} selected. Tap a spot on the wall to move it, or use the arrow keys.`,
    added: (name) => `${name} added to the wall.`,
    moved: (name) => `${name} moved.`,
    removed: (name) => `${name} put back.`,
    blocked: (name) => `There isn’t room for ${name} here.`,
    full: (name) => `There isn’t enough space for ${name}. Put some gear back and try again.`,
    clear: "Clear wall",
    cleared: "Wall cleared.",
    remove: "Put back",
    value: "Demo value",
    count: "Items",
    currency: "Demo currency",
    tray: "Gear tray",
    wall: "Demo pegboard",
    onWall: "On the wall",
    privacy: "Privacy Policy",
    equipment: {
      snowboard: "Snowboard", skis: "Skis", poles: "Ski poles", goggles: "Goggles",
      helmet: "Helmet", binding: "Binding", backpack: "Backpack", boot: "Boot",
      glove: "Glove", jacket: "Jacket",
    },
  },
  zh: {
    headline: ["给每件装备", "一个归处。"],
    description: "给你的装备建一面数字洞洞板，把照片、价格和每次出行的使用记录放在一起。",
    download: "在 App Store 下载",
    demo: "试试装备墙",
    instructions: "轻点或拖动装备即可上墙。选中墙上的装备，就可以换位置或放回。",
    chosen: (name) => `已选中${name}。轻点墙上的位置或使用方向键移动。`,
    added: (name) => `${name}已上墙。`,
    moved: (name) => `${name}已移动。`,
    removed: (name) => `${name}已放回。`,
    blocked: (name) => `这里放不下${name}。`,
    full: (name) => `墙上没有足够空间放${name}。放回几件装备后再试。`,
    clear: "清空装备墙",
    cleared: "装备墙已清空。",
    remove: "放回",
    value: "示例总价值",
    count: "件数",
    currency: "示例货币",
    tray: "装备托盘",
    wall: "示例洞洞板",
    onWall: "已上墙",
    privacy: "隐私政策",
    equipment: {
      snowboard: "单板", skis: "双板", poles: "雪杖", goggles: "雪镜",
      helmet: "头盔", binding: "固定器", backpack: "背包", boot: "雪鞋",
      glove: "手套", jacket: "雪服",
    },
  },
};

const rates = { USD: 1, CNY: 7.26, CAD: 1.36, EUR: 0.92 };
const board = { columns: 6, rows: 3 };
const gear = [
  { id: "snowboard", file: "snowboard.png", value: 720, w: 1, h: 3 },
  { id: "skis", file: "skis.png", value: 940, w: 4, h: 1 },
  { id: "poles", file: "poles.png", value: 160, w: 1, h: 2 },
  { id: "goggles", file: "goggles-wide.png", value: 220, w: 1, h: 1 },
  { id: "helmet", file: "helmet.png", value: 260, w: 1, h: 1 },
  { id: "binding", file: "binding.png", value: 320, w: 1, h: 1 },
  { id: "backpack", file: "backpack.png", value: 240, w: 1, h: 1 },
  { id: "boot", file: "boot.png", value: 420, w: 1, h: 1 },
  { id: "glove", file: "glove.png", value: 120, w: 1, h: 1 },
  { id: "jacket", file: "jacket.png", value: 680, w: 2, h: 2 },
];
const catalog = Object.fromEntries(gear.map((item) => [item.id, item]));
const sample = {
  snowboard: { x: 0, y: 0 },
  skis: { x: 1, y: 0 },
  helmet: { x: 2, y: 1 },
  goggles: { x: 4, y: 1 },
};
const appStore = "https://apps.apple.com/app/id6789300196";
const imagePath = (item) => `${import.meta.env.BASE_URL}images/${item.file}`;
const readLanguage = () => new URLSearchParams(location.search).get("lang") === "en" ? "en" : "zh";
const exceeds = (point, rect) =>
  point.x < rect.left || point.x >= rect.right || point.y < rect.top || point.y >= rect.bottom;

function fits(item, cell, placed) {
  return cell.x >= 0 && cell.y >= 0
    && cell.x + item.w <= board.columns && cell.y + item.h <= board.rows
    && Object.entries(placed).every(([id, other]) => id === item.id
      || cell.x + item.w <= other.x || other.x + catalog[id].w <= cell.x
      || cell.y + item.h <= other.y || other.y + catalog[id].h <= cell.y);
}

function nearestCell(item, desired, placed) {
  let nearest = null;
  let bestDistance = Infinity;
  for (let y = 0; y <= board.rows - item.h; y += 1) {
    for (let x = 0; x <= board.columns - item.w; x += 1) {
      const distance = (desired.x - x) ** 2 + (desired.y - y) ** 2;
      if (distance < bestDistance && fits(item, { x, y }, placed)) {
        nearest = { x, y };
        bestDistance = distance;
      }
    }
  }
  return nearest;
}

function cellAt(item, point, rect) {
  return {
    x: (point.x - rect.left) * board.columns / rect.width - item.w / 2,
    y: (point.y - rect.top) * board.rows / rect.height - item.h / 2,
  };
}

function App() {
  const wall = useRef(null);
  const tray = useRef(null);
  const gesture = useRef(null);
  const preview = useRef(null);
  const frame = useRef(0);
  const suppressClick = useRef(false);
  const [language, setLanguage] = useState(readLanguage);
  const [currency, setCurrency] = useState("USD");
  const [placed, setPlaced] = useState(sample);
  const [selected, setSelected] = useState(null);
  const [dragged, setDragged] = useState(null);
  const [status, setStatus] = useState(null);
  const t = copy[language];

  useEffect(() => {
    const syncLanguage = () => setLanguage(readLanguage());
    window.addEventListener("popstate", syncLanguage);
    return () => window.removeEventListener("popstate", syncLanguage);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
    document.title = language === "zh" ? "GearWall · 装备墙" : "GearWall · Your digital gear wall";
  }, [language]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function changeLanguage(next) {
    if (next === language) return;
    const url = new URL(location.href);
    url.searchParams.set("lang", next);
    history.pushState(null, "", url);
    setLanguage(next);
  }

  function select(id) {
    const next = selected === id ? null : id;
    setSelected(next);
    setStatus(next ? { type: "chosen", id: next } : null);
  }

  function place(item, desired, fromWall) {
    const cell = nearestCell(item, desired, placed);
    if (!cell) {
      setStatus({ type: "full", id: item.id });
      return;
    }
    setPlaced({ ...placed, [item.id]: cell });
    setSelected(null);
    setStatus({ type: fromWall ? "moved" : "added", id: item.id });
  }

  function putBack(id) {
    const next = { ...placed };
    delete next[id];
    setPlaced(next);
    setSelected(null);
    setStatus({ type: "removed", id });
    tray.current?.querySelector(`[data-gear="${id}"]`)?.focus({ preventScroll: true });
  }

  function clearWall() {
    setPlaced({});
    setSelected(null);
    setStatus({ type: "cleared" });
  }

  function activate(item, focusWall) {
    if (placed[item.id]) {
      select(item.id);
      if (focusWall) wall.current?.querySelector(`[data-placed="${item.id}"]`)?.focus();
    } else {
      place(item, { x: 0, y: 0 }, false);
    }
  }

  function moveWithKey(event, item) {
    const offsets = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      putBack(item.id);
    } else if (offsets[event.key]) {
      event.preventDefault();
      const [dx, dy] = offsets[event.key];
      const current = placed[item.id];
      const next = { x: current.x + dx, y: current.y + dy };
      if (fits(item, next, placed)) {
        setPlaced({ ...placed, [item.id]: next });
        setStatus({ type: "moved", id: item.id });
      } else {
        setStatus({ type: "blocked", id: item.id });
      }
    }
  }

  function start(event, item, fromWall) {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    suppressClick.current = false;
    const bounds = event.currentTarget.getBoundingClientRect();
    const rect = wall.current.getBoundingClientRect();
    const offsetX = fromWall ? event.clientX - bounds.left - bounds.width / 2 : 0;
    const offsetY = fromWall ? event.clientY - bounds.top - bounds.height / 2 : 0;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      item, fromWall, pointer: event.pointerId, startX: event.clientX, startY: event.clientY,
      offsetX, offsetY, width: rect.width * item.w / board.columns, height: rect.height * item.h / board.rows,
      x: event.clientX - offsetX, y: event.clientY - offsetY, active: false,
    };
  }

  function paintPreview() {
    frame.current = 0;
    const active = gesture.current;
    if (active && preview.current) {
      preview.current.style.transform = `translate3d(${active.x - active.width / 2}px, ${active.y - active.height / 2}px, 0)`;
    }
  }

  function move(event) {
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    if (!active.active) {
      if (Math.hypot(event.clientX - active.startX, event.clientY - active.startY) < 6) return;
      active.active = true;
      suppressClick.current = true;
      setDragged(active);
    }
    active.x = event.clientX - active.offsetX;
    active.y = event.clientY - active.offsetY;
    if (!frame.current) frame.current = requestAnimationFrame(paintPreview);
  }

  function finish(event, commit) {
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    gesture.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (!active.active) return;
    setDragged(null);
    if (!commit) return;
    const pointer = { x: event.clientX, y: event.clientY };
    const rect = wall.current.getBoundingClientRect();
    if (!exceeds(pointer, rect)) {
      const center = { x: pointer.x - active.offsetX, y: pointer.y - active.offsetY };
      place(active.item, cellAt(active.item, center, rect), Boolean(placed[active.item.id]));
    } else if (active.fromWall && !exceeds(pointer, tray.current.getBoundingClientRect())) {
      putBack(active.item.id);
    }
  }

  function dragHandlers(item, fromWall) {
    return {
      onPointerDown: (event) => start(event, item, fromWall),
      onPointerMove: move,
      onPointerUp: (event) => finish(event, true),
      onPointerCancel: (event) => finish(event, false),
      onLostPointerCapture: (event) => finish(event, false),
      onClick: (event) => {
        if (event.detail > 0 && suppressClick.current) return;
        activate(item, !fromWall && event.detail === 0);
      },
    };
  }

  const ids = Object.keys(placed);
  const total = ids.reduce((sum, id) => sum + catalog[id].value, 0);
  const value = new Intl.NumberFormat(language === "zh" ? "zh-CN" : "en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
  }).format(total * rates[currency]);
  const message = status
    ? (typeof t[status.type] === "function" ? t[status.type](t.equipment[status.id]) : t[status.type])
    : t.instructions;

  return (
    <div className="page-shell">
      <header className="site-header">
        <a className="wordmark" href={`${import.meta.env.BASE_URL}?lang=${language}`}>
          <span className="brand-icon" aria-hidden="true" />GearWall
        </a>
        <div className="language-control" role="group" aria-label={language === "zh" ? "语言" : "Language"}>
          <button type="button" lang="en" aria-label="English" aria-pressed={language === "en"} onClick={() => changeLanguage("en")}>EN</button>
          <button type="button" lang="zh-CN" aria-pressed={language === "zh"} onClick={() => changeLanguage("zh")}>中文</button>
        </div>
      </header>

      <main className="hero">
        <div className="intro">
          <h1><span>{t.headline[0]}</span><span>{t.headline[1]}</span></h1>
          <p>{t.description}</p>
          <a className="store-button" href={appStore}>{t.download}<span aria-hidden="true">↗</span></a>
        </div>

        <section className="demo" aria-labelledby="demo-title">
          <div className="demo-header">
            <h2 id="demo-title">{t.demo}</h2>
            <button type="button" className="text-button" disabled={!ids.length} onClick={clearWall}>{t.clear}</button>
          </div>
          <div className="board-panel">
            <div className="board-summary">
              <dl>
                <div><dt>{t.value}</dt><dd>{value}</dd></div>
                <div><dt>{t.count}</dt><dd>{ids.length}</dd></div>
              </dl>
              <select aria-label={t.currency} value={currency} onChange={(event) => setCurrency(event.target.value)}>
                {Object.keys(rates).map((code) => <option key={code}>{code}</option>)}
              </select>
            </div>
            <div
              className={`board-stage${dragged || selected ? " target-ready" : ""}`}
              aria-label={t.wall}
              role="group"
              ref={wall}
              onClick={(event) => {
                if (!selected || event.target !== event.currentTarget) return;
                const item = catalog[selected];
                const rect = wall.current.getBoundingClientRect();
                place(item, cellAt(item, { x: event.clientX, y: event.clientY }, rect), true);
              }}
            >
              {ids.map((id) => {
                const item = catalog[id];
                const cell = placed[id];
                return (
                  <button
                    type="button"
                    key={id}
                    data-placed={id}
                    className={`placed-gear${dragged?.fromWall && dragged.item.id === id ? " dragging" : ""}`}
                    aria-label={t.equipment[id]}
                    aria-pressed={selected === id}
                    style={{ "--x": cell.x, "--y": cell.y, "--w": item.w, "--h": item.h }}
                    onKeyDown={(event) => moveWithKey(event, item)}
                    {...dragHandlers(item, true)}
                  >
                    <GearImage item={item} sideways={id === "skis"} />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="demo-feedback">
            <p role="status">{message}</p>
            {selected && <button type="button" className="text-button" onClick={() => putBack(selected)}>{t.remove}</button>}
          </div>
          <div className="gear-tray" role="group" aria-label={t.tray} ref={tray}>
            {gear.map((item) => (
              <button
                key={item.id}
                data-gear={item.id}
                type="button"
                className={`gear-card${placed[item.id] ? " on-wall" : ""}`}
                aria-label={`${t.equipment[item.id]}${placed[item.id] ? ` · ${t.onWall}` : ""}`}
                aria-pressed={selected === item.id}
                {...dragHandlers(item, false)}
              >
                <GearImage item={item} />
                <span>{t.equipment[item.id]}</span>
              </button>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <span>GearWall</span>
        <a href={`${import.meta.env.BASE_URL}privacy/?lang=${language}`}>{t.privacy}</a>
      </footer>
      {dragged && (
        <div
          ref={(element) => {
            preview.current = element;
            if (element) paintPreview();
          }}
          className="drag-preview"
          aria-hidden="true"
          style={{ width: dragged.width, height: dragged.height }}
        >
          <GearImage item={dragged.item} sideways={dragged.item.id === "skis"} />
        </div>
      )}
    </div>
  );
}

function GearImage({ item, sideways = false }) {
  return <img className={sideways ? "sideways" : undefined} src={imagePath(item)} alt="" draggable="false" />;
}

createRoot(document.getElementById("root")).render(<App />);
