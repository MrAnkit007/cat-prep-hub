// CAT Prep Hub — app logic (plain JS, no build step)
// Learn path is home. Mocks, Revise, Tools one tap away; the rest under More.
(function () {
  var D = window.CAT_DATA, S = window.CatStore, T = window.CatTutor, M = window.CatMath;
  var main = document.getElementById('main');
  var currentTab = 'learn', currentModule = null, lessonOrigin = 'learn';
  var lesson = null, mockState = null;
  var pomInterval = null, pomLeft = 25 * 60, pomMode = 'focus';

  function esc(s) { return M.esc(s); }
  function ic(n) { return window.CatIcons ? window.CatIcons.icon(n) : ''; }
  function fmtTime(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function level() { return 1 + Math.floor(S.state.xp / 200); }
  function xpIntoLevel() { return S.state.xp % 200; }
  function refreshMascot() { if (window.CatMascot) { try { window.CatMascot.refresh(); } catch (e) {} } }
  function mascotFlash(s, ms) { if (window.CatMascot) { try { window.CatMascot.flash(s, ms); } catch (e) {} } }
  function fb() { return window.CatFeedback || null; }
  function showToast(text) {
    try {
      var t = document.createElement('div');
      t.className = 'xp-toast'; t.textContent = text;
      document.body.appendChild(t);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 1600);
    } catch (e) {}
  }
  function showXpToast(text) {
    try {
      var t = document.createElement('div');
      t.className = 'xp-toast'; t.textContent = text;
      document.body.appendChild(t);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 950);
    } catch (e) {}
  }
  function refreshChrome() { renderHUD(); renderRail(); }
  function nextModule() { return D.modules.find(function (m) { return !(S.state.modules[m.id] || {}).completed; }) || null; }
  function nextDeadline() {
    var all = D.deadlines.concat(S.state.learnerDeadlines.map(function (d) { return { exam: d.exam, event: d.event, date: d.date, estimate: false }; }));
    return all[0] || null;
  }

  // ---- navigation ----
  var NAV = [
    { id: 'learn', label: 'Learn', icon: 'graduation-cap' },
    { id: 'mocks', label: 'Mocks', icon: 'clipboard-list' },
    { id: 'revise', label: 'Revise', icon: 'refresh-cw' },
    { id: 'tools', label: 'Tools', icon: 'timer' }
  ];
  var MORE = [
    { id: 'course', label: 'Course — all topics', icon: 'book-open' },
    { id: 'start', label: 'About CAT', icon: 'compass' },
    { id: 'tutor', label: 'Ask Kuki', icon: 'message-circle' },
    { id: 'colleges', label: 'Colleges', icon: 'landmark' },
    { id: 'deadlines', label: 'Dates', icon: 'calendar' },
    { id: 'resources', label: 'Resources', icon: 'link' },
    { id: 'settings', label: 'Settings', icon: 'settings' }
  ];
  var ALL_NAV = NAV.concat(MORE);
  function renderNav() {
    var sb = document.getElementById('sidebar');
    sb.innerHTML = NAV.map(function (n) { return '<button class="side-btn' + (currentTab === n.id ? ' active' : '') + '" data-tab="' + n.id + '">' + ic(n.icon) + esc(n.label) + '</button>'; }).join('') +
      '<div class="side-label">More</div>' +
      MORE.map(function (n) { return '<button class="side-btn' + (currentTab === n.id ? ' active' : '') + '" data-tab="' + n.id + '">' + ic(n.icon) + esc(n.label) + '</button>'; }).join('');
    sb.querySelectorAll('.side-btn').forEach(function (b) { b.addEventListener('click', function () { showTab(b.dataset.tab); }); });
    var bn = document.getElementById('bottomnav');
    bn.innerHTML = NAV.map(function (n) { return '<button data-tab="' + n.id + '" class="' + (currentTab === n.id ? 'active' : '') + '">' + ic(n.icon) + esc(n.label) + '</button>'; }).join('') +
      '<button data-tab="__more" class="' + (MORE.some(function (n) { return n.id === currentTab; }) ? 'active' : '') + '">' + ic('more-horizontal') + 'More</button>';
    bn.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.tab === '__more') openMore(); else showTab(b.dataset.tab);
      });
    });
  }
  function openMore() {
    if (T) T.stop(); // opening the More sheet leaves the lesson view
    if (fb() && fb().tab) fb().tab();
    var sh = document.getElementById('moreSheet');
    document.getElementById('moreSheetCard').innerHTML = '<h2>More</h2>' + MORE.map(function (n) { return '<button class="side-btn" data-tab="' + n.id + '">' + ic(n.icon) + esc(n.label) + '</button>'; }).join('') +
      '<button class="btn secondary block" id="moreClose">Close</button>';
    sh.classList.remove('hidden');
    document.getElementById('moreSheetCard').querySelectorAll('.side-btn').forEach(function (b) { b.addEventListener('click', function () { closeMore(); showTab(b.dataset.tab); }); });
    document.getElementById('moreClose').addEventListener('click', closeMore);
    sh.addEventListener('click', function (e) { if (e.target === sh) closeMore(); });
  }
  function closeMore() { document.getElementById('moreSheet').classList.add('hidden'); }

  function renderHUD() {
    var hud = document.getElementById('hud');
    if (!hud) return;
    hud.innerHTML =
      '<span class="chip chip-streak">' + ic('flame') + S.state.streak + '<span class="chip-label"> day streak</span></span>' +
      '<span class="chip chip-xp">' + ic('star') + S.state.xp + '<span class="chip-label"> XP</span></span>' +
      '<span class="chip chip-level">' + ic('trophy') + 'Level ' + level() + '</span>';
  }
  function questsToday() {
    var today = new Date().toISOString().slice(0, 10);
    var done = Object.values(S.state.modules).filter(function (x) { return x.completed; }).length;
    var claimed = S.state.quests[today] || [];
    return [
      { id: 'q1', text: 'Complete 1 lesson', done: done > 0, claimed: claimed.indexOf('q1') !== -1 },
      { id: 'q2', text: 'Finish a 25-min focus', done: S.state.pomodoros.some(function (p) { return p.at.slice(0, 10) === today; }), claimed: claimed.indexOf('q2') !== -1 },
      { id: 'q3', text: 'Watch 1 video', done: Object.keys(S.state.videos).length > 0, claimed: claimed.indexOf('q3') !== -1 }
    ];
  }
  function renderRail() {
    var rail = document.getElementById('rail');
    if (!rail) return;
    var done = Object.values(S.state.modules).filter(function (x) { return x.completed; }).length;
    var nd = nextDeadline();
    var qs = questsToday();
    rail.innerHTML =
      '<div class="rail-card"><h3>' + ic('flame') + ' ' + S.state.streak + '-day streak</h3>' +
      '<p><b>' + S.state.xp + ' XP</b> • Level ' + level() + '</p>' +
      '<div class="xp-bar"><i style="width:' + (xpIntoLevel() / 200 * 100) + '%"></i></div>' +
      '<p class="muted">' + xpIntoLevel() + ' / 200 XP to Level ' + (level() + 1) + '</p>' +
      '<p class="muted">' + done + ' of 36 lessons done</p></div>' +
      '<div class="rail-card"><h3>Today</h3>' + qs.map(function (q) {
        return '<div class="quest-row' + (q.done ? ' done' : '') + '">' + ic(q.done ? 'check-circle' : 'square') + '<span>' + esc(q.text) + '</span>' +
          (q.done && !q.claimed ? '<button class="btn secondary small" data-no-tap onclick="CatApp.claimQuest(\'' + q.id + '\')">Claim +10</button>' : (q.claimed ? '<span class="pill pill-green">Done</span>' : '')) + '</div>';
      }).join('') + '</div>' +
      (nd ? '<div class="rail-card"><h3>Next date</h3><p><b>' + esc(nd.exam) + ' — ' + esc(nd.event) + '</b><br><span class="muted">' + esc(nd.date) + (nd.estimate ? ' • Estimate' : '') + '</span></p><button class="btn secondary" onclick="CatApp.tab(\'deadlines\')">All dates</button></div>' : '');
  }

  function showTab(t) {
    if (T) T.stop(); // leaving a lesson must never leave Kuki "speaking"
    if (t !== currentTab && fb() && fb().tab) fb().tab();
    currentTab = t; currentModule = null; lesson = null; mockState = null; lessonOrigin = 'learn';
    renderNav(); renderHUD(); renderRail();
    if (t === 'learn') renderLearn();
    else if (t === 'course') renderCourse();
    else if (t === 'start') renderStart();
    else if (t === 'tutor') renderTutor();
    else if (t === 'mocks') renderMocks();
    else if (t === 'revise') renderRevise();
    else if (t === 'tools') renderTools();
    else if (t === 'colleges') renderColleges();
    else if (t === 'resources') renderResources();
    else if (t === 'deadlines') renderDeadlines();
    else if (t === 'settings') renderSettings();
    window.scrollTo(0, 0);
    var m = document.getElementById('main'); if (m) m.focus && m.focus({ preventScroll: true });
  }

  // ---- Learn path (home) ----
  function nodeState(m) {
    var p = S.state.modules[m.id] || {};
    if (p.completed) return 'done';
    var cur = nextModule();
    if (cur && cur.id === m.id) return 'current';
    return 'open';
  }
  function renderLearn() {
    if (currentModule) { renderModule(currentModule); return; }
    var done = Object.values(S.state.modules).filter(function (x) { return x.completed; }).length;
    var html = '<div class="path-wrap"><div class="card"><p class="muted">Open any lesson — nothing is locked.</p><button class="btn secondary block" onclick="CatApp.tab(\'course\')">' + ic('book-open') + ' Course — all topics</button></div><div class="path-legend"><span><i class="dot dot-done"></i>Done</span><span><i class="dot dot-current"></i>Up next</span><span><i class="dot dot-open"></i>Open</span><span>' + done + ' / 36 done</span></div>';
    var idx = 0;
    ['QA', 'VARC', 'DILR'].forEach(function (sec) {
      var mods = D.modules.filter(function (m) { return m.section === sec; });
      var secDone = mods.filter(function (m) { return (S.state.modules[m.id] || {}).completed; }).length;
      var sub = sec === 'QA' ? 'Numbers, algebra, geometry' : sec === 'VARC' ? 'Reading and verbal' : 'Data and logic';
      html += '<div class="unit-banner unit-' + sec + '"><h2>' + sec + '</h2><p>' + sub + '</p><div class="unit-meta"><span>' + secDone + ' / ' + mods.length + ' done</span></div></div>';
      html += '<div class="path">';
      mods.forEach(function (m) {
        var st = nodeState(m), p = S.state.modules[m.id] || {};
        var side = (idx % 2 === 0) ? 'offset-l' : 'offset-r';
        var iconName = st === 'done' ? 'check' : st === 'current' ? 'play' : 'book-open';
        html += '<div class="path-node-row ' + side + '"><button class="path-node ' + st + '" onclick="CatApp.openModule(\'' + m.id + '\')" aria-label="' + esc(m.title) + (st === 'done' ? ', done' : st === 'current' ? ', up next' : ', open') + '">' +
          (st === 'current' ? '<span class="start-bubble">START</span>' : '') +
          ((p.mastery || 0) >= 100 ? '<span class="crown-badge">' + ic('crown') + '</span>' : '') +
          ic(iconName) + '<span class="node-label">' + esc(m.title) + '</span>' +
          (st === 'done' ? '<span class="mastery">' + (p.mastery || 0) + '%</span>' : '') +
          '</button></div>';
        if (idx < D.modules.length - 1) html += '<div class="path-connector"></div>';
        idx++;
      });
      html += '</div>';
    });
    html += '</div>';
    main.innerHTML = html;
    refreshMascot();
  }

  // ---- Course: every module open, no locks, same lesson flow ----
  function renderCourse() {
    var done = Object.values(S.state.modules).filter(function (x) { return x.completed; }).length;
    var html = '<div class="card"><h2>Course — all topics</h2><p class="muted">' + done + ' of 36 done · Open any lesson — nothing is locked.</p>' +
      '<p><button class="btn secondary" onclick="CatApp.tab(\'learn\')">Back to Learn path</button></p></div>';
    ['QA', 'VARC', 'DILR'].forEach(function (sec) {
      var mods = D.modules.filter(function (m) { return m.section === sec; });
      var secDone = mods.filter(function (m) { return (S.state.modules[m.id] || {}).completed; }).length;
      var sub = sec === 'QA' ? 'Numbers, algebra, geometry' : sec === 'VARC' ? 'Reading and verbal' : 'Data and logic';
      html += '<div class="unit-banner unit-' + sec + '"><h2>' + sec + '</h2><p>' + sub + '</p><div class="unit-meta"><span>' + secDone + ' / ' + mods.length + ' done</span></div></div>';
      html += '<div class="card">' + mods.map(function (m) {
        var p = S.state.modules[m.id] || {};
        var status = p.completed ? (p.mastery || 0) + '% · Done' : ((p.mastery || 0) > 0 ? (p.mastery || 0) + '% · Started' : 'Not started');
        return '<div class="mock-row"><b>' + esc(m.title) + '</b><span class="muted">' + esc(m.level) + ' · ' + esc(m.time) + '<br>' + status + '</span><button class="btn" onclick="CatApp.openCourseModule(\'' + m.id + '\')">Open</button></div>';
      }).join('') + '</div>';
    });
    main.innerHTML = html;
    refreshMascot();
  }

  function ytId(url) {
    if (!url) return null;
    var m = url.match(/[?&]v=([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function videoCard(m) {
    var vs = m.videos || (m.video ? [m.video] : []);
    return vs.map(function (v, vi) {
      var watched = !!S.state.videos[m.id];
      var id = ytId(v.url);
      // Tap-to-play facade: the iframe loads only when tapped, so 36
      // modules never load 36 players at once. Playlist-only entries
      // (no single video id) keep the plain link card — never guess an id.
      var embed = id ? '<div class="video-embed" id="ve-' + m.id + '-' + vi + '">' +
        '<button type="button" class="video-facade" data-vid="' + id + '" onclick="CatApp.playVideo(this)" aria-label="Play video: ' + esc(v.title) + '">' +
        '<img src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" loading="lazy">' +
        '<span class="video-play">' + ic('play') + '</span></button></div>' : '';
      return '<div class="video-card"><h4>' + ic('play-circle') + ' Best video</h4><b>' + esc(v.title) + '</b><br><span class="muted">' + esc(v.channel) + ' • ' + esc(v.duration || 'Duration not listed') + '</span><br>' +
        (v.start ? '<span class="pill">' + ic('play') + ' Start: ' + esc(v.start) + '</span> ' : '') +
        (v.verified ? '<span class="pill pill-green">' + ic('check-circle') + ' Checked link</span>' : '<span class="pill pill-amber">' + ic('alert-triangle') + ' Playlist + position only</span>') +
        '<br><span class="muted">' + esc(v.why || '') + '</span>' + embed +
        (id ? '<br><a href="' + esc(v.url) + '" target="_blank" rel="noopener">Open on YouTube</a> ' :
          '<br><a class="btn secondary" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + ic('external-link') + 'Watch</a> ') +
        (watched ? '<span class="pill pill-green">' + ic('check-circle') + ' Watched</span>' :
          '<button class="btn secondary" data-no-tap onclick="CatApp.watchVideo(\'' + m.id + '\',\'' + esc(v.url).replace(/'/g, '') + '\')">' + ic('check') + 'Watched (+15 XP)</button>') + '</div>';
    }).join('');
  }

  function renderModule(id) {
    var m = D.modules.find(function (x) { return x.id === id; });
    if (!m) { currentModule = null; renderLearn(); return; }
    var qs = D.questions.filter(function (q) { return q.m === id; });
    lesson = { m: m, qs: qs, idx: 0, correct: 0, hearts: 5, xp: 0, selected: -1, phase: 'answer', done: false };
    main.innerHTML =
      '<div class="lesson-top"><button class="btn secondary icon-only" onclick="CatApp.backToLearn()" aria-label="Close lesson">' + ic('x') + '</button>' +
      '<div class="progress"><i id="lessonProg" style="width:0%"></i></div>' +
      '<span class="hearts" id="lessonHearts"></span></div>' +
      '<div class="lesson-body" id="lessonBody"></div>' +
      '<div class="lesson-footer"><button class="btn" id="lessonBtn" type="button" data-no-tap>Check</button></div>';
    renderLessonBody();
    refreshMascot();
  }
  function heartsHtml(n) {
    var out = '';
    for (var i = 0; i < 5; i++) out += '<span class="' + (i < n ? '' : 'lost') + '">' + ic('heart') + '</span>';
    return out;
  }
  function renderLessonBody() {
    var m = lesson.m, body = document.getElementById('lessonBody');
    if (!body) return;
    var prog = document.getElementById('lessonProg');
    if (prog) prog.style.width = Math.round(lesson.idx / lesson.qs.length * 100) + '%';
    var hearts = document.getElementById('lessonHearts');
    if (hearts) hearts.innerHTML = heartsHtml(lesson.hearts);
    if (lesson.done) { renderLessonComplete(); return; }
    var vis = T.visualFor(m);
    var html = '<div class="card" id="lessonFormula"><h2>' + esc(m.title) + '</h2>' +
      '<p><span class="pill">' + m.section + '</span> <span class="pill">' + esc(m.level) + '</span> <span class="pill">' + esc(m.time) + '</span></p>' +
      '<p>' + esc(m.objective) + '</p>' + M.formula(m) + '<p><button class="btn secondary small" data-no-tap onclick="CatApp.openCheat(\'' + m.id + '\',\'lesson\')">Cheat sheet</button></p>' + videoCard(m) + '</div>';
    html += '<div class="card"><h3><span class="mascot-wrap mascot-inline"><wobnimo-mascot character="mochi" state="idle" style="width:44px;height:44px"></wobnimo-mascot><img class="mascot-fallback hidden" src="assets/kuki.svg" alt="Kuki" width="44" height="44"></span> Kuki explains</h3>' +
      '<p>' + esc(T.explain(m)) + '</p>' +
      '<div class="bar-visual">' + vis.bars.map(function (b) { return '<i style="height:' + Math.max(10, Math.min(100, b)) + '%"></i>'; }).join('') + '</div>' +
      '<p class="muted">' + esc(vis.label) + '</p>' +
      '<p><button class="btn secondary" id="speakBtn" onclick="CatApp.speakModule()">' + ic('volume-2') + 'Listen</button> <button class="btn secondary" onclick="CatApp.stopSpeak()">' + ic('pause') + 'Stop</button> ' +
      '<select id="rateSel" class="rate-sel"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option></select> ' +
      '<span id="speakMsg" class="muted"></span></p></div>';
    html += '<div class="card"><h3>Practice — ' + lesson.qs.length + ' questions</h3><div id="quizBox"></div><div id="quizFeedback"></div></div>';
    body.innerHTML = html;
    refreshMascot();
    renderQuiz();
  }
  function renderQuiz() {
    var box = document.getElementById('quizBox');
    if (!box || !lesson) return;
    var q = lesson.qs[lesson.idx];
    var btn = document.getElementById('lessonBtn');
    if (btn) { btn.textContent = 'Check'; btn.disabled = true; btn.onclick = checkQuiz; }
    box.innerHTML = '<p><b>Q' + (lesson.idx + 1) + '.</b> ' + M.renderMath(q.q) + '</p>' +
      '<div class="answer-grid">' + q.o.map(function (o, i) {
        return '<button class="answer-tile" data-i="' + i + '" onclick="CatApp.pickQuiz(' + i + ')">' + M.renderMath(o) + '</button>';
      }).join('') + '</div>';
    var fbEl = document.getElementById('quizFeedback'); if (fbEl) fbEl.innerHTML = '';
  }
  function checkQuiz() {
    if (!lesson || lesson.selected < 0 || lesson.phase !== 'answer') return;
    var q = lesson.qs[lesson.idx], i = lesson.selected;
    var tiles = document.querySelectorAll('#quizBox .answer-tile');
    tiles.forEach(function (t) { t.disabled = true; });
    var fbEl = document.getElementById('quizFeedback');
    var btn = document.getElementById('lessonBtn');
    if (i === q.a) {
      lesson.correct++; lesson.xp += 10;
      S.addXp(10, 'quiz', lesson.m.id); refreshChrome();
      if (fb()) { fb().correct(); fb().burstSmall(); }
      mascotFlash('celebrating', 2000);
      tiles[i].classList.add('correct');
      if (fbEl) fbEl.innerHTML = '<div class="feedback correct"><h3>Nice job!</h3><p>' + M.renderMath(q.e) + '</p></div>';
      if (boxEl()) boxEl().classList.add('ans-correct');
    } else {
      lesson.hearts--;
      S.saveMistake({ q: q.q, module: lesson.m.id, correct: q.o[q.a], mine: q.o[i] });
      if (fb()) fb().wrong();
      mascotFlash('sad', 2500);
      tiles[i].classList.add('wrong');
      if (tiles[q.a]) tiles[q.a].classList.add('correct');
      if (fbEl) fbEl.innerHTML = '<div class="feedback wrong"><h3>Not quite.</h3><p>Correct answer: <b>' + M.renderMath(q.o[q.a]) + '</b><br>' + M.renderMath(q.e) + '</p><button class="link-btn" onclick="CatApp.showFormula()">See the formula again</button></div>';
      if (boxEl()) boxEl().classList.add('ans-wrong');
      var hearts = document.getElementById('lessonHearts');
      if (hearts) hearts.innerHTML = heartsHtml(lesson.hearts);
    }
    lesson.phase = 'feedback';
    if (btn) { btn.textContent = 'Continue'; btn.disabled = false; btn.onclick = nextQuiz; }
    if (lesson.hearts <= 0) { if (btn) btn.textContent = 'Try again'; }
  }
  function boxEl() { return document.getElementById('quizBox'); }
  function nextQuiz() {
    if (!lesson) return;
    if (fb()) fb().click(); // CONTINUE tap — the result sound already played on CHECK
    if (lesson.hearts <= 0) { renderModule(lesson.m.id); return; }
    lesson.idx++; lesson.selected = -1; lesson.phase = 'answer';
    if (lesson.idx >= lesson.qs.length) { finishLesson(); return; }
    renderQuiz();
  }
  function finishLesson() {
    var pct = Math.round(lesson.correct / lesson.qs.length * 100);
    var mastered = pct >= 80;
    S.saveModule(lesson.m.id, { mastery: Math.max((S.state.modules[lesson.m.id] || {}).mastery || 0, pct), completed: mastered, best: Math.max((S.state.modules[lesson.m.id] || {}).best || 0, lesson.correct) });
    S.saveAttempt('quiz', { module_id: lesson.m.id, score: lesson.correct, total: lesson.qs.length });
    if (mastered) {
      var lvBefore = level();
      lesson.xp += 20;
      S.addXp(20, 'module_complete', lesson.m.id);
      mascotFlash('celebrating', 3000);
      if (fb()) { if (level() > lvBefore) { fb().levelUp(); fb().burstBig(); } else { fb().moduleMastered(); fb().burstSmall(); } }
      showXpToast('+20 XP — lesson done');
    } else mascotFlash('sad', 2500);
    lesson.done = true; lesson.pct = pct; lesson.mastered = mastered;
    renderLessonBody();
    refreshChrome();
  }
  function renderLessonComplete() {
    var body = document.getElementById('lessonBody');
    var btn = document.getElementById('lessonBtn');
    var prog = document.getElementById('lessonProg');
    if (prog) prog.style.width = '100%';
    body.innerHTML = '<div class="complete-hero"><h2>' + (lesson.mastered ? 'Lesson done!' : 'Good try') + '</h2>' +
      '<p>' + esc(lesson.m.title) + ' — ' + lesson.correct + ' of ' + lesson.qs.length + ' right (' + lesson.pct + '%)</p></div>' +
      '<div class="stat-cards"><div class="stat-card"><span class="num">' + lesson.correct + '/' + lesson.qs.length + '</span><span class="lbl">Correct</span></div>' +
      '<div class="stat-card"><span class="num">+' + lesson.xp + '</span><span class="lbl">XP earned</span></div>' +
      '<div class="stat-card"><span class="num">' + lesson.hearts + '</span><span class="lbl">Hearts left</span></div></div>' +
      (lesson.mastered ? '<p class="center"><b>80% or more — lesson complete.</b></p>' : '<p class="center">80% completes a lesson. Read the formula again and retry.</p>') +
      (function () {
        var doneCount = Object.values(S.state.modules).filter(function (x) { return x.completed; }).length;
        if (lessonOrigin === 'course') return '<p class="center">' + doneCount + ' of 36 lessons done • Back to the course list</p>';
        var nxt = nextModule();
        if (!lesson.mastered) return '<p class="center">' + doneCount + ' of 36 lessons done • Retry: ' + esc(lesson.m.title) + '</p>';
        return '<p class="center">' + doneCount + ' of 36 lessons done' + (nxt ? ' • Next up: ' + esc(nxt.title) : ' • All 36 done') + '</p>';
      })();
    if (btn) {
      btn.textContent = 'Continue';
      btn.disabled = false;
      btn.onclick = function () {
        if (fb()) fb().click();
        if (T) T.stop(); // never carry speech into the next lesson
        if (lessonOrigin === 'course') { currentModule = null; renderCourse(); return; }
        var nxt = nextModule(); if (nxt) { currentModule = nxt.id; renderModule(nxt.id); } else { currentModule = null; renderLearn(); }
      };
    }
    var footer = document.querySelector('.lesson-footer');
    if (footer && !document.getElementById('reviewBtn')) {
      var r = document.createElement('button');
      r.className = 'btn secondary block'; r.id = 'reviewBtn'; r.type = 'button'; r.textContent = 'Review lesson';
      r.onclick = function () { renderModule(lesson.m.id); };
      footer.appendChild(r);
    }
  }

  // ---- Mocks ----
  function renderMocks() {
    if (mockState) { renderMockRun(); return; }
    main.innerHTML = '<div class="card"><h2>Mocks</h2><p>Full mock: 68 questions, 120 minutes. Sectional: 40 minutes.</p>' +
      '<p class="muted">Practice papers use new questions in the real pattern. They are not real past papers.</p></div>' +
      '<div class="card"><h3>Full mocks (5)</h3>' + D.mocks.filter(function (x) { return x.type === 'full'; }).map(mockRow).join('') + '</div>' +
      '<div class="card"><h3>Past-paper pattern 2021–2025 (10)</h3>' + D.mocks.filter(function (x) { return x.type === 'pyq'; }).map(mockRow).join('') + '</div>' +
      '<div class="card"><h3>Sectional (9)</h3>' + D.mocks.filter(function (x) { return x.type === 'sectional'; }).map(mockRow).join('') + '</div>';
    function mockRow(m) { return '<div class="mock-row"><b>' + esc(m.name) + '</b><span class="muted">' + m.q + ' questions • ' + m.min + ' min</span><button class="btn" onclick="CatApp.startMock(\'' + m.id + '\')">Start</button></div>'; }
  }
  function startMock(id) {
    if (T) T.stop();
    var def = D.mocks.find(function (x) { return x.id === id; });
    var pool = D.questions.slice().sort(function () { return Math.random() - 0.5; });
    var qs = []; while (qs.length < def.q) qs = qs.concat(pool);
    qs = qs.slice(0, def.q);
    mockState = { def: def, qs: qs, idx: 0, correct: 0, wrong: 0, selected: -1, phase: 'answer', started: Date.now() };
    renderMockRun();
  }
  function renderMockRun() {
    var st = mockState;
    if (!st) { renderMocks(); return; }
    if (st.idx >= st.qs.length) { renderMockDone(); return; }
    var q = st.qs[st.idx];
    main.innerHTML =
      '<div class="lesson-top"><button class="btn secondary icon-only" onclick="CatApp.endMock()" aria-label="Leave mock">' + ic('x') + '</button>' +
      '<div class="progress"><i style="width:' + Math.round(st.idx / st.qs.length * 100) + '%"></i></div>' +
      '<span class="muted"><b>Q' + (st.idx + 1) + ' / ' + st.qs.length + '</b></span></div>' +
      '<div class="lesson-body"><div class="card"><h2>' + esc(st.def.name) + '</h2>' +
      '<p><b>Q' + (st.idx + 1) + '.</b> ' + M.renderMath(q.q) + '</p>' +
      '<div class="answer-grid" id="mockTiles">' + q.o.map(function (o, i) {
        return '<button class="answer-tile" data-i="' + i + '" onclick="CatApp.pickMock(' + i + ')">' + M.renderMath(o) + '</button>';
      }).join('') + '</div><div id="mockFeedback"></div></div></div>' +
      '<div class="lesson-footer"><button class="btn" id="mockBtn" type="button" data-no-tap disabled>Check</button></div>';
    var btn = document.getElementById('mockBtn');
    btn.onclick = checkMock;
  }
  function checkMock() {
    var st = mockState;
    if (!st || st.selected < 0 || st.phase !== 'answer') return;
    var q = st.qs[st.idx], i = st.selected;
    var tiles = document.querySelectorAll('#mockTiles .answer-tile');
    tiles.forEach(function (t) { t.disabled = true; });
    var fbEl = document.getElementById('mockFeedback');
    var btn = document.getElementById('mockBtn');
    if (i === q.a) { st.correct++; tiles[i].classList.add('correct'); if (fb()) fb().correct(); mascotFlash('celebrating', 1500); }
    else {
      st.wrong++;
      S.saveMistake({ q: q.q, module: q.m, correct: q.o[q.a], mine: q.o[i] });
      tiles[i].classList.add('wrong'); if (tiles[q.a]) tiles[q.a].classList.add('correct');
      if (fb()) fb().wrong();
      mascotFlash('sad', 2000);
    }
    if (fbEl) fbEl.innerHTML = '<p class="muted">' + M.renderMath(q.e) + '</p>';
    st.phase = 'feedback';
    if (btn) { btn.textContent = 'Continue'; btn.disabled = false; btn.onclick = function () { if (fb()) fb().click(); st.idx++; st.selected = -1; st.phase = 'answer'; renderMockRun(); }; }
  }
  function renderMockDone() {
    var st = mockState;
    var score = st.correct * 3 - st.wrong;
    main.innerHTML = '<div class="complete-hero"><h2>' + esc(st.def.name) + ' — done</h2><p>Score <b>' + score + ' / ' + (st.qs.length * 3) + '</b></p></div>' +
      '<div class="stat-cards"><div class="stat-card"><span class="num">' + st.correct + '</span><span class="lbl">Correct</span></div>' +
      '<div class="stat-card"><span class="num">' + st.wrong + '</span><span class="lbl">Wrong</span></div>' +
      '<div class="stat-card"><span class="num">' + (st.qs.length - st.correct - st.wrong) + '</span><span class="lbl">Skipped</span></div></div>' +
      '<p class="center">Check your Mistake Book today — note the 3 topics that cost you most.</p>' +
      '<button class="btn block" onclick="CatApp.endMock()">Back to mocks</button>';
    S.saveAttempt('mock', { mock_id: st.def.id, mock_type: st.def.type, score: score, total: st.qs.length * 3, correct: st.correct, wrong: st.wrong, unattempted: st.qs.length - st.correct - st.wrong, time_seconds: Math.round((Date.now() - st.started) / 1000) });
    S.addXp(30, 'mock', st.def.id); refreshChrome();
    mascotFlash('celebrating', 3000);
    if (fb()) { fb().mockFinished(); fb().burstBig(); }
    showXpToast('+30 XP — mock finished');
  }

  // ---- Revise ----
  function renderRevise() {
    var due = D.flashcards.filter(function (c) { var s = S.state.flashcards[c.id]; return !s || !s.due || s.due <= new Date().toISOString().slice(0, 10); });
    main.innerHTML = '<div class="card"><h2>Revise</h2><p>' + due.length + ' cards due today. Again = tomorrow, Hard = 3 days, Good = 7 days, Easy = 30 days.</p><div id="flashBox"></div></div>' +
      '<div class="card"><h2>Cheat sheets</h2><p>One tight card per topic — formulas, tricks, common mistakes.</p>' +
      '<button class="btn block" onclick="CatApp.openMasterCheat()">Master cheat sheet</button>' +
      ['QA', 'VARC', 'DILR'].map(function (sec) {
        return '<h3>' + sec + '</h3>' + D.modules.filter(function (m) { return m.section === sec; }).map(function (m) {
          return '<div class="mock-row"><div><b>' + esc(m.title) + '</b></div><button class="btn secondary small" data-no-tap onclick="CatApp.openCheat(\'' + m.id + '\',\'revise\')">Open</button></div>';
        }).join('');
      }).join('') + '</div>' +
      '<div class="card"><h2>Mistake Book (' + S.state.mistakes.length + ')</h2>' + (S.state.mistakes.length ? S.state.mistakes.slice(0, 20).map(function (m) { return '<p>' + ic('x') + ' ' + M.renderMath(m.q) + '<br><span class="muted">Correct: ' + M.renderMath(m.correct || '') + ' • You said: ' + M.renderMath(m.mine || '') + '</span></p>'; }).join('') : '<p class="muted">No mistakes yet. Wrong answers land here on their own.</p>') + '</div>';
    var box = document.getElementById('flashBox');
    if (box && due.length) {
      var c = due[0];
      box.innerHTML = '<div class="flash" onclick="CatApp.flipFlash()">' + M.renderMath(c.front) + '<small>Tap to see the answer</small></div><div id="flashAns" class="hidden"><p><b>' + M.renderMath(c.back) + '</b></p><button class="btn secondary" data-no-tap onclick="CatApp.rateFlash(\'' + c.id + '\',0)">Again</button> <button class="btn secondary" data-no-tap onclick="CatApp.rateFlash(\'' + c.id + '\',1)">Hard</button> <button class="btn" data-no-tap onclick="CatApp.rateFlash(\'' + c.id + '\',2)">Good</button> <button class="btn secondary" data-no-tap onclick="CatApp.rateFlash(\'' + c.id + '\',3)">Easy</button></div>';
    } else if (box) box.innerHTML = '<p class="muted">Nothing due. Come back tomorrow.</p>';
  }


  // ---- Cheat sheets ----
  var cheatOrigin = 'revise';
  var cheatSavedHtml = null;
  function renderCheatSheet(id) {
    var m = D.modules.find(function (x) { return x.id === id; });
    if (!m) return;
    var ch = D.cheats[id] || { tricks: [], mistakes: [] };
    main.innerHTML = '<p><button class="btn secondary small" onclick="CatApp.backFromCheat()">' + ic('arrow-left') + 'Back</button></p>' +
      '<div class="card"><h2>' + esc(m.title) + ' — cheat sheet</h2><p><span class="pill">' + m.section + '</span></p>' + M.formula(m) + '</div>' +
      '<div class="card"><h2>Tricks that matter</h2>' + ch.tricks.map(function (t) { return '<div class="step-row">' + ic('check-circle') + '<div>' + M.renderMath(t) + '</div></div>'; }).join('') + '</div>' +
      '<div class="card"><h2>Common mistakes</h2>' + ch.mistakes.map(function (t) { return '<div class="step-row warn">' + ic('alert-triangle') + '<div>' + M.renderMath(t) + '</div></div>'; }).join('') + '</div>' +
      '<button class="btn block" onclick="CatApp.openModule(\'' + m.id + '\')">Open lesson</button>';
    window.scrollTo(0, 0);
  }
  function renderMasterCheat() {
    main.innerHTML = '<p><button class="btn secondary small" onclick="CatApp.backFromCheat()">' + ic('arrow-left') + 'Back</button></p>' +
      '<div class="card"><h2>Master cheat sheet</h2><p>Every shortcut in one place. All of them checked.</p></div>' +
      D.masterCheat.map(function (sec) {
        var rows = sec.items.map(function (it) {
          if (it.length > 200) return '<p class="muted">' + esc(it) + '</p>';
          return '<div class="step-row">' + ic('check-circle') + '<div>' + M.renderMath(it) + '</div></div>';
        }).join('');
        return '<div class="card"><h2>' + esc(sec.title) + '</h2>' + rows + '</div>';
      }).join('');
    window.scrollTo(0, 0);
  }

  // ---- Tutor (Ask Kuki) — matches doubts to the app's own content ----
  var TUTOR_CHIPS = ['How do I find compound interest?', 'What is the shortcut for 47 × 53?', 'Explain para jumbles', 'How do I solve seating arrangement?'];
  var TUTOR_STOP = ['how', 'do', 'i', 'find', 'what', 'is', 'the', 'a', 'an', 'for', 'of', 'to', 'in', 'me', 'explain', 'tell', 'about', 'solve', 'calculate', 'work', 'out', 'please', 'can', 'you', 'my', 'with', 'and', 'or', 'on', 'at', 'by', 'give', 'show', 'get', 'know'];
  var TUTOR_SYN = { compound: 'qa-si-ci', ci: 'qa-si-ci', interest: 'qa-si-ci', jumbles: 'va-pj', para: 'va-pj', seating: 'di-seat', arrangement: 'di-seat', blood: 'di-blood', relation: 'di-blood', relations: 'di-blood', probability: 'qa-prob', permutation: 'qa-pc', combination: 'qa-pc', venn: 'di-venn', cubes: 'di-cubes', cube: 'di-cubes', percentage: 'qa-percent', percentages: 'qa-percent', profit: 'qa-pl', loss: 'qa-pl', mixture: 'qa-mix', mixtures: 'qa-mix', ratio: 'qa-ratio', log: 'qa-log', logs: 'qa-log', logarithm: 'qa-log', logarithms: 'qa-log', function: 'qa-func', functions: 'qa-func', inequality: 'qa-ineq', progressions: 'qa-prog', progression: 'qa-prog', triangles: 'qa-tri', triangle: 'qa-tri', circles: 'qa-circ', circle: 'qa-circ', mensuration: 'qa-mens', coordinate: 'qa-coord', geometry: 'qa-tri', vocabulary: 'va-vocab', vocab: 'va-vocab', reasoning: 'va-cr', critical: 'va-cr', tables: 'di-tables', table: 'di-tables', charts: 'di-charts', chart: 'di-charts', puzzles: 'di-puzzles', puzzle: 'di-puzzles', games: 'di-games', game: 'di-games', speed: 'qa-tsd', distance: 'qa-tsd', average: 'qa-mix', alligation: 'qa-mix', number: 'qa-num', numbers: 'qa-num', inference: 'va-rc-inf', tone: 'va-rc-tone', summary: 'va-ps', odd: 'va-ooo' };
  var TUTOR_PHRASES = [['time speed distance', 'qa-tsd'], ['time and work', 'qa-tw'], ['compound interest', 'qa-si-ci'], ['simple interest', 'qa-si-ci'], ['para jumbles', 'va-pj'], ['seating arrangement', 'di-seat'], ['blood relation', 'di-blood'], ['blood relations', 'di-blood'], ['profit and loss', 'qa-pl'], ['profit loss', 'qa-pl'], ['number system', 'qa-num'], ['reading comprehension', 'va-rc-inf'], ['critical reasoning', 'va-cr'], ['time management', 'qa-tw']];
  var tutorAnswerText = '';
  var tutorAskToken = 0; // a newer doubt cancels an older pending answer
  function tutorMatch(q) {
    var raw = q.toLowerCase();
    for (var i = 0; i < TUTOR_PHRASES.length; i++) {
      if (raw.indexOf(TUTOR_PHRASES[i][0]) !== -1) {
        var pm = D.modules.find(function (x) { return x.id === TUTOR_PHRASES[i][1]; });
        if (pm) return { kind: 'module', module: pm, tokens: [] };
      }
    }
    var mult = raw.match(/(\d+)\s*[x×*]\s*(\d+)/);
    if (mult && /shortcut|fast|multiply|trick|quick|easier/.test(raw)) return { kind: 'master', section: 'Fast multiplication' };
    if (/numbers ending in 5/.test(raw)) return { kind: 'master', section: 'Fast multiplication' };
    if (/divisib/.test(raw)) return { kind: 'master', section: 'Divisibility' };
    if ((/square/.test(raw) || /cube/.test(raw)) && /1-30|1 to 30|list|table|memor/.test(raw)) return { kind: 'master', section: /cube/.test(raw) ? 'Cubes 1–30' : 'Squares 1–30' };
    if (/fraction.*percent|percent.*fraction|convert/.test(raw)) return { kind: 'master', section: 'Fraction, decimal, percent' };
    var tokens = raw.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1 && TUTOR_STOP.indexOf(w) === -1; });
    var best = null, bestScore = 0;
    D.modules.forEach(function (m) {
      var score = 0;
      tokens.forEach(function (t) {
        if (TUTOR_SYN[t] === m.id) score += 5;
        if (m.title.toLowerCase().indexOf(t) !== -1) score += 3;
        var ch = D.cheats[m.id] || { tricks: [], mistakes: [] };
        ch.tricks.forEach(function (tr) { if (tr.toLowerCase().indexOf(t) !== -1) score += 2; });
        if (m.objective.toLowerCase().indexOf(t) !== -1) score += 1;
        if (m.formula.toLowerCase().indexOf(t) !== -1) score += 1;
      });
      if (score > bestScore) { bestScore = score; best = m; }
    });
    if (best && bestScore >= 3) return { kind: 'module', module: best, tokens: tokens };
    return null;
  }
  function renderTutorAnswer(res) {
    var box = document.getElementById('tutorAnswer');
    if (!box) return;
    if (!res) {
      tutorAnswerText = '';
      box.innerHTML = '<div class="card"><h3>I don’t have that one yet</h3><p>Try asking about one of these:</p><p>' + TUTOR_CHIPS.map(function (c) { return '<button class="btn secondary small" data-no-tap onclick="CatApp.tutorChip(\'' + c + '\')">' + esc(c) + '</button>'; }).join(' ') + '</p></div>';
      return;
    }
    if (res.kind === 'master') {
      var sec = D.masterCheat.find(function (x) { return x.title === res.section; });
      tutorAnswerText = sec ? sec.title + '. ' + sec.items.join(' ') : '';
      box.innerHTML = '<div class="card"><h3>' + esc(sec.title) + '</h3>' +
        sec.items.map(function (it) {
          if (it.length > 200) return '<p class="muted">' + esc(it) + '</p>';
          return '<div class="step-row">' + ic('check-circle') + '<div>' + M.renderMath(it) + '</div></div>';
        }).join('') +
        '<p><button class="btn secondary" id="tutorSpeakBtn" onclick="CatApp.tutorSpeak()">' + ic('volume-2') + 'Listen</button> <button class="btn secondary" onclick="CatApp.openMasterCheat()">Open master cheat sheet</button></p></div>';
      return;
    }
    var m = res.module, ch = D.cheats[m.id] || { tricks: [], mistakes: [] };
    var qs = D.questions.filter(function (q) { return q.m === m.id; });
    var rel = ch.tricks.filter(function (tr) { return res.tokens.some(function (t) { return tr.toLowerCase().indexOf(t) !== -1; }); });
    var show = (rel.length ? rel : ch.tricks).slice(0, 3);
    tutorAnswerText = m.title + '. ' + m.formula + '. ' + show.join(' ');
    box.innerHTML = '<div class="card"><h3>' + esc(m.title) + '</h3><p><span class="pill">' + m.section + '</span></p>' + M.formula(m) +
      '<h3>Tricks that matter</h3>' + show.map(function (tr) { return '<div class="step-row">' + ic('check-circle') + '<div>' + M.renderMath(tr) + '</div></div>'; }).join('') +
      (qs.length ? '<h3>Try this</h3><p>' + M.renderMath(qs[0].q) + '</p><p class="muted">' + M.renderMath(qs[0].e) + '</p>' : '') +
      '<p><button class="btn secondary" id="tutorSpeakBtn" onclick="CatApp.tutorSpeak()">' + ic('volume-2') + 'Listen</button> <button class="btn secondary" onclick="CatApp.openModule(\'' + m.id + '\')">Open lesson</button></p></div>';
  }
  function renderTutor() {
    main.innerHTML = '<div class="card"><h2>Ask Kuki</h2><p>Type a doubt in plain words. Kuki answers from the lessons in this app — nothing made up.</p>' +
      '<p><input id="tutorInput" type="text" placeholder="e.g. how do I find compound interest" autocomplete="off"></p>' +
      '<p><button class="btn" onclick="CatApp.askTutor()">Ask</button></p>' +
      '<p>' + TUTOR_CHIPS.map(function (c) { return '<button class="btn secondary small" data-no-tap onclick="CatApp.tutorChip(\'' + c + '\')">' + esc(c) + '</button>'; }).join(' ') + '</p></div>' +
      '<div id="tutorAnswer"></div>';
    var inp = document.getElementById('tutorInput');
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') CatApp.askTutor(); });
    window.scrollTo(0, 0);
  }

  // ---- Floating Pomodoro ----
  var pomActive = false;
  function syncFloatPom() {
    var el = document.getElementById('floatPom');
    if (el) {
      if (!pomActive || pomLeft <= 0) { el.classList.add('hidden'); }
      else {
        el.classList.remove('hidden');
        el.innerHTML = ic('timer') + (pomMode === 'break' ? 'Break ' : 'Focus ') + fmtTime(Math.max(0, pomLeft));
      }
    }
    syncFloatKuki(); // pom-on lifts Kuki above the pill; also clears when it stops
  }

  // ---- Floating Kuki ----
  var KUKI_HIDDEN_KEY = 'catprep.v1.kuki_hidden';
  function kukiHidden() { try { return localStorage.getItem(KUKI_HIDDEN_KEY) === '1'; } catch (e) { return false; } }
  function syncFloatKuki() {
    var el = document.getElementById('floatKuki');
    if (!el) return;
    // Inside #appShell, so it is hidden on the login screen by itself.
    // pom-on lifts Kuki above the floating Pomodoro pill when it runs.
    var shellHidden = document.getElementById('appShell').classList.contains('hidden');
    el.classList.toggle('hidden', shellHidden || kukiHidden());
    el.classList.toggle('pom-on', pomActive);
  }

  // ---- Tools ----
  function renderTools() {
    main.innerHTML = '<div class="card"><h2>Focus timer</h2><div class="timer" id="pomTime">' + fmtTime(pomLeft) + '</div><p class="center"><button class="btn" onclick="CatApp.pomStart(25)">25 min focus</button> <button class="btn" onclick="CatApp.pomStart(50)">50 min focus</button> <button class="btn secondary" onclick="CatApp.pomStart(5)">5 min break</button> <button class="btn secondary" onclick="CatApp.pomStop()">Stop</button></p><p class="muted center">A finished focus session gives +15 XP.</p></div>' +
      '<div class="card"><h2>Your progress</h2><p>' + S.state.xp + ' XP • Level ' + level() + ' • ' + S.state.streak + '-day streak • ' + S.state.pomodoros.length + ' focus sessions</p></div>';
  }

  // ---- About CAT ----
  function renderStart() {
    main.innerHTML =
      '<div class="complete-hero"><h2>About CAT</h2><p>The one guide to read first — then start learning.</p></div>' +
      '<div class="stat-cards"><div class="stat-card"><span class="num">68</span><span class="lbl">Questions</span></div>' +
      '<div class="stat-card"><span class="num">120</span><span class="lbl">Minutes</span></div>' +
      '<div class="stat-card"><span class="num">204</span><span class="lbl">Marks</span></div></div>' +
      '<button class="btn block" onclick="CatApp.tab(\'learn\')">Start learning</button>' +
      '<div class="card"><h2>What is CAT?</h2>' +
      '<p><b>CAT = Common Admission Test.</b> A computer test run by the IIMs, for MBA admission. Guwahati is a test city.</p>' +
      '<p>It tests speed, accuracy and calm under time pressure — not school memorisation.</p>' +
      '<p><b>Who can apply?</b> A bachelor’s degree with 50% marks (45% for SC/ST/PwD). Final-year students can apply. No age limit, no attempt limit.</p>' +
      '<p><b>Percentile, simply:</b> 99 percentile means you scored better than 99% of test-takers. Colleges shortlist by percentile, then interview. 90 opens IIT Guwahati; 99+ opens the old IIMs.</p></div>' +
      '<div class="card"><h2>Exam format</h2><table><tr><th>Section</th><th>Questions</th><th>Time</th></tr><tr><td>VARC — Verbal &amp; Reading</td><td>24</td><td>40 min</td></tr><tr><td>DILR — Data &amp; Logic</td><td>22</td><td>40 min</td></tr><tr><td>QA — Quant</td><td>22</td><td>40 min</td></tr><tr><td><b>Total</b></td><td><b>68</b></td><td><b>120 min</b></td></tr></table>' +
      '<p><b>Marks:</b> 204 total (68 × 3). MCQ +3 / −1, type-in answers +3 / 0. You cannot switch sections — when 40 minutes end, that section locks. 2024–2026 used 68 questions; 2021–2023 used 66.</p></div>' +
      '<div class="card"><h2>How to prepare</h2>' +
      '<div class="step-row"><span class="step-num">1</span><div><b>Foundation — Dec 2026 to Mar 2027</b><span class="muted">Finish all 36 lessons in Learn. One video + practice questions per lesson. No mocks yet.</span></div></div>' +
      '<div class="step-row"><span class="step-num">2</span><div><b>Practice — Apr to Jul 2027</b><span class="muted">Sectional mocks, past-paper-pattern papers, Mistake Book every Sunday. Speed + accuracy, not just knowing the topic.</span></div></div>' +
      '<div class="step-row"><span class="step-num">3</span><div><b>Mocks &amp; revision — Aug to Nov 2027</b><span class="muted">1 full mock a week, then 2 a week in November. Analyse every mock the same day.</span></div></div></div>' +
      '<div class="card"><h2>Section strategy</h2>' +
      '<div class="step-row"><span class="pill pill-blue">VARC</span><div><b>Read daily, 30 min.</b><span class="muted"> RC first, then verbal.</span></div></div>' +
      '<div class="step-row"><span class="pill pill-green">DILR</span><div><b>One set a day.</b><span class="muted"> Draw a table, never guess.</span></div></div>' +
      '<div class="step-row"><span class="pill">QA</span><div><b>Formulas on flashcards.</b><span class="muted"> 20 questions a day, timed.</span></div></div></div>' +
      '<div class="card"><h2>Stay motivated</h2>' +
      '<div class="step-row">' + ic('flame') + '<div><b>Small steps every day beat one big day.</b><span class="muted"> One lesson, one video, one focus session — then stop.</span></div></div>' +
      '<div class="step-row">' + ic('check-circle') + '<div><b>Keep the streak alive.</b><span class="muted"> Even 10 minutes counts. A missed day is fine; two in a row is the danger.</span></div></div>' +
      '<div class="step-row">' + ic('refresh-cw') + '<div><b>Wrong answers are the syllabus.</b><span class="muted"> Every mistake lands in your Mistake Book — revise it every Sunday.</span></div></div></div>' +
      '<div class="card"><h2>Time management</h2>' +
      '<p><b>Daily (3–4 hrs):</b></p>' +
      '<div class="step-row"><b>6–7am</b><span class="muted">VARC reading</span></div>' +
      '<div class="step-row"><b>10–11am</b><span class="muted">QA lesson</span></div>' +
      '<div class="step-row"><b>4–5pm</b><span class="muted">DILR set</span></div>' +
      '<div class="step-row"><b>8–9pm</b><span class="muted">Revision + flashcards</span></div>' +
      '<p>Focus 25 min / break 5 min, or 50 / 10 for mocks.</p>' +
      '<p><b>In the exam (40 min / section):</b> VARC — 8 min per RC passage. DILR — pick 3 easy sets first, 12 min each, skip the hard set. QA — easy questions first, 2 min each. A question over 3 min: skip it. Skipped costs 0, a wrong MCQ costs −1.</p></div>' +
      '<div class="card"><h2>12-month plan</h2>' +
      '<div class="step-row"><b>Dec–Mar</b><span class="muted">Foundation — all 36 lessons</span></div>' +
      '<div class="step-row"><b>Apr–May</b><span class="muted">Sectional mocks + past papers</span></div>' +
      '<div class="step-row"><b>Jun–Jul</b><span class="muted">Speed + weak topics</span></div>' +
      '<div class="step-row"><b>Aug–Sep</b><span class="muted">1 full mock a week</span></div>' +
      '<div class="step-row"><b>Oct</b><span class="muted">2 mocks a week</span></div>' +
      '<div class="step-row"><b>Nov</b><span class="muted">Final revision, light study the last 3 days</span></div></div>' +
      '<div class="card"><h2>6-month plan</h2><p class="muted">Starting June 2027 — same exam, tighter schedule.</p>' +
      '<div class="step-row"><b>Jun</b><span class="muted">Finish all 36 lessons, fast</span></div>' +
      '<div class="step-row"><b>Jul</b><span class="muted">Sectional mocks + Mistake Book</span></div>' +
      '<div class="step-row"><b>Aug</b><span class="muted">1 full mock a week</span></div>' +
      '<div class="step-row"><b>Sep</b><span class="muted">2 mocks a week, fix weak topics</span></div>' +
      '<div class="step-row"><b>Oct</b><span class="muted">2 mocks a week, timed sections</span></div>' +
      '<div class="step-row"><b>Nov</b><span class="muted">Final revision, light study the last 3 days</span></div></div>' +
      '<div class="card"><h2>Exam-day checklist</h2>' +
      '<div class="step-row">' + ic('check-circle') + '<div><b>Admit card (printed) + photo ID</b></div></div>' +
      '<div class="step-row">' + ic('check-circle') + '<div><b>Reach 90 min early</b></div></div>' +
      '<div class="step-row">' + ic('check-circle') + '<div><b>No phone or watch in the hall</b></div></div>' +
      '<div class="step-row">' + ic('check-circle') + '<div><b>Water, light breakfast</b></div></div>' +
      '<div class="step-row">' + ic('check-circle') + '<div><b>First 2 minutes: scan the section, mark easy questions</b></div></div></div>' +
      '<div class="card"><h2>Application timeline</h2><p class="muted">CAT 2027 dates are estimates until announced. Official site: iimcat.ac.in.</p>' +
      '<div class="step-row"><b>Late Jul 2027</b><span class="muted">Notification released</span><span class="pill">Estimate</span></div>' +
      '<div class="step-row"><b>Early Aug 2027</b><span class="muted">Registration opens</span><span class="pill">Estimate</span></div>' +
      '<div class="step-row"><b>3rd week Sep 2027</b><span class="muted">Registration closes</span><span class="pill">Estimate</span></div>' +
      '<div class="step-row"><b>Early Nov 2027</b><span class="muted">Admit card</span><span class="pill">Estimate</span></div>' +
      '<div class="step-row"><b>Sun 28 Nov 2027</b><span class="muted">Exam day</span><span class="pill">Estimate</span></div>' +
      '<div class="step-row"><b>2nd week Dec 2027</b><span class="muted">Result</span><span class="pill">Estimate</span></div>' +
      '<div class="step-row"><b>Sun 3 Jan 2027</b><span class="muted">XAT 2027 exam</span></div></div>';
  }

  function renderColleges() {
    main.innerHTML = '<div class="card"><h2>Colleges</h2><p class="muted">Cutoffs are guides, not guarantees. They vary by category.</p><table><tr><th>College</th><th>Place</th><th>Exam / cutoff</th><th>Fee</th><th>Avg package</th></tr>' +
      D.colleges.map(function (c) { return '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.place) + '</td><td>' + esc(c.exam) + ' • ' + esc(c.cutoff) + '</td><td>' + esc(c.fee) + '</td><td>' + esc(c.avg) + '</td></tr>'; }).join('') + '</table></div>';
  }
  function renderResources() {
    main.innerHTML = '<div class="card"><h2>Resources</h2><p class="muted">Flagged items are not free downloads — read the note.</p>' +
      D.resources.map(function (r) { return '<p><span class="pill">' + esc(r.type) + '</span> <b><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.name) + '</a></b><br><span class="muted">' + esc(r.note) + '</span></p>'; }).join('') + '</div>';
  }
  async function renderDeadlines() {
    main.innerHTML = '<div class="card"><h2>Dates</h2><p class="muted">Loading dates…</p></div>';
    var list = await S.fetchOfficialDeadlines();
    if (!list) list = D.deadlines;
    main.innerHTML = '<div class="card"><h2>Dates</h2><p class="muted">Last checked: ' + esc(D.meta.lastChecked) + ' • Official site: <a href="https://iimcat.ac.in" target="_blank" rel="noopener">iimcat.ac.in</a></p><table><tr><th>Exam</th><th>Event</th><th>Date</th><th>Source</th></tr>' +
      list.map(function (d) { return '<tr><td>' + esc(d.exam) + '</td><td>' + esc(d.event) + '</td><td>' + esc(d.date) + (d.estimate ? ' <span class="pill">Estimate</span>' : '') + '</td><td>' + esc(d.source || '') + '</td></tr>'; }).join('') + '</table></div>' +
      '<div class="card"><h2>Your own dates</h2><p class="muted">These are never overwritten.</p>' + (S.state.learnerDeadlines.length ? S.state.learnerDeadlines.map(function (d) { return '<p>' + esc(d.exam) + ' — ' + esc(d.event) + ': ' + esc(d.date) + '</p>'; }).join('') : '<p class="muted">None yet.</p>') +
      '<input id="ldExam" placeholder="Exam, e.g. XAT 2027"><input id="ldEvent" placeholder="Event, e.g. Form closes"><input id="ldDate" placeholder="Date, e.g. 6 Dec 2026"><button class="btn" onclick="CatApp.addLearnerDate()">Add my date</button></div>';
  }
  function renderSettings() {
    main.innerHTML = '<div class="card"><h2>Settings</h2><p>Signed in as: <b id="whoami">—</b></p>' +
      '<h3>Sound</h3><p><button class="btn secondary" id="soundToggleBtn" onclick="CatApp.toggleSound()">Turn sound off</button></p>' +
      '<p><button class="btn secondary" data-no-tap onclick="CatApp.testSound()">Test sound</button> <span id="soundTestMsg" class="muted"></span></p>' +
      '<h3>Kuki</h3><p><button class="btn secondary" id="kukiToggleBtn" onclick="CatApp.toggleFloatKuki()">' + (kukiHidden() ? 'Show Kuki' : 'Hide Kuki') + '</button></p>' +
      '<h3>Backup</h3><p><button class="btn secondary" onclick="CatApp.exportData()">Export my progress</button></p><textarea id="importBox" placeholder="Paste an exported backup here to import"></textarea><button class="btn secondary" onclick="CatApp.importData()">Import backup</button>' +
      '<h3>Advanced setup</h3><p class="muted">Project URL and key, saved in this browser only.</p>' +
      '<label>Project URL <input id="cfgUrl2" placeholder="https://your-project-url"></label><label>Key <input id="cfgKey2" placeholder="Paste your key here"></label><button class="btn" onclick="CatApp.saveCfg()">Save in this browser</button></div>';
    window.CatSupabase.getUser().then(function (u) { var el = document.getElementById('whoami'); if (el) el.textContent = u ? u.email : 'Not signed in'; });
    syncSoundBtn();
  }

  // ---- public API ----
  window.CatApp = {
    tab: showTab,
    openTutor: function () { showTab('tutor'); },
    hideFloatKuki: function () { try { localStorage.setItem(KUKI_HIDDEN_KEY, '1'); } catch (e) {} syncFloatKuki(); showToast('Kuki hidden — show again from Settings.'); },
    toggleFloatKuki: function () {
      try { localStorage.setItem(KUKI_HIDDEN_KEY, kukiHidden() ? '0' : '1'); } catch (e) {}
      syncFloatKuki();
      var b = document.getElementById('kukiToggleBtn'); if (b) b.textContent = kukiHidden() ? 'Show Kuki' : 'Hide Kuki';
    },
    renderHome: function () { renderHUD(); renderRail(); if (currentTab === 'learn' && !currentModule && !mockState) renderLearn(); },
    backToLearn: function () { if (T) T.stop(); currentModule = null; lesson = null; if (lessonOrigin === 'course') renderCourse(); else renderLearn(); },
    openModule: function (id) { lessonOrigin = 'learn'; currentModule = id; renderModule(id); },
    openCheat: function (id, origin) { cheatOrigin = origin || 'revise'; if (T) T.stop(); if (cheatOrigin === 'lesson') cheatSavedHtml = main.innerHTML; renderCheatSheet(id); },
    openMasterCheat: function () { cheatOrigin = 'revise'; if (T) T.stop(); renderMasterCheat(); },
    backFromCheat: function () {
      if (cheatOrigin === 'lesson' && cheatSavedHtml) { main.innerHTML = cheatSavedHtml; cheatSavedHtml = null; refreshMascot(); }
      else { renderRevise(); }
      window.scrollTo(0, 0);
    },
    askTutor: function () {
      var inp = document.getElementById('tutorInput');
      var q = inp ? inp.value.trim() : '';
      if (!q) { var b = document.getElementById('tutorAnswer'); if (b) b.innerHTML = '<div class="card"><p class="muted">Type a doubt first.</p></div>'; return; }
      if (fb() && fb().click) fb().click();
      // Kuki thinks first, so the thinking face is visible before the
      // answer lands. A newer doubt cancels an older pending answer.
      var tk = ++tutorAskToken;
      if (window.CatMascot) { try { window.CatMascot.set('thinking'); } catch (e) {} }
      var box = document.getElementById('tutorAnswer');
      if (box) box.innerHTML = '<div class="card"><p class="muted">Kuki is thinking…</p></div>';
      setTimeout(function () {
        if (tk !== tutorAskToken) return;
        renderTutorAnswer(tutorMatch(q));
        if (window.CatMascot) { try { window.CatMascot.set('idle'); } catch (e) {} }
      }, 500);
    },
    tutorChip: function (c) { var inp = document.getElementById('tutorInput'); if (inp) inp.value = c; CatApp.askTutor(); },
    tutorSpeak: function () {
      if (!tutorAnswerText) return;
      var btn = document.getElementById('tutorSpeakBtn');
      if (btn) { btn.disabled = true; btn.innerHTML = ic('volume-2') + 'Speaking…'; }
      T.speak(tutorAnswerText, function (ok, msg) {
        var b2 = document.getElementById('tutorSpeakBtn');
        if (b2) { b2.disabled = false; b2.innerHTML = ic('volume-2') + 'Listen'; }
        if (!ok && msg) showToast(msg);
      });
    },
    openCourseModule: function (id) { lessonOrigin = 'course'; currentModule = id; renderModule(id); },
    playVideo: function (btn) {
      var id = btn.getAttribute('data-vid');
      if (!id) return;
      var wrap = btn.parentNode;
      var fr = document.createElement('iframe');
      fr.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      fr.title = 'Best video';
      fr.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      fr.allowFullscreen = true;
      fr.setAttribute('frameborder', '0');
      wrap.innerHTML = '';
      wrap.appendChild(fr);
    },
    pickQuiz: function (i) {
      if (!lesson || lesson.phase !== 'answer') return;
      lesson.selected = i;
      document.querySelectorAll('#quizBox .answer-tile').forEach(function (t) { t.classList.toggle('selected', parseInt(t.dataset.i, 10) === i); });
      var btn = document.getElementById('lessonBtn'); if (btn) btn.disabled = false;
    },
    pickMock: function (i) {
      if (!mockState || mockState.phase !== 'answer') return;
      mockState.selected = i;
      document.querySelectorAll('#mockTiles .answer-tile').forEach(function (t) { t.classList.toggle('selected', parseInt(t.dataset.i, 10) === i); });
      var btn = document.getElementById('mockBtn'); if (btn) btn.disabled = false;
    },
    watchVideo: function (moduleId, url) {
      S.saveVideoWatch(moduleId, url); S.addXp(15, 'video_watched', moduleId); refreshChrome();
      mascotFlash('celebrating', 2000); if (fb()) fb().videoWatched(); showXpToast('+15 XP');
      if (currentModule) renderLessonBody();
    },
    claimQuest: function (id) {
      var today = new Date().toISOString().slice(0, 10);
      var claimed = S.state.quests[today] || [];
      if (claimed.indexOf(id) !== -1) return;
      claimed.push(id); S.state.quests[today] = claimed; S.saveLocal();
      S.addXp(10, 'quest', id); refreshChrome();
      mascotFlash('celebrating', 2500); if (fb()) { fb().questComplete(); fb().burstSmall(); }
      showXpToast('+10 XP');
      renderRail();
      if (currentTab === 'learn' && !currentModule) renderLearn();
    },
    speakModule: function () {
      var m = D.modules.find(function (x) { return x.id === currentModule; }); if (!m) return;
      var r = document.getElementById('rateSel'); if (r) T.setRate(parseFloat(r.value));
      // The button itself shows the state: disabled, "Speaking…", while
      // Kuki speaks. The message next to it is only for errors.
      var btn = document.getElementById('speakBtn');
      if (btn) { btn.disabled = true; btn.innerHTML = ic('volume-2') + 'Speaking…'; }
      var el = document.getElementById('speakMsg');
      if (el) el.textContent = 'Speaking…';
      T.speak(T.explain(m), function (ok, msg) {
        var b = document.getElementById('speakBtn');
        if (b) { b.disabled = false; b.innerHTML = ic('volume-2') + 'Listen'; }
        var e2 = document.getElementById('speakMsg');
        if (!e2) return;
        // Show the real reason, not a generic error — the tutor's message
        // already says what to do in plain words.
        e2.textContent = ok ? '' : (msg || 'Voice is not available right now. The text above still works.');
      });
    },
    stopSpeak: function () {
      T.stop();
      var b = document.getElementById('speakBtn');
      if (b) { b.disabled = false; b.innerHTML = ic('volume-2') + 'Listen'; }
      var el = document.getElementById('speakMsg'); if (el) el.textContent = '';
    },
    showFormula: function () {
      var el = document.getElementById('lessonFormula');
      if (!el) return;
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    },
    flipFlash: function () { var el = document.getElementById('flashAns'); if (el) el.classList.remove('hidden'); },
    rateFlash: function (id, ease) {
      var days = [1, 3, 7, 30][ease] || 1;
      var due = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
      S.state.flashcards[id] = { ease: ease, due: due, reviews: ((S.state.flashcards[id] || {}).reviews || 0) + 1 };
      S.saveLocal(); S.addXp(5, 'flashcard', id); refreshChrome(); if (fb()) fb().xp(); showXpToast('+5 XP'); renderRevise();
    },
    startMock: function (id) { startMock(id); },
    endMock: function () { mockState = null; renderMocks(); },
    pomStart: function (mins) {
      pomLeft = mins * 60; pomMode = mins === 5 ? 'break' : 'focus'; pomActive = true; syncFloatPom();
      clearInterval(pomInterval);
      pomInterval = setInterval(function () {
        pomLeft--; var el = document.getElementById('pomTime'); if (el) el.textContent = fmtTime(Math.max(0, pomLeft));
        syncFloatPom();
        if (pomLeft <= 0) {
          clearInterval(pomInterval); pomActive = false; syncFloatPom(); S.savePomodoro(mins, pomMode);
          if (pomMode === 'focus') { S.addXp(15, 'pomodoro', ''); refreshChrome(); if (fb()) { fb().pomodoroDone(); fb().burstSmall(); } showXpToast('+15 XP'); }
          else { if (fb()) fb().pomodoroDone(); showToast('Break done — ready when you are.'); }
          mascotFlash('celebrating', 3000); renderTools();
        }
      }, 1000);
      var el = document.getElementById('pomTime'); if (el) el.textContent = fmtTime(pomLeft);
    },
    pomStop: function () { clearInterval(pomInterval); pomActive = false; syncFloatPom(); if (document.getElementById('pomTime')) renderTools(); },
    addLearnerDate: function () {
      var e = document.getElementById('ldExam').value, ev = document.getElementById('ldEvent').value, d = document.getElementById('ldDate').value;
      if (!e || !ev || !d) { showToast('Fill in exam, event and date.'); return; }
      S.state.learnerDeadlines.push({ exam: e, event: ev, date: d }); S.saveLocal(); renderDeadlines();
    },
    toggleSound: function () { if (fb()) { var m = fb().toggleMute(); if (!m) fb().click(); } syncSoundBtn(); },
    testSound: function () {
      var msg = document.getElementById('soundTestMsg');
      if (!fb() || fb().isMuted()) { if (msg) msg.textContent = 'Sound is off — turn it on first'; return; }
      fb().click();
      setTimeout(function () { if (fb()) fb().correct(); }, 200);
      if (msg) { msg.textContent = 'Playing…'; setTimeout(function () { var m2 = document.getElementById('soundTestMsg'); if (m2 && m2.textContent === 'Playing…') m2.textContent = ''; }, 1200); }
    },
    saveCfg: function () {
      var u = (document.getElementById('cfgUrl2') || {}).value || (document.getElementById('cfgUrl') || {}).value;
      var k = (document.getElementById('cfgKey2') || {}).value || (document.getElementById('cfgKey') || {}).value;
      if (!u || !k) { showToast('Paste both the URL and the key.'); return; }
      window.CatSupabase.saveConfig(u.trim(), k.trim()); showToast('Saved in this browser.'); setTimeout(function () { location.reload(); }, 600);
    },
    exportData: function () { var blob = new Blob([S.exportJSON()], { type: 'application/json' }); var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cat-prep-backup.json'; a.click(); },
    importData: function () { var t = document.getElementById('importBox').value; var ok = S.importJSON(t); showToast(ok ? 'Backup imported.' : 'That backup did not work.'); if (ok) { renderHUD(); renderRail(); renderSettings(); } }
  };

  // ---- theme ----
  var savedTheme = localStorage.getItem('catprep.v1.theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  var themeBtn = document.getElementById('themeBtn');
  function syncThemeBtn() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    themeBtn.innerHTML = ic(dark ? 'sun' : 'moon');
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light' : 'Switch to dark');
  }
  themeBtn.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next); localStorage.setItem('catprep.v1.theme', next); syncThemeBtn();
  });
  syncThemeBtn();

  function syncSoundBtn() {
    var muted = fb() ? fb().isMuted() : false;
    var btn = document.getElementById('soundBtn');
    if (btn) btn.innerHTML = ic(muted ? 'volume-x' : 'volume-2');
    var t = document.getElementById('soundToggleBtn');
    if (t) t.textContent = muted ? 'Turn sound on' : 'Turn sound off';
  }
  var soundBtn = document.getElementById('soundBtn');
  if (soundBtn) soundBtn.addEventListener('click', function () { if (fb()) { var m = fb().toggleMute(); if (!m) fb().click(); } syncSoundBtn(); });
  syncSoundBtn();
  var kukiHideBtn = document.getElementById('floatKukiHide');
  if (kukiHideBtn) kukiHideBtn.addEventListener('click', function () { CatApp.hideFloatKuki(); });
  // One quiet tap sound for every tap. Elements that play their own sound
  // (tabs, CHECK / CONTINUE, quest claim, video watched, flashcard rating,
  // sound toggle, sign-in) carry data-no-tap and are skipped, so no tap
  // ever plays two sounds at once.
  document.addEventListener('click', function (e) {
    if (!fb()) return;
    var t = e.target && e.target.closest ? e.target.closest('button, a, .flash') : null;
    if (!t) return;
    if (t.closest('[data-no-tap]')) return;
    if (t.hasAttribute && t.hasAttribute('data-tab')) return; // nav: tab() already plays
    if (t.classList && (t.classList.contains('auth-mode-btn') || t.classList.contains('auth-alt'))) return; // tab() already plays
    var oc = t.getAttribute && t.getAttribute('onclick');
    if (oc && oc.indexOf('CatApp.tab(') !== -1) return; // tab() already plays
    fb().click();
  });

  // Hide the advanced setup box when already configured.
  try {
    if (window.CatSupabase && window.CatSupabase.isConfigured()) {
      var setupEl = document.getElementById('supabaseSetup');
      if (setupEl) setupEl.style.display = 'none';
    }
  } catch (e) {}

  // ---- auth gating ----
  var authMode = 'login';
  var AUTH_COPY = {
    login: { title: 'Welcome back', hint: 'Log in with the email and password you signed up with.', submit: 'Log in', busy: 'Logging in…', alt: 'Forgot your password? Use a magic link instead', altMode: 'magic' },
    signup: { title: 'Create your account', hint: 'We will email you a confirmation link. Click it, then come back and log in with this password.', submit: 'Create account', busy: 'Creating your account…', alt: 'Already have an account? Log in', altMode: 'login' },
    magic: { title: 'Sign in with a link', hint: 'No password needed. Tap the link in your email and you are in. It expires in 1 hour — check Spam.', submit: 'Email me a sign-in link', busy: 'Sending your link…', alt: 'Rather use a password? Log in', altMode: 'login' }
  };
  function setAuthMode(mode) {
    authMode = mode;
    var copy = AUTH_COPY[mode];
    document.querySelectorAll('.auth-mode-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.authMode === mode); });
    document.getElementById('authTitle').textContent = copy.title;
    document.getElementById('authHint').textContent = copy.hint;
    document.getElementById('authPassWrap').classList.toggle('hidden', mode === 'magic');
    document.getElementById('authPass2Wrap').classList.toggle('hidden', mode !== 'signup');
    var submit = document.getElementById('authSubmit');
    submit.textContent = copy.submit;
    var alt = document.getElementById('authAlt');
    alt.textContent = copy.alt;
    alt.dataset.mode = copy.altMode;
    setAuthStatus('', 'info');
    if (fb() && fb().tab) fb().tab();
  }
  document.querySelectorAll('.auth-mode-btn').forEach(function (b) { b.addEventListener('click', function () { setAuthMode(b.dataset.authMode); }); });
  document.getElementById('authAlt').addEventListener('click', function (e) { setAuthMode(e.currentTarget.dataset.mode || 'login'); });
  document.getElementById('saveCfgBtn').addEventListener('click', function () { window.CatApp.saveCfg(); });
  function showApp(user) {
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');
    document.getElementById('logoutBtn').classList.remove('hidden');
    document.getElementById('logoutBtn').onclick = async function () { await window.CatSupabase.signOut(); location.reload(); };
    renderNav(); renderHUD(); renderRail();
    S.pullFromSupabase().then(function () { renderHUD(); renderRail(); if (currentTab === 'learn' && !currentModule) renderLearn(); });
    renderLearn();
    syncFloatKuki(); // floating Kuki appears once signed in, never on the login screen
  }
  function setAuthStatus(msg, tone) {
    var el = document.getElementById('authMsg');
    el.textContent = msg || '';
    el.className = 'auth-status ' + (tone || 'info');
    if (!msg) el.classList.add('hidden');
  }
  function showAuth(msg, tone) {
    document.getElementById('authScreen').classList.remove('hidden');
    document.getElementById('appShell').classList.add('hidden');
    if (msg) setAuthStatus(msg, tone || 'info');
  }
  async function authAction(kind) {
    var email = document.getElementById('authEmail').value.trim();
    var pass = document.getElementById('authPass').value;
    var pass2 = document.getElementById('authPass2').value;
    if (!email) { setAuthStatus('Enter your email first.', 'error'); if (fb()) fb().authError(); return; }
    if (kind !== 'magic' && (!pass || pass.length < 6)) { setAuthStatus('Enter a password of at least 6 characters.', 'error'); if (fb()) fb().authError(); return; }
    if (kind === 'signup' && pass !== pass2) { setAuthStatus('The two passwords do not match — type the same password in both boxes.', 'error'); if (fb()) fb().authError(); return; }
    var submit = document.getElementById('authSubmit');
    submit.disabled = true;
    submit.textContent = AUTH_COPY[kind].busy;
    setAuthStatus(AUTH_COPY[kind].busy, 'info');
    try {
      var r;
      if (kind === 'signup') r = await window.CatSupabase.signUp(email, pass);
      else if (kind === 'magic') r = await window.CatSupabase.sendMagicLink(email);
      else r = await window.CatSupabase.signIn(email, pass);
      if (r.error) { setAuthStatus('Could not do that: ' + r.error.message, 'error'); if (fb()) fb().authError(); return; }
      if (kind === 'signup') { setAuthStatus('Account created for ' + email + '. Check your email and click the confirmation link, then come back and log in with the same password.', 'success'); if (fb()) fb().authSuccess(); return; }
      if (kind === 'magic') { setAuthStatus('Link sent to ' + email + '. Open your email and tap the link — it logs you straight in. It expires in 1 hour. Check Spam if you do not see it.', 'success'); if (fb()) fb().authSuccess(); return; }
      if (fb()) fb().authSuccess();
      showApp(r.data.user);
    } catch (e) { setAuthStatus(e.message || 'That did not work. Try again.', 'error'); if (fb()) fb().authError(); }
    finally { submit.disabled = false; submit.textContent = AUTH_COPY[authMode].submit; }
  }
  document.getElementById('authSubmit').addEventListener('click', function () { authAction(authMode); });
  ['authEmail', 'authPass', 'authPass2'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); authAction(authMode); } });
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  (async function boot() {
    refreshMascot(); // show the static Kuki picture at once if animation cannot load
    window.CatSupabase.init();
    try { window.CatSupabase.onAuthChange(function (u) { if (u) showApp(u); }); } catch (e) {}
    var user = await window.CatSupabase.getUser();
    if (user) showApp(user); else showAuth('');
  })();
})();
