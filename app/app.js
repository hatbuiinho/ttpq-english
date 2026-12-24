/* Luyện Phiên Âm – PWA học từ vựng theo khóa: 1000 từ, Kinh Chánh Tinh Tấn */
(() => {
  "use strict";
  const DATA = window.APP_DATA;
  const W = DATA.words;
  const BY_ID = new Map(W.map(w => [w.id, w]));
  /* ---------- khóa học ----------
     W là mọi từ của mọi khóa; tiến độ, ⭐/✓ và lịch ôn lưu theo id từ nên dùng chung giữa các khóa.
     Khóa "1000" là các từ trong data.js, chia bài 50 từ theo thứ tự. Khóa khác khai báo trong APP_DATA.courses (xem khoa-kinh.js):
     { id, name, lessons: [{ name, ids }], notes: { id từ của khóa khác: nghĩa trong khóa này } }; id từ mới phải lớn hơn 1000. */
  const LESSON_SIZE = 50, BASE = W.filter(w => w.id <= 1000).map(w => w.id);
  const COURSES = [{ id: "1000", name: "1000 từ", notes: {},
    lessons: Array.from({ length: Math.ceil(BASE.length / LESSON_SIZE) }, (_, k) => ({ ids: BASE.slice(k * LESSON_SIZE, (k + 1) * LESSON_SIZE) })) },
    ...(DATA.courses || [])];
  for (const c of COURSES) { c.ids = c.lessons.flatMap(l => l.ids); c.set = new Set(c.ids); }
  const DAY = 86400000;
  const INTERVALS = [0, 1, 3, 7, 14, 30, 60]; // ngày, theo hộp Leitner
  const AUDIO_CACHE = "audio-v1";

  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pad = n => String(n).padStart(4, "0");
  const fold = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

  const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    ear: '<svg viewBox="0 0 24 24"><path d="M6 8.5a6 6 0 1 1 12 0c0 4-3 5-3 8a3 3 0 0 1-6 .5"/><path d="M9 9a3 3 0 0 1 6 0"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 5h8M8 3v2M5.5 5c1 4 3.5 6.5 6.5 7.5M10.5 5c-.8 3.5-3 6.5-6.5 8"/><path d="M12 21l4.5-10 4.5 10M13.8 17h5.4"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>',
    film: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>',
    slow: '<svg viewBox="0 0 24 24"><path d="M3 15.5c0-4.2 3.4-7.5 7.5-7.5s7.5 3.3 7.5 7.5z"/><path d="M7.2 11.3l3.3 4.2 3.3-4.2"/><path d="M18 14h1.6a1.9 1.9 0 0 0 0-3.8c-.9 0-1.6.6-1.8 1.4"/><path d="M6 15.5v2.5M15 15.5v2.5M3 15.5l-1.5 1.3"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>',
    save: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  };

  /* ---------- lưu trữ ---------- */
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
  };
  let progress = store.get("tp.progress", {});
  const GOALS = [5, 10, 20]; // số từ mới mỗi ngày
  const DEFAULTS = { theme: "auto", autoplay: true, rate: 1, repeat: 1, gap: 0.8, voice: "goc", goal: 10, course: "1000" };
  const settings = Object.assign({}, DEFAULTS, store.get("tp.settings", {}));
  const course = () => COURSES.find(c => c.id === settings.course) || COURSES[0]; // khóa đang chọn
  const saveProgress = () => store.set("tp.progress", progress);
  const saveSettings = () => store.set("tp.settings", settings);

  /* ---------- ôn ngắt quãng (SM-2 rút gọn) ----------
     progress[id] = { i: khoảng cách ôn (ngày, có thể là phần của ngày), e: độ dễ, d: hạn ôn (ms), s: số lần học, l: số lần quên, v: 2 }
     Chấm 4 mức: 0 Quên · 1 Khó · 2 Nhớ · 3 Dễ. */
  const MIN = 1 / 1440;
  const GRADES = [["again", "Quên"], ["hard", "Khó"], ["good", "Nhớ"], ["easy", "Dễ"]];
  // quy đổi tiến độ kiểu cũ (hộp Leitner b = 0..6) sang khoảng cách ôn; hạn ôn giữ nguyên
  for (const [id, p] of Object.entries(progress)) {
    if (p.v === 2) continue;
    progress[id] = { i: INTERVALS[p.b || 0] || 0, e: 2.5, d: p.d || Date.now(), s: p.s || 1, l: 0, v: 2 };
  }
  saveProgress();
  function schedule(p, q) {
    let i = p ? p.i : 0, e = p ? p.e : 2.5;
    const learning = i < 1;
    if (q === 0) { i = learning ? MIN : 10 * MIN; if (!learning) e -= 0.2; }
    else if (q === 1) { i = learning ? 10 * MIN : Math.max(i + 1, Math.round(i * 1.2)); e -= 0.15; }
    else if (q === 2) { i = learning ? 1 : Math.max(i + 1, Math.round(i * e)); }
    else { i = learning ? 4 : Math.max(i + 2, Math.round(i * e * 1.3)); e += 0.15; }
    return { i: Math.min(i, 365), e: Math.min(3, Math.max(1.3, e)) };
  }
  function grade(id, q, fromQuiz = false) {
    const p = progress[id], n = schedule(p, q);
    if (!p && !fromQuiz) { daily = { day: dayKey(), n: newToday() + 1 }; saveDaily(); }
    if (isSkipped(id)) { delete marks[id]; saveMarks(); } // tự chấm lại một từ "đã biết": đưa về lịch ôn
    progress[id] = { i: n.i, e: n.e, d: Date.now() + n.i * DAY, s: (p?.s || 0) + 1, l: (p?.l || 0) + (q === 0 && p ? 1 : 0), v: 2 };
    saveProgress();
    return progress[id];
  }
  const fmtIv = d => d < 1 / 24 ? Math.max(1, Math.round(d * 1440)) + " phút" : d < 1 ? Math.round(d * 24) + " giờ"
    : d < 30 ? Math.round(d) + " ngày" : d < 365 ? Math.round(d / 30) + " tháng" : "1 năm";
  const previewIv = (id, q) => fmtIv(schedule(progress[id], q).i);
  const isSeen = id => !!progress[id];

  /* ---------- từ của tôi ----------
     marks[id] = "star" (cần học) | "known" (đã biết: không vào bài học, luyện tập, lịch ôn; tiến độ cũ vẫn giữ).
     Khoá là id của từ, không phụ thuộc bài, nên dùng chung được cho nhiều khoá học. */
  let marks = store.get("tp.marks", {});
  const saveMarks = () => store.set("tp.marks", marks);
  const isStar = id => marks[id] === "star";
  const isSkipped = id => marks[id] === "known";
  const starIds = () => W.filter(w => isStar(w.id)).map(w => w.id);
  function setMark(id, m) {
    if (m) marks[id] = m; else delete marks[id];
    saveMarks();
    if (!document.body.classList.contains("studying")) session = null; // danh sách học đã đổi: lập lại
    else if (m === "known" && session) session.ids = session.ids.filter((x, i) => i <= session.idx || x !== id);
  }

  /* ---------- mục tiêu mỗi ngày: đếm từ mới học trong ngày (theo giờ máy) ---------- */
  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  let daily = store.get("tp.daily", {});
  const newToday = () => (daily.day === dayKey() ? daily.n : 0);
  const saveDaily = () => store.set("tp.daily", daily);

  /* ---------- giới thiệu tính năng mới ----------
     Bảng "Có gì mới" hiện một lần khi mở trang Học; nhãn "Mới" ở từng chỗ mất đi khi đã bấm vào hoặc sau 7 ngày.
     Đợt sau có tính năng mới: tăng NEWS_V và sửa nội dung trong openNews(). */
  const NEWS_V = 2;
  let news = store.get("tp.news", {}); // { v, at, used: { goal, mine, known, backup } }
  const OLD_NEWS = { goal: 1, mine: 1, known: 1, backup: 1 }; // tính năng của bảng trước: ai đã xem thì không gắn nhãn lại
  const newTag = k => (news.v === NEWS_V - 1 && OLD_NEWS[k] ? "" : news.v !== NEWS_V || (!news.used?.[k] && Date.now() - news.at < 7 * DAY) ? '<span class="new-tag">Mới</span>' : "");
  function useNew(k) {
    if (news.v !== NEWS_V || news.used?.[k]) return;
    news.used = { ...news.used, [k]: 1 }; store.set("tp.news", news);
  }

  const isDue = id => !!progress[id] && !isSkipped(id) && progress[id].d <= Date.now();

  /* ---------- cây: mức độ thuộc ---------- */
  const STAGES = ["Hạt giống", "Mầm", "Cây non", "Cây nhỏ", "Cây lớn", "Cây ra hoa"];
  const stageOf = id => { const p = progress[id]; if (!p) return 0; const i = p.i; return i < 1 ? 1 : i < 4 ? 2 : i < 14 ? 3 : i < 45 ? 4 : 5; };
  const isKnown = id => !isSkipped(id) && stageOf(id) >= 3;          // từ "Cây nhỏ" (khoảng cách ôn ≥ 4 ngày) trở lên
  const isThirsty = id => isDue(id) && progress[id].i >= 1;   // quá hạn ôn: có giọt nước
  // héo: quá hạn lâu hơn cả khoảng cách ôn của từ (vd. khoảng cách 7 ngày mà bỏ thêm hơn 7 ngày). Không hạ cấp cây.
  const isWilted = id => { const p = progress[id]; return !!p && !isSkipped(id) && p.i >= 1 && Date.now() - p.d > p.i * DAY; };
  const WILT_STYLE = "--leaf:var(--wilt-leaf);--leaf-2:var(--wilt-leaf-2);--leaf-hi:var(--wilt-leaf-hi);--stem:var(--wilt-stem);--petal:var(--wilt-petal);--pistil:var(--wilt-petal)";
  const PLANT = [
    // 0 hạt giống
    '<ellipse cx="16" cy="25.5" rx="9" ry="2.2" fill="var(--soil)"/><ellipse cx="16" cy="22.6" rx="3.6" ry="2.8" fill="var(--seed)"/><path d="M14.6 21.6c.8-.6 1.8-.7 2.6-.3" stroke="var(--seed-hi)" stroke-width="1" fill="none" stroke-linecap="round"/>',
    // 1 mầm
    '<ellipse cx="16" cy="25.5" rx="9" ry="2.2" fill="var(--soil)"/><path d="M16 25v-6" stroke="var(--stem)" stroke-width="1.8" stroke-linecap="round"/><path d="M16 20.5c-1-2.6-3.4-3.6-5.6-3 .3 2.5 2.6 3.9 5.6 3z" fill="var(--leaf)"/><path d="M16 19.5c.9-2.8 3.4-4 5.8-3.4-.3 2.7-2.8 4.1-5.8 3.4z" fill="var(--leaf-2)"/>',
    // 2 cây non
    '<ellipse cx="16" cy="25.5" rx="9" ry="2.2" fill="var(--soil)"/><path d="M16 25V13" stroke="var(--stem)" stroke-width="1.9" stroke-linecap="round"/><path d="M16 21c-1.2-3-4-4.1-6.6-3.4.4 2.9 3.1 4.4 6.6 3.4z" fill="var(--leaf)"/><path d="M16 18c1.2-3 4-4.1 6.6-3.4-.4 2.9-3.1 4.4-6.6 3.4z" fill="var(--leaf-2)"/><path d="M16 14.2c-.8-2.6-2.9-3.8-5-3.4.3 2.4 2.3 3.8 5 3.4z" fill="var(--leaf-2)"/><path d="M16 13.4c.6-2.5 2.6-3.8 4.6-3.5-.2 2.3-2.1 3.8-4.6 3.5z" fill="var(--leaf)"/>',
    // 3 cây nhỏ (bụi lá)
    '<ellipse cx="16" cy="25.5" rx="9.5" ry="2.2" fill="var(--soil)"/><path d="M16 25v-8" stroke="var(--trunk)" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15.5" r="4.6" fill="var(--leaf)"/><circle cx="20" cy="15.5" r="4.6" fill="var(--leaf)"/><circle cx="16" cy="11.5" r="5.4" fill="var(--leaf-2)"/><circle cx="14.2" cy="10" r="1.3" fill="var(--leaf-hi)"/>',
    // 4 cây lớn
    '<ellipse cx="16" cy="27" rx="10.5" ry="2.2" fill="var(--soil)"/><path d="M16 27v-10M16 20l-3-2.5M16 18.5l3-2.5" stroke="var(--trunk)" stroke-width="2.4" stroke-linecap="round"/><circle cx="9.8" cy="13.5" r="5" fill="var(--leaf)"/><circle cx="22.2" cy="13.5" r="5" fill="var(--leaf)"/><circle cx="16" cy="9.2" r="6.6" fill="var(--leaf-2)"/><circle cx="16" cy="15" r="5" fill="var(--leaf-2)"/><circle cx="13.4" cy="6.8" r="1.6" fill="var(--leaf-hi)"/>',
    // 5 cây ra hoa
    '<ellipse cx="16" cy="27" rx="10.5" ry="2.2" fill="var(--soil)"/><path d="M16 27v-10M16 20l-3-2.5M16 18.5l3-2.5" stroke="var(--trunk)" stroke-width="2.4" stroke-linecap="round"/><circle cx="9.8" cy="13.5" r="5" fill="var(--leaf)"/><circle cx="22.2" cy="13.5" r="5" fill="var(--leaf)"/><circle cx="16" cy="9.2" r="6.6" fill="var(--leaf-2)"/><circle cx="16" cy="15" r="5" fill="var(--leaf-2)"/>' +
      [[11, 11], [20.5, 8], [15.5, 5.5], [22.5, 14.5], [9, 15.5], [16, 14]].map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="1.15" cx="0" cy="-1.1" fill="var(--petal)"/><circle r="1.15" cx="1.05" cy="-.35" fill="var(--petal)"/><circle r="1.15" cx=".65" cy=".9" fill="var(--petal)"/><circle r="1.15" cx="-.65" cy=".9" fill="var(--petal)"/><circle r="1.15" cx="-1.05" cy="-.35" fill="var(--petal)"/><circle r=".75" fill="var(--pistil)"/></g>`).join(""),
  ];
  const DROP = '<path d="M27 3.5c1.6 2.2 2.6 3.6 2.6 4.9a2.6 2.6 0 0 1-5.2 0c0-1.3 1-2.7 2.6-4.9z" fill="var(--water)" stroke="var(--card)" stroke-width="1"/>';
  const plantSVG = (id, size = 28, stage = stageOf(id), wilt = id && isWilted(id)) =>
    `<svg class="plant${wilt ? " wilted" : ""}" viewBox="0 0 32 32" style="width:${size}px;height:${size}px;${wilt ? WILT_STYLE : ""}" role="img" aria-label="${STAGES[stage]}${wilt ? ", đang héo" : id && isThirsty(id) ? ", cần ôn" : ""}">${wilt ? `<g transform="rotate(9 16 26)">${PLANT[stage]}</g>` : PLANT[stage]}${id && isThirsty(id) ? DROP : ""}</svg>`;
  const lessonIds = n => course().lessons[n - 1]?.ids || [];
  // bài chứa từ: ưu tiên khóa đang chọn, không có thì lấy khóa khác
  function whereIs(id) {
    const c = [course(), ...COURSES].find(c => c.set.has(id)), n = c.lessons.findIndex(l => l.ids.includes(id)) + 1;
    return { ids: c.lessons[n - 1].ids, label: `${c === COURSES[0] ? "" : c.name + " · "}Bài ${n}` };
  }
  // từ của khóa khác: khi học khóa này thì dùng câu mẫu của khóa này (course.ex), câu gốc hiện thành ghi chú nhỏ
  const wordOf = id => { const w = BY_ID.get(id), x = course().ex?.[id]; return x ? { ...w, ...x, base: w } : w; };
  const baseExHTML = w => w.base ? `<div class="base-ex"><div class="grow"><b>Câu trong khóa ${esc(COURSES[0].name)}</b>${exHTML(w.base)}<br><i>${esc(w.base.tr)}</i></div><button class="play sm" data-play="s${pad(w.id)}.mp3" aria-label="Nghe câu">${ICON.play}</button></div>` : "";
  // ghi chú từ nhiều nghĩa; từ của khóa khác thì ghi nghĩa dùng trong khóa đang chọn
  function noteHTML(w) {
    const inCourse = course().notes[w.id], t = w.note || inCourse;
    return t ? `<div class="sense"><b>${w.note ? "Nhiều nghĩa" : "Trong " + esc(course().name)}</b>${esc(t)}</div>` : "";
  }
  const dueIds = () => W.filter(w => isDue(w.id)).sort((a, b) => progress[a.id].d - progress[b.id].d).map(w => w.id);
  // "Học hôm nay": từ đến hạn ôn (mọi khóa), rồi từ mới của khóa đang chọn (ưu tiên từ cần học, sau đó theo thứ tự bài)
  function todayPlan(more) {
    const fresh = course().ids.filter(id => !isSeen(id) && !isSkipped(id));
    const left = more ? settings.goal : Math.max(0, settings.goal - newToday());
    return { due: dueIds().slice(0, 50), fresh: [...fresh.filter(isStar), ...fresh.filter(id => !isStar(id))].slice(0, left) };
  }

  /* ---------- giao diện chung ---------- */
  function applyTheme() {
    const dark = settings.theme === "dark" || (settings.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $('meta[name="theme-color"]').content = dark ? "#0F1613" : "#1F4E3D";
  }
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
  applyTheme();

  let toastTimer;
  function toast(msg, html) {
    const t = $("#toast"); if (html) t.innerHTML = html; else t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2200);
  }

  /* ---------- âm thanh ---------- */
  const player = new Audio();
  player.preload = "auto";
  const REPEATS = [1, 2, 3, 5, 0]; // 0 = lặp mãi
  const repLabel = n => (n === 0 ? "∞" : n + "×");
  // một lượt phát: phát `total` lần (0 = mãi), nghỉ settings.gap giây giữa các lần
  let cur = null; // { file, el, total, n, timer }
  function setBadge(el, txt) {
    if (!el) return;
    if (txt) el.dataset.rep = txt; else delete el.dataset.rep;
  }
  function stopAudio() {
    if (!cur) return;
    clearTimeout(cur.timer);
    player.pause();
    if (cur.el) { cur.el.classList.remove("playing"); setBadge(cur.el); }
    cur = null;
  }
  function playOnce() {
    const c = cur; if (!c) return;
    player.currentTime = 0;
    player.playbackRate = c.rate || settings.rate;
    if (c.total !== 1) setBadge(c.el, c.total === 0 ? `${c.n}/∞` : `${c.n}/${c.total}`);
    player.play().catch(() => { if (cur === c) stopAudio(); });
  }
  function play(file, el, opts = {}) {
    if (!file) return;
    const total = opts.once ? 1 : settings.repeat;
    stopAudio();
    player.src = "audio/" + file;
    player.preservesPitch = true;
    cur = { file, el: el || null, total, n: 1, timer: 0, rate: opts.rate || 0 };
    if (el) el.classList.add("playing");
    playOnce();
  }
  player.addEventListener("ended", () => {
    const c = cur; if (!c) return;
    if (c.total === 0 || c.n < c.total) {
      c.n++;
      c.timer = setTimeout(() => { if (cur === c) playOnce(); }, settings.gap * 1000);
    } else stopAudio();
  });
  player.addEventListener("error", () => { stopAudio(); if (!navigator.onLine) toast("Âm thanh này chưa được tải để dùng offline."); });
  // từ 1..AUDIO_V2_MAX đã được đọc lại bằng Kokoro theo đúng IPA (file .v2.mp3), các từ sau dùng âm thanh cũ
  // v3: các file đã sửa tiếng "a" thừa ở đầu (danh sách trong audio-v2.js)
  const V3 = new Set((window.AUDIO_V3 || "").split(" ").filter(Boolean));
  const V4 = new Set((window.AUDIO_V4 || "").split(" ").filter(Boolean)); // v4: đã sửa âm thừa đầu/cuối
  const E1 = new Set((window.AUDIO_E1 || "").split(" ").filter(Boolean)); // e1: ElevenLabs
  const ver = (k, id) => E1.has(k + pad(id)) ? ".e1.mp3" : V4.has(k + pad(id)) ? ".v4.mp3" : V3.has(k + pad(id)) ? ".v3.mp3" : id <= (window.AUDIO_V2_MAX || 0) ? ".v2.mp3" : ".mp3";
  // từ đơn: mặc định dùng bản gốc (t1 = bản gốc đã cắt âm thừa ở đầu); "Bản đã thay" dùng các bản Kokoro/ElevenLabs như trước
  const T1 = new Set((window.AUDIO_T1 || "").split(" ").filter(Boolean));
  const T2 = new Set((window.AUDIO_T2 || "").split(" ").filter(Boolean)); // bản cắt lần 2 (sửa đuôi)
  const CHON_THAY = new Set((window.AUDIO_CHON_THAY || "").split(" ").filter(Boolean)); // đã nghe: bản thay tốt hơn bản gốc
  const K1 = new Set((window.AUDIO_K1 || "").split(" ").filter(Boolean)); // bản Kokoro đọc lại, đã nghe chọn
  const wordAudio = id => { const k = "w" + pad(id); return k + (K1.has(k) ? ".k1.mp3" : settings.voice === "thay" || CHON_THAY.has(k) ? ver("w", id) : T2.has(k) ? ".t2.mp3" : T1.has(k) ? ".t1.mp3" : ".mp3"); };
  const sentAudio = id => "s" + pad(wordOf(id).sa || id) + ".mp3"; // câu mẫu: luôn dùng bản gốc; sa = thẻ có cùng câu
  // nút chọn số lần lặp: bấm để đổi 1× → 2× → 3× → 5× → ∞
  const repChipHTML = () => `<button class="rep-chip" data-rep-toggle aria-label="Số lần lặp: ${repLabel(settings.repeat)}">${ICON.repeat}<span>${repLabel(settings.repeat)}</span></button>`;
  function setRepeat(n) {
    settings.repeat = n; saveSettings();
    document.querySelectorAll("[data-rep-toggle]").forEach(b => { b.querySelector("span").textContent = repLabel(n); b.setAttribute("aria-label", "Số lần lặp: " + repLabel(n)); });
    document.querySelectorAll("#repSeg button").forEach(b => b.classList.toggle("on", +b.dataset.v === n));
    if (cur && cur.total !== 1) cur.total = n === 1 ? Math.max(1, cur.n) : n; // áp dụng luôn cho lượt đang phát
  }
  document.addEventListener("click", e => {
    const r = e.target.closest("[data-rep-toggle]");
    if (r) {
      e.stopPropagation();
      const n = REPEATS[(REPEATS.indexOf(settings.repeat) + 1) % REPEATS.length];
      setRepeat(n);
      toast(n === 1 ? "Phát 1 lần" : n === 0 ? "Lặp liên tục, bấm loa để dừng" : `Lặp ${n} lần`);
      return;
    }
    const b = e.target.closest("[data-play]");
    if (!b) return;
    e.stopPropagation();
    if (cur && cur.el === b && cur.total !== 1) { stopAudio(); return; } // đang lặp: bấm lại để dừng
    play(b.dataset.play, b, { once: b.hasAttribute("data-once"), rate: b.hasAttribute("data-slow") ? SLOW_RATE : 0 });
  }, true);

  // nút đọc chậm (con rùa) đặt cạnh nút phát
  const SLOW_RATE = 0.6;
  const slowBtn = (file, cls = "sm", extra = "") => `<button class="play slow ${cls}" data-play="${file}" data-slow ${extra} aria-label="Đọc chậm" title="Đọc chậm">${ICON.slow}</button>`;
  // nút ⭐ Cần học / ✓ Đã biết: dùng ở thẻ học, chi tiết từ và danh sách tra cứu
  const MARKS = { star: ["Cần học", ICON.star], known: ["Đã biết", ICON.check] };
  const markBtn = (id, m, label = true) => `<button class="mark ${m} ${marks[id] === m ? "on" : ""}" data-mark="${m}" data-id="${id}" aria-pressed="${marks[id] === m}" ${label ? "" : `aria-label="${MARKS[m][0]}" title="${MARKS[m][0]}"`}>${MARKS[m][1]}${label ? `<span>${MARKS[m][0]}</span>` : ""}</button>`;
  const marksHTML = id => `<div class="marks">${markBtn(id, "star")}${markBtn(id, "known")}</div>`;
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-mark]"); if (!b) return;
    e.stopPropagation();
    const id = +b.dataset.id, m = b.dataset.mark, on = marks[id] !== m;
    const inItem = !!b.closest(".item"), inStudy = !!b.closest(".study");
    setMark(id, on ? m : null); useNew(m === "star" ? "mine" : "known");
    document.querySelectorAll(`.mark[data-id="${id}"]`).forEach(x => { const v = marks[id] === x.dataset.mark; x.classList.toggle("on", v); x.setAttribute("aria-pressed", v); });
    document.querySelectorAll(`[data-stage="${id}"]`).forEach(x => (x.innerHTML = stageHTML(id)));
    document.querySelectorAll(`.item[data-item="${id}"]`).forEach(x => { const list = x.parentElement; x.outerHTML = itemHTML(BY_ID.get(id)); bindItems(list); });
    if (inItem) $(`.item[data-item="${id}"] [data-mark="${m}"]`)?.focus({ preventScroll: true });
    toast(m === "star" ? (on ? "Đã thêm vào Từ của tôi" : "Đã bỏ khỏi Từ của tôi") : on ? "Đã biết: sẽ không nhắc từ này nữa" : "Đã đưa từ này trở lại bài học");
    if (on && m === "known" && inStudy) { session.idx++; drawCard(); }
  }, true);
  const exHTML = w => w.exs.map(([t, b]) => b ? `<b>${esc(t)}</b>` : esc(t)).join("");

  /* ---------- điều hướng ---------- */
  const view = $("#view");
  const TABS = { learn: "Luyện Phiên Âm", quiz: "Luyện tập", chart: "Bảng phiên âm", search: "Tra cứu" };
  const STUDY = ["lesson", "review", "mine", "today"];
  function route() {
    const h = location.hash.replace(/^#/, "") || "learn";
    const [name, arg] = h.split("/");
    const tab = STUDY.includes(name) ? "learn" : name.startsWith("quiz") ? "quiz" : name;
    document.querySelectorAll("#tabbar button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    $("#backBtn").hidden = !(STUDY.includes(name) || (name === "quiz" && arg));
    document.body.classList.toggle("studying", STUDY.includes(name));
    stopAudio();
    view.onkeydown = null;
    ({ learn: renderHome, lesson: () => renderCards("lesson", +arg), review: () => renderCards("review"), mine: () => renderCards("mine"), today: () => renderCards("today", arg === "more" ? arg : ""),
       quiz: () => (arg ? renderQuiz(arg) : renderQuizHome()), chart: renderChart, search: renderSearch }[name] || renderHome)();
    view.scrollTop = 0;
  }
  window.addEventListener("hashchange", route);
  $("#tabbar").addEventListener("click", e => {
    const b = e.target.closest("button[data-tab]"); if (!b) return;
    location.hash = b.dataset.tab;
  });
  $("#backBtn").addEventListener("click", () => {
    const h = location.hash;
    location.hash = h.startsWith("#quiz") ? "quiz" : "learn";
  });
  const setTitle = t => ($("#title").textContent = t);

  /* ---------- Học: trang chủ ---------- */
  function renderHome() {
    setTitle(TABS.learn);
    const C = course(), seen = C.ids.filter(isSeen).length;
    const known = C.ids.filter(isKnown).length;
    const dues = dueIds(), due = dues.length, dueOther = dues.some(id => !C.set.has(id)); // lịch ôn gồm từ của mọi khóa
    const stageCount = [0, 0, 0, 0, 0, 0]; C.ids.forEach(id => { if (!isSkipped(id)) stageCount[stageOf(id)]++; });
    const wilted = W.filter(w => isWilted(w.id));
    const stars = starIds(), skipped = W.filter(w => isSkipped(w.id)).length;
    const nNew = newToday(), reached = nNew >= settings.goal, plan = todayPlan(false);
    const more = !plan.due.length && !plan.fresh.length, canMore = more && todayPlan(true).fresh.length > 0;
    let html = `<div class="wrap">
      ${COURSES.length > 1 ? `<div class="seg course-seg" id="courseSeg" role="group" aria-label="Chọn khóa học">${COURSES.map(c => `<button data-v="${c.id}" class="${c === C ? "on" : ""}" aria-pressed="${c === C}">${esc(c.name)}</button>`).join("")}</div>` : ""}
      <div class="card today">
        <div class="row"><div class="grow"><b>${reached ? "Đã đạt mục tiêu hôm nay 🎉" : "Mục tiêu hôm nay"}</b>${newTag("goal")}<div class="small muted">${nNew}/${settings.goal} từ mới${due ? ` · ${due} từ cần ôn${dueOther ? " (gồm khóa khác)" : ""}` : ""}</div></div>
          <div class="seg" id="goalSeg" role="group" aria-label="Số từ mới mỗi ngày">${GOALS.map(g => `<button data-v="${g}" class="${settings.goal === g ? "on" : ""}" aria-label="${g} từ mới mỗi ngày">${g}</button>`).join("")}</div></div>
        <div class="bar"><i style="width:${Math.min(100, (nNew / settings.goal) * 100)}%"></i></div>
        <button class="btn block" id="todayBtn" ${more && !canMore ? "disabled" : ""}>${more ? (canMore ? `Học thêm ${todayPlan(true).fresh.length} từ mới` : "Đã học hết từ mới") : `Học hôm nay (${plan.due.length + plan.fresh.length} từ)`}</button>
      </div>
      <div class="lessons mine-row">
        <button class="lesson" id="mineBtn"><div class="t"><span class="ti star">${ICON.star}</span>Từ của tôi${newTag("mine")}</div>
          <div class="r">${stars.length ? `${stars.length} từ · ${stars.filter(isKnown).length} đã thuộc` : "Bấm ⭐ ở thẻ học hoặc Tra cứu để thêm"}</div></button>
        <button class="lesson" id="knownBtn"><div class="t"><span class="ti known">${ICON.check}</span>Đã biết${newTag("known")}</div>
          <div class="r">${skipped ? `${skipped} từ · không nhắc ôn` : "Từ bạn biết sẵn, app sẽ bỏ qua"}</div></button>
      </div>
      <div class="hero">
        <div class="stat"><b>${seen}</b><span>đã học</span></div>
        <div class="stat"><b>${known}</b><span>đã thuộc</span></div>
        <div class="stat"><b>${due}</b><span>cần ôn</span></div>
      </div>
      <div class="card garden"><div class="garden-head"><b>Khu vườn của bạn</b><span class="small muted">mỗi từ là một cây</span></div>
        <div class="garden-row">${STAGES.map((l, k) => `<div class="g-st">${plantSVG(0, 36, k)}<b>${stageCount[k]}</b><span>${l}</span></div>`).join("")}</div>
        ${wilted.length ? `<button class="wilt-row" id="wiltBtn">${plantSVG(wilted[0].id, 26)}<span class="grow"><b>${wilted.length} cây đang héo</b><span class="small muted"> · lâu chưa ôn, ôn lại để cây xanh trở lại</span></span><span class="go">Ôn ›</span></button>` : ""}</div>
      <button class="btn secondary block review-cta" id="reviewBtn" ${due ? "" : "disabled"}>${due ? `Chỉ ôn tập (${Math.min(due, 50)} từ)` : "Chưa có từ cần ôn"}</button>
      ${!isStandalone() && Date.now() - store.get("tp.installHide", 0) > 14 * DAY ? `
      <div class="card install-card" id="installCard">
        <img src="icons/icon-192.png" alt="" width="44" height="44">
        <div class="grow"><b>Cài app lên ${IS_MOBILE ? "điện thoại" : "máy tính"}</b><div class="small muted">Mở nhanh, học cả khi không có mạng.</div></div>
        <button class="btn" id="installCardBtn">Cài đặt</button>
        <button class="icon-btn" id="installCardHide" aria-label="Ẩn gợi ý">${CLOSE_ICON}</button>
      </div>` : ""}
      <div class="section-title">${C.lessons.length} bài · ${C === COURSES[0] ? `mỗi bài ${LESSON_SIZE} từ` : `${C.ids.length} từ`}</div>
      <div class="lessons">`;
    for (let n = 1; n <= C.lessons.length; n++) {
      const ids = lessonIds(n);
      const x = ids.filter(isSkipped).length, s = ids.filter(id => isSeen(id) && !isSkipped(id)).length, k = ids.filter(isKnown).length;
      const sc = [0, 0, 0, 0, 0, 0]; ids.forEach(id => { if (!isSkipped(id)) sc[stageOf(id)]++; });
      html += `<button class="lesson ${k + x === ids.length ? "done" : ""}" data-lesson="${n}">
        <div class="t">Bài ${n}</div>
        <div class="r">${C.lessons[n - 1].name ? esc(C.lessons[n - 1].name) : `Từ ${ids[0]}–${ids[ids.length - 1]} · ${esc(BY_ID.get(ids[0]).w)}…`}</div>
        <div class="stagebar">${sc.map((c, k) => k && c ? `<i class="st${k}" style="flex:${c}" title="${STAGES[k]}: ${c}"></i>` : "").join("")}${sc[0] ? `<i class="st0" style="flex:${sc[0]}"></i>` : ""}</div>
        <div class="r" style="margin:6px 0 0">${s}/${ids.length - x} đã học · ${k} đã thuộc${x ? ` · ${x} đã biết` : ""}</div>
      </button>`;
    }
    html += `</div>
      <div class="section-title">Bắt đầu nhanh</div>
      <div class="card small muted">Chạm vào thẻ để lật xem câu mẫu. Chữ <b style="color:var(--accent)">màu cam</b> trong câu mẫu là âm tiết được nhấn. Lật thẻ rồi tự chấm <b>Quên / Khó / Nhớ / Dễ</b>: app tính ngày nhắc ôn cho từng từ (dưới mỗi nút có ghi bao lâu nữa gặp lại). Từ càng nhớ lâu, cây càng lớn: hạt giống → mầm → cây non → cây nhỏ → cây lớn → cây ra hoa. Cây có giọt nước là từ đến hạn ôn; bỏ quá lâu (lâu hơn cả khoảng cách ôn) thì cây héo, ôn lại là xanh trở lại.<br><br>Bấm <b>⭐ Cần học</b> để gom từ vào Từ của tôi và được học trước. Bấm <b>✓ Đã biết</b> để app bỏ qua từ đó. Nút <b>Học hôm nay</b> gồm từ đến hạn ôn và số từ mới theo mục tiêu bạn chọn.</div>
    </div>`;
    view.innerHTML = html;
    if ($("#courseSeg")) $("#courseSeg").onclick = e => {
      const b = e.target.closest("[data-v]"); if (!b || b.dataset.v === C.id) return;
      settings.course = b.dataset.v; saveSettings(); session = null; quizScope = null; renderHome();
    };
    $("#reviewBtn").onclick = () => (location.hash = "review");
    $("#todayBtn").onclick = () => { useNew("goal"); location.hash = more ? "today/more" : "today"; };
    $("#mineBtn").onclick = () => { useNew("mine"); if (stars.length) location.hash = "mine"; else openMarked("all"); };
    $("#knownBtn").onclick = () => { useNew("known"); openMarked(skipped ? "known" : "all"); };
    $("#goalSeg").onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; useNew("goal"); settings.goal = +b.dataset.v; saveSettings(); const y = view.scrollTop; renderHome(); view.scrollTop = y; };
    if ($("#wiltBtn")) $("#wiltBtn").onclick = () => (location.hash = "review");
    if ($("#installCard")) {
      $("#installCardBtn").onclick = installApp;
      $("#installCardHide").onclick = () => { store.set("tp.installHide", Date.now()); $("#installCard").remove(); toast("Bạn vẫn cài được app trong Cài đặt."); };
    }
    view.querySelectorAll("[data-lesson]").forEach(b => (b.onclick = () => (location.hash = "lesson/" + b.dataset.lesson)));
    if (news.v !== NEWS_V && !sheetOpen) openNews();
  }

  const openMarked = f => { searchState = { q: "", f, limit: 60 }; location.hash = "search"; };

  /* ---------- Thẻ học ---------- */
  let session = null;
  function renderCards(kind, n) {
    const key = kind + (n || "") + "@" + course().id + (kind === "today" ? "|" + dayKey() + "|" + settings.goal : "");
    if (!session || session.key !== key || session.idx >= session.ids.length) { // buổi trước đã xong thì lập buổi mới
      const plan = kind === "today" ? todayPlan(n === "more") : null;
      const ids = plan ? [...plan.due, ...plan.fresh] : kind === "lesson" ? lessonIds(n).filter(id => !isSkipped(id)) : kind === "mine" ? starIds() : dueIds().slice(0, 50);
      const firstNew = kind === "lesson" || kind === "mine" ? ids.findIndex(id => !isSeen(id)) : 0;
      session = { kind, key, ids, idx: firstNew > 0 ? firstNew : 0, requeued: {}, cnt: [0, 0, 0, 0], up: 0 };
    }
    setTitle({ lesson: `Bài ${n}${course() === COURSES[0] ? "" : " · " + course().name}`, mine: "Từ của tôi", today: "Học hôm nay" }[kind] || "Ôn tập");
    drawCard();
  }

  function drawCard() {
    const s = session;
    stopAudio();
    view.onkeydown = null;
    if (!s.ids.length) {
      const [h, t] = { lesson: ["Bạn đã biết hết từ trong bài này", "Muốn học lại từ nào, vào Tra cứu, chọn “Đã biết” và bấm ✓ để bỏ đánh dấu."],
        mine: ["Chưa có từ nào", "Bấm ⭐ Cần học ở thẻ học hoặc trong Tra cứu để thêm từ."],
        today: ["Đã xong phần hôm nay", "Bạn có thể học thêm từ mới ở trang Học."] }[s.kind] || ["Không có từ nào cần ôn", "Hãy học bài mới, app sẽ nhắc ôn đúng lúc."];
      view.innerHTML = `<div class="wrap done-box"><div class="big">🎉</div><h2>${h}</h2><p class="muted">${t}</p><button class="btn" onclick="location.hash='learn'">Về trang Học</button></div>`;
      return;
    }
    if (s.idx >= s.ids.length) {
      const uniq = [...new Set(s.ids)];
      view.innerHTML = `<div class="wrap done-box"><div class="big">✅</div><h2>Hoàn thành!</h2>
        <div class="done-grades">${GRADES.map(([k, l], q) => `<div class="${k}"><b>${s.cnt[q]}</b><span>${l}</span></div>`).join("")}</div>
        ${s.up ? `<p class="muted">${s.up} lần cây lên cấp 🌱</p>` : ""}
        <div class="garden-mini">${uniq.slice(0, 60).map(id => plantSVG(id, 26)).join("")}</div>
        <div class="row" style="justify-content:center;flex-wrap:wrap;margin-top:16px">
          ${s.kind === "lesson" || s.kind === "mine" ? `<button class="btn secondary" id="again">Học lại từ đầu</button>` : ""}
          <button class="btn" onclick="location.hash='learn'">Về trang Học</button>
        </div></div>`;
      if ($("#again")) $("#again").onclick = () => { session = null; route(); };
      return;
    }
    const w = wordOf(s.ids[s.idx]);
    const st = stageOf(w.id);
    view.innerHTML = `<div class="study">
      <div class="fc-top">
        <button class="icon-btn sm" id="prev" ${s.idx === 0 ? "disabled" : ""} aria-label="Thẻ trước"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div class="grow fc-prog"><div class="fc-meta"><span>${s.idx + 1} / ${s.ids.length}</span><span class="stage-lbl">${plantSVG(w.id, 20)}${STAGES[st]}${isWilted(w.id) ? " · đang héo" : ""}</span></div>
          <div class="bar"><i style="width:${(s.idx / s.ids.length) * 100}%"></i></div></div>
        <button class="icon-btn sm" id="next" aria-label="Bỏ qua"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
      </div>
      <div class="flash" id="flash" role="button" aria-label="Lật thẻ">
        <div class="flash-inner">
          <div class="face front">
            <span class="num">#${String(w.id).padStart(3, "0")}</span>
            <span class="fplant">${plantSVG(w.id, 34)}</span>
            <div class="word">${esc(w.w)}</div>
            <div class="wipa ipa">${esc(w.ipa)}</div>
            <div class="pos">${esc(w.pos)}</div>
            <div class="fmean">${esc(w.mean)}</div>
            <div class="play-wrap">${slowBtn(wordAudio(w.id), "side")}<button class="play" data-play="${wordAudio(w.id)}" aria-label="Nghe từ">${ICON.play}</button>${repChipHTML()}</div>
          </div>
          <div class="face back">
            <div class="row"><div class="grow"><div class="word" style="font-size:26px">${esc(w.w)}</div><div class="ipa muted">${esc(w.ipa)}</div></div>
              ${slowBtn(wordAudio(w.id))}<button class="play sm" data-play="${wordAudio(w.id)}" aria-label="Nghe từ">${ICON.play}</button></div>
            <div class="lbl">Nghĩa</div><div class="mean">${esc(w.mean)}</div>${noteHTML(w)}
            <div class="lbl">Câu mẫu</div>
            <div class="row" style="align-items:flex-start"><div class="grow ex">${exHTML(w)}</div>
              <div class="play-col"><button class="play sm" data-play="${sentAudio(w.id)}" aria-label="Nghe câu">${ICON.play}</button>${slowBtn(sentAudio(w.id))}</div></div>
            <div class="exipa ipa">${esc(w.exipa)}</div>
            <div class="tr">${esc(w.tr)}</div>${baseExHTML(w)}
            <div class="back-tools">${repChipHTML()}${ygBtnHTML(w.id)}</div>
          </div>
        </div>
      </div>
      ${marksHTML(w.id)}
      <div class="fc-actions" id="acts">
        <button class="btn block reveal" id="reveal">Xem đáp án</button>
      </div>
    </div>`;
    const flash = $("#flash"), acts = $("#acts");
    const gradeBtns = () => `<div class="grades">${GRADES.map(([k, l], q) =>
      `<button class="btn grade ${k}" data-q="${q}"><span>${l}</span><small>${previewIv(w.id, q)}</small></button>`).join("")}</div>`;
    const showGrades = () => { acts.innerHTML = gradeBtns(); acts.querySelectorAll("[data-q]").forEach(b => (b.onclick = e => { e.stopPropagation(); answer(+b.dataset.q); })); };
    const showReveal = () => { acts.innerHTML = `<button class="btn block reveal" id="reveal">Xem đáp án</button>`; $("#reveal").onclick = flip; };
    function flip() {
      flash.classList.toggle("flipped");
      const on = flash.classList.contains("flipped");
      on ? showGrades() : showReveal();
      if (on && settings.autoplay) play(sentAudio(w.id), flash.querySelector(".back [data-play^='s']"));
    }
    flash.onclick = e => { if (!e.target.closest("button,a")) flip(); };
    $("#reveal").onclick = flip;
    const answer = q => {
      const before = stageOf(w.id), wasWilted = isWilted(w.id);
      const p = grade(w.id, q);
      s.cnt[q]++;
      const after = stageOf(w.id);
      if (after > before && before > 0) { s.up++; toast("", `<span class="lvl">${plantSVG(w.id, 30)}<span><b>${esc(w.w)}</b> lên ${STAGES[after]}${wasWilted ? ", xanh trở lại" : ""}</span></span>`); }
      else if (wasWilted && q >= 2) toast("", `<span class="lvl">${plantSVG(w.id, 30)}<span><b>${esc(w.w)}</b> xanh trở lại</span></span>`);
      // chưa nhớ chắc (hạn ôn dưới 1 ngày): gặp lại cuối buổi, tối đa 2 lần mỗi từ
      if (p.i < 1 && (s.requeued[w.id] || 0) < 2) { s.requeued[w.id] = (s.requeued[w.id] || 0) + 1; s.ids.push(w.id); }
      s.idx++; drawCard();
    };
    const go = d => { s.idx = Math.max(0, s.idx + d); drawCard(); };
    $("#prev").onclick = () => go(-1);
    $("#next").onclick = () => go(1);
    // vuốt trái/phải
    let x0 = null, y0 = null;
    flash.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    flash.addEventListener("touchend", e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) { e.preventDefault(); if (dx < 0) go(1); else if (s.idx > 0) go(-1); }
    });
    view.onkeydown = e => {
      if (e.target.closest && e.target.closest("input,textarea,.marks")) return;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!flash.classList.contains("flipped")) flip(); else if (e.key === " ") flip(); else answer(2); }
      else if (flash.classList.contains("flipped") && "1234".includes(e.key) && e.key.length === 1) answer(+e.key - 1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft" && s.idx > 0) go(-1);
    };
    view.focus({ preventScroll: true });
    if (settings.autoplay) play(wordAudio(w.id), flash.querySelector(".front .play"));
  }

  /* ---------- Luyện tập ---------- */
  const MODES = {
    listen: { name: "Nghe từ, chọn từ đúng", desc: "Luyện nhận diện âm", icon: ICON.ear },
    meaning: { name: "Xem nghĩa, chọn từ tiếng Anh", desc: "Luyện nhớ từ vựng", icon: ICON.book },
    sentence: { name: "Nghe câu, chọn bản dịch", desc: "Luyện nghe câu mẫu", icon: ICON.chat },
  };
  let quizScope = null;
  function scopeIds(sc) {
    if (sc === "star") return starIds();
    const ids = sc === "seen" ? course().ids.filter(isSeen) : sc === "all" ? course().ids : lessonIds(+sc);
    return ids.filter(id => !isSkipped(id));
  }
  function renderQuizHome() {
    setTitle(TABS.quiz);
    const seenN = scopeIds("seen").length, starN = starIds().length;
    if (quizScope === "star" && !starN) quizScope = null;
    if (!quizScope) quizScope = seenN >= 10 ? "seen" : "1";
    let chips = `<button class="chip ${quizScope === "seen" ? "on" : ""}" data-sc="seen" ${seenN < 4 ? "disabled style='opacity:.4'" : ""}>Từ đã học (${seenN})</button>
      <button class="chip ${quizScope === "star" ? "on" : ""}" data-sc="star" ${starN ? "" : "disabled style='opacity:.4'"}>⭐ Từ của tôi (${starN})</button>`;
    for (let n = 1; n <= course().lessons.length; n++) chips += `<button class="chip ${quizScope === String(n) ? "on" : ""}" data-sc="${n}">Bài ${n}</button>`;
    chips += `<button class="chip ${quizScope === "all" ? "on" : ""}" data-sc="all">Tất cả ${course().ids.length} từ</button>`;
    view.innerHTML = `<div class="wrap">
      <div class="section-title">Phạm vi · ${esc(course().name)}</div><div class="chips" id="chips">${chips}</div>
      <div class="section-title">Chọn dạng bài · 10 câu</div>
      ${Object.entries(MODES).map(([k, m]) => `<button class="card mode" data-mode="${k}"><span class="ic">${m.icon}</span><span class="grow"><b>${m.name}</b><span class="small muted">${m.desc}</span></span><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>`).join("")}
      <p class="small muted">Câu trả lời sai sẽ được đưa vào danh sách cần ôn ở tab Học.</p>
    </div>`;
    $("#chips").onclick = e => { const c = e.target.closest("[data-sc]"); if (!c || c.disabled) return; quizScope = c.dataset.sc; renderQuizHome(); };
    const on = $("#chips .on"); on && on.scrollIntoView({ inline: "center", block: "nearest" });
    view.querySelectorAll("[data-mode]").forEach(b => (b.onclick = () => (location.hash = "quiz/" + b.dataset.mode)));
  }

  // hai từ có chung một nghĩa ("sự kiêu mạn, tự cao" và "sự kiêu mạn, ngạo mạn") thì không đặt cùng câu hỏi
  const senses = w => w.mean.replace(/\(.*?\)/g, "").split(/[,;]/).map(x => fold(x.trim())).filter(Boolean);
  const sameSense = (a, b) => { const x = senses(a); return senses(b).some(m => x.includes(m)); };
  let quiz = null;
  function renderQuiz(mode) {
    if (!MODES[mode]) { location.hash = "quiz"; return; }
    setTitle(MODES[mode].name);
    const pool = scopeIds(quizScope || "1");
    if (!pool.length) { toast("Phạm vi này không còn từ nào để luyện"); location.hash = "quiz"; return; }
    const qs = shuffle(pool).slice(0, 10).map(id => {
      const w = wordOf(id);
      const sameLesson = whereIs(id).ids;
      const field = mode === "sentence" ? "tr" : "w";
      const seen = new Set([w[field].toLowerCase()]);
      const means = new Set([fold(w.mean)]);
      const distract = [];
      for (const cand of shuffle(pool.length >= 8 ? pool : sameLesson).concat(shuffle(course().ids))) {
        const c = wordOf(cand); const key = c[field].toLowerCase();
        if (seen.has(key) || means.has(fold(c.mean)) || sameSense(w, c)) continue;
        seen.add(key); means.add(fold(c.mean)); distract.push(cand);
        if (distract.length === 3) break;
      }
      return { id, opts: shuffle([id, ...distract]) };
    });
    quiz = { mode, qs, i: 0, score: 0, wrong: [] };
    drawQuestion();
  }
  function drawQuestion() {
    const q = quiz.qs[quiz.i];
    if (!q) return drawQuizEnd();
    const w = wordOf(q.id);
    let prompt;
    if (quiz.mode === "listen") prompt = `<div class="card q-prompt"><div class="muted small">Nghe và chọn từ đúng</div><button class="play" data-play="${wordAudio(w.id)}" data-once id="qplay" aria-label="Nghe">${ICON.play}</button>${slowBtn(wordAudio(w.id), "q", "data-once")}</div>`;
    else if (quiz.mode === "meaning") prompt = `<div class="card q-prompt"><div class="muted small">Từ tiếng Anh nào có nghĩa là</div><div class="mean" style="margin-top:6px">${esc(w.mean)}</div><div class="small muted" style="margin-top:6px">${esc(w.pos)}</div></div>`;
    else prompt = `<div class="card q-prompt"><div class="muted small">Nghe câu và chọn bản dịch đúng</div><button class="play" data-play="${sentAudio(w.id)}" data-once id="qplay" aria-label="Nghe câu">${ICON.play}</button>${slowBtn(sentAudio(w.id), "q", "data-once")}</div>`;
    const optHTML = q.opts.map(id => {
      const o = wordOf(id);
      const label = quiz.mode === "sentence" ? esc(o.tr) : `${esc(o.w)}${quiz.mode === "listen" ? "" : ""}`;
      return `<button class="opt" data-id="${id}">${label}</button>`;
    }).join("");
    view.innerHTML = `<div class="wrap">
      <div class="q-progress"><div class="fc-top"><span>Câu ${quiz.i + 1} / ${quiz.qs.length}</span><span>Đúng: ${quiz.score}</span></div>
      <div class="bar"><i style="width:${(quiz.i / quiz.qs.length) * 100}%"></i></div></div>
      ${prompt}
      <div class="options" id="opts">${optHTML}</div>
      <div class="q-feedback" id="fb"></div>
    </div>`;
    const qp = $("#qplay"); if (qp) setTimeout(() => play(qp.dataset.play, qp, { once: true }), 150);
    $("#opts").onclick = e => {
      const b = e.target.closest(".opt"); if (!b || quiz.answered) return;
      quiz.answered = true;
      const ok = +b.dataset.id === q.id;
      view.querySelectorAll(".opt").forEach(o => { if (+o.dataset.id === q.id) o.classList.add("correct"); });
      if (ok) quiz.score++; else { b.classList.add("wrong"); quiz.wrong.push(q.id); grade(q.id, 0, true); }
      if (ok && isDue(q.id)) grade(q.id, 2, true);
      $("#fb").innerHTML = `<div class="card">
        <div class="row"><div class="grow"><b style="color:var(--brand);font-size:20px">${esc(w.w)}</b> <span class="ipa muted">${esc(w.ipa)}</span><div>${esc(w.mean)}</div></div>
          <button class="play sm" data-play="${wordAudio(w.id)}" data-once>${ICON.play}</button></div>
        <div class="ex" style="font-size:16px;margin-top:8px">${exHTML(w)}</div><div class="tr small">${esc(w.tr)}</div>
      </div><button class="btn block" id="nextQ" style="margin-top:12px">${quiz.i + 1 < quiz.qs.length ? "Câu tiếp theo" : "Xem kết quả"}</button>`;
      $("#nextQ").onclick = () => { quiz.answered = false; quiz.i++; drawQuestion(); };
      $("#nextQ").scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
  }
  function drawQuizEnd() {
    const { score, qs, wrong, mode } = quiz;
    view.innerHTML = `<div class="wrap done-box"><div class="big">${score >= qs.length * 0.8 ? "🏆" : score >= qs.length * 0.5 ? "👍" : "💪"}</div>
      <h2>${score} / ${qs.length} câu đúng</h2>
      ${wrong.length ? `<p class="muted">Các từ sai đã được thêm vào danh sách cần ôn:</p><div class="list" style="text-align:left">${wrong.map(id => itemHTML(BY_ID.get(id))).join("")}</div>` : `<p class="muted">Xuất sắc, không sai câu nào!</p>`}
      <div class="row" style="justify-content:center;margin-top:18px;flex-wrap:wrap">
        <button class="btn secondary" onclick="location.hash='quiz'">Chọn bài khác</button>
        <button class="btn" id="retry">Làm lượt mới</button>
      </div></div>`;
    $("#retry").onclick = () => renderQuiz(mode);
    bindItems();
  }

  /* ---------- Bảng phiên âm ---------- */
  function renderChart() {
    setTitle(TABS.chart);
    const cols = g => (g.cells.length === 8 ? 4 : view.clientWidth > 520 ? 6 : 4);
    const uk = !!settings.chartUK;
    view.innerHTML = `<div class="wrap ${settings.chartMore ? "chart-more" : ""}" id="chartWrap">
      <p class="small muted" style="margin:0 0 8px">Chạm ô để nghe từ ví dụ · đang xem giọng ${uk ? "Anh–Anh" : "Anh–Mỹ"}</p>
      <div class="chart-top">
        <label class="more-tg"><span>Anh–Anh</span><button class="switch ${uk ? "on" : ""}" id="ukTg" role="switch" aria-checked="${uk}" aria-label="Phiên âm Anh–Anh"></button></label>
        <label class="more-tg"><span>Ghi chú chi tiết</span><button class="switch ${settings.chartMore ? "on" : ""}" id="moreTg" role="switch" aria-checked="${!!settings.chartMore}" aria-label="Ghi chú chi tiết"></button></label></div>
      ${DATA.chart.map(g => `<div class="chart-group"><div class="chart-head">${esc(g.head)}</div>
        <div class="chart-grid" style="grid-template-columns:repeat(${cols(g)},1fr)">
        ${g.cells.map(c => `<button class="cell" data-play="${uk ? c.gb || c.audio : c.audio}"><span class="sym ipa">${esc(uk ? c.sym : c.us || c.sym)}</span><span class="hint">${esc(c.hint)}</span>${c.more ? `<span class="more">${esc(c.more)}</span>` : ""}<span class="exw">${esc(c.ex)}</span></button>`).join("")}
        </div></div>`).join("")}
      ${DATA.notes.map(n => `<div class="chart-note">${esc(n)}</div>`).join("")}
      ${(DATA.notesMore || []).map(n => `<div class="chart-note more">${esc(n)}</div>`).join("")}
    </div>`;
    $("#moreTg").onclick = e => {
      settings.chartMore = !settings.chartMore; saveSettings();
      e.currentTarget.classList.toggle("on", settings.chartMore);
      e.currentTarget.setAttribute("aria-checked", settings.chartMore);
      $("#chartWrap").classList.toggle("chart-more", settings.chartMore);
    };
    $("#ukTg").onclick = () => {
      settings.chartUK = !uk; saveSettings();
      const y = view.scrollTop; renderChart(); view.scrollTop = y;
    };
  }

  /* ---------- Tra cứu ---------- */
  const POS_FILTERS = [
    ["all", "Tất cả", () => true],
    ["star", "⭐ Cần học", (p, w) => isStar(w.id)],
    ["known", "✓ Đã biết", (p, w) => isSkipped(w.id)],
    ...COURSES.slice(1).map(c => ["c:" + c.id, c.name, (p, w) => c.set.has(w.id)]),
    ["v", "Động từ", p => p.startsWith("động từ") || p.startsWith("cụm động từ")],
    ["adj", "Tính từ", p => p.startsWith("tính từ")],
    ["n", "Danh từ", p => /^(cụm )?danh từ/.test(p)],
    ["phr", "Cụm từ giao tiếp", p => p.startsWith("cụm từ giao tiếp")],
    ["other", "Khác", p => !/^(động từ|cụm động từ|tính từ|danh từ|cụm danh từ|cụm từ giao tiếp)/.test(p)],
    ["due", "Cần ôn", (p, w) => isDue(w.id)],
    ["wilt", "Cây héo", (p, w) => isWilted(w.id)],
    ["new", "Chưa học", (p, w) => !isSeen(w.id) && !isSkipped(w.id)],
  ];
  const SEARCH_INDEX = W.map(w => fold([w.w, w.mean, w.ipa, w.ex, w.tr, w.note || ""].join(" ")));
  let searchState = { q: "", f: "all", limit: 60 };
  const itemHTML = w => `<div class="item" data-item="${w.id}"><button class="item-open" data-word="${w.id}">
      <span class="n">${String(w.id).padStart(3, "0")}</span>
      <span class="grow"><span class="w">${esc(w.w)}</span> <span class="i ipa">${esc(w.ipa)}</span><div class="m">${esc(w.mean)}</div></span>
      ${isSkipped(w.id) ? "" : plantSVG(w.id, 26)}
    </button>${markBtn(w.id, "star", false)}${markBtn(w.id, "known", false)}</div>`;
  function bindItems(root = view) {
    root.querySelectorAll("[data-word]").forEach(b => (b.onclick = () => openWord(+b.dataset.word)));
  }
  function renderSearch() {
    setTitle(TABS.search);
    view.innerHTML = `<div class="wrap">
      <div class="search-box"><input class="search-input" id="q" type="search" placeholder="Tìm từ tiếng Anh hoặc tiếng Việt…" autocomplete="off" value="${esc(searchState.q)}"></div>
      <div class="chips" id="pf">${POS_FILTERS.map(([k, l]) => `<button class="chip ${searchState.f === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
      <div class="small muted" id="count" style="margin:4px 4px 8px"></div>
      <div class="list" id="list"></div>
    </div>`;
    const q = $("#q");
    q.oninput = () => { searchState.q = q.value; searchState.limit = 60; drawList(); };
    $("#pf").onclick = e => {
      const c = e.target.closest("[data-f]"); if (!c) return;
      searchState.f = c.dataset.f; searchState.limit = 60;
      view.querySelectorAll("#pf .chip").forEach(x => x.classList.toggle("on", x === c)); drawList();
    };
    drawList();
  }
  function drawList() {
    const fq = fold(searchState.q.trim());
    const pf = POS_FILTERS.find(f => f[0] === searchState.f)[2];
    const res = W.filter((w, i) => pf(w.pos, w) && (!fq || SEARCH_INDEX[i].includes(fq)));
    if (fq) res.sort((a, b) => (fold(b.w).startsWith(fq) || fold(b.mean).startsWith(fq)) - (fold(a.w).startsWith(fq) || fold(a.mean).startsWith(fq)));
    $("#count").textContent = `${res.length} từ`;
    const list = $("#list");
    list.innerHTML = res.slice(0, searchState.limit).map(itemHTML).join("") +
      (res.length > searchState.limit ? `<button class="btn secondary block" id="more">Xem thêm (${res.length - searchState.limit})</button>` : "");
    bindItems(list);
    const more = $("#more"); if (more) more.onclick = () => { searchState.limit += 100; drawList(); };
  }

  /* ---------- Sheet: chi tiết từ, cài đặt ---------- */
  /* Bottom sheet kiểu native: vuốt xuống để đóng, nút Back của Android, phím Esc;
     màn hình rộng (máy tính) thì hiện thành hộp thoại giữa màn hình. */
  const sheetEl = $("#sheet"), backdrop = $("#sheetBackdrop");
  const isWide = () => matchMedia("(min-width: 720px)").matches;
  let sheetOnClose = null, sheetOpen = false, sheetInHistory = false, lastFocus = null, hideTimer = null;
  const CLOSE_ICON = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function openSheet(html, onClose = null) {
    clearTimeout(hideTimer);
    sheetOnClose = onClose;
    sheetEl.innerHTML = `<div class="sheet-handle" data-drag><div class="grabber"></div>
        <button class="icon-btn sheet-close" aria-label="Đóng">${CLOSE_ICON}</button></div>
      <div class="sheet-body">${html}</div>`;
    $(".sheet-close", sheetEl).onclick = () => closeSheet();
    sheetEl.scrollTop = 0;
    if (sheetOpen) return sheetEl; // đang mở: chỉ thay nội dung
    sheetOpen = true;
    lastFocus = document.activeElement;
    sheetEl.classList.toggle("dialog", isWide());
    sheetEl.style.transform = ""; backdrop.style.opacity = "";
    sheetEl.hidden = false; backdrop.hidden = false;
    void sheetEl.offsetHeight; // để hiệu ứng trượt lên chạy
    sheetEl.classList.add("open"); backdrop.classList.add("open");
    history.pushState({ sheet: true }, "", location.href); sheetInHistory = true;
    sheetEl.focus({ preventScroll: true });
    return sheetEl;
  }
  function closeSheet(fromHistory = false) {
    if (!sheetOpen) return;
    sheetOpen = false;
    if (cur && cur.el && sheetEl.contains(cur.el)) stopAudio();
    sheetEl.classList.remove("open", "dragging"); backdrop.classList.remove("open");
    sheetEl.style.transform = ""; backdrop.style.opacity = "";
    hideTimer = setTimeout(() => { sheetEl.hidden = true; backdrop.hidden = true; sheetEl.innerHTML = ""; }, 320);
    if (sheetInHistory) { sheetInHistory = false; if (!fromHistory) history.back(); }
    lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
    const done = sheetOnClose; sheetOnClose = null; if (done) done();
  }
  backdrop.onclick = () => closeSheet();
  window.addEventListener("popstate", () => { if (sheetOpen) closeSheet(true); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && sheetOpen) closeSheet(); });

  // vuốt xuống để đóng (chỉ khi là bottom sheet)
  let drag = null;
  sheetEl.addEventListener("touchstart", e => {
    if (!sheetOpen || sheetEl.classList.contains("dialog") || e.touches.length > 1) return;
    const t = e.touches[0];
    drag = { x0: t.clientX, y0: t.clientY, onHandle: !!e.target.closest("[data-drag]"), active: false, dy: 0, lastY: t.clientY, lastT: performance.now(), v: 0 };
  }, { passive: true });
  sheetEl.addEventListener("touchmove", e => {
    if (!drag) return;
    const t = e.touches[0], dx = t.clientX - drag.x0, dy = t.clientY - drag.y0;
    if (!drag.active) {
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) { drag = null; return; }
      if (dy > 6 && (drag.onHandle || sheetEl.scrollTop <= 0)) { drag.active = true; drag.y0 = t.clientY; sheetEl.classList.add("dragging"); }
      else if (dy < -6 && !drag.onHandle) { drag = null; return; }
      else return;
    }
    e.preventDefault();
    const now = performance.now(), raw = t.clientY - drag.y0;
    drag.v = (t.clientY - drag.lastY) / Math.max(1, now - drag.lastT);
    drag.lastY = t.clientY; drag.lastT = now;
    drag.dy = raw > 0 ? raw : raw / 4; // kéo lên thì có lực cản
    sheetEl.style.transform = `translateY(${drag.dy}px)`;
    backdrop.style.opacity = String(Math.max(0, 1 - drag.dy / sheetEl.offsetHeight));
  }, { passive: false });
  const endDrag = () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.active) return;
    sheetEl.classList.remove("dragging");
    if (d.dy > sheetEl.offsetHeight * 0.28 || (d.v > 0.5 && d.dy > 20)) closeSheet();
    else { sheetEl.style.transform = ""; backdrop.style.opacity = ""; }
  };
  sheetEl.addEventListener("touchend", endDrag);
  sheetEl.addEventListener("touchcancel", endDrag);
  matchMedia("(min-width: 720px)").addEventListener?.("change", () => { if (sheetOpen) sheetEl.classList.toggle("dialog", isWide()); });

  const stageHTML = id => {
    const p = progress[id];
    if (isSkipped(id)) return `<span><b>Đã biết</b> · không nhắc ôn</span>`;
    return `${plantSVG(id, 30)}<span><b>${STAGES[stageOf(id)]}${isWilted(id) ? " (đang héo)" : ""}</b>${p ? ` · ${isDue(id) ? "đến hạn ôn" : "ôn lại sau " + fmtIv((p.d - Date.now()) / DAY)}` : " · chưa học"}</span>`;
  };
  function openWord(id) {
    const w = wordOf(id);
    const sh = openSheet(`<div class="card" style="box-shadow:none;background:var(--card)">
      <div class="row"><div class="grow"><div class="small muted">#${String(id).padStart(3, "0")} · ${esc(whereIs(id).label)} · ${esc(w.pos)}</div>
        <div class="word" style="font-size:30px">${esc(w.w)}</div><div class="ipa" style="font-size:18px">${esc(w.ipa)}</div></div>
        ${slowBtn(wordAudio(id))}<button class="play sm" data-play="${wordAudio(id)}">${ICON.play}</button></div>
      <div class="back" style="margin-top:6px"><div class="lbl">Nghĩa</div><div class="mean">${esc(w.mean)}</div>${noteHTML(w)}
      <div class="lbl">Câu mẫu</div>
      <div class="row" style="align-items:flex-start"><div class="grow ex">${exHTML(w)}</div><div class="play-col"><button class="play sm" data-play="${sentAudio(id)}">${ICON.play}</button>${slowBtn(sentAudio(id))}</div></div>
      <div class="exipa ipa">${esc(w.exipa)}</div><div class="tr">${esc(w.tr)}</div>${baseExHTML(w)}
      <div class="back-tools">${repChipHTML()}${ygBtnHTML(id)}</div></div>
    </div>
    ${marksHTML(id)}
    <div class="sheet-stage" data-stage="${id}">${stageHTML(id)}</div>
    <div class="grades">${GRADES.map(([k, l], q) => `<button class="btn grade ${k}" data-q="${q}"><span>${l}</span><small>${previewIv(id, q)}</small></button>`).join("")}</div>`);
    sh.querySelectorAll("[data-q]").forEach(b => (b.onclick = () => {
      const q = +b.dataset.q; grade(id, q); closeSheet();
      toast("", `<span class="lvl">${plantSVG(id, 26)}<span>Đã chấm <b>${GRADES[q][1]}</b> · ôn lại sau ${fmtIv(progress[id].i)}</span></span>`);
      if (location.hash === "#search") drawList();
    }));
    play(wordAudio(id), $("[data-play]", sh));
  }

  /* ----- YouGlish: video người bản ngữ đọc từ ----- */
  const YG_ACCENTS = [["us", "Mỹ"], ["uk", "Anh"], ["aus", "Úc"], ["all", "Tất cả"]];
  const ygQuery = t => t.replace(/[^A-Za-z' -]/g, " ").replace(/\s+/g, " ").trim();
  const ygURL = (q, acc) => `https://youglish.com/pronounce/${encodeURIComponent(q)}/english${acc && acc !== "all" ? "/" + acc : ""}`;
  function ygBtnHTML(id) {
    return `<button class="btn secondary yg-btn" data-yg="${id}">${ICON.film}<span>Người bản ngữ đọc</span></button>`;
  }
  let ygLoading = null, ygSeq = 0;
  function loadYG() {
    if (window.YG && window.YG.Widget) return Promise.resolve();
    if (ygLoading) return ygLoading;
    ygLoading = new Promise((resolve, reject) => {
      const sc = document.createElement("script");
      sc.src = "https://youglish.com/public/emb/widget.js"; sc.async = true;
      sc.onload = () => (window.YG && window.YG.Widget ? resolve() : reject());
      sc.onerror = () => { sc.remove(); reject(); };
      document.head.appendChild(sc);
    }).catch(e => { ygLoading = null; throw e; });
    return ygLoading;
  }
  function openYouglish(id) {
    const w = BY_ID.get(id), q = ygQuery(w.w);
    if (!navigator.onLine) { toast("Cần kết nối mạng để xem video."); return; }
    stopAudio();
    const acc = settings.ygAccent || "us";
    const sh = openSheet(`<div class="yg-head"><div class="grow"><div class="small muted">Người bản ngữ đọc</div>
        <div class="word" style="font-size:24px">${esc(w.w)}</div></div>
        <div class="seg" id="ygAcc">${YG_ACCENTS.map(([k, l]) => `<button data-v="${k}" class="${acc === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="yg-box" id="ygBox"><div class="yg-msg" id="ygMsg"><div class="spinner"></div><span>Đang tìm video…</span></div></div>
      <div class="yg-ctrl">
        <button class="btn ghost" id="ygPrev" disabled>‹ Trước</button>
        <span class="small muted" id="ygCount"></span>
        <button class="btn ghost" id="ygNext" disabled>Sau ›</button>
      </div>
      <button class="btn secondary block" id="ygReplay" disabled>Phát lại đoạn này</button>
      <p class="small muted" style="text-align:center;margin:12px 0 4px">Video từ YouTube, tìm bằng YouGlish.
        <a id="ygLink" href="${ygURL(q, acc)}" target="_blank" rel="noopener">Mở trên YouGlish ↗</a></p>`);
    const box = $("#ygBox", sh), msg = $("#ygMsg", sh), count = $("#ygCount", sh);
    const btns = ["#ygPrev", "#ygNext", "#ygReplay"].map(s => $(s, sh));
    let widget = null, total = 0;
    const seq = ++ygSeq; // bỏ qua sự kiện của lượt mở cũ
    const alive = () => seq === ygSeq && sheetOpen && sh.contains(box);
    const showMsg = (html, spin) => { msg.hidden = false; msg.innerHTML = (spin ? '<div class="spinner"></div>' : "") + `<span>${html}</span>`; };
    const notFound = () => { showMsg("Không tìm thấy video cho từ này" + ((settings.ygAccent || "us") !== "all" ? ". Thử chọn giọng khác." : ".")); btns.forEach(b => (b.disabled = true)); count.textContent = ""; };
    function fetchFor(a) {
      $("#ygLink", sh).href = ygURL(q, a);
      showMsg("Đang tìm video…", true); count.textContent = "";
      btns.forEach(b => (b.disabled = true));
      widget.fetch(q, "english", a === "all" ? undefined : a);
    }
    loadYG().then(() => {
      if (!alive()) return;
      const holder = document.createElement("div"); holder.id = "ygWidget" + seq; box.appendChild(holder);
      widget = new window.YG.Widget(holder.id, {
        width: Math.round(box.clientWidth), components: 8, autoStart: 1, restrictionMode: 1,
        events: {
          onFetchDone: e => {
            if (!alive()) return;
            total = +(e.totalResult ?? e.total ?? 0);
            if (!total) return notFound();
            msg.hidden = true; btns.forEach(b => (b.disabled = false));
            count.textContent = `1 / ${total.toLocaleString("vi-VN")}`;
          },
          onVideoChange: e => {
            if (!alive()) return;
            const n = +(e.trackNumber ?? e.track ?? 0);
            if (n && total) count.textContent = `${n.toLocaleString("vi-VN")} / ${total.toLocaleString("vi-VN")}`;
          },
          onError: () => { if (alive()) showMsg("YouGlish đang bận hoặc đã hết lượt xem hôm nay. Bạn thử lại sau, hoặc mở trên YouGlish."); },
        },
      });
      $("#ygPrev", sh).onclick = () => widget.previous();
      $("#ygNext", sh).onclick = () => widget.next();
      $("#ygReplay", sh).onclick = () => widget.replay();
      fetchFor(acc);
    }).catch(() => { if (alive()) showMsg("Không tải được YouGlish. Kiểm tra kết nối mạng rồi thử lại."); });
    $("#ygAcc", sh).onclick = e => {
      const b = e.target.closest("[data-v]"); if (!b || b.classList.contains("on")) return;
      settings.ygAccent = b.dataset.v; saveSettings();
      sh.querySelectorAll("#ygAcc button").forEach(x => x.classList.toggle("on", x === b));
      if (widget) fetchFor(b.dataset.v);
    };
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-yg]");
    if (b) { e.stopPropagation(); openYouglish(+b.dataset.yg); }
  }, true);
  const syncOnline = () => document.body.classList.toggle("offline", !navigator.onLine);
  addEventListener("online", syncOnline); addEventListener("offline", syncOnline); syncOnline();

  /* ----- cài đặt + tải offline ----- */
  const allAudio = () => [...new Set(W.flatMap(w => [wordAudio(w.id), `s${pad(w.sa || w.id)}.mp3`]).concat(COURSES.flatMap(c => Object.values(c.ex || {}).map(x => `s${pad(x.sa)}.mp3`))).concat(DATA.chart.flatMap(g => g.cells.map(c => c.audio))))];
  let downloading = false;
  async function cachedCount() {
    if (!("caches" in window)) return 0;
    const c = await caches.open(AUDIO_CACHE);
    return (await c.keys()).length;
  }
  async function downloadAll(onProgress) {
    const ALL_AUDIO = allAudio();
    const c = await caches.open(AUDIO_CACHE);
    const have = new Set((await c.keys()).map(r => decodeURIComponent(new URL(r.url).pathname.split("/").pop())));
    const todo = ALL_AUDIO.filter(f => !have.has(f));
    let done = ALL_AUDIO.length - todo.length, failed = 0;
    onProgress(done, ALL_AUDIO.length);
    let k = 0;
    const worker = async () => {
      while (k < todo.length) {
        const f = todo[k++];
        try { const r = await fetch("audio/" + f); if (!r.ok) throw 0; await c.put("audio/" + f, r); done++; } catch { failed++; }
        onProgress(done, ALL_AUDIO.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    return failed;
  }
  /* ----- cài app: Android, iOS/iPadOS, máy tính ----- */
  const UA = navigator.userAgent;
  const PLATFORM = /android/i.test(UA) ? "android"
    : /iphone|ipod/i.test(UA) ? "ios"
    : /ipad/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ipados"
    : "desktop";
  const BROWSER = /edg(e|a|ios)?\//i.test(UA) ? "edge" : /samsungbrowser/i.test(UA) ? "samsung"
    : /firefox|fxios/i.test(UA) ? "firefox" : /crios/i.test(UA) ? "chrome-ios" : /opr\/|opera/i.test(UA) ? "opera"
    : /chrome|chromium/i.test(UA) ? "chrome" : /safari/i.test(UA) ? "safari" : "other";
  const IS_MOBILE = PLATFORM !== "desktop";
  let deferredInstall = null;
  let installedNow = false;
  const isStandalone = () => installedNow || matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: window-controls-overlay)").matches || navigator.standalone === true;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; refreshInstallUI(); });
  window.addEventListener("appinstalled", () => { deferredInstall = null; installedNow = true; toast("Đã cài app thành công!"); refreshInstallUI(); });
  const installLabel = () => isStandalone() ? "Đã cài trên máy này" : IS_MOBILE ? "Cài app lên màn hình chính" : "Cài app lên máy tính";

  // Chrome có thể phát sự kiện cài đặt chậm vài giây sau khi trang mở: chờ tối đa 2 giây trước khi chuyển sang hướng dẫn
  const waitForInstallEvent = (ms = 2000) => new Promise(resolve => {
    if (deferredInstall) return resolve(true);
    const done = ok => { clearTimeout(t); window.removeEventListener("beforeinstallprompt", on); resolve(ok); };
    const on = () => setTimeout(() => done(true), 0);
    const t = setTimeout(() => done(!!deferredInstall), ms);
    window.addEventListener("beforeinstallprompt", on);
  });
  const CAN_PROMPT = "onbeforeinstallprompt" in window; // chỉ trình duyệt nhân Chromium mới có sự kiện này
  let installBusy = false;

  async function installApp(e) {
    if (isStandalone() || installBusy) return;
    if (!deferredInstall && CAN_PROMPT) {
      installBusy = true;
      const btn = e && e.currentTarget, old = btn && btn.innerHTML;
      if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> Đang chuẩn bị…`; }
      await waitForInstallEvent(2000);
      if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = old; }
      installBusy = false;
    }
    if (deferredInstall) {
      const ev = deferredInstall; deferredInstall = null;
      ev.prompt();
      const { outcome } = await ev.userChoice.catch(() => ({ outcome: "dismissed" }));
      if (outcome !== "accepted") toast("Bạn có thể cài lại bất cứ lúc nào trong Cài đặt.");
      refreshInstallUI();
      return;
    }
    openInstallGuide();
  }

  const GI = { // biểu tượng minh hoạ trong hướng dẫn
    share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    dots: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/></svg>',
    hdots: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    install: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 7v6M9 10l3 3 3-3"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  };
  function guideSteps() {
    const iosShareWhere = PLATFORM === "ios" ? "ở thanh công cụ phía dưới màn hình" : "ở góc trên bên phải";
    if (PLATFORM === "ios" || PLATFORM === "ipados") {
      if (BROWSER === "safari") return { title: PLATFORM === "ios" ? "Cài app trên iPhone" : "Cài app trên iPad", arrow: PLATFORM === "ios", steps: [
        [GI.share, `Bấm nút <b>Chia sẻ</b> ${iosShareWhere}.`],
        [GI.plus, `Kéo danh sách xuống, chọn <b>Thêm vào MH chính</b>.`],
        [GI.ok, `Bấm <b>Thêm</b>. Biểu tượng <b>Phiên Âm</b> sẽ xuất hiện trên màn hình chính.`]] };
      return { title: "Cài app trên " + (PLATFORM === "ios" ? "iPhone" : "iPad"), steps: [
        [GI.share, `Bấm nút <b>Chia sẻ</b> ${BROWSER === "chrome-ios" ? "cạnh thanh địa chỉ" : "của trình duyệt"}.`],
        [GI.plus, `Chọn <b>Thêm vào MH chính</b>.`],
        [GI.link, `Nếu không thấy mục này, hãy mở trang bằng <b>Safari</b> rồi làm lại.`]], copy: true };
    }
    if (PLATFORM === "android") {
      if (BROWSER === "samsung") return { title: "Cài app trên Android", steps: [
        [GI.menu, `Bấm nút <b>menu ≡</b> ở thanh dưới cùng.`],
        [GI.plus, `Chọn <b>Thêm trang vào</b> → <b>Màn hình chờ</b>.`],
        [GI.ok, `Bấm <b>Thêm</b> để hoàn tất.`]] };
      if (BROWSER === "firefox") return { title: "Cài app trên Android", steps: [
        [GI.dots, `Bấm nút <b>menu ⋮</b>.`],
        [GI.install, `Chọn <b>Cài đặt</b> hoặc <b>Thêm vào màn hình chính</b>.`],
        [GI.ok, `Bấm <b>Thêm</b> để hoàn tất.`]] };
      return { title: "Cài app trên Android", steps: [
        [GI.dots, `Bấm nút <b>menu ⋮</b> ở góc trên bên phải của Chrome.`],
        [GI.install, `Chọn <b>Cài đặt ứng dụng</b> (hoặc <b>Thêm vào màn hình chính</b> → <b>Cài đặt</b>).`],
        [GI.ok, `Biểu tượng <b>Phiên Âm</b> sẽ xuất hiện trên màn hình chính.`]] };
    }
    if (BROWSER === "safari") return { title: "Cài app trên máy Mac", steps: [
      [GI.menu, `Trên thanh menu, chọn <b>Tệp</b> (File).`],
      [GI.plus, `Chọn <b>Thêm vào Dock…</b> (cần macOS Sonoma trở lên).`],
      [GI.ok, `Bấm <b>Thêm</b>. App mở được từ Dock và Launchpad.`]] };
    if (BROWSER === "firefox") return { title: "Cài app trên máy tính", steps: [
      [GI.link, `Firefox trên máy tính chưa hỗ trợ cài app web.`],
      [GI.install, `Hãy mở trang này bằng <b>Chrome</b> hoặc <b>Edge</b>, rồi bấm nút cài đặt.`]], copy: true };
    if (BROWSER === "edge") return { title: "Cài app trên máy tính", steps: [
      [GI.install, `Bấm biểu tượng <b>Cài đặt ứng dụng</b> ở cuối thanh địa chỉ.`],
      [GI.hdots, `Hoặc bấm menu <b>…</b> → <b>Ứng dụng</b> → <b>Cài đặt trang web này dưới dạng ứng dụng</b>.`],
      [GI.ok, `App sẽ có biểu tượng riêng trên máy tính.`]] };
    return { title: "Cài app trên máy tính", steps: [
      [GI.install, `Bấm biểu tượng <b>Cài đặt</b> (màn hình có mũi tên) ở cuối thanh địa chỉ.`],
      [GI.dots, `Hoặc bấm menu <b>⋮</b> → <b>Truyền, lưu và chia sẻ</b> → <b>Cài đặt trang dưới dạng ứng dụng</b>.`],
      [GI.ok, `App sẽ có biểu tượng riêng trên máy tính.`]] };
  }
  function openInstallGuide() {
    const g = guideSteps();
    const sh = openSheet(`
      <div class="guide-head"><img src="icons/icon-192.png" alt="" width="56" height="56"><div><h2>${g.title}</h2>
        <div class="small muted">Mở nhanh như app thật, học được cả khi không có mạng.</div></div></div>
      <ol class="guide">${g.steps.map(([ic, t], i) => `<li><span class="gnum">${i + 1}</span><span class="gic">${ic}</span><span class="grow">${t}</span></li>`).join("")}</ol>
      ${g.copy ? `<button class="btn secondary block" id="copyLink">${GI.link} Sao chép đường link</button>` : ""}
      <button class="btn block" id="gotIt" style="margin-top:10px">Đã hiểu</button>
      ${g.arrow ? `<div class="share-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 4v16M6 14l6 6 6-6"/></svg></div>` : ""}`);
    $("#gotIt", sh).onclick = () => closeSheet();
    const c = $("#copyLink", sh);
    if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(location.origin + location.pathname); toast("Đã sao chép đường link"); } catch { toast(location.origin + location.pathname); } };
  }
  function installButtonHTML(id, cls = "btn block") {
    const done = isStandalone();
    return `<button class="${cls}" id="${id}" ${done ? "disabled" : ""}>${done ? GI.ok : IS_MOBILE ? GI.phone : GI.install} ${installLabel()}</button>`;
  }
  function refreshInstallUI() {
    const b = document.getElementById("installBtn");
    if (b) { b.outerHTML = installButtonHTML("installBtn", "btn block"); const nb = document.getElementById("installBtn"); nb.onclick = installApp; }
    const card = document.getElementById("installCard");
    if (card && isStandalone()) card.remove();
  }

  /* ----- bảng "Có gì mới" ----- */
  function openNews() {
    const items = [
      [`<span class="gic">${ICON.book}</span>`, "Khóa Kinh Chánh Tinh Tấn", "Chọn khóa ở đầu trang Học: 11 bài theo thứ tự bài kinh, câu mẫu trích từ kinh."],
      [`<span class="gic">${ICON.chat}</span>`, "Từ nhiều nghĩa", "Thẻ của khóa Kinh ghi rõ nghĩa trong kinh và các nghĩa thường gặp khác."],
      // các mục của lần trước: chỉ hiện cho người chưa xem, hoặc khi mở lại từ Cài đặt
      ...(news.v === NEWS_V - 1 ? [] : [
      [`<span class="gic star">${ICON.star}</span>`, "Cần học", "Bấm ⭐ ở thẻ học hoặc Tra cứu để gom từ vào “Từ của tôi” và được học trước."],
      [`<span class="gic known">${ICON.check}</span>`, "Đã biết", "Bấm ✓ với từ bạn biết sẵn, app sẽ bỏ qua và không nhắc ôn."],
      [`<span class="gic">${ICON.book}</span>`, "Học hôm nay", "Chọn 5, 10 hoặc 20 từ mới mỗi ngày. App tự gom từ mới và từ cần ôn."],
      [`<span class="gic">${ICON.save}</span>`, "Sao lưu", "Vào Cài đặt để lưu tiến độ ra file hoặc chuyển sang máy khác."],
      ]),
    ];
    const sh = openSheet(`<h2 style="margin:0 40px 4px 4px;font-size:20px">Có gì mới</h2>
      <p class="small muted" style="margin:0 4px 14px">App có thêm khóa học mới. Tiến độ cũ vẫn giữ nguyên.</p>
      <ul class="guide">${items.map(([ic, t, d]) => `<li>${ic}<span class="grow"><b>${t}</b><br><span class="small muted">${d}</span></span></li>`).join("")}</ul>
      <button class="btn block" id="newsOk">Bắt đầu dùng</button>`,
      // chỉ ghi "đã xem" khi người học đóng bảng: bản mới có thể tự tải lại trang lúc bảng đang mở
      () => { if (news.v !== NEWS_V) { news = { v: NEWS_V, at: Date.now(), used: news.v === NEWS_V - 1 ? { ...OLD_NEWS } : {} }; store.set("tp.news", news); } });
    $("#newsOk", sh).onclick = () => closeSheet();
  }

  /* ----- sao lưu / khôi phục bằng file ----- */
  const BACKUP_APP = "ttpq-english";
  const isObj = o => !!o && typeof o === "object" && !Array.isArray(o);
  async function exportBackup() {
    const d = new Date(), z = n => String(n).padStart(2, "0");
    const name = `ttpq-english-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.json`;
    const text = JSON.stringify({ app: BACKUP_APP, v: 1, at: d.toISOString(), progress, marks, daily, settings });
    const file = new File([text], name, { type: "application/json" });
    if (IS_MOBILE && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "Sao lưu TTPQ English" }); return; }
      catch (err) { if (err.name === "AbortError") return; } // máy không chia sẻ được: tải file về
    }
    const a = document.createElement("a"), url = URL.createObjectURL(file);
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast("Đã tạo file " + name);
  }
  // chỉ nhận dữ liệu đúng kiểu; trả về null nếu không phải file sao lưu của app
  function parseBackup(text) {
    let o; try { o = JSON.parse(text); } catch { return null; }
    if (!isObj(o) || o.app !== BACKUP_APP || o.v !== 1 || !isObj(o.progress) || !isObj(o.marks)) return null;
    const isId = id => /^[1-9]\d*$/.test(id), num = Number.isFinite;
    const out = { at: new Date(o.at), progress: {}, marks: {}, daily: {}, settings: {} };
    for (const [id, p] of Object.entries(o.progress))
      if (isId(id) && isObj(p) && [p.i, p.e, p.d].every(num)) out.progress[id] = { i: p.i, e: p.e, d: p.d, s: num(p.s) ? p.s : 1, l: num(p.l) ? p.l : 0, v: 2 };
    for (const [id, m] of Object.entries(o.marks)) if (isId(id) && Object.hasOwn(MARKS, m)) out.marks[id] = m;
    if (isObj(o.daily) && typeof o.daily.day === "string" && num(o.daily.n)) out.daily = { day: o.daily.day, n: o.daily.n };
    const st = isObj(o.settings) ? o.settings : {};
    const OK = { theme: ["auto", "light", "dark"], autoplay: [true, false], rate: [0.75, 1], repeat: REPEATS, gap: [0.5, 0.8, 1.5, 2], voice: ["goc", "thay"], goal: GOALS, chartMore: [true, false], chartUK: [true, false], course: COURSES.map(c => c.id) };
    for (const [k, vals] of Object.entries(OK)) if (vals.includes(st[k])) out.settings[k] = st[k];
    return out;
  }
  async function importBackup(file) {
    let b = null;
    try { b = parseBackup(await file.text()); } catch { /* không đọc được file */ }
    if (!b) { toast("File này không phải file sao lưu của app."); return; }
    const vals = Object.values(b.marks), at = isNaN(b.at) ? "" : ` ngày ${b.at.toLocaleDateString("vi-VN")}`;
    if (!confirm(`File sao lưu${at}: ${Object.keys(b.progress).length} từ đã học, ${vals.filter(m => m === "star").length} từ cần học, ${vals.filter(m => m === "known").length} từ đã biết.\n\nDữ liệu đang có trên máy này sẽ bị thay thế. Tiếp tục?`)) return;
    progress = b.progress; marks = b.marks; daily = b.daily;
    Object.assign(settings, b.settings);
    saveProgress(); saveMarks(); saveDaily(); saveSettings();
    session = null; quizScope = null; applyTheme(); closeSheet(); route();
    toast("Đã khôi phục dữ liệu");
  }

  function openSettings() {
    const sh = openSheet(`
      <h2 style="margin:0 4px 6px;font-size:20px">Cài đặt</h2>
      <div class="setting"><div class="grow">Giao diện</div>
        <div class="seg" id="theme">${[["auto", "Tự động"], ["light", "Sáng"], ["dark", "Tối"]].map(([k, l]) => `<button data-v="${k}" class="${settings.theme === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="setting"><div class="grow">Tự phát âm khi mở thẻ</div><button class="switch ${settings.autoplay ? "on" : ""}" id="auto" aria-label="Tự phát âm"></button></div>
      <div class="setting"><div class="grow">Âm thanh từ<div class="small muted">Bản gốc: ${T1.size + T2.size} file đã cắt âm thừa</div></div>
        <div class="seg" id="voiceSeg">${[["goc", "Bản gốc"], ["thay", "Bản đã thay"]].map(([k, l]) => `<button data-v="${k}" class="${(settings.voice === "thay" ? "thay" : "goc") === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="setting"><div class="grow">Tốc độ đọc</div>
        <div class="seg" id="rate">${[[0.75, "Chậm"], [1, "Thường"]].map(([k, l]) => `<button data-v="${k}" class="${settings.rate === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="setting"><div class="grow">Lặp âm thanh</div>
        <div class="seg" id="repSeg">${REPEATS.map(k => `<button data-v="${k}" class="${settings.repeat === k ? "on" : ""}">${repLabel(k)}</button>`).join("")}</div></div>
      <div class="setting"><div class="grow">Khoảng nghỉ</div>
        <div class="seg" id="gapSeg">${[0.5, 0.8, 1.5, 2].map(k => `<button data-v="${k}" class="${settings.gap === k ? "on" : ""}">${String(k).replace(".", ",")}s</button>`).join("")}</div></div>
      <div class="setting" style="display:block"><div class="row"><div class="grow">Âm thanh offline<div class="small muted" id="offInfo">Đang kiểm tra…</div></div></div>
        <div class="bar" style="margin:10px 0" id="offBarWrap" hidden><i id="offBar" style="width:0"></i></div>
        <button class="btn secondary block" id="offBtn" style="margin-top:8px">Tải toàn bộ âm thanh (~42 MB)</button></div>
      <div class="setting" style="display:block"><div>Ứng dụng</div>
        <div class="small muted" style="margin:2px 0 10px">${isStandalone() ? "Bạn đang dùng bản app đã cài." : "Cài để mở nhanh từ " + (IS_MOBILE ? "màn hình chính" : "máy tính") + " và dùng offline."}</div>
        ${installButtonHTML("installBtn", "btn block")}</div>
      <div class="setting" style="display:block"><div>Sao lưu dữ liệu${newTag("backup")}</div>
        <div class="small muted" style="margin:2px 0 10px">Tiến độ và Từ của tôi chỉ nằm trên máy này. Lưu ra file để giữ lại hoặc chuyển sang máy khác.</div>
        <div class="row"><button class="btn secondary grow" id="backupBtn">Lưu ra file</button><button class="btn secondary grow" id="restoreBtn">Khôi phục</button></div>
        <input type="file" id="restoreFile" accept=".json,application/json" hidden></div>
      <div class="setting" style="display:block"><button class="btn ghost block" id="reset" style="color:var(--bad)">Xoá toàn bộ tiến độ học</button></div>
      <button class="btn ghost block" id="newsBtn" style="margin-top:14px">Xem lại “Có gì mới”</button>
      <p class="small muted" style="text-align:center">Phần 7 · Luyện tập phiên âm quốc tế · ${COURSES.map(c => esc(c.name)).join(" · ")}</p>`);
    $("#voiceSeg", sh).onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; settings.voice = b.dataset.v; saveSettings(); sh.querySelectorAll("#voiceSeg button").forEach(x => x.classList.toggle("on", x === b)); toast(b.dataset.v === "thay" ? "Dùng bản đã thay (Kokoro/ElevenLabs)" : "Dùng bản gốc"); };
    $("#theme", sh).onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; settings.theme = b.dataset.v; saveSettings(); applyTheme(); sh.querySelectorAll("#theme button").forEach(x => x.classList.toggle("on", x === b)); };
    $("#rate", sh).onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; settings.rate = +b.dataset.v; saveSettings(); sh.querySelectorAll("#rate button").forEach(x => x.classList.toggle("on", x === b)); };
    $("#repSeg", sh).onclick = e => { const b = e.target.closest("[data-v]"); if (b) setRepeat(+b.dataset.v); };
    $("#gapSeg", sh).onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; settings.gap = +b.dataset.v; saveSettings(); sh.querySelectorAll("#gapSeg button").forEach(x => x.classList.toggle("on", x === b)); };
    $("#auto", sh).onclick = e => { settings.autoplay = !settings.autoplay; saveSettings(); e.currentTarget.classList.toggle("on", settings.autoplay); };
    $("#reset", sh).onclick = () => { if (confirm("Xoá toàn bộ tiến độ học? Thao tác này không hoàn tác được. Danh sách Cần học và Đã biết vẫn được giữ.")) { progress = {}; saveProgress(); daily = {}; saveDaily(); session = null; closeSheet(); route(); toast("Đã xoá tiến độ"); } };
    $("#backupBtn", sh).onclick = () => { useNew("backup"); exportBackup(); };
    $("#newsBtn", sh).onclick = openNews;
    $("#restoreBtn", sh).onclick = () => $("#restoreFile", sh).click();
    $("#restoreFile", sh).onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) importBackup(f); };
    const info = $("#offInfo", sh), btn = $("#offBtn", sh);
    const refresh = async () => {
      const ALL_AUDIO = allAudio();
      const n = await cachedCount();
      info.textContent = n >= ALL_AUDIO.length ? `Đã tải đủ ${ALL_AUDIO.length} file, học được khi không có mạng.` : `Đã lưu ${n}/${ALL_AUDIO.length} file. Âm thanh đã nghe sẽ tự được lưu.`;
      btn.hidden = n >= ALL_AUDIO.length;
    };
    if (!("caches" in window) || !navigator.serviceWorker) { info.textContent = "Trình duyệt này không hỗ trợ chế độ offline."; btn.hidden = true; }
    else refresh();
    btn.onclick = async () => {
      if (downloading) return; downloading = true; btn.disabled = true;
      $("#offBarWrap", sh).hidden = false;
      const failed = await downloadAll((d, t) => { $("#offBar", sh).style.width = (d / t) * 100 + "%"; info.textContent = `Đang tải ${d}/${t}…`; btn.textContent = `Đang tải… ${Math.round((d / t) * 100)}%`; });
      downloading = false; btn.disabled = false; btn.textContent = "Tải toàn bộ âm thanh (~42 MB)";
      toast(failed ? `Còn ${failed} file chưa tải được, hãy thử lại khi mạng ổn định.` : "Đã tải xong, app dùng được offline!");
      refresh();
    };
    $("#installBtn", sh).onclick = installApp;
  }
  $("#settingsBtn").onclick = openSettings;


  /* ---------- khởi động ---------- */
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    // có bản mới: service worker mới tự tải lại trang (xem sw.js, sự kiện activate)
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").then(reg => {
      // mở lại app (từ nền) thì kiểm tra bản mới
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    }).catch(() => {}));
  }
  route();
})();
