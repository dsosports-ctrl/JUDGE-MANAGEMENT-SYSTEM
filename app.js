(function () {
  'use strict';

  var STORAGE_JUDGES_KEY = 'jms_static_judges_v1';
  var STORAGE_PHOTOS_KEY = 'jms_static_photos_v1';

  var CONFIG = window.JMS_CONFIG || {
    GRADE_OPTIONS: ['A', 'B', 'C', 'D', 'E', 'Not Graded'],
    HARYANA_DISTRICTS: [],
    DUTY_OPTIONS: [],
  };

  var VIEW_LABELS = {
    dashboard: 'Dashboard',
    all: 'All Judges',
    grade: 'Grade Wise',
    category: 'Category',
    districts: 'Districts',
    idcard: 'ID Card',
  };

  var state = {
    judges: loadJudges(),
    photos: loadPhotos(),
    isModified: Boolean(safeGetStorage(STORAGE_JUDGES_KEY)),
    activeView: 'dashboard',
    selectedGrade: 'A',
    selectedCategory: 'All',
    selectedDistrict: 'Ambala',
    selectedIdCardJudge: 'HYJ-005',
    allSearch: '',
    colFilters: {
      id: '',
      name: '',
      district: '',
      grade: '',
      gender: '',
      level: '',
      phone: '',
      dob: '',
      email: '',
      passingYear: '',
      judging: '',
      duties: '',
    },
    pageSize: 50,
    page: 1,
    subSearch: '',
    idSearch: '',
    editingId: null,
    modalDuties: [],
  };

  function safeGetStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function safeSetStorage(key, val) {
    try {
      window.localStorage.setItem(key, val);
      return true;
    } catch (e) {
      return false;
    }
  }

  function safeRemoveStorage(key) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadJudges() {
    try {
      var raw = safeGetStorage(STORAGE_JUDGES_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return (window.INITIAL_JUDGES || []).slice();
  }

  function loadPhotos() {
    try {
      var raw = safeGetStorage(STORAGE_PHOTOS_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function gradeClass(grade) {
    if (grade === 'A') return 'grade-A';
    if (grade === 'B') return 'grade-B';
    if (grade === 'C') return 'grade-C';
    if (grade === 'D') return 'grade-D';
    if (grade === 'E') return 'grade-E';
    return 'grade-NG';
  }

  function computeSummary(judges) {
    var districts = new Set();
    var stats = {
      total: judges.length,
      districtsCount: 0,
      male: 0,
      female: 0,
      experienced: 0,
      fresher: 0,
      gradeA: 0,
      gradeB: 0,
      gradeC: 0,
      gradeD: 0,
      gradeE: 0,
      notGraded: 0,
      judgingYes: 0,
    };

    for (var i = 0; i < judges.length; i++) {
      var j = judges[i];
      if (j.district) districts.add(j.district);
      if (j.gender === 'Male') stats.male++;
      else if (j.gender === 'Female') stats.female++;
      if (j.level === 'Experienced') stats.experienced++;
      else if (j.level === 'Fresher') stats.fresher++;
      if (j.grade === 'A') stats.gradeA++;
      else if (j.grade === 'B') stats.gradeB++;
      else if (j.grade === 'C') stats.gradeC++;
      else if (j.grade === 'D') stats.gradeD++;
      else if (j.grade === 'E') stats.gradeE++;
      else stats.notGraded++;
      if (j.judging === 'Yes') stats.judgingYes++;
    }

    stats.districtsCount = districts.size;
    return stats;
  }

  function computeDistrictBreakdown(judges) {
    var namesSet = new Set(CONFIG.HARYANA_DISTRICTS);
    judges.forEach(function (j) {
      if (j.district) namesSet.add(j.district);
    });
    var names = Array.from(namesSet).sort(function (a, b) {
      return a.localeCompare(b);
    });

    return names.map(function (district) {
      var row = {
        district: district,
        total: 0,
        male: 0,
        female: 0,
        gradeA: 0,
        gradeB: 0,
        gradeC: 0,
        gradeD: 0,
        gradeE: 0,
        notGraded: 0,
        experienced: 0,
        fresher: 0,
      };
      judges.forEach(function (j) {
        if (j.district !== district) return;
        row.total++;
        if (j.gender === 'Male') row.male++;
        else if (j.gender === 'Female') row.female++;
        if (j.grade === 'A') row.gradeA++;
        else if (j.grade === 'B') row.gradeB++;
        else if (j.grade === 'C') row.gradeC++;
        else if (j.grade === 'D') row.gradeD++;
        else if (j.grade === 'E') row.gradeE++;
        else row.notGraded++;
        if (j.level === 'Experienced') row.experienced++;
        else if (j.level === 'Fresher') row.fresher++;
      });
      return row;
    });
  }

  function exportCsv(rows, filename) {
    var headers = [
      'Judge ID',
      'Name',
      'District',
      'Grade',
      'Gender',
      'Level',
      'Phone',
      'Date of Birth',
      'Email',
      'Passing Year',
      'Judging',
      'Duties',
    ];
    function csvCell(v) {
      var s = String(v == null ? '' : v);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    var lines = [headers.join(',')];
    rows.forEach(function (j) {
      lines.push(
        [
          j.id,
          j.name,
          j.district,
          j.grade,
          j.gender,
          j.level,
          j.phone,
          j.dob,
          j.email,
          j.passingYear,
          j.judging,
          j.duties,
        ]
          .map(csvCell)
          .join(',')
      );
    });
    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 500);
  }

  function renderSidebar() {
    var stats = computeSummary(state.judges);
    document.getElementById('quickStats').innerHTML = [
      '<div class="quick-stat-row"><dt>Total Judges</dt><dd>' + stats.total + '</dd></div>',
      '<div class="quick-stat-row"><dt>Districts</dt><dd>' + stats.districtsCount + '</dd></div>',
      '<div class="quick-stat-row"><dt>Male</dt><dd>' + stats.male + '</dd></div>',
      '<div class="quick-stat-row"><dt>Female</dt><dd>' + stats.female + '</dd></div>',
      '<div class="quick-stat-row"><dt>Experienced</dt><dd class="emerald">' + stats.experienced + '</dd></div>',
      '<div class="quick-stat-row"><dt>Fresher</dt><dd class="amber">' + stats.fresher + '</dd></div>',
    ].join('');

    var footer = document.getElementById('sidebarFooter');
    footer.hidden = !state.isModified;

    var navBtns = document.querySelectorAll('#sidebarNav .nav-item');
    navBtns.forEach(function (btn) {
      if (btn.getAttribute('data-view') === state.activeView) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });

    document.getElementById('activeViewLabel').textContent = VIEW_LABELS[state.activeView] || 'Dashboard';
  }

  function navigateTo(view) {
    state.activeView = view;
    state.subSearch = '';
    closeMobileDrawer();
    render();
  }

  function renderDashboard(root) {
    var stats = computeSummary(state.judges);
    var districts = computeDistrictBreakdown(state.judges);
    var malePct = Math.round((stats.male / Math.max(1, stats.total)) * 100);
    var femalePct = Math.round((stats.female / Math.max(1, stats.total)) * 100);

    var gradeItems = [
      { label: 'Grade A', grade: 'A', count: stats.gradeA, cls: 'grade-A' },
      { label: 'Grade B', grade: 'B', count: stats.gradeB, cls: 'grade-B' },
      { label: 'Grade C', grade: 'C', count: stats.gradeC, cls: 'grade-C' },
      { label: 'Grade D', grade: 'D', count: stats.gradeD, cls: 'grade-D' },
      { label: 'Grade E', grade: 'E', count: stats.gradeE, cls: 'grade-E' },
      { label: 'Not Graded', grade: 'Not Graded', count: stats.notGraded, cls: 'grade-NG' },
    ];

    var catItems = [
      { label: 'Male', cat: 'Male', count: stats.male, sub: malePct + '% of panel' },
      { label: 'Female', cat: 'Female', count: stats.female, sub: femalePct + '% of panel' },
      { label: 'Experienced', cat: 'Experienced', count: stats.experienced, sub: 'Active & senior roster' },
      { label: 'Fresher', cat: 'Fresher', count: stats.fresher, sub: 'Newly qualified' },
    ];

    root.innerHTML =
      '<div class="view-stack">' +
      '  <div class="view-header">' +
      '    <div>' +
      '      <h1 class="view-title">Registry Overview</h1>' +
      '      <p class="view-subtitle">Click any summary block or district row to drill down into the filtered roster.</p>' +
      '    </div>' +
      '    <div class="section-hint tabular-nums">' + stats.total + ' Judges · ' + stats.districtsCount + ' Districts · ' + stats.judgingYes + ' Active Judging</div>' +
      '  </div>' +
      '  <div class="grid-3">' +
      '    <button type="button" class="kpi-card" data-dash-go="all">' +
      '      <div class="kpi-label"><span>Total Judges</span><span>↗</span></div>' +
      '      <div class="kpi-value">' + stats.total + '</div>' +
      '      <div class="kpi-sub">View complete 12-column registry</div>' +
      '    </button>' +
      '    <button type="button" class="kpi-card" data-dash-go="districts">' +
      '      <div class="kpi-label"><span>Districts Covered</span><span>↗</span></div>' +
      '      <div class="kpi-value">' + stats.districtsCount + '</div>' +
      '      <div class="kpi-sub">Haryana state district panels</div>' +
      '    </button>' +
      '    <button type="button" class="kpi-card is-dark" data-dash-go="idcard">' +
      '      <div class="kpi-label"><span>Official ID Cards</span><span>↗</span></div>' +
      '      <div class="kpi-value" style="font-size:22px;font-family:var(--font-display)">Generate &amp; Print</div>' +
      '      <div class="kpi-sub">Official Judge Identity Cards</div>' +
      '    </button>' +
      '  </div>' +
      '  <section>' +
      '    <div class="section-header-row"><h2 class="section-title">Grade Distribution</h2><span class="section-hint">Select a grade to open Grade Wise view</span></div>' +
      '    <div class="grid-6">' +
      gradeItems
        .map(function (g) {
          return (
            '<button type="button" class="kpi-card" data-dash-grade="' + esc(g.grade) + '">' +
            '  <div class="kpi-label"><span>' + esc(g.label) + '</span><span>↗</span></div>' +
            '  <div class="kpi-value ' + g.cls + '">' + g.count + '</div>' +
            '</button>'
          );
        })
        .join('') +
      '    </div>' +
      '  </section>' +
      '  <section>' +
      '    <div class="section-header-row"><h2 class="section-title">Gender &amp; Experience Categories</h2><span class="section-hint">Select a category to filter judges</span></div>' +
      '    <div class="grid-4">' +
      catItems
        .map(function (c) {
          return (
            '<button type="button" class="kpi-card" data-dash-cat="' + esc(c.cat) + '">' +
            '  <div class="kpi-label"><span>' + esc(c.label) + '</span><span>↗</span></div>' +
            '  <div class="kpi-value">' + c.count + '</div>' +
            '  <div class="kpi-sub">' + esc(c.sub) + '</div>' +
            '</button>'
          );
        })
        .join('') +
      '    </div>' +
      '  </section>' +
      '  <section class="table-card">' +
      '    <div class="table-card-head">' +
      '      <div><h2 class="section-title">District-Wise Summary Matrix</h2><p class="section-hint" style="margin:2px 0 0">Click any district row to view its judges roster.</p></div>' +
      '      <button type="button" class="btn-secondary" data-dash-go="districts">Open Districts Directory</button>' +
      '    </div>' +
      '    <div class="table-scroll">' +
      '      <table class="data-table">' +
      '        <thead><tr class="head-row-light">' +
      '          <th>District</th><th class="num">Total</th><th class="num">Male</th><th class="num">Female</th>' +
      '          <th class="num">A</th><th class="num">B</th><th class="num">C</th><th class="num">D</th><th class="num">E</th>' +
      '          <th class="num">Not Gr.</th><th class="num">Exp.</th><th class="num">Fresher</th>' +
      '        </tr></thead>' +
      '        <tbody>' +
      districts
        .map(function (d) {
          return (
            '<tr class="clickable-row" data-dash-district="' + esc(d.district) + '">' +
            '  <td style="font-weight:600">▸ ' + esc(d.district) + '</td>' +
            '  <td class="num" style="font-weight:700">' + d.total + '</td>' +
            '  <td class="num">' + (d.male || '-') + '</td>' +
            '  <td class="num">' + (d.female || '-') + '</td>' +
            '  <td class="num grade-A">' + (d.gradeA || '-') + '</td>' +
            '  <td class="num grade-B">' + (d.gradeB || '-') + '</td>' +
            '  <td class="num grade-C">' + (d.gradeC || '-') + '</td>' +
            '  <td class="num grade-D">' + (d.gradeD || '-') + '</td>' +
            '  <td class="num grade-E">' + (d.gradeE || '-') + '</td>' +
            '  <td class="num grade-NG">' + (d.notGraded || '-') + '</td>' +
            '  <td class="num">' + (d.experienced || '-') + '</td>' +
            '  <td class="num">' + (d.fresher || '-') + '</td>' +
            '</tr>'
          );
        })
        .join('') +
      '        </tbody>' +
      '        <tfoot><tr>' +
      '          <td>TOTAL (' + districts.length + ' Districts)</td>' +
      '          <td class="num">' + stats.total + '</td><td class="num">' + stats.male + '</td><td class="num">' + stats.female + '</td>' +
      '          <td class="num">' + stats.gradeA + '</td><td class="num">' + stats.gradeB + '</td><td class="num">' + stats.gradeC + '</td>' +
      '          <td class="num">' + stats.gradeD + '</td><td class="num">' + stats.gradeE + '</td><td class="num">' + stats.notGraded + '</td>' +
      '          <td class="num">' + stats.experienced + '</td><td class="num">' + stats.fresher + '</td>' +
      '        </tr></tfoot>' +
      '      </table>' +
      '    </div>' +
      '  </section>' +
      '</div>';

    root.querySelectorAll('[data-dash-go]').forEach(function (el) {
      el.addEventListener('click', function () {
        navigateTo(el.getAttribute('data-dash-go'));
      });
    });
    root.querySelectorAll('[data-dash-grade]').forEach(function (el) {
      el.addEventListener('click', function () {
        state.selectedGrade = el.getAttribute('data-dash-grade');
        navigateTo('grade');
      });
    });
    root.querySelectorAll('[data-dash-cat]').forEach(function (el) {
      el.addEventListener('click', function () {
        state.selectedCategory = el.getAttribute('data-dash-cat');
        navigateTo('category');
      });
    });
    root.querySelectorAll('[data-dash-district]').forEach(function (el) {
      el.addEventListener('click', function () {
        state.selectedDistrict = el.getAttribute('data-dash-district');
        navigateTo('districts');
      });
    });
  }

  function getFilteredAllJudges() {
    var q = state.allSearch.trim().toLowerCase();
    var cf = state.colFilters;
    return state.judges.filter(function (j) {
      if (q) {
        var hay = [j.id, j.name, j.district, j.grade, j.gender, j.level, j.phone, j.dob, j.email, j.passingYear, j.judging, j.duties]
          .join(' ')
          .toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      if (cf.id && j.id.toLowerCase().indexOf(cf.id.toLowerCase()) === -1) return false;
      if (cf.name && j.name.toLowerCase().indexOf(cf.name.toLowerCase()) === -1) return false;
      if (cf.district && j.district !== cf.district) return false;
      if (cf.grade && j.grade !== cf.grade) return false;
      if (cf.gender && j.gender !== cf.gender) return false;
      if (cf.level && j.level !== cf.level) return false;
      if (cf.phone && j.phone.toLowerCase().indexOf(cf.phone.toLowerCase()) === -1) return false;
      if (cf.dob && j.dob.toLowerCase().indexOf(cf.dob.toLowerCase()) === -1) return false;
      if (cf.email && j.email.toLowerCase().indexOf(cf.email.toLowerCase()) === -1) return false;
      if (cf.passingYear === '__BLANK__' && j.passingYear !== '') return false;
      if (cf.passingYear && cf.passingYear !== '__BLANK__' && j.passingYear !== cf.passingYear) return false;
      if (cf.judging && j.judging !== cf.judging) return false;
      if (cf.duties && j.duties.toLowerCase().indexOf(cf.duties.toLowerCase()) === -1) return false;
      return true;
    });
  }

  function renderAllJudges(root) {
    var uniqueDistricts = Array.from(new Set(state.judges.map(function (j) { return j.district; }))).sort();
    var uniqueYears = Array.from(new Set(state.judges.map(function (j) { return j.passingYear; }).filter(Boolean))).sort().reverse();
    var cf = state.colFilters;

    root.innerHTML =
      '<div class="view-stack" style="gap:16px">' +
      '  <div class="view-header">' +
      '    <div>' +
      '      <h1 class="view-title">All Judges Directory</h1>' +
      '      <p id="allCountSubtitle" class="view-subtitle tabular-nums"></p>' +
      '    </div>' +
      '    <div class="toolbar-actions">' +
      '      <input id="allGlobalSearch" type="text" class="search-input" value="' + esc(state.allSearch) + '" placeholder="Search name, ID, phone, duty..." aria-label="Global search" />' +
      '      <button type="button" id="allClearBtn" class="btn-secondary" hidden>Clear Filters</button>' +
      '      <button type="button" id="allExportBtn" class="btn-secondary">Export CSV</button>' +
      '      <button type="button" id="allAddBtn" class="btn-primary">+ Add Judge</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="table-card">' +
      '    <div class="table-scroll">' +
      '      <table class="data-table">' +
      '        <thead>' +
      '          <tr class="head-row">' +
      '            <th>Judge ID</th><th>Name</th><th>District</th><th>Grade</th><th>Gender</th><th>Level</th>' +
      '            <th>Phone</th><th>Date of Birth</th><th>Email</th><th>Passing Year</th><th>Judging</th><th>Duties</th>' +
      '            <th style="text-align:right">Actions</th>' +
      '          </tr>' +
      '          <tr class="filter-row">' +
      '            <th><input class="col-filter" data-col="id" value="' + esc(cf.id) + '" placeholder="ID..." /></th>' +
      '            <th><input class="col-filter" data-col="name" value="' + esc(cf.name) + '" placeholder="Name..." /></th>' +
      '            <th><select class="col-filter" data-col="district"><option value="">All</option>' +
      uniqueDistricts.map(function (d) { return '<option value="' + esc(d) + '"' + (cf.district === d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') +
      '</select></th>' +
      '            <th><select class="col-filter" data-col="grade"><option value="">All</option>' +
      CONFIG.GRADE_OPTIONS.map(function (g) { return '<option value="' + esc(g) + '"' + (cf.grade === g ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') +
      '</select></th>' +
      '            <th><select class="col-filter" data-col="gender"><option value="">All</option><option value="Male"' + (cf.gender === 'Male' ? ' selected' : '') + '>Male</option><option value="Female"' + (cf.gender === 'Female' ? ' selected' : '') + '>Female</option></select></th>' +
      '            <th><select class="col-filter" data-col="level"><option value="">All</option><option value="Experienced"' + (cf.level === 'Experienced' ? ' selected' : '') + '>Experienced</option><option value="Fresher"' + (cf.level === 'Fresher' ? ' selected' : '') + '>Fresher</option></select></th>' +
      '            <th><input class="col-filter" data-col="phone" value="' + esc(cf.phone) + '" placeholder="Phone..." /></th>' +
      '            <th><input class="col-filter" data-col="dob" value="' + esc(cf.dob) + '" placeholder="DOB..." /></th>' +
      '            <th><input class="col-filter" data-col="email" value="' + esc(cf.email) + '" placeholder="Email..." /></th>' +
      '            <th><select class="col-filter" data-col="passingYear"><option value="">All</option>' +
      uniqueYears.map(function (y) { return '<option value="' + esc(y) + '"' + (cf.passingYear === y ? ' selected' : '') + '>' + esc(y) + '</option>'; }).join('') +
      '<option value="__BLANK__"' + (cf.passingYear === '__BLANK__' ? ' selected' : '') + '>Not Listed</option></select></th>' +
      '            <th><select class="col-filter" data-col="judging"><option value="">All</option><option value="Yes"' + (cf.judging === 'Yes' ? ' selected' : '') + '>Yes</option><option value="No"' + (cf.judging === 'No' ? ' selected' : '') + '>No</option></select></th>' +
      '            <th><input class="col-filter" data-col="duties" value="' + esc(cf.duties) + '" placeholder="Duties..." /></th>' +
      '            <th></th>' +
      '          </tr>' +
      '        </thead>' +
      '        <tbody id="allJudgesTbody"></tbody>' +
      '      </table>' +
      '    </div>' +
      '    <div class="table-footer">' +
      '      <div style="display:flex;align-items:center;gap:8px">' +
      '        <span>Rows per page:</span>' +
      '        <select id="allPageSize" class="page-select">' +
      '          <option value="25">25</option><option value="50">50</option><option value="100">100</option><option value="0">All</option>' +
      '        </select>' +
      '      </div>' +
      '      <div class="pagination-controls tabular-nums">' +
      '        <span id="allPageInfo"></span>' +
      '        <button type="button" id="allPrevBtn" class="btn-secondary">Prev</button>' +
      '        <button type="button" id="allNextBtn" class="btn-secondary">Next</button>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    var pageSizeSelect = document.getElementById('allPageSize');
    pageSizeSelect.value = String(state.pageSize);

    function updateRowsOnly() {
      var filtered = getFilteredAllJudges();
      var totalPages = state.pageSize === 0 ? 1 : Math.max(1, Math.ceil(filtered.length / state.pageSize));
      if (state.page > totalPages) state.page = totalPages;
      var visible = state.pageSize === 0 ? filtered : filtered.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);

      var hasFilter =
        state.allSearch.trim().length > 0 ||
        Object.keys(state.colFilters).some(function (k) { return state.colFilters[k].trim().length > 0; });

      document.getElementById('allClearBtn').hidden = !hasFilter;
      document.getElementById('allCountSubtitle').textContent =
        'Showing ' + filtered.length + ' of ' + state.judges.length + ' judges · Filter available on every column';
      document.getElementById('allPageInfo').textContent = 'Page ' + state.page + ' of ' + totalPages;
      document.getElementById('allPrevBtn').disabled = state.page <= 1;
      document.getElementById('allNextBtn').disabled = state.page >= totalPages;

      var tbody = document.getElementById('allJudgesTbody');
      if (visible.length === 0) {
        tbody.innerHTML = '<tr><td colspan="13" class="empty-cell">No judges match the active filters.</td></tr>';
        return;
      }

      tbody.innerHTML = visible
        .map(function (j) {
          return (
            '<tr>' +
            '  <td class="mono" style="font-weight:600">' + esc(j.id) + '</td>' +
            '  <td style="font-weight:500">' + esc(j.name) + '</td>' +
            '  <td>' + esc(j.district) + '</td>' +
            '  <td class="' + gradeClass(j.grade) + '">' + esc(j.grade) + '</td>' +
            '  <td>' + esc(j.gender) + '</td>' +
            '  <td>' + esc(j.level) + '</td>' +
            '  <td class="mono">' + esc(j.phone) + '</td>' +
            '  <td class="mono">' + esc(j.dob) + '</td>' +
            '  <td class="truncate-cell" title="' + esc(j.email) + '">' + esc(j.email) + '</td>' +
            '  <td class="mono">' + esc(j.passingYear || '—') + '</td>' +
            '  <td class="' + (j.judging === 'Yes' ? 'yes-text' : 'no-text') + '">' + esc(j.judging) + '</td>' +
            '  <td class="truncate-cell" title="' + esc(j.duties) + '">' + esc(j.duties || '—') + '</td>' +
            '  <td style="text-align:right"><div class="row-actions">' +
            '    <button type="button" class="btn-mini" data-idcard="' + esc(j.id) + '">ID</button>' +
            '    <button type="button" class="btn-mini ghost" data-edit="' + esc(j.id) + '">Edit</button>' +
            '  </div></td>' +
            '</tr>'
          );
        })
        .join('');

      tbody.querySelectorAll('[data-idcard]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.selectedIdCardJudge = btn.getAttribute('data-idcard');
          navigateTo('idcard');
        });
      });
      tbody.querySelectorAll('[data-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          openJudgeModal(btn.getAttribute('data-edit'));
        });
      });
    }

    document.getElementById('allGlobalSearch').addEventListener('input', function (e) {
      state.allSearch = e.target.value;
      state.page = 1;
      updateRowsOnly();
    });

    root.querySelectorAll('.col-filter').forEach(function (el) {
      var ev = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(ev, function () {
        state.colFilters[el.getAttribute('data-col')] = el.value;
        state.page = 1;
        updateRowsOnly();
      });
    });

    document.getElementById('allClearBtn').addEventListener('click', function () {
      state.allSearch = '';
      Object.keys(state.colFilters).forEach(function (k) { state.colFilters[k] = ''; });
      state.page = 1;
      renderAllJudges(root);
    });

    document.getElementById('allExportBtn').addEventListener('click', function () {
      var rows = getFilteredAllJudges();
      exportCsv(rows, 'JMS_Judges_' + rows.length + '.csv');
    });

    document.getElementById('allAddBtn').addEventListener('click', function () {
      openJudgeModal(null);
    });

    pageSizeSelect.addEventListener('change', function (e) {
      state.pageSize = Number(e.target.value);
      state.page = 1;
      updateRowsOnly();
    });

    document.getElementById('allPrevBtn').addEventListener('click', function () {
      if (state.page > 1) {
        state.page--;
        updateRowsOnly();
      }
    });

    document.getElementById('allNextBtn').addEventListener('click', function () {
      state.page++;
      updateRowsOnly();
    });

    updateRowsOnly();
  }

  function renderCompactTableRows(tbodyEl, rows) {
    if (rows.length === 0) {
      tbodyEl.innerHTML = '<tr><td colspan="12" class="empty-cell">No judges match the current selection.</td></tr>';
      return;
    }
    tbodyEl.innerHTML = rows
      .map(function (j) {
        return (
          '<tr>' +
          '  <td class="mono" style="font-weight:600">' + esc(j.id) + '</td>' +
          '  <td style="font-weight:500">' + esc(j.name) + '</td>' +
          '  <td>' + esc(j.district) + '</td>' +
          '  <td class="' + gradeClass(j.grade) + '">' + esc(j.grade) + '</td>' +
          '  <td>' + esc(j.gender) + '</td>' +
          '  <td>' + esc(j.level) + '</td>' +
          '  <td class="mono">' + esc(j.phone) + '</td>' +
          '  <td class="mono">' + esc(j.dob) + '</td>' +
          '  <td class="mono">' + esc(j.passingYear || '—') + '</td>' +
          '  <td class="' + (j.judging === 'Yes' ? 'yes-text' : 'no-text') + '">' + esc(j.judging) + '</td>' +
          '  <td class="truncate-cell" title="' + esc(j.duties) + '">' + esc(j.duties || '—') + '</td>' +
          '  <td style="text-align:right"><div class="row-actions">' +
          '    <button type="button" class="btn-mini" data-idcard="' + esc(j.id) + '">ID</button>' +
          '    <button type="button" class="btn-mini ghost" data-edit="' + esc(j.id) + '">Edit</button>' +
          '  </div></td>' +
          '</tr>'
        );
      })
      .join('');

    tbodyEl.querySelectorAll('[data-idcard]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedIdCardJudge = btn.getAttribute('data-idcard');
        navigateTo('idcard');
      });
    });
    tbodyEl.querySelectorAll('[data-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openJudgeModal(btn.getAttribute('data-edit'));
      });
    });
  }

  function compactTableHtml(tbodyId) {
    return (
      '<div class="table-card"><div class="table-scroll"><table class="data-table">' +
      '<thead><tr class="head-row">' +
      '<th>Judge ID</th><th>Name</th><th>District</th><th>Grade</th><th>Gender</th><th>Level</th>' +
      '<th>Phone</th><th>Date of Birth</th><th>Passing Year</th><th>Judging</th><th>Duties</th><th style="text-align:right">Actions</th>' +
      '</tr></thead><tbody id="' + tbodyId + '"></tbody></table></div></div>'
    );
  }

  function renderGradeWise(root) {
    var counts = {};
    CONFIG.GRADE_OPTIONS.forEach(function (g) { counts[g] = 0; });
    state.judges.forEach(function (j) { counts[j.grade] = (counts[j.grade] || 0) + 1; });

    function getRows() {
      var q = state.subSearch.trim().toLowerCase();
      return state.judges.filter(function (j) {
        if (j.grade !== state.selectedGrade) return false;
        if (!q) return true;
        return (j.id + ' ' + j.name + ' ' + j.district + ' ' + j.phone).toLowerCase().indexOf(q) !== -1;
      });
    }

    root.innerHTML =
      '<div class="view-stack">' +
      '  <div class="view-header">' +
      '    <div><h1 class="view-title">Grade-Wise Panel</h1><p id="subCount" class="view-subtitle tabular-nums"></p></div>' +
      '    <div class="toolbar-actions">' +
      '      <input id="subSearchInput" type="text" class="search-input" value="' + esc(state.subSearch) + '" placeholder="Search in grade..." />' +
      '      <button type="button" id="subExportBtn" class="btn-secondary">Export CSV</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="grid-6">' +
      CONFIG.GRADE_OPTIONS.map(function (g) {
        var active = g === state.selectedGrade;
        var pct = Math.round(((counts[g] || 0) / Math.max(1, state.judges.length)) * 100);
        return (
          '<button type="button" class="kpi-card' + (active ? ' is-selected' : '') + '" data-grade="' + esc(g) + '">' +
          '  <div class="kpi-label"><span>' + (g === 'Not Graded' ? 'Not Graded' : 'Grade ' + g) + '</span></div>' +
          '  <div class="kpi-value">' + (counts[g] || 0) + '</div>' +
          '  <div class="kpi-sub tabular-nums">' + pct + '% of total</div>' +
          '</button>'
        );
      }).join('') +
      '  </div>' +
      compactTableHtml('gradeTbody') +
      '</div>';

    function update() {
      var rows = getRows();
      var lbl = state.selectedGrade === 'Not Graded' ? 'Not Graded' : 'Grade ' + state.selectedGrade;
      document.getElementById('subCount').textContent = lbl + ' · ' + rows.length + ' judges shown';
      renderCompactTableRows(document.getElementById('gradeTbody'), rows);
    }

    root.querySelectorAll('[data-grade]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedGrade = btn.getAttribute('data-grade');
        renderGradeWise(root);
      });
    });
    document.getElementById('subSearchInput').addEventListener('input', function (e) {
      state.subSearch = e.target.value;
      update();
    });
    document.getElementById('subExportBtn').addEventListener('click', function () {
      exportCsv(getRows(), 'JMS_Grade_' + state.selectedGrade.replace(/\s+/g, '_') + '.csv');
    });
    update();
  }

  function renderCategory(root) {
    var stats = computeSummary(state.judges);
    var cats = [
      { id: 'All', label: 'All Judges', count: stats.total, sub: 'Complete registry' },
      { id: 'Male', label: 'Male', count: stats.male, sub: 'Gender category' },
      { id: 'Female', label: 'Female', count: stats.female, sub: 'Gender category' },
      { id: 'Experienced', label: 'Experienced', count: stats.experienced, sub: 'Experience level' },
      { id: 'Fresher', label: 'Fresher', count: stats.fresher, sub: 'Experience level' },
    ];

    function getRows() {
      var q = state.subSearch.trim().toLowerCase();
      return state.judges.filter(function (j) {
        if (state.selectedCategory === 'Male' && j.gender !== 'Male') return false;
        if (state.selectedCategory === 'Female' && j.gender !== 'Female') return false;
        if (state.selectedCategory === 'Experienced' && j.level !== 'Experienced') return false;
        if (state.selectedCategory === 'Fresher' && j.level !== 'Fresher') return false;
        if (!q) return true;
        return (j.id + ' ' + j.name + ' ' + j.district + ' ' + j.duties).toLowerCase().indexOf(q) !== -1;
      });
    }

    root.innerHTML =
      '<div class="view-stack">' +
      '  <div class="view-header">' +
      '    <div><h1 class="view-title">Category Filter</h1><p id="catCount" class="view-subtitle tabular-nums"></p></div>' +
      '    <div class="toolbar-actions">' +
      '      <input id="catSearchInput" type="text" class="search-input" value="' + esc(state.subSearch) + '" placeholder="Search in category..." />' +
      '      <button type="button" id="catExportBtn" class="btn-secondary">Export CSV</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="grid-5">' +
      cats.map(function (c) {
        var active = c.id === state.selectedCategory;
        return (
          '<button type="button" class="kpi-card' + (active ? ' is-selected' : '') + '" data-cat="' + esc(c.id) + '">' +
          '  <div class="kpi-label"><span>' + esc(c.label) + '</span></div>' +
          '  <div class="kpi-value">' + c.count + '</div>' +
          '  <div class="kpi-sub">' + esc(c.sub) + '</div>' +
          '</button>'
        );
      }).join('') +
      '  </div>' +
      compactTableHtml('catTbody') +
      '</div>';

    function update() {
      var rows = getRows();
      document.getElementById('catCount').textContent = state.selectedCategory + ' · ' + rows.length + ' judges shown';
      renderCompactTableRows(document.getElementById('catTbody'), rows);
    }

    root.querySelectorAll('[data-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedCategory = btn.getAttribute('data-cat');
        renderCategory(root);
      });
    });
    document.getElementById('catSearchInput').addEventListener('input', function (e) {
      state.subSearch = e.target.value;
      update();
    });
    document.getElementById('catExportBtn').addEventListener('click', function () {
      exportCsv(getRows(), 'JMS_Category_' + state.selectedCategory + '.csv');
    });
    update();
  }

  function renderDistricts(root) {
    var districts = computeDistrictBreakdown(state.judges);
    var active = districts.find(function (d) { return d.district === state.selectedDistrict; }) || districts[0];

    function getRows() {
      var q = state.subSearch.trim().toLowerCase();
      return state.judges.filter(function (j) {
        if (j.district !== active.district) return false;
        if (!q) return true;
        return (j.id + ' ' + j.name + ' ' + j.grade + ' ' + j.phone).toLowerCase().indexOf(q) !== -1;
      });
    }

    root.innerHTML =
      '<div class="view-stack">' +
      '  <div class="view-header">' +
      '    <div><h1 class="view-title">District Panels</h1><p id="distCount" class="view-subtitle tabular-nums"></p></div>' +
      '    <div class="toolbar-actions">' +
      '      <input id="distSearchInput" type="text" class="search-input" value="' + esc(state.subSearch) + '" placeholder="Search in district..." />' +
      '      <button type="button" id="distExportBtn" class="btn-secondary">Export CSV</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="district-box"><div class="district-grid">' +
      districts.map(function (d) {
        var isAct = d.district === active.district;
        return (
          '<button type="button" class="district-btn' + (isAct ? ' is-active' : '') + '" data-dist="' + esc(d.district) + '">' +
          '  <span>' + esc(d.district) + '</span>' +
          '  <span class="count">' + d.total + '</span>' +
          '</button>'
        );
      }).join('') +
      '  </div></div>' +
      compactTableHtml('distTbody') +
      '</div>';

    function update() {
      var rows = getRows();
      document.getElementById('distCount').textContent =
        active.district + ' · ' + rows.length + ' judges · Male ' + active.male + ' / Female ' + active.female +
        ' · Exp. ' + active.experienced + ' / Fresher ' + active.fresher;
      renderCompactTableRows(document.getElementById('distTbody'), rows);
    }

    root.querySelectorAll('[data-dist]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedDistrict = btn.getAttribute('data-dist');
        renderDistricts(root);
      });
    });
    document.getElementById('distSearchInput').addEventListener('input', function (e) {
      state.subSearch = e.target.value;
      update();
    });
    document.getElementById('distExportBtn').addEventListener('click', function () {
      exportCsv(getRows(), 'JMS_' + active.district.replace(/[^a-z0-9]+/gi, '_') + '.csv');
    });
    update();
  }

  function renderIdCard(root) {
    var idx = state.judges.findIndex(function (j) { return j.id === state.selectedIdCardJudge; });
    if (idx < 0) idx = 0;
    var judge = state.judges[idx];
    if (!judge) {
      root.innerHTML = '<div class="table-card" style="padding:40px;text-align:center">No judges available.</div>';
      return;
    }

    var q = state.idSearch.trim().toLowerCase();
    var filtered = q
      ? state.judges.filter(function (j) {
          return (j.id + ' ' + j.name + ' ' + j.district).toLowerCase().indexOf(q) !== -1;
        })
      : state.judges;

    var photoUrl = state.photos[judge.id] || '';
    var initial = (judge.name.trim().charAt(0) || 'J').toUpperCase();
    var gradeLabel = judge.grade === 'Not Graded' ? 'NOT GRADED' : 'GRADE ' + judge.grade;
    var bannerText = gradeLabel + ' · ' + judge.level.toUpperCase();

    root.innerHTML =
      '<div class="view-stack">' +
      '  <div class="view-header no-print">' +
      '    <div><h1 class="view-title">Official Judge ID Card</h1><p class="view-subtitle">Select any judge to preview, attach a photograph, or print the official credential card.</p></div>' +
      '    <div class="toolbar-actions">' +
      '      <button type="button" id="idEditBtn" class="btn-secondary">Edit Details</button>' +
      '      <button type="button" id="idPrintBtn" class="btn-primary">Print ID Card</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="idcard-layout">' +
      '    <div class="idcard-controls no-print">' +
      '      <div style="display:flex;align-items:center;justify-content:space-between">' +
      '        <h2 class="section-title">Select Judge</h2>' +
      '        <div style="display:flex;gap:4px">' +
      '          <button type="button" id="idPrevBtn" class="btn-secondary" aria-label="Previous judge">◀</button>' +
      '          <button type="button" id="idNextBtn" class="btn-secondary" aria-label="Next judge">▶</button>' +
      '        </div>' +
      '      </div>' +
      '      <input id="idSearchInput" type="text" class="search-input" value="' + esc(state.idSearch) + '" placeholder="Search ID, name, or district..." />' +
      '      <div class="form-field">' +
      '        <label for="idQuickSelect">Quick Jump (' + filtered.length + ' matches)</label>' +
      '        <select id="idQuickSelect">' +
      filtered.map(function (j) {
        return '<option value="' + esc(j.id) + '"' + (j.id === judge.id ? ' selected' : '') + '>' + esc(j.id + ' — ' + j.name + ' (' + j.district + ')') + '</option>';
      }).join('') +
      '        </select>' +
      '      </div>' +
      '      <div style="padding-top:12px;border-top:1px solid #f1f5f9">' +
      '        <div style="font-size:12px;font-weight:600;color:#334155;margin-bottom:8px">Judge Photograph (Optional)</div>' +
      '        <div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '          <input id="idPhotoFile" type="file" accept="image/*" hidden />' +
      '          <button type="button" id="idUploadBtn" class="btn-secondary">' + (photoUrl ? 'Replace Photo' : 'Upload Photo') + '</button>' +
      (photoUrl ? '<button type="button" id="idRemovePhotoBtn" class="btn-danger-soft">Remove</button>' : '') +
      '        </div>' +
      '      </div>' +
      '      <div class="picker-list">' +
      filtered.slice(0, 80).map(function (j) {
        return (
          '<button type="button" class="picker-item' + (j.id === judge.id ? ' is-selected' : '') + '" data-pick="' + esc(j.id) + '">' +
          '  <span><span class="mono" style="margin-right:8px;opacity:0.75">' + esc(j.id) + '</span>' + esc(j.name) + '</span>' +
          '  <span style="opacity:0.75">' + esc(j.district) + '</span>' +
          '</button>'
        );
      }).join('') +
      '      </div>' +
      '    </div>' +
      '    <div class="idcard-preview-wrap">' +
      '      <div class="id-card">' +
      '        <div class="id-card-header">' +
      '          <div class="id-card-org">HARYANA YOGASANA</div>' +
      '          <div class="id-card-doc">OFFICIAL JUDGE IDENTITY CARD</div>' +
      '        </div>' +
      '        <div class="id-card-gold">' + esc(judge.id) + '</div>' +
      '        <div class="id-card-hero">' +
      '          <div class="id-avatar">' + (photoUrl ? '<img src="' + esc(photoUrl) + '" alt="' + esc(judge.name) + ' portrait" />' : esc(initial)) + '</div>' +
      '          <div class="id-name">' + esc(judge.name) + '</div>' +
      '          <div class="id-banner' + (judge.grade === 'Not Graded' ? ' is-ng' : '') + '">' + esc(bannerText) + '</div>' +
      '        </div>' +
      '        <div class="id-details"><dl>' +
      '          <div class="id-detail-row"><dt>District</dt><dd>' + esc(judge.district) + '</dd></div>' +
      '          <div class="id-detail-row"><dt>Gender</dt><dd>' + esc(judge.gender) + '</dd></div>' +
      '          <div class="id-detail-row"><dt>Mobile</dt><dd class="mono">' + esc(judge.phone) + '</dd></div>' +
      '          <div class="id-detail-row"><dt>Date of Birth</dt><dd class="mono">' + esc(judge.dob) + '</dd></div>' +
      '          <div class="id-detail-row"><dt>Passing Year</dt><dd class="mono">' + esc(judge.passingYear || '—') + '</dd></div>' +
      '          <div class="id-detail-row"><dt>Judging</dt><dd>' + esc(judge.judging) + '</dd></div>' +
      '          <div class="id-detail-row"><dt>Duties</dt><dd style="font-size:12px">' + esc(judge.duties || '—') + '</dd></div>' +
      '        </dl></div>' +
      '        <div class="id-card-footer">' +
      '          <span>Signature: ____________</span>' +
      '          <span style="font-weight:600;color:#1e293b">Valid for Yogasana Championships</span>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    document.getElementById('idEditBtn').addEventListener('click', function () {
      openJudgeModal(judge.id);
    });
    document.getElementById('idPrintBtn').addEventListener('click', function () {
      window.print();
    });
    document.getElementById('idPrevBtn').addEventListener('click', function () {
      var prev = (idx - 1 + state.judges.length) % state.judges.length;
      state.selectedIdCardJudge = state.judges[prev].id;
      renderIdCard(root);
    });
    document.getElementById('idNextBtn').addEventListener('click', function () {
      var next = (idx + 1) % state.judges.length;
      state.selectedIdCardJudge = state.judges[next].id;
      renderIdCard(root);
    });
    document.getElementById('idSearchInput').addEventListener('input', function (e) {
      state.idSearch = e.target.value;
      renderIdCard(root);
      var inp = document.getElementById('idSearchInput');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
    document.getElementById('idQuickSelect').addEventListener('change', function (e) {
      state.selectedIdCardJudge = e.target.value;
      renderIdCard(root);
    });
    root.querySelectorAll('[data-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedIdCardJudge = btn.getAttribute('data-pick');
        renderIdCard(root);
      });
    });
    document.getElementById('idUploadBtn').addEventListener('click', function () {
      document.getElementById('idPhotoFile').click();
    });
    document.getElementById('idPhotoFile').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        if (typeof reader.result === 'string') {
          var nextPhotos = Object.assign({}, state.photos);
          nextPhotos[judge.id] = reader.result;
          if (!safeSetStorage(STORAGE_PHOTOS_KEY, JSON.stringify(nextPhotos))) {
            document.getElementById('idUploadBtn').textContent = 'Storage unavailable';
            return;
          }
          state.photos = nextPhotos;
          renderIdCard(root);
        }
      };
      reader.readAsDataURL(file);
    });
    var remBtn = document.getElementById('idRemovePhotoBtn');
    if (remBtn) {
      remBtn.addEventListener('click', function () {
        var nextPhotos = Object.assign({}, state.photos);
        delete nextPhotos[judge.id];
        if (!safeSetStorage(STORAGE_PHOTOS_KEY, JSON.stringify(nextPhotos))) {
          remBtn.textContent = 'Could not remove';
          return;
        }
        state.photos = nextPhotos;
        renderIdCard(root);
      });
    }
  }

  function nextSuggestedId() {
    var maxNum = state.judges.reduce(function (mx, j) {
      var m = /^HYJ-(\d+)$/i.exec(j.id);
      return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
    }, 0);
    return 'HYJ-' + String(maxNum + 1).padStart(3, '0');
  }

  function renderDutyChips() {
    var box = document.getElementById('dutyChips');
    var current = document.getElementById('fDuties').value
      .split(',')
      .map(function (s) { return s.trim(); })
      .filter(Boolean);

    box.innerHTML = CONFIG.DUTY_OPTIONS.map(function (d) {
      var active = current.indexOf(d) !== -1;
      return '<button type="button" class="duty-chip' + (active ? ' is-active' : '') + '" data-duty="' + esc(d) + '">' + esc(d) + '</button>';
    }).join('');

    box.querySelectorAll('[data-duty]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var val = btn.getAttribute('data-duty');
        var list = document.getElementById('fDuties').value
          .split(',')
          .map(function (s) { return s.trim(); })
          .filter(Boolean);
        var pos = list.indexOf(val);
        if (pos >= 0) list.splice(pos, 1);
        else list.push(val);
        document.getElementById('fDuties').value = list.join(', ');
        renderDutyChips();
      });
    });
  }

  function openJudgeModal(judgeId) {
    var modal = document.getElementById('judgeModal');
    var fDistrict = document.getElementById('fDistrict');
    var fGrade = document.getElementById('fGrade');
    fDistrict.innerHTML = CONFIG.HARYANA_DISTRICTS.map(function (d) {
      return '<option value="' + esc(d) + '">' + esc(d) + '</option>';
    }).join('');
    fGrade.innerHTML = CONFIG.GRADE_OPTIONS.map(function (g) {
      return '<option value="' + esc(g) + '">' + esc(g) + '</option>';
    }).join('');

    var existing = judgeId ? state.judges.find(function (j) { return j.id === judgeId; }) : null;
    state.editingId = existing ? existing.id : null;
    document.getElementById('formError').hidden = true;

    if (existing) {
      document.getElementById('modalTitle').textContent = 'Edit Judge · ' + existing.id;
      document.getElementById('saveJudgeBtn').textContent = 'Save Changes';
      document.getElementById('fId').value = existing.id;
      document.getElementById('fId').disabled = true;
      document.getElementById('fName').value = existing.name;
      fDistrict.value = existing.district;
      fGrade.value = existing.grade;
      document.getElementById('fGender').value = existing.gender;
      document.getElementById('fLevel').value = existing.level;
      document.getElementById('fPhone').value = existing.phone;
      document.getElementById('fDob').value = existing.dob;
      document.getElementById('fEmail').value = existing.email;
      document.getElementById('fPassingYear').value = existing.passingYear;
      document.getElementById('fJudging').value = existing.judging;
      document.getElementById('fDuties').value = existing.duties;
    } else {
      document.getElementById('modalTitle').textContent = 'Register New Judge';
      document.getElementById('saveJudgeBtn').textContent = 'Add Judge';
      document.getElementById('fId').value = nextSuggestedId();
      document.getElementById('fId').disabled = false;
      document.getElementById('fName').value = '';
      fDistrict.value = CONFIG.HARYANA_DISTRICTS[0] || 'Ambala';
      fGrade.value = 'Not Graded';
      document.getElementById('fGender').value = 'Male';
      document.getElementById('fLevel').value = 'Fresher';
      document.getElementById('fPhone').value = '';
      document.getElementById('fDob').value = '';
      document.getElementById('fEmail').value = '';
      document.getElementById('fPassingYear').value = '2026';
      document.getElementById('fJudging').value = 'Yes';
      document.getElementById('fDuties').value = '';
    }

    renderDutyChips();
    modal.hidden = false;
  }

  function closeJudgeModal() {
    document.getElementById('judgeModal').hidden = true;
    state.editingId = null;
  }

  function openMobileDrawer() {
    document.getElementById('sidebar').classList.add('is-open');
    document.getElementById('mobileBackdrop').hidden = false;
  }

  function closeMobileDrawer() {
    document.getElementById('sidebar').classList.remove('is-open');
    document.getElementById('mobileBackdrop').hidden = true;
  }

  function render() {
    renderSidebar();
    var root = document.getElementById('mainContent');
    if (state.activeView === 'dashboard') renderDashboard(root);
    else if (state.activeView === 'all') renderAllJudges(root);
    else if (state.activeView === 'grade') renderGradeWise(root);
    else if (state.activeView === 'category') renderCategory(root);
    else if (state.activeView === 'districts') renderDistricts(root);
    else if (state.activeView === 'idcard') renderIdCard(root);
  }

  // Event bindings
  document.querySelectorAll('#sidebarNav .nav-item').forEach(function (btn) {
    btn.addEventListener('click', function () {
      navigateTo(btn.getAttribute('data-view'));
    });
  });

  document.getElementById('openSidebarBtn').addEventListener('click', openMobileDrawer);
  document.getElementById('closeSidebarBtn').addEventListener('click', closeMobileDrawer);
  document.getElementById('mobileBackdrop').addEventListener('click', closeMobileDrawer);
  document.getElementById('addJudgeTopBtn').addEventListener('click', function () { openJudgeModal(null); });
  document.getElementById('closeModalBtn').addEventListener('click', closeJudgeModal);
  document.getElementById('cancelModalBtn').addEventListener('click', closeJudgeModal);
  document.getElementById('fDuties').addEventListener('input', renderDutyChips);

  document.getElementById('resetRegistryBtn').addEventListener('click', function () {
    if (!safeRemoveStorage(STORAGE_JUDGES_KEY)) {
      window.alert('Browser storage could not be cleared. Restore was not completed.');
      return;
    }
    state.judges = (window.INITIAL_JUDGES || []).slice();
    state.isModified = false;
    render();
  });

  document.getElementById('judgeForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = document.getElementById('fId').value.trim();
    var name = document.getElementById('fName').value.trim();
    if (!id || !name) {
      var err = document.getElementById('formError');
      err.textContent = 'Judge ID and Full Name are required.';
      err.hidden = false;
      return;
    }

    var record = {
      id: id,
      name: name,
      district: document.getElementById('fDistrict').value,
      grade: document.getElementById('fGrade').value,
      gender: document.getElementById('fGender').value,
      level: document.getElementById('fLevel').value,
      phone: document.getElementById('fPhone').value.trim(),
      dob: document.getElementById('fDob').value.trim(),
      email: document.getElementById('fEmail').value.trim(),
      passingYear: document.getElementById('fPassingYear').value.trim(),
      judging: document.getElementById('fJudging').value,
      duties: document.getElementById('fDuties').value.trim(),
    };

    var nextJudges;
    if (state.editingId) {
      nextJudges = state.judges.map(function (j) { return j.id === state.editingId ? record : j; });
    } else {
      var exists = state.judges.some(function (j) { return j.id.toLowerCase() === id.toLowerCase(); });
      nextJudges = exists
        ? state.judges.map(function (j) { return j.id.toLowerCase() === id.toLowerCase() ? record : j; })
        : state.judges.concat([record]);
    }

    if (!safeSetStorage(STORAGE_JUDGES_KEY, JSON.stringify(nextJudges))) {
      var storageError = document.getElementById('formError');
      storageError.textContent = 'Could not save to browser storage. Check storage permissions or available space.';
      storageError.hidden = false;
      return;
    }

    state.judges = nextJudges;
    state.isModified = true;
    closeJudgeModal();
    render();
  });

  render();
})();
