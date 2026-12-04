// CAT Prep Hub — app logic (plain JS, no build step)
// Tabs: Home, Start Here, Learn, Mocks, Revise, Tools, Colleges, Resources, Dates, Settings
(function () {
  var D = window.CAT_DATA, S = window.CatStore, T = window.CatTutor;
  var main = document.getElementById('main');
  var currentTab = 'home', currentModule = null, quizState = null, mockState = null;
  var pomTimer = null, pomLeft = 25 * 60, pomMode = 'focus';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtTime(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function level() { return 1 + Math.floor(S.state.xp / 200); }
  function refreshMascot() { if (window.CatMascot) { try { window.CatMascot.refresh(); } catch (e) {} } }
  function mascotSet(s) { if (window.CatMascot) { try { window.CatMascot.set(s); } catch (e) {} } }
  function mascotFlash(s, ms) { if (window.CatMascot) { try { window.CatMascot.flash(s, ms); } catch (e) {} } }
  function fb() { return window.CatFeedback || null; }
  // Small floating "+10 XP" toast, floats up and fades (900ms, CSS .xp-toast).
  function showXpToast(text) {
    try {
      var t = document.createElement('div');
      t.className = 'xp-toast'; t.textContent = text;
      document.body.appendChild(t);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 950);
    } catch (e) {}
  }
  function levelBefore() { return 1 + Math.floor(S.state.xp / 200); }
  function showTab(t) {
    if (t !== currentTab && fb() && fb().tab) fb().tab(); // soft tick, distinct from a button click
    currentTab = t;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === t); });
    if (t === 'home') renderHome(); else if (t === 'start') renderStart(); else if (t === 'learn') renderLearn();
    else if (t === 'mocks') renderMocks(); else if (t === 'revise') renderRevise(); else if (t === 'tools') renderTools();
    else if (t === 'colleges') renderColleges(); else if (t === 'resources') renderResources();
    else if (t === 'deadlines') renderDeadlines(); else if (t === 'settings') renderSettings();
    window.scrollTo(0, 0);
  }
  function videoCard(m) {
    var vs = m.videos || (m.video ? [m.video] : []);
    return vs.map(function (v) {
      return '<div class="video"><h4>' + (window.CatIcons ? window.CatIcons.icon('play-circle') : '') + ' Best video</h4><b>' + esc(v.title) + '</b><br><span class="muted">' + '<br><span class="muted">' + esc(v.channel) + ' • ' + esc(v.duration || 'Duration not listed') + ' • Source: ' + esc(v.source || '') + '</span><br>' +
        (v.start ? '<span class="pill">' + (window.CatIcons ? window.CatIcons.icon('play') : '') + ' Start: ' + esc(v.start) + '</span> ' : '') +
        (v.verified ? '<span class="pill pill-green">' + (window.CatIcons ? window.CatIcons.icon('check-circle') : '') + ' Verified watch link</span>' : '<span class="pill pill-amber">' + (window.CatIcons ? window.CatIcons.icon('alert-triangle') : '') + ' Playlist + position only — no invented watch URL</span>') +
        '<br><span class="muted">Why this one: ' + esc(v.why || '') + '</span><br>' +
        '<a class="btn" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + (window.CatIcons ? window.CatIcons.icon('external-link') : '') + 'Watch on YouTube</a> ' +
        '<button class="btn secondary" onclick="CatApp.watchVideo(\'' + m.id + '\',\'' + esc(v.url).replace(/'/g, '') + '\')">' + (window.CatIcons ? window.CatIcons.icon('check') : '') + 'Mark as watched (+15 XP)</button></div>';
    }).join('');
  }
  function moduleCard(m) {
    var p = S.state.modules[m.id] || {};
    return '<div class="card"><h3>' + esc(m.title) + ' <span class="pill">' + m.section + '</span> <span class="pill">' + esc(m.level) + '</span> <span class="pill">' + esc(m.time) + '</span></h3>' +
      '<p>' + esc(m.objective) + '</p><p><b>Formula:</b> ' + esc(m.formula) + '</p>' + videoCard(m) +
      '<p><button class="btn" onclick="CatApp.openModule(\'' + m.id + '\')">Open lesson &amp; quiz</button> ' +
      (p.completed ? '<span class="pill pill-green">' + (window.CatIcons ? window.CatIcons.icon('check-circle') : '') + ' Completed • Mastery ' + (p.mastery || 0) + '%</span>' : '<span class="pill">Mastery ' + (p.mastery || 0) + '% — 80% unlocks the next module</span>') + '</p></div>';
  }
  function renderHome() {
    var done = Object.values(S.state.modules).filter(function (x) { return x.completed; }).length;
    var today = new Date().toISOString().slice(0, 10);
    var quests = [
      { id: 'q1', text: 'Complete 1 lesson', done: done > 0 },
      { id: 'q2', text: 'Log a 25-min Pomodoro', done: S.state.pomodoros.some(function (p) { return p.at.slice(0, 10) === today; }) },
      { id: 'q3', text: 'Watch 1 best video', done: Object.keys(S.state.videos).length > 0 }
    ];
    main.innerHTML = '<div class="card"><div class="kuki-row"><span class="mascot-wrap large"><wobnimo-mascot character="mochi" state="idle" style="width:72px;height:72px"></wobnimo-mascot><img class="mascot-fallback hidden kuki-img" src="assets/kuki.svg" alt="Kuki"></span><div><h2>Hi Akash — Kuki here!</h2><p class="muted">CAT 2027 is the goal. Small steps every day. Today: one module, one video, one Pomodoro.</p></div></div>' +
      '<p class="mascot-test"><span class="muted">Test Kuki:</span> <button class="btn secondary" onclick="CatApp.testMascot(\'idle\')">Idle</button> <button class="btn secondary" onclick="CatApp.testMascot(\'speaking\')">Speaking</button> <button class="btn secondary" onclick="CatApp.testMascot(\'celebrating\')">Celebrating</button> <button class="btn secondary" onclick="CatApp.testMascot(\'sad\')">Sad</button> <button class="btn secondary" onclick="CatApp.testMascot(\'thinking\')">Thinking</button></p>' +
      '<p class="muted">Kuki is Mochi, a Wobnimo animated mascot (MIT). If the animation does not load, the old static Kuki picture is shown instead and everything still works.</p>' +
      '<div class="stats"><div class="stat-tile xp">' + (window.CatIcons ? window.CatIcons.icon('star') : '') + '<span class="num">' + S.state.xp + '</span><span class="lbl">XP</span></div><div class="stat-tile streak">' + (window.CatIcons ? window.CatIcons.icon('flame') : '') + '<span class="num">' + S.state.streak + '</span><span class="lbl">Day streak</span></div><div class="stat-tile level">' + (window.CatIcons ? window.CatIcons.icon('trophy') : '') + '<span class="num">' + level() + '</span><span class="lbl">Level</span></div><div class="stat-tile modules">' + (window.CatIcons ? window.CatIcons.icon('target') : '') + '<span class="num">' + done + ' / 36</span><span class="lbl">Modules done</span></div></div>' +
      '<div class="bar"><i style="width:' + Math.min(100, done / 36 * 100) + '%"></i></div>' +
      '<p><b>Exam countdown (estimate):</b> CAT 2027 — Sunday 28 November 2027. <span class="muted">Dates are estimates until iimcat.ac.in announces them.</span></p></div>' +
      '<div class="quest-banner"><h2>Daily quests</h2>' + quests.map(function (q) { return '<p>' + (q.done ? (window.CatIcons ? window.CatIcons.icon('check-circle') : 'Done') : (window.CatIcons ? window.CatIcons.icon('square') : '')) + ' ' + esc(q.text) + (q.done ? '' : ' <button class="btn secondary" onclick="CatApp.claimQuest(\'' + q.id + '\')">Claim +10 XP</button>') + '</p>'; }).join('') + '</div>' +
      '<div class="card"><h2>Start here</h2><p>New to CAT? Read <b>Start Here</b> first — what CAT is, the 120-minute format, and the 12-month plan. Then open <b>Learn</b> and start with Percentages.</p><button class="btn" onclick="CatApp.tab(\'start\')">Read Start Here</button> <button class="btn secondary" onclick="CatApp.tab(\'learn\')">Go to Learn</button></div>';
    refreshMascot();
  }
  function renderStart() {
    main.innerHTML = '<div class="card"><h2>What is CAT?</h2><p><b>CAT = Common Admission Test.</b> A computer-based test (CBT) run by the IIMs, for MBA / PGDM admission to the IIMs and 1,000+ other colleges in India. Guwahati is a test city. It is not a school exam — it tests speed, accuracy and calm under time pressure.</p>' +
      '<p><b>Who can apply?</b> A bachelor’s degree with 50% marks (45% for SC/ST/PwD). Final-year students can apply. No age limit, no attempt limit.</p>' +
      '<p><b>Percentile, simply:</b> 99 percentile means you scored better than 99% of test-takers. Colleges shortlist by percentile, then interview (WAT / PI). A 90 percentile opens IIT Guwahati; 99+ opens the old IIMs.</p></div>' +
      '<div class="card"><h2>Exam format — 120 minutes, fixed order</h2><table><tr><th>Section</th><th>Questions</th><th>Time</th></tr><tr><td>VARC — Verbal Ability &amp; Reading Comprehension</td><td>24</td><td>40 min</td></tr><tr><td>DILR — Data Interpretation &amp; Logical Reasoning</td><td>22</td><td>40 min</td></tr><tr><td>QA — Quantitative Aptitude</td><td>22</td><td>40 min</td></tr><tr><td><b>Total</b></td><td><b>68</b></td><td><b>120 min</b></td></tr></table>' +
      '<p><b>Marks:</b> 204 total (68 × 3). MCQ +3 / −1, TITA (type-in-the-answer) +3 / 0. You cannot switch sections — when 40 minutes end, that section locks. CAT 2024–2026 used 68 questions; 2021–2023 used 66 (DILR 20). This hub’s full mocks use 68.</p></div>' +
      '<div class="card"><h2>How to prepare — 3 phases</h2><p><b>Phase 1 — Foundation (Dec 2026 – Mar 2027):</b> finish all 36 modules in Learn, Beginner → Advanced, 80% mastery to unlock the next. One video + practice questions per module. No mocks yet.</p>' +
      '<p><b>Phase 2 — Practice (Apr – Jul 2027):</b> sectional mocks, PYQ-pattern papers, Mistake Book every Sunday. Speed + accuracy, not just knowing the topic.</p>' +
      '<p><b>Phase 3 — Mocks &amp; revision (Aug – Nov 2027):</b> 1 full mock a week, then 2 a week in November. Analyse every mock the same day: what to revise, what to skip faster.</p>' +
      '<p><b>Section strategy:</b> VARC — read daily (editorials, 30 min), RC first, then VA. DILR — one set a day, draw a table, never guess. QA — formulas on flashcards, 20 questions a day, timed.</p>' +
      '<p><b>PYQs:</b> solve 2021–2025 papers in ExamOven (Resources tab). They show the real level — if PYQs feel hard, go back to the module, not to a new book.</p></div>' +
      '<div class="card"><h2>Staying motivated</h2><p>• Small wins: finish one module a day, not ten. • Streak: don’t break the chain — even 20 minutes counts. • Low mock score? That is data, not failure — write the 3 topics to revise in the Mistake Book. • Study buddy: tell Ankit your weekly score. • Burnout: one full rest day a week, walk by the Brahmaputra, sleep 7–8 hours. • Remember why: IIT Guwahati is in your own city, and a good CAT score is the cheapest way into a top MBA.</p></div>' +
      '<div class="card"><h2>Time management</h2><p><b>Daily (student, 3–4 hrs):</b> 6–7am VARC reading • 10–11am QA module • 4–5pm DILR set • 8–9pm revision + flashcards. Pomodoro 25 min focus / 5 min break, or 50 / 10 for mocks.</p>' +
      '<p><b>In the exam (40 min / section):</b> VARC — 8 min per RC passage, 1 min per VA question. DILR — pick 3 easy sets first, 12 min each, skip the hard set. QA — easy questions first, 2 min each, leave the last 5 min to check TITA answers. If a question takes &gt;3 min, skip it — a skipped question costs 0, a wrong MCQ costs −1.</p></div>' +
      '<div class="card"><h2>12-month plan (Dec 2026 – Nov 2027) &amp; 6-month plan</h2><p><b>12-month:</b> Dec–Mar foundation (36 modules) • Apr–May sectional mocks + PYQs • Jun–Jul speed + weak topics • Aug–Sep 1 full mock/week • Oct 2 mocks/week • Nov final revision, 2 mocks/week, light study the last 3 days.</p>' +
      '<p><b>6-month (if starting Jun 2027):</b> Jun–Jul foundation, 2 modules/day • Aug sectional + PYQs • Sep 1 mock/week • Oct 2 mocks/week • Nov revision + mocks. Harder, but doable — cut VARC reading to 20 min and skip the hardest QA topics first.</p>' +
      '<p><b>Exam day checklist:</b> admit card (printed) + photo ID • reach the centre 90 min early • no phone / watch in the hall • water, light breakfast • first 2 minutes: scan the section, mark easy questions.</p>' +
      '<p class="muted">CAT 2027 dates are estimates: notification late July 2027, registration Aug–Sep 2027, exam expected Sunday 28 Nov 2027, result second week Dec 2027. Official site: iimcat.ac.in. The Dates tab shows the source and last-checked date, and the daily refresh updates it — never overwriting dates you edited yourself.</p></div>';
  }
  function renderLearn() {
    if (currentModule) { renderModule(currentModule); return; }
    var html = '<div class="card"><h2>Learn — 36 modules</h2><p class="muted">QA 20 modules (21 topics — Linear + Quadratic share one) • VARC 8 • DILR 8. Beginner → Advanced. Score 80%+ on the quiz to unlock the next module. Every module has a best-video card — playlist + track where no single watch link was verified, never an invented link.</p></div>';
    ['QA', 'VARC', 'DILR'].forEach(function (sec) {
      html += '<h2>' + sec + '</h2><div class="grid">' + D.modules.filter(function (m) { return m.section === sec; }).map(moduleCard).join('') + '</div>';
    });
    main.innerHTML = html;
  }
  function renderModule(id) {
    var m = D.modules.find(function (x) { return x.id === id; }); if (!m) { currentModule = null; renderLearn(); return; }
    var qs = D.questions.filter(function (q) { return q.m === id; });
    var html = '<div class="card"><button class="btn secondary" onclick="CatApp.backToLearn()">' + (window.CatIcons ? window.CatIcons.icon('arrow-left') : '') + 'All modules</button><h2>' + esc(m.title) + '</h2><p>' + esc(m.objective) + '</p><p><b>Formula:</b> ' + esc(m.formula) + '</p>' + videoCard(m) + '</div>';
    html += '<div class="card"><h3><span class="mascot-wrap" style="vertical-align:-12px"><wobnimo-mascot character="mochi" state="idle" style="width:44px;height:44px"></wobnimo-mascot><img class="mascot-fallback hidden" src="assets/kuki.svg" alt="Kuki" width="44" height="44"></span> Kuki explains</h3><div id="tutorText">' + esc(T.explain(m)) + '</div>' +
      '<p class="muted">Visual: ' + esc(T.visualFor(m).label) + '</p><div class="bar"><i style="width:60%"></i></div>' +
      '<p><button class="btn" onclick="CatApp.speakModule()">' + (window.CatIcons ? window.CatIcons.icon('volume-2') : '') + 'Speak</button> <button class="btn secondary" onclick="CatApp.stopSpeak()">' + (window.CatIcons ? window.CatIcons.icon('pause') : '') + 'Stop</button> ' +
      'Speed: <select id="rateSel" style="width:auto;display:inline-block"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option></select> ' +
      '<span id="speakMsg" class="muted">' + (T.supported() ? 'Web Speech API — free, no key. Test in Chrome/Edge; voice was not reliable inside Muse.' : 'Speech is not available in this browser — try Chrome or Edge. Text + visuals still work.') + '</span></p></div>';
    html += '<div class="card"><h3>Practice quiz — ' + qs.length + ' questions</h3><div id="quizBox"></div></div>';
    main.innerHTML = html;
    refreshMascot();
    quizState = { m: m, qs: qs, idx: 0, correct: 0, answers: [] };
    renderQuiz();
  }
  function renderQuiz() {
    var box = document.getElementById('quizBox'); if (!box || !quizState) return;
    var q = quizState.qs[quizState.idx];
    if (!q) {
      var pct = Math.round(quizState.correct / quizState.qs.length * 100);
      box.innerHTML = '<p><b>Score: ' + quizState.correct + ' / ' + quizState.qs.length + ' (' + pct + '%)</b></p>' +
        (pct >= 80 ? '<p>' + (window.CatIcons ? window.CatIcons.icon('check-circle') : '') + ' Mastery reached — next module unlocked. +20 XP.</p>' : '<p>Keep going — 80% unlocks the next module. Re-read the formula and retry.</p>') +
        '<button class="btn" onclick="CatApp.retryQuiz()">Retry quiz</button>';
      S.saveModule(quizState.m.id, { mastery: Math.max((S.state.modules[quizState.m.id] || {}).mastery || 0, pct), completed: pct >= 80, best: Math.max((S.state.modules[quizState.m.id] || {}).best || 0, quizState.correct) });
      S.saveAttempt('quiz', { module_id: quizState.m.id, score: quizState.correct, total: quizState.qs.length });
      if (pct >= 80) {
        var lvBefore = levelBefore();
        S.addXp(20, 'module_complete', quizState.m.id);
        mascotFlash('celebrating', 3000);
        if (box) box.classList.add('levelup-modal');
        // Module mastered is a milestone, not a per-answer event: bigger feedback.
        // Level crossed: fanfare. Mastered without a level: its own warm chord.
        if (fb()) {
          if (level() > lvBefore) { fb().levelUp(); fb().burstBig(); } else { fb().moduleMastered(); fb().burstSmall(); }
        }
        showXpToast('+20 XP — module mastered');
      } else mascotFlash('sad', 2500);
      return;
    }
    box.innerHTML = '<p><b>Q' + (quizState.idx + 1) + '.</b> ' + esc(q.q) + '</p>' +
      q.o.map(function (o, i) { return '<button class="btn secondary" style="display:block;width:100%;text-align:left" onclick="CatApp.answerQuiz(' + i + ')">' + esc(o) + '</button>'; }).join('') +
      '<p class="muted">+10 XP per correct answer. Wrong answers go to your Mistake Book.</p>';
  }
  function renderMocks() {
    if (mockState) { renderMockRun(); return; }
    main.innerHTML = '<div class="card"><h2>Mocks — 68-question full mocks</h2><p class="muted"><b>Important:</b> PYQ-pattern papers use ORIGINAL questions in the real papers’ pattern. They are NOT actual copyrighted CAT papers. Real PYQ solutions: 2IIM / ExamOven (Resources tab).</p><p>Scoring: MCQ +3 / −1, TITA +3 / 0. Full mock: 68 questions, 120 min, VARC 24 → DILR 22 → QA 22, 40 min each. Sectional: 40 min.</p></div>' +
      '<div class="card"><h3>Full mocks (5)</h3>' + D.mocks.filter(function (x) { return x.type === 'full'; }).map(mockBtn).join('') + '</div>' +
      '<div class="card"><h3>PYQ-pattern papers 2021–2025 (10)</h3>' + D.mocks.filter(function (x) { return x.type === 'pyq'; }).map(mockBtn).join('') + '</div>' +
      '<div class="card"><h3>Sectional mocks (9)</h3>' + D.mocks.filter(function (x) { return x.type === 'sectional'; }).map(mockBtn).join('') + '</div>';
    function mockBtn(m) { return '<p><b>' + esc(m.name) + '</b> — ' + m.q + ' questions, ' + m.min + ' min <button class="btn" onclick="CatApp.startMock(\'' + m.id + '\')">Start</button></p>'; }
  }
  function startMock(id) {
    var def = D.mocks.find(function (x) { return x.id === id; });
    // Build a 68/66-question paper from the practice bank, shuffled, in section order.
    var pool = D.questions.slice().sort(function () { return Math.random() - 0.5; });
    var qs = []; while (qs.length < def.q) qs = qs.concat(pool);
    qs = qs.slice(0, def.q);
    mockState = { def: def, qs: qs, idx: 0, correct: 0, wrong: 0, answers: [], started: Date.now() };
    renderMockRun();
  }
  function renderMockRun() {
    var st = mockState, q = st.qs[st.idx];
    if (!q) {
      var score = st.correct * 3 - st.wrong;
      main.innerHTML = '<div class="card levelup-modal"><h2>' + esc(st.def.name) + ' — done</h2><p><b>Score: ' + score + ' / ' + (st.qs.length * 3) + '</b> • Correct ' + st.correct + ' • Wrong ' + st.wrong + ' • Unattempted ' + (st.qs.length - st.correct - st.wrong) + '</p><p class="muted">Analyse it today: which 3 topics cost you the most? Put them in Revise → Mistake Book.</p><button class="btn" onclick="CatApp.endMock()">Back to mocks</button></div>';
      S.saveAttempt('mock', { mock_id: st.def.id, mock_type: st.def.type, score: score, total: st.qs.length * 3, correct: st.correct, wrong: st.wrong, unattempted: st.qs.length - st.correct - st.wrong, time_seconds: Math.round((Date.now() - st.started) / 1000) });
      S.addXp(30, 'mock', st.def.id);
      mascotFlash('celebrating', 3000);
      // Mock finish is a big event: fanfare + closing note + big confetti, once per mock.
      if (fb()) { fb().mockFinished(); fb().burstBig(); }
      showXpToast('+30 XP — mock finished');
      return;
    }
    main.innerHTML = '<div class="card"><h2>' + esc(st.def.name) + ' — Q' + (st.idx + 1) + ' / ' + st.qs.length + '</h2><p>' + esc(q.q) + '</p>' +
      q.o.map(function (o, i) { return '<button class="btn secondary" style="display:block;width:100%;text-align:left" onclick="CatApp.answerMock(' + i + ')">' + esc(o) + '</button>'; }).join('') +
      '<p><button class="btn secondary" onclick="CatApp.answerMock(-1)">Skip (0 marks)</button> <span class="muted">MCQ +3 / −1 • TITA +3 / 0</span></p></div>';
  }
  function renderRevise() {
    var due = D.flashcards.filter(function (c) { var s = S.state.flashcards[c.id]; return !s || !s.due || s.due <= new Date().toISOString().slice(0, 10); });
    main.innerHTML = '<div class="card"><h2>Revise — spaced repetition Day 1 / 3 / 7 / 30</h2><p>' + due.length + ' flashcards due today. Again = tomorrow, Hard = 3 days, Good = 7 days, Easy = 30 days.</p><div id="flashBox"></div></div>' +
      '<div class="card"><h2>Formula sheets</h2>' + D.modules.map(function (m) { return '<p><b>' + esc(m.title) + ':</b> ' + esc(m.formula) + '</p>'; }).join('') + '</div>' +
      '<div class="card"><h2>Mistake Book (' + S.state.mistakes.length + ')</h2>' + (S.state.mistakes.length ? S.state.mistakes.slice(0, 20).map(function (m) { return '<p>' + (window.CatIcons ? window.CatIcons.icon('x') : '') + ' ' + esc(m.q) + '<br><span class="muted">Correct: ' + esc(m.correct || '') + ' • You said: ' + esc(m.mine || '') + '</span></p>'; }).join('') : '<p class="muted">No mistakes yet — wrong quiz answers land here automatically.</p>') + '</div>' +
      '<div class="card"><h2>Weekly Revision Test</h2><p>Sunday, 20 questions from your Mistake Book + flashcards. <button class="btn" onclick="CatApp.tab(\'mocks\')">Take a sectional mock instead</button></p></div>';
    var box = document.getElementById('flashBox');
    if (box && due.length) { var c = due[0]; box.innerHTML = '<div class="flash">' + esc(c.front) + '</div><button class="btn" onclick="CatApp.flipFlash(\'' + c.id + '\')">Show answer</button><div id="flashAns" class="hidden"><p><b>' + esc(c.back) + '</b></p><button class="btn secondary" onclick="CatApp.rateFlash(\'' + c.id + '\',0)">Again</button> <button class="btn secondary" onclick="CatApp.rateFlash(\'' + c.id + '\',1)">Hard</button> <button class="btn" onclick="CatApp.rateFlash(\'' + c.id + '\',2)">Good</button> <button class="btn secondary" onclick="CatApp.rateFlash(\'' + c.id + '\',3)">Easy</button></div>'; }
  }
  var pomInterval = null;
  function renderTools() {
    main.innerHTML = '<div class="card"><h2>Pomodoro</h2><div class="timer" id="pomTime">' + fmtTime(pomLeft) + '</div><p style="text-align:center"><button class="btn" onclick="CatApp.pomStart(25)">25 min focus</button> <button class="btn" onclick="CatApp.pomStart(50)">50 min focus</button> <button class="btn secondary" onclick="CatApp.pomStart(5)">5 min break</button> <button class="btn secondary" onclick="CatApp.pomStop()">Stop</button></p><p class="muted" style="text-align:center">A finished focus session logs to Supabase and gives +15 XP.</p></div>' +
      '<div class="card"><h2>Your progress</h2><p>' + S.state.xp + ' XP • Level ' + level() + ' • ' + S.state.streak + '-day streak • ' + S.state.pomodoros.length + ' Pomodoros logged</p><p class="muted">Progress syncs across devices when you are logged in (Supabase). Offline, it is saved on this device and syncs later.</p></div>';
  }
  function renderColleges() {
    main.innerHTML = '<div class="card"><h2>Colleges — location-wise</h2><p class="muted">Cutoffs are shortlist guides, vary by category / sectional, not guarantees.</p><table><tr><th>College</th><th>Place</th><th>Exam / cutoff</th><th>Fee</th><th>Avg package</th></tr>' +
      D.colleges.map(function (c) { return '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.place) + '</td><td>' + esc(c.exam) + ' • ' + esc(c.cutoff) + '</td><td>' + esc(c.fee) + '</td><td>' + esc(c.avg) + '</td></tr>'; }).join('') + '</table></div>';
  }
  function renderResources() {
    main.innerHTML = '<div class="card"><h2>Resources library</h2><p class="muted">GitHub repos first, then free sites, PYQ sources and videos. Flagged items are NOT free downloads — read the note.</p>' +
      D.resources.map(function (r) { return '<p><span class="pill">' + esc(r.type) + '</span> <b><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.name) + '</a></b><br><span class="muted">' + esc(r.note) + '</span></p>'; }).join('') + '</div>';
  }
  async function renderDeadlines() {
    var list = await S.fetchOfficialDeadlines();
    if (!list) list = D.deadlines;
    main.innerHTML = '<div class="card"><h2>Exam dates &amp; deadlines</h2><p class="muted">Official dates are refreshed daily by GitHub Actions (see README). Learner-edited dates are in your own list below and are NEVER overwritten by the refresh. Last checked: ' + esc(D.meta.lastChecked) + ' • Official site: <a href="https://iimcat.ac.in" target="_blank" rel="noopener">iimcat.ac.in</a></p><table><tr><th>Exam</th><th>Event</th><th>Date</th><th>Source</th></tr>' +
      list.map(function (d) { return '<tr><td>' + esc(d.exam) + '</td><td>' + esc(d.event) + '</td><td>' + esc(d.date) + (d.estimate ? ' <span class="pill">estimate</span>' : '') + '</td><td>' + esc(d.source || '') + '</td></tr>'; }).join('') + '</table></div>' +
      '<div class="card"><h2>Your own dates (never overwritten)</h2>' + (S.state.learnerDeadlines.length ? S.state.learnerDeadlines.map(function (d) { return '<p>' + esc(d.exam) + ' — ' + esc(d.event) + ': ' + esc(d.date) + '</p>'; }).join('') : '<p class="muted">None yet.</p>') +
      '<input id="ldExam" placeholder="Exam, e.g. XAT 2027"><input id="ldEvent" placeholder="Event, e.g. Form closes"><input id="ldDate" placeholder="Date, e.g. 6 Dec 2026"><button class="btn" onclick="CatApp.addLearnerDate()">Add my date</button></div>';
  }
  function renderSettings() {
    main.innerHTML = '<div class="card"><h2>Settings</h2><p>Logged in as: <b id="whoami">—</b></p>' +
      '<h3>Supabase setup</h3><p class="muted">Paste your Project URL + anon key once. Stored in this browser only, never in the repo. Anon key is public-safe (RLS protects your data). NEVER paste the service_role key.</p>' +
      '<label>Supabase URL <input id="cfgUrl2" placeholder="https://YOUR-PROJECT.supabase.co"></label><label>Anon key <input id="cfgKey2" placeholder="YOUR-ANON-KEY-HERE"></label><button class="btn" onclick="CatApp.saveCfg()">Save in this browser</button>' +
      '<h3>Sound</h3><p class="muted">Short, quiet sounds for correct answers, XP and celebrations. Saved on this device. Sound never plays on page load — only after you tap something.</p><p><button class="btn secondary" id="soundToggleBtn" onclick="CatApp.toggleSound()">Turn sound off</button></p>' +
      '<h3>Backup</h3><p><button class="btn secondary" onclick="CatApp.exportData()">Export my progress (JSON)</button></p><textarea id="importBox" placeholder="Paste an exported JSON backup here to import"></textarea><button class="btn secondary" onclick="CatApp.importData()">Import backup</button>' +
      '<h3>Voice</h3><p class="muted">Tutor uses the browser Web Speech API only — no key, no ElevenLabs. If Speak does not work, use Chrome or Edge on a normal browser (it did not work reliably inside Muse). Text + visuals always work.</p></div>';
    window.CatSupabase.getUser().then(function (u) { var el = document.getElementById('whoami'); if (el) el.textContent = u ? u.email : 'Not logged in'; });
    syncSoundBtn();
  }

  // ---- public API used by inline onclick handlers
  window.CatApp = {
    tab: showTab, renderHome: renderHome,
    backToLearn: function () { currentModule = null; renderLearn(); },
    openModule: function (id) { currentModule = id; renderModule(id); },
    retryQuiz: function () { renderModule(currentModule); },
    answerQuiz: function (i) {
      if (quizState.busy) return; quizState.busy = true;
      var q = quizState.qs[quizState.idx];
      var box = document.getElementById('quizBox');
      function advance() { quizState.busy = false; quizState.idx++; renderQuiz(); }
      if (i === q.a) {
        quizState.correct++; S.addXp(10, 'quiz', quizState.m.id); mascotFlash('celebrating', 2000);
        if (fb()) { fb().correct(); fb().burstSmall(); }
        if (box) box.classList.add('ans-correct');
        setTimeout(advance, 260); // let the small bounce be seen before moving on
      } else {
        S.saveMistake({ q: q.q, module: quizState.m.id, correct: q.o[q.a], mine: q.o[i] }); mascotFlash('sad', 2500);
        if (fb()) fb().wrong(); // sound only, no confetti on a wrong answer
        if (box) box.classList.add('ans-wrong');
        setTimeout(function () { alert('Not quite. ' + q.e + ' Kuki says: no worry, try the next one — small steps.'); advance(); }, 300);
      }
    },
    watchVideo: function (moduleId, url) { S.saveVideoWatch(moduleId, url); S.addXp(15, 'video_watched', moduleId); mascotFlash('celebrating', 2000); if (fb()) fb().videoWatched(); showXpToast('+15 XP'); alert('Marked as watched. +15 XP.'); renderLearn(); },
    claimQuest: function (id) { S.addXp(10, 'quest', id); mascotFlash('celebrating', 2500); if (fb()) { fb().questComplete(); fb().burstSmall(); } showXpToast('+10 XP'); alert('Quest claimed. +10 XP.'); renderHome(); },
    testMascot: function (state) {
      // Preview on Home: speaking / celebrating / sad return to idle after a few seconds.
      if (state === 'idle') mascotSet('idle');
      else if (window.CatMascot) { try { window.CatMascot.flash(state, state === 'speaking' ? 3000 : 2500); } catch (e) {} }
    },
    speakModule: function () {
      var m = D.modules.find(function (x) { return x.id === currentModule; }); if (!m) return;
      var r = document.getElementById('rateSel'); if (r) T.setRate(parseFloat(r.value));
      T.speak(T.explain(m), function (ok, msg) { var el = document.getElementById('speakMsg'); if (el && !ok) el.textContent = msg; });
    },
    stopSpeak: function () { T.stop(); },
    flipFlash: function () { var el = document.getElementById('flashAns'); if (el) el.classList.remove('hidden'); },
    rateFlash: function (id, ease) {
      var days = [1, 3, 7, 30][ease] || 1;
      var due = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
      S.state.flashcards[id] = { ease: ease, due: due, reviews: (S.state.flashcards[id] || {}).reviews + 1 || 1 };
      S.saveLocal(); S.addXp(5, 'flashcard', id); if (fb()) fb().xp(); showXpToast('+5 XP'); renderRevise();
    },
    startMock: function (id) { startMock(id); },
    answerMock: function (i) {
      var q = mockState.qs[mockState.idx];
      // Mock answers: sound only. No confetti per answer in a 68-question
      // mock — that would be irritating; the big burst is at mock finish.
      if (i === -1) { /* skip */ } else if (i === q.a) { mockState.correct++; mascotFlash('celebrating', 1500); if (fb()) fb().correct(); } else { mockState.wrong++; S.saveMistake({ q: q.q, module: q.m, correct: q.o[q.a], mine: q.o[i] }); mascotFlash('sad', 2000); if (fb()) fb().wrong(); }
      mockState.idx++; renderMockRun();
    },
    endMock: function () { mockState = null; renderMocks(); },
    pomStart: function (mins) {
      pomLeft = mins * 60; pomMode = mins === 5 ? 'break' : 'focus';
      clearInterval(pomInterval);
      pomInterval = setInterval(function () {
        pomLeft--; var el = document.getElementById('pomTime'); if (el) el.textContent = fmtTime(Math.max(0, pomLeft));
        if (pomLeft <= 0) { clearInterval(pomInterval); S.savePomodoro(mins, pomMode); if (pomMode === 'focus') { S.addXp(15, 'pomodoro', ''); if (fb()) { fb().pomodoroDone(); fb().burstSmall(); } showXpToast('+15 XP'); } else if (fb()) fb().pomodoroDone(); mascotFlash('celebrating', 3000); alert('Pomodoro done! +15 XP. Take a break.'); renderTools(); }
      }, 1000);
      var el = document.getElementById('pomTime'); if (el) el.textContent = fmtTime(pomLeft);
    },
    pomStop: function () { clearInterval(pomInterval); },
    addLearnerDate: function () {
      var e = document.getElementById('ldExam').value, ev = document.getElementById('ldEvent').value, d = document.getElementById('ldDate').value;
      if (!e || !ev || !d) { alert('Fill in exam, event and date.'); return; }
      S.state.learnerDeadlines.push({ exam: e, event: ev, date: d }); S.saveLocal(); renderDeadlines();
    },
    toggleSound: function () { if (fb()) { var m = fb().toggleMute(); if (!m) fb().click(); } syncSoundBtn(); renderSettings(); },
    saveCfg: function () {
      var u = (document.getElementById('cfgUrl2') || {}).value || (document.getElementById('cfgUrl') || {}).value;
      var k = (document.getElementById('cfgKey2') || {}).value || (document.getElementById('cfgKey') || {}).value;
      if (!u || !k) { alert('Paste both the URL and the anon key.'); return; }
      window.CatSupabase.saveConfig(u.trim(), k.trim()); alert('Saved in this browser. Log in again to sync.'); location.reload();
    },
    exportData: function () { var blob = new Blob([S.exportJSON()], { type: 'application/json' }); var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cat-prep-backup.json'; a.click(); },
    importData: function () { var t = document.getElementById('importBox').value; alert(S.importJSON(t) ? 'Backup imported.' : 'That did not look like a valid backup.'); renderHome(); }
  };

  // ---- theme
  var savedTheme = localStorage.getItem('catprep.v1.theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  var themeBtn = document.getElementById('themeBtn');
  function syncThemeBtn() { var dark = document.documentElement.getAttribute('data-theme') === 'dark'; var ic = window.CatIcons ? window.CatIcons.icon(dark ? 'sun' : 'moon') : ''; themeBtn.innerHTML = ic + '<span id="themeLabel">' + (dark ? 'Light' : 'Dark') + '</span>'; }
  themeBtn.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next); localStorage.setItem('catprep.v1.theme', next); syncThemeBtn();
  }); syncThemeBtn();

  // ---- sound toggle (header button + Settings row, same state)
  function syncSoundBtn() {
    var muted = fb() ? fb().isMuted() : false;
    var btn = document.getElementById('soundBtn');
    if (btn) { var ic = window.CatIcons ? window.CatIcons.icon(muted ? 'volume-x' : 'volume-2') : ''; btn.innerHTML = ic + '<span id="soundLabel">' + (muted ? 'Muted' : 'Sound') + '</span>'; }
    var t = document.getElementById('soundToggleBtn');
    if (t) t.textContent = muted ? 'Turn sound on' : 'Turn sound off';
  }
  var soundBtn = document.getElementById('soundBtn');
  if (soundBtn) soundBtn.addEventListener('click', function () { if (fb()) { var m = fb().toggleMute(); if (!m) fb().click(); } syncSoundBtn(); });
  syncSoundBtn();
  // Soft click only on primary buttons, not on every tap.
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button.btn:not(.secondary)') : null;
    if (b && fb()) fb().click();
  });

  // ---- Supabase: hide the setup box when the app is already configured
  try {
    if (window.CatSupabase && window.CatSupabase.isConfigured()) {
      var setupEl = document.getElementById('supabaseSetup');
      if (setupEl) setupEl.style.display = 'none';
      var noteEl = document.getElementById('supabaseNote');
      if (noteEl) noteEl.textContent = 'Supabase connected. Log in or sign up, and your progress will sync across phone and laptop.';
    }
  } catch (e) { /* offline mode: keep the setup box visible */ }

  // ---- auth gating: one mode at a time (login / signup / magic).
  // The mode tabs switch the whole form: magic hides the password fields,
  // signup shows confirm-password. authAction(kind) keeps its old kinds.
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
    document.getElementById('app').classList.remove('hidden');
    document.getElementById('logoutBtn').style.display = '';
    document.getElementById('logoutBtn').onclick = async function () { await window.CatSupabase.signOut(); location.reload(); };
    S.pullFromSupabase().then(function () { renderHome(); });
    renderHome();
  }
  // One big status area (not small muted text). tone: info | success | error.
  function setAuthStatus(msg, tone) {
    var el = document.getElementById('authMsg');
    el.textContent = msg || '';
    el.className = 'auth-status ' + (tone || 'info');
    if (!msg) el.classList.add('hidden');
  }
  function showAuth(msg, tone) {
    document.getElementById('authScreen').classList.remove('hidden');
    document.getElementById('app').classList.add('hidden');
    if (msg) setAuthStatus(msg, tone || 'info');
  }
  async function authAction(kind) {
    var email = document.getElementById('authEmail').value.trim();
    var pass = document.getElementById('authPass').value;
    var pass2 = document.getElementById('authPass2').value;
    // Magic link is passwordless: email only. Log in / sign up need a password.
    if (!email) { setAuthStatus('Enter your email first.', 'error'); if (fb()) fb().authError(); return; }
    if (kind !== 'magic' && (!pass || pass.length < 6)) { setAuthStatus('Enter a password of at least 6 characters.', 'error'); if (fb()) fb().authError(); return; }
    if (kind === 'signup' && pass !== pass2) { setAuthStatus('The two passwords do not match — type the same password in both boxes.', 'error'); if (fb()) fb().authError(); return; }
    // Progress lives in the button itself; mode tabs stay usable.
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
      if (kind === 'signup') { setAuthStatus('Account created for ' + email + '. Now check your email and click the confirmation link, then come back here and tap Log in with the same password. Check Spam if you do not see it.', 'success'); if (fb()) fb().authSuccess(); return; }
      if (kind === 'magic') { setAuthStatus('Magic link sent to ' + email + '. Open your email and tap the link — it logs you straight in, no password needed. It expires in 1 hour. Check Spam if you do not see it.', 'success'); if (fb()) fb().authSuccess(); return; }
      if (fb()) fb().authSuccess();
      showApp(r.data.user);
    } catch (e) { setAuthStatus(e.message || 'Supabase is not set up yet. Add your URL and anon key in Settings, or use the app offline — see README.', 'error'); if (fb()) fb().authError(); }
    finally { submit.disabled = false; submit.textContent = AUTH_COPY[authMode].submit; }
  }
  document.getElementById('authSubmit').addEventListener('click', function () { authAction(authMode); });
  // Enter key submits the visible mode.
  ['authEmail', 'authPass', 'authPass2'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); authAction(authMode); } });
  });

  // PWA: installable + offline app shell. Same origin and https/localhost
  // only; if registration fails, the site works exactly as before.
  // Supabase login is never cached (see sw.js) — offline, the app falls
  // back to its existing localStorage mode.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline PWA is optional */ });
    });
  }

  // Boot: if Supabase is configured and a session exists, go straight in.
  // If not configured, the auth screen still shows, with offline use explained.
  (async function boot() {
    window.CatSupabase.init();
    // When a magic-link / confirmation link lands back here, Supabase
    // picks up the session from the URL — show the app as soon as it does,
    // instead of leaving the user staring at the login screen.
    try { window.CatSupabase.onAuthChange(function (u) { if (u) showApp(u); }); } catch (e) { /* auth not configured */ }
    var user = await window.CatSupabase.getUser();
    if (user) showApp(user); else showAuth('');
  })();
})();
