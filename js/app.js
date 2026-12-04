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
    { id: 'start', label: 'Start Here', icon: 'compass' },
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
        return '<div class="quest-row' + (q.done ? ' done' : '') + '">' + ic(q.done ? 'check-circle' : 'square') + '<span style="flex:1">' + esc(q.text) + '</span>' +
          (q.done && !q.claimed ? '<button class="btn secondary" data-no-tap style="min-height:40px;padding:8px 12px;margin:0" onclick="CatApp.claimQuest(\'' + q.id + '\')">Claim +10</button>' : (q.claimed ? '<span class="pill pill-green">Done</span>' : '')) + '</div>';
      }).join('') + '</div>' +
      (nd ? '<div class="rail-card"><h3>Next date</h3><p><b>' + esc(nd.exam) + ' — ' + esc(nd.event) + '</b><br><span class="muted">' + esc(nd.date) + (nd.estimate ? ' • Estimate' : '') + '</span></p><button class="btn secondary" onclick="CatApp.tab(\'deadlines\')">All dates</button></div>' : '');
  }

  function showTab(t) {
    if (t !== currentTab && fb() && fb().tab) fb().tab();
    currentTab = t; currentModule = null; lesson = null; mockState = null; lessonOrigin = 'learn';
    renderNav(); renderHUD(); renderRail();
    if (t === 'learn') renderLearn();
    else if (t === 'course') renderCourse();
    else if (t === 'start') renderStart();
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
      '<p>' + esc(m.objective) + '</p>' + M.formula(m) + videoCard(m) + '</div>';
    html += '<div class="card"><h3><span class="mascot-wrap" style="vertical-align:-12px"><wobnimo-mascot character="mochi" state="idle" style="width:44px;height:44px"></wobnimo-mascot><img class="mascot-fallback hidden" src="assets/kuki.svg" alt="Kuki" width="44" height="44"></span> Kuki explains</h3>' +
      '<p>' + esc(T.explain(m)) + '</p>' +
      '<div class="bar-visual">' + vis.bars.map(function (b) { return '<i style="height:' + Math.max(10, Math.min(100, b)) + '%"></i>'; }).join('') + '</div>' +
      '<p class="muted">' + esc(vis.label) + '</p>' +
      '<p><button class="btn secondary" onclick="CatApp.speakModule()">' + ic('volume-2') + 'Listen</button> <button class="btn secondary" onclick="CatApp.stopSpeak()">' + ic('pause') + 'Stop</button> ' +
      '<select id="rateSel" style="width:auto;display:inline-block"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option></select> ' +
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
      (lesson.mastered ? '<p style="text-align:center"><b>80% or more — lesson complete.</b></p>' : '<p style="text-align:center">80% completes a lesson. Read the formula again and retry.</p>') +
      (function () {
        var doneCount = Object.values(S.state.modules).filter(function (x) { return x.completed; }).length;
        if (lessonOrigin === 'course') return '<p style="text-align:center">' + doneCount + ' of 36 lessons done • Back to the course list</p>';
        var nxt = nextModule();
        if (!lesson.mastered) return '<p style="text-align:center">' + doneCount + ' of 36 lessons done • Retry: ' + esc(lesson.m.title) + '</p>';
        return '<p style="text-align:center">' + doneCount + ' of 36 lessons done' + (nxt ? ' • Next up: ' + esc(nxt.title) : ' • All 36 done') + '</p>';
      })();
    if (btn) {
      btn.textContent = 'Continue';
      btn.disabled = false;
      btn.onclick = function () {
        if (fb()) fb().click();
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
    if (i === q.a) { st.correct++; tiles[i].classList.add('correct'); if (fb()) fb().correct(); }
    else {
      st.wrong++;
      S.saveMistake({ q: q.q, module: q.m, correct: q.o[q.a], mine: q.o[i] });
      tiles[i].classList.add('wrong'); if (tiles[q.a]) tiles[q.a].classList.add('correct');
      if (fb()) fb().wrong();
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
      '<p style="text-align:center">Check your Mistake Book today — note the 3 topics that cost you most.</p>' +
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
      '<div class="card"><h2>Formula sheets</h2>' + D.modules.map(function (m) { return '<p><b>' + esc(m.title) + ':</b></p>' + M.formula(m); }).join('') + '</div>' +
      '<div class="card"><h2>Mistake Book (' + S.state.mistakes.length + ')</h2>' + (S.state.mistakes.length ? S.state.mistakes.slice(0, 20).map(function (m) { return '<p>' + ic('x') + ' ' + M.renderMath(m.q) + '<br><span class="muted">Correct: ' + M.renderMath(m.correct || '') + ' • You said: ' + M.renderMath(m.mine || '') + '</span></p>'; }).join('') : '<p class="muted">No mistakes yet. Wrong answers land here on their own.</p>') + '</div>';
    var box = document.getElementById('flashBox');
    if (box && due.length) {
      var c = due[0];
      box.innerHTML = '<div class="flash" onclick="CatApp.flipFlash()">' + M.renderMath(c.front) + '<small>Tap to see the answer</small></div><div id="flashAns" class="hidden"><p><b>' + M.renderMath(c.back) + '</b></p><button class="btn secondary" data-no-tap onclick="CatApp.rateFlash(\'' + c.id + '\',0)">Again</button> <button class="btn secondary" data-no-tap onclick="CatApp.rateFlash(\'' + c.id + '\',1)">Hard</button> <button class="btn" data-no-tap onclick="CatApp.rateFlash(\'' + c.id + '\',2)">Good</button> <button class="btn secondary" data-no-tap onclick="CatApp.rateFlash(\'' + c.id + '\',3)">Easy</button></div>';
    } else if (box) box.innerHTML = '<p class="muted">Nothing due. Come back tomorrow.</p>';
  }

  // ---- Tools ----
  function renderTools() {
    main.innerHTML = '<div class="card"><h2>Focus timer</h2><div class="timer" id="pomTime">' + fmtTime(pomLeft) + '</div><p style="text-align:center"><button class="btn" onclick="CatApp.pomStart(25)">25 min focus</button> <button class="btn" onclick="CatApp.pomStart(50)">50 min focus</button> <button class="btn secondary" onclick="CatApp.pomStart(5)">5 min break</button> <button class="btn secondary" onclick="CatApp.pomStop()">Stop</button></p><p class="muted" style="text-align:center">A finished focus session gives +15 XP.</p></div>' +
      '<div class="card"><h2>Your progress</h2><p>' + S.state.xp + ' XP • Level ' + level() + ' • ' + S.state.streak + '-day streak • ' + S.state.pomodoros.length + ' focus sessions</p></div>';
  }

  // ---- Start Here ----
  function renderStart() {
    main.innerHTML =
      '<div class="card"><h2>What is CAT?</h2><p><b>CAT = Common Admission Test.</b> A computer test run by the IIMs, for MBA admission. Guwahati is a test city. It tests speed, accuracy and calm under time pressure — not school memorisation.</p><p><b>Who can apply?</b> A bachelor’s degree with 50% marks (45% for SC/ST/PwD). Final-year students can apply. No age limit, no attempt limit.</p><p><b>Percentile, simply:</b> 99 percentile means you scored better than 99% of test-takers. Colleges shortlist by percentile, then interview. 90 opens IIT Guwahati; 99+ opens the old IIMs.</p></div>' +
      '<div class="card"><h2>Exam format — 120 minutes</h2><table><tr><th>Section</th><th>Questions</th><th>Time</th></tr><tr><td>VARC — Verbal &amp; Reading</td><td>24</td><td>40 min</td></tr><tr><td>DILR — Data &amp; Logic</td><td>22</td><td>40 min</td></tr><tr><td>QA — Quant</td><td>22</td><td>40 min</td></tr><tr><td><b>Total</b></td><td><b>68</b></td><td><b>120 min</b></td></tr></table><p><b>Marks:</b> 204 total (68 × 3). MCQ +3 / −1, type-in answers +3 / 0. You cannot switch sections — when 40 minutes end, that section locks. 2024–2026 used 68 questions; 2021–2023 used 66.</p></div>' +
      '<div class="card"><h2>How to prepare — 3 phases</h2><p><b>Phase 1 — Foundation (Dec 2026 – Mar 2027):</b> finish all 36 lessons in Learn. One video + practice questions per lesson. No mocks yet.</p><p><b>Phase 2 — Practice (Apr – Jul 2027):</b> sectional mocks, past-paper-pattern papers, Mistake Book every Sunday. Speed + accuracy, not just knowing the topic.</p><p><b>Phase 3 — Mocks &amp; revision (Aug – Nov 2027):</b> 1 full mock a week, then 2 a week in November. Analyse every mock the same day.</p></div>' +
      '<div class="card"><h2>Section strategy</h2><p><b>VARC</b> — read daily, 30 min. RC first, then verbal. <b>DILR</b> — one set a day, draw a table, never guess. <b>QA</b> — formulas on flashcards, 20 questions a day, timed.</p></div>' +
      '<div class="card"><h2>Time management</h2><p><b>Daily (3–4 hrs):</b> 6–7am VARC reading • 10–11am QA lesson • 4–5pm DILR set • 8–9pm revision + flashcards. Focus 25 min / break 5 min, or 50 / 10 for mocks.</p><p><b>In the exam (40 min / section):</b> VARC — 8 min per RC passage. DILR — pick 3 easy sets first, 12 min each, skip the hard set. QA — easy questions first, 2 min each. A question over 3 min: skip it. Skipped costs 0, a wrong MCQ costs −1.</p></div>' +
      '<div class="card"><h2>12-month plan</h2><p><b>Dec–Mar</b> foundation (36 lessons) • <b>Apr–May</b> sectional mocks + past papers • <b>Jun–Jul</b> speed + weak topics • <b>Aug–Sep</b> 1 full mock a week • <b>Oct</b> 2 mocks a week • <b>Nov</b> final revision, light study the last 3 days.</p><p><b>Exam day:</b> admit card (printed) + photo ID • reach 90 min early • no phone or watch in the hall • water, light breakfast • first 2 minutes: scan the section, mark easy questions.</p><p class="muted">CAT 2027 dates are estimates until announced. Official site: iimcat.ac.in.</p></div>';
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
      '<h3>Backup</h3><p><button class="btn secondary" onclick="CatApp.exportData()">Export my progress</button></p><textarea id="importBox" placeholder="Paste an exported backup here to import"></textarea><button class="btn secondary" onclick="CatApp.importData()">Import backup</button>' +
      '<h3>Advanced setup</h3><p class="muted">Project URL and key, saved in this browser only.</p>' +
      '<label>Project URL <input id="cfgUrl2" placeholder="https://your-project-url"></label><label>Key <input id="cfgKey2" placeholder="Paste your key here"></label><button class="btn" onclick="CatApp.saveCfg()">Save in this browser</button></div>';
    window.CatSupabase.getUser().then(function (u) { var el = document.getElementById('whoami'); if (el) el.textContent = u ? u.email : 'Not signed in'; });
    syncSoundBtn();
  }

  // ---- public API ----
  window.CatApp = {
    tab: showTab,
    renderHome: function () { renderHUD(); renderRail(); if (currentTab === 'learn' && !currentModule && !mockState) renderLearn(); },
    backToLearn: function () { currentModule = null; lesson = null; if (lessonOrigin === 'course') renderCourse(); else renderLearn(); },
    openModule: function (id) { lessonOrigin = 'learn'; currentModule = id; renderModule(id); },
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
      var el = document.getElementById('speakMsg');
      if (el) el.textContent = 'Speaking…';
      T.speak(T.explain(m), function (ok, msg) {
        var e2 = document.getElementById('speakMsg');
        if (!e2) return;
        // Show the real reason, not a generic error — the tutor's message
        // already says what to do in plain words.
        e2.textContent = ok ? '' : (msg || 'Voice is not available right now. The text above still works.');
      });
    },
    stopSpeak: function () { T.stop(); var el = document.getElementById('speakMsg'); if (el) el.textContent = ''; },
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
      pomLeft = mins * 60; pomMode = mins === 5 ? 'break' : 'focus';
      clearInterval(pomInterval);
      pomInterval = setInterval(function () {
        pomLeft--; var el = document.getElementById('pomTime'); if (el) el.textContent = fmtTime(Math.max(0, pomLeft));
        if (pomLeft <= 0) {
          clearInterval(pomInterval); S.savePomodoro(mins, pomMode);
          if (pomMode === 'focus') { S.addXp(15, 'pomodoro', ''); refreshChrome(); if (fb()) { fb().pomodoroDone(); fb().burstSmall(); } showXpToast('+15 XP'); }
          else { if (fb()) fb().pomodoroDone(); showToast('Break done — ready when you are.'); }
          mascotFlash('celebrating', 3000); renderTools();
        }
      }, 1000);
      var el = document.getElementById('pomTime'); if (el) el.textContent = fmtTime(pomLeft);
    },
    pomStop: function () { clearInterval(pomInterval); },
    addLearnerDate: function () {
      var e = document.getElementById('ldExam').value, ev = document.getElementById('ldEvent').value, d = document.getElementById('ldDate').value;
      if (!e || !ev || !d) { showToast('Fill in exam, event and date.'); return; }
      S.state.learnerDeadlines.push({ exam: e, event: ev, date: d }); S.saveLocal(); renderDeadlines();
    },
    toggleSound: function () { if (fb()) { var m = fb().toggleMute(); if (!m) fb().click(); } syncSoundBtn(); },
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
