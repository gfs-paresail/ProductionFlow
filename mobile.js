/**
 * 모바일 공통 반응형 뼈대 스크립트 (<= 768px)
 * - PC 화면 동작에는 관여하지 않으며, 모바일 햄버거 드로어 열기/닫기 및 하위 메뉴 아코디언만 담당합니다.
 */
(function () {
  'use strict';

  var MOBILE_MEDIA_QUERY = '(max-width: 768px), (hover: none) and (pointer: coarse) and (max-width: 1024px)';

  function isMobileWidth() {
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  }

  function closeMobileNav() {
    document.body.classList.remove('mobile-nav-open');
    var toggleBtn = document.getElementById('btn-mobile-nav-toggle');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
  }

  function openMobileNav() {
    document.body.classList.add('mobile-nav-open');
    var toggleBtn = document.getElementById('btn-mobile-nav-toggle');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
  }

  function syncHeaderUtilitiesPlacement() {
    var appHeader = document.querySelector('.app-header');
    var navSlot = document.getElementById('nav-top-slot');
    var headerRight = document.querySelector('.header-right');
    var notifBtn = document.getElementById('btn-header-notifications');
    var themeBtn = document.getElementById('btn-theme-toggle');
    var erpBtn = document.getElementById('btn-header-erp-upload');
    if (!appHeader || !navSlot || !headerRight) return;

    if (isMobileWidth()) {
      if (notifBtn && notifBtn.parentElement !== appHeader) {
        appHeader.appendChild(notifBtn);
      }
      if (themeBtn && themeBtn.parentElement !== appHeader) {
        appHeader.appendChild(themeBtn);
      }
      if (headerRight.parentElement !== navSlot) {
        navSlot.appendChild(headerRight);
      }
    } else {
      if (notifBtn && notifBtn.parentElement !== headerRight) {
        if (erpBtn && erpBtn.parentElement === headerRight) {
          erpBtn.insertAdjacentElement('afterend', notifBtn);
        } else {
          headerRight.insertBefore(notifBtn, headerRight.firstChild);
        }
      }
      if (themeBtn && themeBtn.parentElement !== headerRight) {
        if (notifBtn && notifBtn.parentElement === headerRight) {
          notifBtn.insertAdjacentElement('afterend', themeBtn);
        } else {
          headerRight.insertBefore(themeBtn, headerRight.firstChild);
        }
      }
      if (headerRight.parentElement !== appHeader) {
        appHeader.appendChild(headerRight);
      }
    }
  }

  function initMobileShell() {
    var toggleBtn = document.getElementById('btn-mobile-nav-toggle');
    var closeBtn = document.getElementById('btn-mobile-drawer-close');
    var backdrop = document.getElementById('mobile-nav-backdrop');
    var navSlot = document.getElementById('nav-top-slot');
    var headerRight = document.querySelector('.header-right');

    var headerLeft = document.querySelector('.header-left');
    var crumbEl = document.getElementById('mobile-header-crumb');
    if (headerLeft && !crumbEl) {
      crumbEl = document.createElement('span');
      crumbEl.id = 'mobile-header-crumb';
      crumbEl.className = 'mobile-header-crumb';
      headerLeft.appendChild(crumbEl);
    }

    function updateHeaderCrumb() {
      if (!crumbEl) return;
      var activePane = document.querySelector('.main-content > .tab-pane.active');
      var tabId = activePane ? activePane.id : '';
      var label = '';
      if (tabId === 'tab-dashboard') label = '홈';
      else if (tabId === 'tab-plan') label = '생산계획';
      else if (tabId === 'tab-receiver-plan') label = '수신기계획';
      else if (tabId === 'tab-certification') label = '검정현황';
      else if (tabId === 'tab-attendance') label = document.getElementById('chip-cal-mode')?.textContent.trim() || '캘린더';
      else if (tabId === 'tab-inspection') label = '생산실적';
      else if (tabId === 'tab-production') label = '생산일보';
      else if (tabId === 'tab-quality') label = '품질검사';
      else if (tabId === 'tab-logistics') label = document.getElementById('chip-lg-mode')?.textContent.trim() || '물류관리';
      else if (tabId === 'tab-settings') label = '시스템 설정';
      else label = document.getElementById('footer-current-tab')?.textContent.trim() || '';
      crumbEl.textContent = label;
    }

    var mainContent = document.querySelector('.main-content');
    if (mainContent) {
      new MutationObserver(updateHeaderCrumb).observe(mainContent, { attributes: true, subtree: true, attributeFilter: ['class'] });
    }
    var footerTabEl = document.getElementById('footer-current-tab');
    if (footerTabEl) {
      new MutationObserver(updateHeaderCrumb).observe(footerTabEl, { childList: true, characterData: true, subtree: true });
    }
    updateHeaderCrumb();

    syncHeaderUtilitiesPlacement();

    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        if (document.body.classList.contains('mobile-nav-open')) {
          closeMobileNav();
        } else {
          openMobileNav();
        }
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', closeMobileNav);
    }

    if (backdrop) {
      backdrop.addEventListener('click', closeMobileNav);
    }

    if (headerRight) {
      headerRight.addEventListener('click', function (e) {
        if (!isMobileWidth()) return;
        // 테마 전환 버튼을 제외한 유틸리티(업로드·알림·설정·프로필·로그아웃) 클릭 시 드로어 닫기
        var btn = e.target.closest('button');
        if (btn && btn.id !== 'btn-theme-toggle') {
          setTimeout(closeMobileNav, 60);
        }
      });
    }

    document.getElementById('btn-header-notifications')?.addEventListener('click', function () {
      if (isMobileWidth()) setTimeout(closeMobileNav, 60);
    });

    if (navSlot) {
      navSlot.addEventListener('click', function (e) {
        if (!isMobileWidth()) return;

        // 1) 하위 메뉴 아이템 클릭 시: 탭 전환 후 드로어 닫기
        var dropdownItem = e.target.closest('.nav-dropdown-item');
        if (dropdownItem) {
          setTimeout(closeMobileNav, 80);
          return;
        }

        // 2) 상위 탭 버튼 클릭 시
        var tabBtn = e.target.closest('.nav-tab');
        if (!tabBtn) return;

        var dropdownWrap = tabBtn.closest('.nav-dropdown-wrap');
        if (dropdownWrap) {
          // 생산일보·생산실적은 모바일에서 하위메뉴 없이 바로 이동
          var tabAttr = tabBtn.getAttribute('data-tab');
          if (tabAttr === 'tab-production' || tabAttr === 'tab-inspection') {
            var targetItem = dropdownWrap.querySelector('.nav-dropdown-item.active') ||
                             dropdownWrap.querySelector('.nav-dropdown-item');
            if (targetItem) targetItem.click();
            setTimeout(closeMobileNav, 80);
            return;
          }
          // 하위 메뉴가 있는 탭은 드로어 내에서 아코디언 펼침/접힘
          var wasOpen = dropdownWrap.classList.contains('is-mobile-open');
          navSlot.querySelectorAll('.nav-dropdown-wrap.is-mobile-open').forEach(function (wrap) {
            if (wrap !== dropdownWrap) wrap.classList.remove('is-mobile-open');
          });
          dropdownWrap.classList.toggle('is-mobile-open', !wasOpen);
        } else {
          // 단일 탭(검정현황, 품질관리 등)은 바로 이동 후 드로어 닫기
          setTimeout(closeMobileNav, 80);
        }
      }, true);
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('mobile-nav-open')) {
        closeMobileNav();
      }
    });

    window.addEventListener('resize', function () {
      if (!isMobileWidth() && document.body.classList.contains('mobile-nav-open')) {
        closeMobileNav();
      }
      syncHeaderUtilitiesPlacement();
      syncAllMobileCardModules();
    });

    initMobileCardModules();
    initMobileInspectionView();
    initMobileCalendarView();
    initMobileLogisticsView();
    initMobileProductionView();
    initMobileQuickHome();
  }

  /* ========================================================================
     2단계: 모바일 카드형 뷰 (수신기계획 · 생산계획 · 검정현황)
     - 기존 PC 테이블 렌더링(app.js)을 건드리지 않고 DOM을 읽어 카드로 표현합니다.
     ======================================================================== */
  var cardModules = [];

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getStatusClass(statusText) {
    var s = String(statusText || '').trim();
    if (s.indexOf('미신청') >= 0 || s.indexOf('대기') >= 0) return 'st-pending';
    if (s.indexOf('완료') >= 0) return 'st-done';
    if (s.indexOf('신청') >= 0) return 'st-apply';
    if (s.indexOf('등록') >= 0) return 'st-reg';
    return '';
  }

  function createMobileViewModule(opts) {
    var table = document.getElementById(opts.tableId);
    var tbody = document.getElementById(opts.tbodyId);
    if (!table || !tbody) return null;

    var scrollWrap = table.closest(opts.scrollWrapSelector) || table.parentElement;
    if (!scrollWrap || !scrollWrap.parentElement) return null;

    var state = {
      mode: 'card',
      selectedWeek: 'ALL'
    };

    var switchBar = document.createElement('div');
    switchBar.className = 'm-view-switch-bar';
    switchBar.innerHTML =
      '<div class="m-view-switch-left">' +
        '<span class="m-count-label"></span>' +
      '</div>' +
      '<div class="m-view-seg" role="group" aria-label="모바일 보기 전환">' +
        '<button type="button" class="m-view-seg-btn active" data-m-mode="card">카드형</button>' +
        '<button type="button" class="m-view-seg-btn" data-m-mode="table">표 보기</button>' +
      '</div>';

    var cardList = document.createElement('div');
    cardList.className = 'm-card-list';

    scrollWrap.parentElement.insertBefore(switchBar, scrollWrap);
    scrollWrap.parentElement.insertBefore(cardList, scrollWrap);

    var countLabel = switchBar.querySelector('.m-count-label');
    var weekSelect = null;
    if (opts.hasWeekFilter) {
      var weekWrap = document.createElement('div');
      weekWrap.className = 'plan-filter-group m-week-filter-group';
      weekSelect = document.createElement('select');
      weekSelect.className = 'm-week-filter-select form-select form-select-sm';
      weekSelect.setAttribute('aria-label', '주차 선택');
      weekSelect.innerHTML = '<option value="ALL">전체 주차</option>';
      weekWrap.appendChild(weekSelect);
      var planToolbarLeft = document.querySelector('#tab-plan .plan-toolbar-left');
      var planSearchInput = document.getElementById('plan-search-input');
      var planSearchGroup = planSearchInput ? planSearchInput.closest('.plan-filter-group') : null;
      if (planToolbarLeft && planSearchGroup) {
        planToolbarLeft.insertBefore(weekWrap, planSearchGroup);
      } else {
        switchBar.querySelector('.m-view-switch-left').appendChild(weekWrap);
      }
    }

    function applyVisibility() {
      var mobile = isMobileWidth();
      if (!mobile) {
        scrollWrap.classList.remove('m-table-hidden-on-mobile');
        cardList.classList.add('is-hidden');
        return;
      }
      if (state.mode === 'card') {
        cardList.classList.remove('is-hidden');
        scrollWrap.classList.add('m-table-hidden-on-mobile');
      } else {
        cardList.classList.add('is-hidden');
        scrollWrap.classList.remove('m-table-hidden-on-mobile');
      }
    }

    function renderCards() {
      applyVisibility();
      if (!isMobileWidth() || state.mode !== 'card') return;
      opts.render(table, tbody, cardList, countLabel, weekSelect, state);
    }

    switchBar.addEventListener('click', function (e) {
      var btn = e.target.closest('.m-view-seg-btn');
      if (!btn) return;
      var mode = btn.getAttribute('data-m-mode');
      if (!mode || mode === state.mode) return;
      state.mode = mode;
      switchBar.querySelectorAll('.m-view-seg-btn').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      renderCards();
    });

    if (weekSelect) {
      weekSelect.addEventListener('change', function () {
        state.selectedWeek = weekSelect.value;
        renderCards();
      });
    }

    cardList.addEventListener('click', function (e) {
      var detailBtn = e.target.closest('.m-detail-btn');
      if (!detailBtn) return;
      var card = detailBtn.closest('.m-data-card');
      if (!card) return;
      var isOpen = card.classList.toggle('is-open');
      detailBtn.textContent = isOpen ? '상세정보 접기 ▴' : '상세정보 보기 ▾';
    });

    var observer = new MutationObserver(function () {
      observer.disconnect();
      try {
        renderCards();
      } finally {
        observer.observe(tbody, { childList: true, subtree: true });
      }
    });
    observer.observe(tbody, { childList: true, subtree: true });

    var mod = { render: renderCards, applyVisibility: applyVisibility };
    cardModules.push(mod);
    renderCards();
    return mod;
  }

  function syncAllMobileCardModules() {
    cardModules.forEach(function (m) {
      if (m) m.render();
    });
    if (typeof syncMobileInspectionCards === 'function') {
      syncMobileInspectionCards();
    }
    if (typeof syncMobileCalendarCards === 'function') {
      syncMobileCalendarCards();
    }
    if (typeof syncMobileProductionCards === 'function') {
      syncMobileProductionCards();
    }
  }

  function getHeaderMap(table, skipHiddenTh) {
    var map = {};
    var headers = [];
    var ths = table.querySelectorAll('thead tr:last-child th');
    if (!ths.length) ths = table.querySelectorAll('thead th');
    var colIdx = 0;
    ths.forEach(function (th) {
      if (skipHiddenTh && th.style && th.style.display === 'none') return;
      var text = th.textContent.replace(/\s+/g, ' ').trim();
      headers.push(text);
      if (text && map[text] === undefined) map[text] = colIdx;
      colIdx += 1;
    });
    return { map: map, headers: headers };
  }

  function cellText(cells, idx) {
    if (idx === undefined || idx < 0 || !cells[idx]) return '';
    return cells[idx].textContent.replace(/\s+/g, ' ').trim();
  }

  function initMobileCardModules() {
    // 1. 수신기계획 카드형
    createMobileViewModule({
      tableId: 'rp-excel-table',
      tbodyId: 'rp-excel-tbody',
      scrollWrapSelector: '.rp-grid-scroll-wrap',
      hasWeekFilter: false,
      render: function (table, tbody, cardList, countLabel) {
        var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
        var dataRows = rows.filter(function (tr) { return tr.querySelectorAll('td').length > 2; });
        if (countLabel) countLabel.textContent = '조회 ' + dataRows.length + '건';

        if (!dataRows.length) {
          cardList.innerHTML = '<div class="m-empty-box">표시할 수신기계획 데이터가 없습니다.</div>';
          return;
        }

        var hdr = getHeaderMap(table).map;
        cardList.innerHTML = dataRows.map(function (tr) {
          var cells = tr.querySelectorAll('td');
          var reqNo = cellText(cells, hdr['제작의뢰번호']);
          var code = cellText(cells, hdr['품목코드']);
          var fmt = cellText(cells, hdr['형식번호']);
          var group = cellText(cells, hdr['품목그룹']);
          var name = cellText(cells, hdr['품명']);
          var site = cellText(cells, hdr['현장명']);
          var builder = cellText(cells, hdr['건설사']);
          var client = cellText(cells, hdr['거래선']);
          var due = cellText(cells, hdr['납기일자']);
          var week = cellText(cells, hdr['생산주차']);
          var color = cellText(cells, hdr['외함색상']);
          var lot = cellText(cells, hdr['로트번호']);
          var serialFrom = cellText(cells, hdr['제조번호 FROM']);
          var serialTo = cellText(cells, hdr['제조번호 TO']);
          var serialRange = (serialFrom || serialTo) ? ((serialFrom || '-') + ' - ' + (serialTo || '-')) : '-';
          var passNo = String(tr.getAttribute('data-pass-no') || cellText(cells, hdr['형식승인번호']) || cellText(cells, hdr['합격표시번호']) || '').trim();

          var statusText = '미신청';
          if (tr.classList.contains('is-rp-row-completed') || tr.classList.contains('is-rp-done') || tr.querySelector('.rp-dot-done')) statusText = '일정완료';
          else if (tr.classList.contains('is-rp-row-applied') || tr.classList.contains('is-rp-apply') || tr.querySelector('.rp-dot-apply')) statusText = '검정신청';
          else if (tr.classList.contains('is-rp-row-registered') || tr.classList.contains('is-rp-reg') || tr.querySelector('.rp-dot-reg')) statusText = '검정등록';

          var topTag = [week || '주차미정', group].filter(Boolean).join(' · ');

          return (
            '<article class="m-data-card">' +
              '<div class="m-card-top">' +
                '<span class="m-card-tag">' + escHtml(topTag) + '</span>' +
                '<span class="m-card-status ' + getStatusClass(statusText) + '">' + escHtml(statusText) + '</span>' +
              '</div>' +
              '<h3 class="m-card-title">' + escHtml(name || code || '(품명 없음)') + '</h3>' +
              '<div class="m-card-sub">현장: <strong>' + escHtml(site || '-') + '</strong></div>' +
              '<div class="m-card-meta">' +
                '<div class="m-meta-item"><span class="m-meta-label">품목코드</span><span class="m-meta-val">' + escHtml(code || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">외함색상</span><span class="m-meta-val">' + escHtml(color || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">로트번호</span><span class="m-meta-val">' + escHtml(lot || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">제조번호</span><span class="m-meta-val">' + escHtml(serialRange) + '</span></div>' +
              '</div>' +
              '<div class="m-card-detail">' +
                '<div class="m-meta-item" style="grid-column:1 / -1;"><span class="m-meta-label">제작의뢰번호</span><span class="m-meta-val">' + escHtml(reqNo || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">거래선</span><span class="m-meta-val">' + escHtml(client || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">건설사</span><span class="m-meta-val">' + escHtml(builder || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">생산주차</span><span class="m-meta-val">' + escHtml(week || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">납기일자</span><span class="m-meta-val">' + escHtml(due || '-') + '</span></div>' +
                '<div class="m-meta-item" style="grid-column:1 / -1;"><span class="m-meta-label">형식승인번호</span><span class="m-meta-val">' + escHtml(passNo || '-') + '</span></div>' +
              '</div>' +
              '<button type="button" class="m-detail-btn">상세정보 보기 ▾</button>' +
            '</article>'
          );
        }).join('');
      }
    });

    // 2. 검정현황 (저장 내역) 카드형
    createMobileViewModule({
      tableId: 'cert-saved-table',
      tbodyId: 'cert-saved-tbody',
      scrollWrapSelector: '.cert-table-scroll-container',
      hasWeekFilter: false,
      render: function (table, tbody, cardList, countLabel) {
        var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
        var dataRows = rows.filter(function (tr) { return tr.querySelectorAll('td').length > 3; });
        if (countLabel) countLabel.textContent = '조회 ' + dataRows.length + '건';

        if (!dataRows.length) {
          cardList.innerHTML = '<div class="m-empty-box">표시할 검정현황 데이터가 없습니다.</div>';
          return;
        }

        var hdr = getHeaderMap(table).map;
        cardList.innerHTML = dataRows.map(function (tr) {
          var cells = tr.querySelectorAll('td');
          var status = cellText(cells, hdr['상태']) || '대기';
          var code = cellText(cells, hdr['품목코드']);
          var name = cellText(cells, hdr['품명']);
          var spec = cellText(cells, hdr['규격']);
          var week = cellText(cells, hdr['생산주차']);
          var inspDate = cellText(cells, hdr['수검일자']);
          var qty = cellText(cells, hdr['신청수량']);
          var lot = cellText(cells, hdr['로트번호']);
          var passNo = cellText(cells, hdr['합격표시번호']);
          var site = cellText(cells, hdr['현장명 (비고)']);
          var dept = cellText(cells, hdr['요청부서']);

          return (
            '<article class="m-data-card">' +
              '<div class="m-card-top">' +
                '<span class="m-card-tag">' + escHtml(week || '주차미정') + '</span>' +
                '<span class="m-card-status ' + getStatusClass(status) + '">' + escHtml(status) + '</span>' +
              '</div>' +
              '<h3 class="m-card-title">' + escHtml(name || code || '(품명 없음)') + '</h3>' +
              (spec ? '<div class="m-card-sub">' + escHtml(spec) + '</div>' : '') +
              '<div class="m-card-meta">' +
                '<div class="m-meta-item"><span class="m-meta-label">신청수량</span><span class="m-meta-val">' + escHtml(qty || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">수검일자</span><span class="m-meta-val">' + escHtml(inspDate || '-') + '</span></div>' +
              '</div>' +
              '<div class="m-card-detail">' +
                '<div class="m-meta-item"><span class="m-meta-label">품목코드</span><span class="m-meta-val">' + escHtml(code || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">로트번호</span><span class="m-meta-val">' + escHtml(lot || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">합격표시번호</span><span class="m-meta-val">' + escHtml(passNo || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">요청부서</span><span class="m-meta-val">' + escHtml(dept || '-') + '</span></div>' +
                '<div class="m-meta-item" style="grid-column: span 2;"><span class="m-meta-label">현장명 (비고)</span><span class="m-meta-val">' + escHtml(site || '-') + '</span></div>' +
              '</div>' +
              '<button type="button" class="m-detail-btn">상세정보 보기 ▾</button>' +
            '</article>'
          );
        }).join('');
      }
    });

    // 3. 생산계획 (주차별 품목·수량 조회) 카드형
    createMobileViewModule({
      tableId: 'plan-excel-table',
      tbodyId: 'plan-grid-tbody',
      scrollWrapSelector: '.plan-grid-scroll-wrap',
      hasWeekFilter: true,
      render: function (table, tbody, cardList, countLabel, weekSelect, state) {
        if (isMobileWidth()) {
          var mBadge = document.getElementById('plan-months-badge');
          var allMonthsBtn = document.getElementById('btn-plan-months-all');
          if (mBadge && allMonthsBtn && mBadge.textContent.indexOf('전체') < 0 && !table.dataset.mAllMonthsRequested) {
            table.dataset.mAllMonthsRequested = '1';
            setTimeout(function () { allMonthsBtn.click(); }, 0);
            return;
          }
        }
        var row1 = table.querySelector('thead tr.plan-header-row-1');
        var row2 = table.querySelector('thead tr.plan-header-row-2');
        var fixedMap = {};
        var periodCols = [];

        if (row1) {
          var row1Ths = Array.prototype.slice.call(row1.querySelectorAll('th'));
          var row2Ths = row2 ? Array.prototype.slice.call(row2.querySelectorAll('th')) : [];
          var colIdx = 0;
          var subIdx = 0;

          row1Ths.forEach(function (th) {
            var span = parseInt(th.getAttribute('colspan') || '1', 10) || 1;
            var rSpan = parseInt(th.getAttribute('rowspan') || '1', 10) || 1;
            var rawLabel = th.textContent.replace(/\s+/g, ' ').trim();

            if (rSpan >= 2 || span === 1 && !th.classList.contains('plan-week-header-cell') && !th.classList.contains('plan-month-header-cell')) {
              if (rawLabel && fixedMap[rawLabel] === undefined) {
                fixedMap[rawLabel] = colIdx;
              }
              colIdx += span;
            } else {
              // 주차 헤더만 포함 (월 합계 헤더 제외), 끝에 붙는 '+' 버튼 텍스트 제거
              var cleanLabel = rawLabel.replace(/\+$/, '').trim();
              var isWeekOnly = th.classList.contains('plan-week-header-cell');
              var matchedProd = false;

              for (var k = 0; k < span; k++) {
                var subTh = row2Ths[subIdx++];
                var subLabel = subTh ? subTh.textContent.replace(/!.*$/, '').replace(/\s+/g, ' ').trim() : '';
                if (isWeekOnly && (subLabel === '생산' || subLabel.indexOf('생산') >= 0)) {
                  periodCols.push({ idx: colIdx + k, label: cleanLabel });
                  matchedProd = true;
                }
              }
              // 만약 하위 헤더에 '생산'이라는 글자가 따로 없다면 첫 번째 열을 대표 수량으로 사용
              if (isWeekOnly && !matchedProd && span >= 1) {
                periodCols.push({ idx: colIdx, label: cleanLabel });
              }
              colIdx += span;
            }
          });
        }

        // 최근 주차가 위로 오도록 역순 정렬
        var descPeriodCols = periodCols.slice().reverse();

        // 주차 선택 드롭다운 갱신
        if (weekSelect) {
          var prevVal = state.selectedWeek || 'ALL';
          weekSelect.innerHTML = '<option value="ALL">전체 주차</option>' +
            descPeriodCols.map(function (c) {
              return '<option value="' + escHtml(c.label) + '">' + escHtml(c.label) + '</option>';
            }).join('');
          if (descPeriodCols.some(function (c) { return c.label === prevVal; })) {
            weekSelect.value = prevVal;
          } else {
            weekSelect.value = 'ALL';
            state.selectedWeek = 'ALL';
          }
        }

        var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
        var dataRows = rows.filter(function (tr) {
          return tr.querySelectorAll('td').length > 3
            && !tr.classList.contains('plan-group-row')
            && !tr.classList.contains('plan-group-summary-row')
            && !tr.classList.contains('plan-summary-row');
        });

        var codeIdx = fixedMap['품목코드'] !== undefined ? fixedMap['품목코드'] : 2;
        var nameIdx = fixedMap['품명'] !== undefined ? fixedMap['품명'] : (fixedMap['품목명'] !== undefined ? fixedMap['품목명'] : 4);
        var groupIdx = fixedMap['작업반'] !== undefined ? fixedMap['작업반'] : fixedMap['품목그룹'];

        var cardsHtml = [];
        dataRows.forEach(function (tr) {
          var cells = tr.querySelectorAll('td');
          var code = cellText(cells, codeIdx);
          var name = cellText(cells, nameIdx);
          var grp = cellText(cells, groupIdx);

          var items = [];
          descPeriodCols.forEach(function (pc) {
            if (state.selectedWeek !== 'ALL' && pc.label !== state.selectedWeek) return;
            var rawVal = cellText(cells, pc.idx);
            var numVal = Number(rawVal.replace(/[^0-9.-]/g, ''));
            if (rawVal && rawVal !== '0' && rawVal !== '-' && !isNaN(numVal) && numVal !== 0) {
              items.push({ label: pc.label, val: rawVal });
            }
          });

          if (items.length === 0) return;

          var planYearVal = (document.getElementById('plan-year-select') && document.getElementById('plan-year-select').value) || '';
          var firstWeekMatch = String(items[0].label || '').match(/\[(W\d+)\]/i);
          var refWeekId = firstWeekMatch ? firstWeekMatch[1] : '';
          var statusText = (refWeekId && typeof window.getPlanWeekCertStatusLabel === 'function')
            ? window.getPlanWeekCertStatusLabel(code, refWeekId, planYearVal)
            : '미신청';

          var chipsHtml = items.map(function (it) {
            return '<span class="m-week-qty-chip"><span>' + escHtml(it.label) + '</span><strong>' + escHtml(it.val) + '</strong></span>';
          }).join('');

          cardsHtml.push(
            '<article class="m-data-card">' +
              '<div class="m-card-top">' +
                '<span class="m-card-tag">' + escHtml(grp || '생산계획') + '</span>' +
                '<span class="m-card-status ' + getStatusClass(statusText) + '">' + escHtml(statusText) + '</span>' +
              '</div>' +
              '<h3 class="m-card-title">' + escHtml(name || code || '(품목명 없음)') + '</h3>' +
              '<div class="m-card-sub">품목코드: <strong>' + escHtml(code || '-') + '</strong></div>' +
              '<div class="m-week-chips">' + chipsHtml + '</div>' +
            '</article>'
          );
        });

        if (countLabel) countLabel.textContent = '해당 품목 ' + cardsHtml.length + '건';
        cardList.innerHTML = cardsHtml.length
          ? cardsHtml.join('')
          : '<div class="m-empty-box">선택한 주차/조건에 수량이 있는 품목이 없습니다.</div>';
      }
    });

    // 4. 품질검사 (대기중 / 합격완료) 카드형 + 체크박스 연동
    var qualMod = createMobileViewModule({
      tableId: 'quality-table',
      tbodyId: 'quality-tbody',
      scrollWrapSelector: '.quality-table-scroll-container',
      hasWeekFilter: false,
      render: function (table, tbody, cardList, countLabel) {
        var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
        var dataRows = rows.filter(function (tr) { return tr.querySelectorAll('td').length > 3; });
        if (countLabel) countLabel.textContent = '조회 ' + dataRows.length + '건';

        if (!dataRows.length) {
          cardList.innerHTML = '<div class="m-empty-box">표시할 품질검사 대상이 없습니다.</div>';
          return;
        }

        var hdr = getHeaderMap(table, true).map;
        cardList.innerHTML = dataRows.map(function (tr, rIdx) {
          var cells = tr.querySelectorAll('td');
          var origChk = tr.querySelector('input[type="checkbox"]');
          var isChecked = origChk ? origChk.checked : false;

          var status = cellText(cells, hdr['상태']) || '검사대기';
          var group = cellText(cells, hdr['작업반']);
          var code = cellText(cells, hdr['품목코드']);
          var name = cellText(cells, hdr['품명']);
          var spec = cellText(cells, hdr['규격']);
          var fmt = cellText(cells, hdr['형식번호']);
          var week = cellText(cells, hdr['생산주차']);
          var inspDate = cellText(cells, hdr['수검일자']);
          var passDate = cellText(cells, hdr['검사일자']);
          var inspector = cellText(cells, hdr['검사자']);
          var qty = cellText(cells, hdr['신청수량']);
          var lot = cellText(cells, hdr['로트번호']);
          var passNo = cellText(cells, hdr['합격표시번호']);
          var site = cellText(cells, hdr['현장명 (비고)']);
          var dept = cellText(cells, hdr['요청부서']);

          var topTag = [week || '주차미정', group].filter(Boolean).join(' · ');

          return (
            '<article class="m-data-card" data-q-row-idx="' + rIdx + '">' +
              '<div class="m-card-top">' +
                '<label class="m-card-check-wrap">' +
                  '<input type="checkbox" class="m-card-chk" data-q-chk-idx="' + rIdx + '"' + (isChecked ? ' checked' : '') + '>' +
                  '<span class="m-card-tag">' + escHtml(topTag) + '</span>' +
                '</label>' +
                '<span class="m-card-status ' + getStatusClass(status) + '">' + escHtml(status) + '</span>' +
              '</div>' +
              '<h3 class="m-card-title">' + escHtml(name || code || '(품명 없음)') + '</h3>' +
              (spec ? '<div class="m-card-sub">' + escHtml(spec) + '</div>' : '') +
              '<div class="m-card-meta">' +
                '<div class="m-meta-item"><span class="m-meta-label">신청수량</span><span class="m-meta-val">' + escHtml(qty || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">로트번호</span><span class="m-meta-val">' + escHtml(lot || '-') + '</span></div>' +
              '</div>' +
              '<div class="m-card-detail">' +
                '<div class="m-meta-item"><span class="m-meta-label">품목코드</span><span class="m-meta-val">' + escHtml(code || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">형식번호</span><span class="m-meta-val">' + escHtml(fmt || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">수검일자</span><span class="m-meta-val">' + escHtml(inspDate || '-') + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">합격표시번호</span><span class="m-meta-val">' + escHtml(passNo || '-') + '</span></div>' +
                (passDate ? '<div class="m-meta-item"><span class="m-meta-label">검사일자</span><span class="m-meta-val">' + escHtml(passDate) + '</span></div>' : '') +
                (inspector ? '<div class="m-meta-item"><span class="m-meta-label">검사자</span><span class="m-meta-val">' + escHtml(inspector) + '</span></div>' : '') +
                '<div class="m-meta-item"><span class="m-meta-label">요청부서</span><span class="m-meta-val">' + escHtml(dept || '-') + '</span></div>' +
                '<div class="m-meta-item" style="grid-column: span 2;"><span class="m-meta-label">현장명 (비고)</span><span class="m-meta-val">' + escHtml(site || '-') + '</span></div>' +
              '</div>' +
              '<button type="button" class="m-detail-btn">상세정보 보기 ▾</button>' +
            '</article>'
          );
        }).join('');
      }
    });

    // 품질검사 카드 체크박스 변경 -> 원본 테이블 행 체크박스 동기화
    var qualCardList = document.querySelector('#tab-quality .m-card-list');
    var qualTbody = document.getElementById('quality-tbody');
    if (qualMod && qualCardList && qualTbody) {
      qualCardList.addEventListener('change', function (e) {
        var chk = e.target.closest('.m-card-chk');
        if (!chk) return;
        var idx = parseInt(chk.getAttribute('data-q-chk-idx') || '-1', 10);
        var dataRows = Array.prototype.slice.call(qualTbody.querySelectorAll('tr')).filter(function (tr) {
          return tr.querySelectorAll('td').length > 3;
        });
        var tr = dataRows[idx];
        var origChk = tr ? tr.querySelector('input[type="checkbox"]') : null;
        if (origChk && origChk.checked !== chk.checked) {
          origChk.click();
        }
      });
    }
  }

  /* ========================================================================
     3-1: 생산실적 (생산주차 일정 드롭다운 + 카드형 + 큰 '측정' 버튼)
     ======================================================================== */
  var syncMobileInspectionCards = null;

  function initMobileInspectionView() {
    var layoutWrap = document.querySelector('#tab-inspection .inspection-layout-wrap');
    var sidebar = document.getElementById('inspection-sidebar');
    var schedList = document.getElementById('inspection-schedule-list');
    var lineContainer = document.getElementById('insp-line-tables-container');
    var realModeGroup = document.getElementById('insp-week-view-mode-group');
    if (!layoutWrap || !sidebar || !schedList || !lineContainer) return;

    // 0) 감지기반 등 상태표시 영역을 생산주차 일정 위로 올리기 위한 상단 슬롯
    var summarySlot = document.createElement('div');
    summarySlot.className = 'm-insp-summary-slot';
    layoutWrap.insertBefore(summarySlot, sidebar);

    // 1) 작업반 드롭다운 + 생산주차 일정 드롭다운 (한 줄 배치) + 생산주차/검정주차 보기 토글 생성
    var schedWrap = document.createElement('div');
    schedWrap.className = 'm-insp-schedule-wrap';

    var controlsRow = document.createElement('div');
    controlsRow.className = 'm-insp-controls-row';

    var origYearSelect = document.getElementById('filter-insp-year');
    var yearSelect = document.createElement('select');
    yearSelect.className = 'form-select form-select-sm m-insp-year-select';
    yearSelect.setAttribute('aria-label', '연도 선택');

    var isSyncingInspYear = false;
    function syncInspYearSelect() {
      if (!origYearSelect) return;
      isSyncingInspYear = true;
      yearSelect.innerHTML = origYearSelect.innerHTML;
      yearSelect.value = origYearSelect.value;
      var wrap = yearSelect.closest('.ui-custom-select-wrap');
      var btnLabel = wrap ? wrap.querySelector('.ui-custom-select-label, span') : null;
      var selOpt = yearSelect.options[yearSelect.selectedIndex];
      if (btnLabel && selOpt) btnLabel.textContent = selOpt.textContent;
      isSyncingInspYear = false;
    }
    yearSelect.addEventListener('change', function () {
      if (isSyncingInspYear || !origYearSelect) return;
      origYearSelect.value = yearSelect.value;
      origYearSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    if (origYearSelect) {
      new MutationObserver(syncInspYearSelect).observe(origYearSelect, { childList: true, subtree: true, attributes: true });
      origYearSelect.addEventListener('change', syncInspYearSelect);
      syncInspYearSelect();
    }

    var lineSelect = document.createElement('select');
    lineSelect.className = 'form-select form-select-sm m-insp-line-select';
    lineSelect.setAttribute('aria-label', '작업반 선택');
    lineSelect.innerHTML =
      '<option value="감지기반">감지기반</option>' +
      '<option value="유도등반">유도등반</option>' +
      '<option value="수신기반">수신기반</option>';

    var isSyncingInspLine = false;
    lineSelect.addEventListener('change', function () {
      if (isSyncingInspLine) return;
      var lineName = lineSelect.value;
      var navItem = document.querySelector('.nav-dropdown-item[data-parent-tab="tab-inspection"][data-line="' + lineName + '"]');
      if (navItem) navItem.click();
    });

    function syncInspLineSelect() {
      var curLine = document.getElementById('chip-insp-line')?.textContent.trim() || '감지기반';
      if (lineSelect.value !== curLine) {
        isSyncingInspLine = true;
        lineSelect.value = curLine;
        var wrap = lineSelect.closest('.ui-custom-select-wrap');
        var btnLabel = wrap ? wrap.querySelector('.ui-custom-select-label, span') : null;
        if (btnLabel) btnLabel.textContent = curLine;
        isSyncingInspLine = false;
      }
    }
    var inspChipEl = document.getElementById('chip-insp-line');
    if (inspChipEl) {
      new MutationObserver(syncInspLineSelect).observe(inspChipEl, { childList: true, characterData: true, subtree: true });
    }
    syncInspLineSelect();

    var schedSelect = document.createElement('select');
    schedSelect.className = 'form-select form-select-sm m-insp-schedule-select';
    schedSelect.setAttribute('aria-label', '생산주차 일정 선택');

    controlsRow.appendChild(yearSelect);
    controlsRow.appendChild(schedSelect);
    controlsRow.appendChild(lineSelect);
    schedWrap.appendChild(controlsRow);

    var inspSearchBar = document.createElement('div');
    inspSearchBar.className = 'm-insp-search-bar';
    inspSearchBar.innerHTML = '<input type="text" class="form-input form-input-sm m-insp-search-input" id="m-insp-search-input" placeholder="통합검색">';
    schedWrap.appendChild(inspSearchBar);

    var mInspSearchInput = inspSearchBar.querySelector('#m-insp-search-input');
    var realInspSearchInput = document.getElementById('insp-global-search');
    if (mInspSearchInput && realInspSearchInput) {
      mInspSearchInput.value = realInspSearchInput.value || '';
      mInspSearchInput.addEventListener('input', function () {
        if (realInspSearchInput.value !== mInspSearchInput.value) {
          realInspSearchInput.value = mInspSearchInput.value;
          realInspSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
      realInspSearchInput.addEventListener('input', function () {
        if (mInspSearchInput.value !== realInspSearchInput.value) {
          mInspSearchInput.value = realInspSearchInput.value;
        }
      });
    }

    var modeSeg = null;
    if (realModeGroup) {
      modeSeg = document.createElement('div');
      modeSeg.className = 'm-insp-mode-seg';
      modeSeg.setAttribute('role', 'group');
      modeSeg.setAttribute('aria-label', '주차 보기 기준');
      modeSeg.innerHTML =
        '<button type="button" class="m-insp-mode-btn active" data-mode="week">생산주차로 보기</button>' +
        '<button type="button" class="m-insp-mode-btn" data-mode="cert">검정주차로 보기</button>';
      var titleRow = sidebar.querySelector('.sidebar-title-row');
      if (titleRow) {
        titleRow.appendChild(modeSeg);
      } else {
        schedWrap.appendChild(modeSeg);
      }

      modeSeg.addEventListener('click', function (e) {
        var btn = e.target.closest('.m-insp-mode-btn');
        if (!btn) return;
        var mode = btn.getAttribute('data-mode');
        var realBtn = realModeGroup.querySelector('.plan-seg-btn[data-mode="' + mode + '"]');
        if (realBtn) realBtn.click();
      });

      function syncModeButtons() {
        var activeReal = realModeGroup.querySelector('.plan-seg-btn.active');
        var activeMode = activeReal ? activeReal.getAttribute('data-mode') : 'week';
        modeSeg.querySelectorAll('.m-insp-mode-btn').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-mode') === activeMode);
        });
      }

      var modeObs = new MutationObserver(syncModeButtons);
      modeObs.observe(realModeGroup, { attributes: true, subtree: true, attributeFilter: ['class'] });
      syncModeButtons();
    }

    sidebar.appendChild(schedWrap);

    function formatWeekOnlyLabel(rawText) {
      var text = String(rawText || '').replace(/\s+/g, ' ').trim();
      // 시작일 이후 및 미작성/작성됨 꼬리표 제거하고 주차·날짜·건수만 깔끔하게 표시
      text = text.replace(/시작일\s*:.*$/, '').replace(/(미작성|작성됨)\s*$/, '').trim();
      return text;
    }

    function syncScheduleDropdown() {
      var items = Array.prototype.slice.call(schedList.children).filter(function (el) {
        return !el.classList.contains('schedule-empty-msg');
      });
      if (!items.length) {
        schedSelect.innerHTML = '<option value="">등록된 생산주차가 없습니다</option>';
        return;
      }
      var activeIdx = 0;
      schedSelect.innerHTML = items.map(function (el, idx) {
        if (el.classList.contains('active') || el.classList.contains('is-active')) {
          activeIdx = idx;
        }
        var label = formatWeekOnlyLabel(el.textContent);
        return '<option value="' + idx + '">' + escHtml(label) + '</option>';
      }).join('');
      schedSelect.value = String(activeIdx);
    }

    schedSelect.addEventListener('change', function () {
      var idx = parseInt(schedSelect.value, 10);
      var items = Array.prototype.slice.call(schedList.children).filter(function (el) {
        return !el.classList.contains('schedule-empty-msg');
      });
      if (!isNaN(idx) && items[idx]) {
        items[idx].click();
      }
    });

    var schedObs = new MutationObserver(syncScheduleDropdown);
    schedObs.observe(schedList, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    syncScheduleDropdown();

    // 2) 생산실적 라인별 테이블 -> 카드형 변환 + 큰 측정 버튼
    var inspMode = 'card';
    var lineObs = null;

    function renderLineCards() {
      if (lineObs) lineObs.disconnect();
      try {
      // 상단 상태표시 슬롯 동기화 (첫 번째 라인 헤더를 복제해 생산주차 일정 위로 표시)
      var firstHeader = lineContainer.querySelector('.table-section-card .table-section-header');
      if (isMobileWidth() && firstHeader) {
        summarySlot.innerHTML = '';
        var clonedHeader = firstHeader.cloneNode(true);
        // 복제된 셀렉트 변경 시 원본 셀렉트로 이벤트 전달
        var origSelects = firstHeader.querySelectorAll('select');
        var cloneSelects = clonedHeader.querySelectorAll('select');
        cloneSelects.forEach(function (cSel, sIdx) {
          if (origSelects[sIdx]) {
            cSel.value = origSelects[sIdx].value;
            cSel.addEventListener('change', function () {
              origSelects[sIdx].value = cSel.value;
              origSelects[sIdx].dispatchEvent(new Event('change', { bubbles: true }));
            });
          }
        });
        summarySlot.appendChild(clonedHeader);
      } else {
        summarySlot.innerHTML = '';
      }

      var cards = Array.prototype.slice.call(lineContainer.querySelectorAll('.table-section-card'));
      cards.forEach(function (sectionCard) {
        var scrollWrap = sectionCard.querySelector('.table-container, [class*="scroll"], .insp-table-wrap') ||
                         (sectionCard.querySelector('table') ? sectionCard.querySelector('table').parentElement : null);
        if (!scrollWrap) return;

        var switchBar = sectionCard.querySelector('.m-view-switch-bar');
        var cardList = sectionCard.querySelector('.m-card-list');

        if (!switchBar) {
          switchBar = document.createElement('div');
          switchBar.className = 'm-view-switch-bar';
          switchBar.innerHTML =
            '<div class="m-view-switch-left"><span class="m-count-label"></span></div>' +
            '<div class="m-view-seg" role="group" aria-label="보기 전환">' +
              '<button type="button" class="m-view-seg-btn' + (inspMode === 'card' ? ' active' : '') + '" data-m-mode="card">카드형</button>' +
              '<button type="button" class="m-view-seg-btn' + (inspMode === 'table' ? ' active' : '') + '" data-m-mode="table">표 보기</button>' +
            '</div>';
          cardList = document.createElement('div');
          cardList.className = 'm-card-list';
          scrollWrap.parentElement.insertBefore(switchBar, scrollWrap);
          scrollWrap.parentElement.insertBefore(cardList, scrollWrap);

          switchBar.addEventListener('click', function (e) {
            var btn = e.target.closest('.m-view-seg-btn');
            if (!btn) return;
            inspMode = btn.getAttribute('data-m-mode') || 'card';
            renderLineCards();
          });

          cardList.addEventListener('click', function (e) {
            var jumpBtn = e.target.closest('[data-m-insp-jump-idx]');
            if (jumpBtn) {
              var jIdx = parseInt(jumpBtn.getAttribute('data-m-insp-jump-idx'), 10);
              var sRows = sectionCard.querySelectorAll('tbody tr.insp-search-result-row');
              if (!isNaN(jIdx) && sRows[jIdx]) {
                if (mInspSearchInput) mInspSearchInput.value = '';
                sRows[jIdx].click();
              }
              return;
            }
            var mBtn = e.target.closest('.m-insp-timer-btn');
            if (!mBtn) return;
            var certId = mBtn.getAttribute('data-m-timer-cert-id');
            if (!certId) return;
            var realBtn = sectionCard.querySelector('.insp-timer-btn[data-timer-cert-id="' + certId + '"]');
            if (realBtn) realBtn.click();
          });
        }

        switchBar.querySelectorAll('.m-view-seg-btn').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-m-mode') === inspMode);
        });

        if (!isMobileWidth()) {
          scrollWrap.classList.remove('m-table-hidden-on-mobile');
          cardList.classList.add('is-hidden');
          return;
        }

        if (inspMode === 'table') {
          cardList.classList.add('is-hidden');
          scrollWrap.classList.remove('m-table-hidden-on-mobile');
          return;
        }

        cardList.classList.remove('is-hidden');
        scrollWrap.classList.add('m-table-hidden-on-mobile');

        var searchRows = Array.prototype.slice.call(sectionCard.querySelectorAll('tbody tr.insp-search-result-row'));
        var nameCells = Array.prototype.slice.call(sectionCard.querySelectorAll('tbody td.insp-name-cell'));
        var countEl = switchBar.querySelector('.m-count-label');

        if (!nameCells.length && searchRows.length) {
          if (countEl) countEl.textContent = '검색결과 ' + searchRows.length + '건';
          cardList.innerHTML = searchRows.map(function (sTr, sIdx) {
            var tds = sTr.querySelectorAll('td');
            var wkTxt = tds[1] ? tds[1].textContent.replace(/\s+/g, ' ').trim() : '-';
            var lnTxt = tds[2] ? tds[2].textContent.trim() : '-';
            var nmTxt = tds[3] ? tds[3].textContent.trim() : '-';
            var lotTxt = tds[4] ? tds[4].textContent.trim() : '-';
            var tgtTxt = tds[5] ? tds[5].textContent.trim() : '0';
            var cmpTxt = tds[6] ? tds[6].textContent.trim() : '0';
            var remTxt = tds[7] ? tds[7].textContent.trim() : '0';
            return (
              '<article class="m-data-card">' +
                '<div class="m-card-top">' +
                  '<span class="m-card-tag">' + escHtml(wkTxt) + '</span>' +
                  '<span class="m-card-status st-reg">' + escHtml(lnTxt) + '</span>' +
                '</div>' +
                '<h3 class="m-card-title">' + escHtml(nmTxt) + '</h3>' +
                '<div class="m-card-meta">' +
                  '<div class="m-meta-item"><span class="m-meta-label">로트번호</span><span class="m-meta-val">' + escHtml(lotTxt) + '</span></div>' +
                  '<div class="m-meta-item"><span class="m-meta-label">목표 / 완료 / 잔여</span><span class="m-meta-val">' + escHtml(tgtTxt + ' / ' + cmpTxt + ' / ' + remTxt) + '</span></div>' +
                '</div>' +
                '<button type="button" class="m-detail-btn" data-m-insp-jump-idx="' + sIdx + '">해당 주차 열기 →</button>' +
              '</article>'
            );
          }).join('');
          return;
        }

        if (countEl) countEl.textContent = '품목 ' + nameCells.length + '건';

        if (!nameCells.length) {
          cardList.innerHTML = '<div class="m-empty-box">표시할 생산실적 품목이 없습니다.</div>';
          return;
        }

        cardList.innerHTML = nameCells.map(function (nameTd) {
          var tr = nameTd.closest('tr');
          var titleDiv = nameTd.querySelector('.insp-name-row > div > div:first-child');
          var siteDiv = nameTd.querySelector('.insp-site-sub');
          var timerBtn = nameTd.querySelector('.insp-timer-btn');
          var certId = timerBtn ? timerBtn.getAttribute('data-timer-cert-id') : '';
          var isRunning = timerBtn && timerBtn.classList.contains('is-running');
          var isActive = timerBtn && timerBtn.classList.contains('is-active');

          var lotTd = nameTd.nextElementSibling;
          var qtyTd = lotTd ? lotTd.nextElementSibling : null;
          var lotNo = lotTd ? lotTd.textContent.trim() : '-';
          var lotQty = qtyTd ? qtyTd.textContent.trim() : '-';

          var btnCls = isRunning ? 'is-running' : (isActive ? 'is-active' : '');
          var btnLabel = isRunning ? '작업시간 측정중 (열기)' : (isActive ? '대기중 · 측정 열기' : '작업시간 측정');
          var statusBadge = isRunning
            ? '<span class="m-card-status st-apply">측정중</span>'
            : (isActive ? '<span class="m-card-status st-done">측정대기</span>' : '');

          return (
            '<article class="m-data-card">' +
              '<div class="m-card-top">' +
                '<span class="m-card-tag">로트 ' + escHtml(lotNo) + '</span>' +
                statusBadge +
              '</div>' +
              '<h3 class="m-card-title">' + escHtml(titleDiv ? titleDiv.textContent.trim() : '-') + '</h3>' +
              (siteDiv ? '<div class="m-card-sub">현장: ' + escHtml(siteDiv.textContent.trim()) + '</div>' : '') +
              '<div class="m-card-meta">' +
                '<div class="m-meta-item"><span class="m-meta-label">로트수량</span><span class="m-meta-val">' + escHtml(lotQty) + '</span></div>' +
                '<div class="m-meta-item"><span class="m-meta-label">로트번호</span><span class="m-meta-val">' + escHtml(lotNo) + '</span></div>' +
              '</div>' +
              (certId
                ? '<button type="button" class="m-insp-timer-btn ' + btnCls + '" data-m-timer-cert-id="' + escHtml(certId) + '">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>' +
                    '<span>' + btnLabel + '</span>' +
                  '</button>'
                : '') +
            '</article>'
          );
        }).join('');
      });
      } finally {
        if (lineObs) lineObs.observe(lineContainer, { childList: true, subtree: true });
      }
    }

    syncMobileInspectionCards = renderLineCards;

    lineObs = new MutationObserver(function () {
      renderLineCards();
    });
    renderLineCards();
  }

  /* ========================================================================
     4단계: 캘린더 (#tab-attendance) 모바일 주간 뷰 (행: 월~금, 열: 날짜/일정)
     ======================================================================== */
  var syncMobileCalendarCards = null;

  function initMobileCalendarView() {
    var calCard = document.querySelector('#tab-attendance .att-calendar-card');
    var calBody = document.getElementById('att-cal-body');
    if (!calCard || !calBody) return;

    var weekView = document.createElement('div');
    weekView.className = 'm-cal-week-view';
    weekView.innerHTML =
      '<div class="m-cal-sched-controls">' +
        '<div class="m-cal-sched-row1">' +
          '<select class="form-select form-select-sm m-cal-sched-select" id="m-cal-year-select" aria-label="연도 선택"></select>' +
          '<select class="form-select form-select-sm m-cal-sched-select" id="m-cal-month-select" aria-label="월 선택">' +
            '<option value="01">1월</option><option value="02">2월</option><option value="03">3월</option>' +
            '<option value="04">4월</option><option value="05">5월</option><option value="06">6월</option>' +
            '<option value="07">7월</option><option value="08">8월</option><option value="09">9월</option>' +
            '<option value="10">10월</option><option value="11">11월</option><option value="12">12월</option>' +
          '</select>' +
          '<select class="form-select form-select-sm m-cal-sched-select m-cal-week-select" aria-label="캘린더 주차 선택"></select>' +
          '<select class="form-select form-select-sm m-cal-sched-select" id="m-cal-line-select" aria-label="작업반 선택">' +
            '<option value="ALL">전체 반</option>' +
            '<option value="감지기반">감지기반</option>' +
            '<option value="유도등반">유도등반</option>' +
            '<option value="수신기반">수신기반</option>' +
          '</select>' +
        '</div>' +
        '<div class="m-cal-search-bar">' +
          '<input type="text" class="form-input form-input-sm m-cal-search-input" id="m-cal-sched-search" placeholder="통합검색">' +
        '</div>' +
      '</div>' +
      '<div class="m-cal-days-list"></div>';
    calCard.appendChild(weekView);

    var schedControls = weekView.querySelector('.m-cal-sched-controls');
    var mLineSelect = weekView.querySelector('#m-cal-line-select');
    var mYearSelect = weekView.querySelector('#m-cal-year-select');
    var mMonthSelect = weekView.querySelector('#m-cal-month-select');
    var weekBar = null;
    var weekSelect = weekView.querySelector('.m-cal-week-select');
    var mSearchInput = weekView.querySelector('#m-cal-sched-search');
    var daysList = weekView.querySelector('.m-cal-days-list');
    var selectedWeekId = 'ALL';
    var lastSchedYm = '';
    var calObs = null;

    function getYearWeekMetaList(yearStr) {
      var yr = String(yearStr || new Date().getFullYear());
      var raw = (typeof window.generateYearWeeks === 'function') ? window.generateYearWeeks(yr) : [];
      var fmtShort = function (d) {
        return (d.getMonth() + 1) + '/' + d.getDate();
      };
      return raw.map(function (w) {
        var endParts = String(w.endDate || '').split('-').map(Number);
        var rangeTxt = '';
        if (endParts.length === 3 && endParts[0]) {
          var fri = new Date(endParts[0], endParts[1] - 1, endParts[2]);
          var mon = new Date(fri.getFullYear(), fri.getMonth(), fri.getDate() - 4);
          rangeTxt = ' (' + fmtShort(mon) + '~' + fmtShort(fri) + ')';
        }
        return {
          id: w.id,
          month: w.month,
          label: w.id + rangeTxt
        };
      }).reverse();
    }

    var chipPopup = document.getElementById('m-cal-sched-popup');
    if (!chipPopup) {
      chipPopup = document.createElement('div');
      chipPopup.id = 'm-cal-sched-popup';
      chipPopup.className = 'm-cal-sched-popup-overlay';
      chipPopup.innerHTML =
        '<div class="m-cal-sched-popup-card" role="dialog" aria-modal="true" aria-labelledby="m-cal-chip-title">' +
          '<div class="m-cal-sched-popup-head">' +
            '<div class="m-cal-sched-popup-title-wrap">' +
              '<span class="m-cal-sched-popup-date" id="m-cal-chip-date"></span>' +
              '<h4 class="m-cal-sched-popup-title" id="m-cal-chip-title"></h4>' +
            '</div>' +
            '<button type="button" class="m-cal-sched-popup-close" aria-label="닫기">&times;</button>' +
          '</div>' +
          '<div class="m-cal-sched-popup-body" id="m-cal-chip-body"></div>' +
          '<div class="m-cal-sched-popup-foot">' +
            '<button type="button" class="m-cal-sched-popup-ok">닫기</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(chipPopup);

      chipPopup.addEventListener('click', function (ev) {
        if (ev.target === chipPopup || ev.target.closest('.m-cal-sched-popup-close, .m-cal-sched-popup-ok')) {
          chipPopup.classList.remove('is-open');
        }
      });
    }

    function openCalSchedChipPopup(chipEl) {
      var rawTooltip = (chipEl.getAttribute('data-tooltip') || '').trim();
      var dateStr = chipEl.getAttribute('data-date') || '';
      var lines = rawTooltip ? rawTooltip.split(/\r?\n/).filter(Boolean) : [];
      var fallbackName = (chipEl.querySelector('.cal-sched-chip-name')?.textContent || '').trim();
      var titleText = lines.length ? lines[0] : (fallbackName || '생산일정 상세');
      var bodyLines = lines.length > 1 ? lines.slice(1) : [];

      var dateEl = document.getElementById('m-cal-chip-date');
      var titleEl = document.getElementById('m-cal-chip-title');
      var bodyEl = document.getElementById('m-cal-chip-body');
      if (dateEl) {
        dateEl.textContent = dateStr;
        dateEl.style.display = dateStr ? '' : 'none';
      }
      if (titleEl) titleEl.textContent = titleText;
      if (bodyEl) {
        if (bodyLines.length) {
          bodyEl.innerHTML = bodyLines.map(function (line) {
            var sepIdx = line.indexOf(' : ');
            if (sepIdx > 0) {
              var k = line.slice(0, sepIdx).trim();
              var v = line.slice(sepIdx + 3).trim();
              return '<div class="m-cal-sched-popup-row"><span class="m-cal-sched-popup-k">' + escHtml(k) + '</span><span class="m-cal-sched-popup-v">' + escHtml(v) + '</span></div>';
            }
            return '<div class="m-cal-sched-popup-site">' + escHtml(line) + '</div>';
          }).join('');
        } else {
          bodyEl.innerHTML = '<div class="m-cal-sched-popup-site">상세 정보가 없습니다.</div>';
        }
      }
      chipPopup.classList.add('is-open');
    }

    weekSelect.addEventListener('change', function () {
      if (weekSelect.dataset.syncing === '1') return;
      selectedWeekId = weekSelect.value || 'ALL';
      if (selectedWeekId !== 'ALL') {
        var curYear = (mYearSelect && mYearSelect.value) || String(new Date().getFullYear());
        var metaList = getYearWeekMetaList(curYear);
        var foundMeta = metaList.find(function (m) { return m.id === selectedWeekId; });
        if (foundMeta && foundMeta.month) {
          var targetMonthVal = String(foundMeta.month).padStart(2, '0');
          var origMonth = document.getElementById('att-month-select');
          if (origMonth && origMonth.value !== targetMonthVal) {
            origMonth.value = targetMonthVal;
            origMonth.dispatchEvent(new Event('change', { bubbles: true }));
            return;
          }
        }
      }
      renderMobileWeek();
    });

    if (mLineSelect) {
      mLineSelect.addEventListener('change', function () {
        var val = mLineSelect.value || 'ALL';
        var btn = document.querySelector('#cal-sched-line-filter .plan-seg-btn[data-line="' + val + '"]');
        if (btn) btn.click();
      });
    }
    if (mYearSelect) {
      mYearSelect.addEventListener('change', function () {
        selectedWeekId = 'ALL';
        var origYear = document.getElementById('att-year-select');
        if (origYear && origYear.value !== mYearSelect.value) {
          origYear.value = mYearSelect.value;
          origYear.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }
    if (mMonthSelect) {
      mMonthSelect.addEventListener('change', function () {
        selectedWeekIdx = 'ALL';
        var origMonth = document.getElementById('att-month-select');
        if (origMonth && origMonth.value !== mMonthSelect.value) {
          origMonth.value = mMonthSelect.value;
          origMonth.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }
    if (mSearchInput) {
      mSearchInput.addEventListener('input', function () {
        var issueSearch = document.getElementById('cal-issue-search');
        var calModeChip = document.getElementById('chip-cal-mode');
        var isIssueNow = calModeChip && calModeChip.textContent.trim() === '자재요청';
        if (isIssueNow && issueSearch) {
          if (issueSearch.value !== mSearchInput.value) {
            issueSearch.value = mSearchInput.value;
            issueSearch.dispatchEvent(new Event('input', { bubbles: true }));
          }
          return;
        }
        renderMobileWeek();
      });
    }

    daysList.addEventListener('click', function (e) {
      var rowEl = e.target.closest('.m-cal-day-row');
      if (!rowEl) return;
      var wIdx = rowEl.getAttribute('data-m-week-idx');
      var dIdx = parseInt(rowEl.getAttribute('data-m-day-idx') || '-1', 10);
      var origRow = calBody.querySelectorAll('.att-cal-row')[Number(wIdx)];
      if (!origRow) return;
      var origCell = origRow.querySelectorAll('.att-day-cell')[dIdx];
      if (!origCell) return;

      // '+ 등록' 버튼 클릭 시 해당 일자 근태 등록 모달 열기
      var addBtn = e.target.closest('.m-cal-add-btn');
      if (addBtn) {
        origCell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
        window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
        return;
      }

      // 칩 클릭이면 생산일정 칩은 상세 팝업 표시, 근태 칩은 원본 칩으로 클릭 전달
      var chip = e.target.closest('.cal-sched-chip, .att-event-chip, .att-event-pill');
      if (chip) {
        if (chip.classList.contains('cal-sched-chip')) {
          openCalSchedChipPopup(chip);
          return;
        }
        var chipIdx = Array.prototype.indexOf.call(
          rowEl.querySelectorAll('.cal-sched-chip, .att-event-chip, .att-event-pill'),
          chip
        );
        var origChip = origCell.querySelectorAll('.cal-sched-chip, .att-event-chip, .att-event-pill')[chipIdx];
        if (origChip) {
          origChip.click();
          return;
        }
      }
      origCell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
      origCell.click();
    });

    function syncMobileSchedDropdowns() {
      var origLineBtn = document.querySelector('#cal-sched-line-filter .plan-seg-btn.active');
      if (mLineSelect && origLineBtn && origLineBtn.dataset.line) {
        mLineSelect.value = origLineBtn.dataset.line;
      }
      var origYear = document.getElementById('att-year-select');
      if (mYearSelect && origYear) {
        if (mYearSelect.options.length !== origYear.options.length) {
          mYearSelect.innerHTML = Array.prototype.map.call(origYear.options, function (opt) {
            return '<option value="' + escHtml(opt.value) + '">' + escHtml(opt.textContent) + '</option>';
          }).join('');
        }
        mYearSelect.value = origYear.value;
      }
      var origMonth = document.getElementById('att-month-select');
      if (mMonthSelect && origMonth) {
        mMonthSelect.value = origMonth.value;
      }
      var curYm = (origYear ? origYear.value : '') + '-' + (origMonth ? origMonth.value : '');
      if (lastSchedYm && lastSchedYm !== curYm) {
        selectedWeekIdx = 'ALL';
      }
      lastSchedYm = curYm;
    }

    function renderMobileWeek() {
      if (!isMobileWidth()) return;

      var isScheduleMode = calBody.classList.contains('is-schedule-mode');
      var tabAtt = document.getElementById('tab-attendance');
      if (tabAtt) tabAtt.classList.toggle('is-m-sched-mode', isScheduleMode);
      if (schedControls) schedControls.style.display = isScheduleMode ? '' : 'none';
      if (weekBar) weekBar.style.display = isScheduleMode ? '' : 'none';

      // 모바일 생산일정은 1달 전체 주차가 다 나오도록 월간('month') 모드 유지
      var weekBtn = document.querySelector('#att-cal-range-group .plan-seg-btn[data-range="week"]');
      var monthBtn = document.querySelector('#att-cal-range-group .plan-seg-btn[data-range="month"]');
      if (isScheduleMode) {
        syncMobileSchedDropdowns();
        delete weekView.dataset.autoSwitchedAttMonth;
        if (weekBtn && monthBtn && weekBtn.classList.contains('active') && !weekView.dataset.autoSwitchedSchedMonth) {
          weekView.dataset.autoSwitchedSchedMonth = '1';
          monthBtn.click();
          return;
        }
      } else {
        delete weekView.dataset.autoSwitchedSchedMonth;
        if (weekBtn && monthBtn && weekBtn.classList.contains('active') && !weekView.dataset.autoSwitchedAttMonth) {
          weekView.dataset.autoSwitchedAttMonth = '1';
          monthBtn.click();
          return;
        }
      }

      var rows = Array.prototype.slice.call(calBody.querySelectorAll('.att-cal-row'));
      if (!rows.length) {
        daysList.innerHTML = '<div class="m-empty-box">표시할 캘린더 일정이 없습니다.</div>';
        return;
      }

      var dowNames = ['일', '월', '화', '수', '목', '금', '토'];

      function buildDayRowHtml(cell, rowIdx, d, weekBadgeText) {
        var isToday = cell.classList.contains('is-today');
        var isOffday = cell.classList.contains('is-offday') || cell.classList.contains('is-holiday') || cell.classList.contains('is-closed');
        var isOtherMonth = cell.classList.contains('is-other-month');

        var numEl = cell.querySelector('.att-day-num, .cal-day-num, .day-num');
        var dateNumText = numEl ? numEl.textContent.replace(/\s+/g, ' ').trim() : '';
        if (!dateNumText && cell.dataset && cell.dataset.date) {
          var parts = cell.dataset.date.split('-');
          if (parts.length === 3) dateNumText = Number(parts[1]) + '/' + Number(parts[2]);
        }
        if (!dateNumText) {
          var firstText = (cell.textContent || '').trim().match(/^\d{1,2}(?:\/\d{1,2})?/);
          dateNumText = firstText ? firstText[0] : '';
        }

        var searchQ = (isScheduleMode && mSearchInput) ? (mSearchInput.value || '').trim().toLowerCase() : '';
        var tags = Array.prototype.slice.call(cell.querySelectorAll('.att-day-tag, .cal-conflict-badge, .cal-sched-chip, .att-event-chip, .att-event-pill'));
        var itemsHtml = tags.length
          ? tags.map(function (t) {
              if (t.classList.contains('cal-sched-chip') && isScheduleMode) {
                var siteTxt = (t.getAttribute('data-site') || '').trim();
                var lineTxt = (t.getAttribute('data-line') || '').trim();
                if (searchQ) {
                  var hay = (
                    (t.textContent || '') + ' ' +
                    siteTxt + ' ' +
                    lineTxt + ' ' +
                    (t.getAttribute('data-tooltip') || '')
                  ).toLowerCase();
                  if (hay.indexOf(searchQ) === -1) return '';
                }
                if (lineTxt === '수신기반' && siteTxt && !t.querySelector('.cal-sched-chip-site')) {
                  var clone = t.cloneNode(true);
                  clone.classList.add('has-site-sub');
                  var bodyDiv = document.createElement('div');
                  bodyDiv.className = 'cal-sched-chip-body';
                  var topDiv = document.createElement('div');
                  topDiv.className = 'cal-sched-chip-top';
                  while (clone.firstChild) topDiv.appendChild(clone.firstChild);
                  var siteDiv = document.createElement('div');
                  siteDiv.className = 'cal-sched-chip-site';
                  siteDiv.textContent = siteTxt;
                  bodyDiv.appendChild(topDiv);
                  bodyDiv.appendChild(siteDiv);
                  clone.appendChild(bodyDiv);
                  return clone.outerHTML;
                }
              }
              return t.outerHTML;
            }).filter(Boolean).join('')
          : '';
        if (!itemsHtml) {
          itemsHtml = '<span class="m-cal-empty-day">' + (searchQ ? '검색 결과 없음' : '일정 없음') + '</span>';
        }

        var addBtnHtml = (!isScheduleMode && !isOffday)
          ? '<button type="button" class="m-cal-add-btn" title="근태 등록">+ 등록</button>'
          : '';

        var weekTagHtml = (!isScheduleMode && d === 0 && weekBadgeText)
          ? '<span class="m-cal-week-tag">' + escHtml(weekBadgeText) + '</span>'
          : '';

        return (
          '<div class="m-cal-day-row' +
            (isToday ? ' is-today' : '') +
            (isOffday ? ' is-offday' : '') +
            (isOtherMonth ? ' is-other-month' : '') +
            (!isScheduleMode && d === 0 ? ' is-sunday-start' : '') +
          '" data-m-week-idx="' + escHtml(String(rowIdx)) + '" data-m-day-idx="' + d + '">' +
            '<div class="m-cal-day-col">' +
              weekTagHtml +
              '<span class="m-cal-dow">' + dowNames[d] + '</span>' +
              '<span class="m-cal-date-num">' + escHtml(dateNumText) + '</span>' +
            '</div>' +
            '<div class="m-cal-items-col">' + itemsHtml + '</div>' +
            addBtnHtml +
          '</div>'
        );
      }

      if (!isScheduleMode) {
        var monthHtml = '';
        rows.forEach(function (row, rIdx) {
          var badge = row.querySelector('.att-week-badge');
          var weekLabel = badge ? badge.textContent.trim() : ('W' + (rIdx + 1));
          var dayCells = Array.prototype.slice.call(row.querySelectorAll('.att-day-cell'));
          for (var d = 0; d <= 6; d++) {
            if (dayCells[d]) {
              monthHtml += buildDayRowHtml(dayCells[d], rIdx, d, weekLabel);
            }
          }
        });
        daysList.innerHTML = monthHtml || '<div class="m-empty-box">표시할 캘린더 일정이 없습니다.</div>';
        return;
      }

      // 생산일정: 연도 기준 전체 주차 선택 드롭다운 (최근 주차가 위, 선택 시 해당 월로 자동 이동)
      var fmtShortDate = function (ds) {
        if (!ds) return '';
        var p = ds.split('-');
        return p.length === 3 ? (Number(p[1]) + '/' + Number(p[2])) : ds;
      };
      var weekLabels = [];
      var rowByWeekId = {};
      var rowIdxByWeekId = {};
      rows.forEach(function (r, idx) {
        var badge = r.querySelector('.att-week-badge');
        var label = badge ? badge.textContent.trim() : (idx + 1) + '주차';
        var rDays = r.querySelectorAll('.att-day-cell');
        var monDs = rDays[1] ? (rDays[1].getAttribute('data-date') || '') : '';
        var friDs = rDays[5] ? (rDays[5].getAttribute('data-date') || '') : '';
        var rangeTxt = (monDs && friDs) ? (' (' + fmtShortDate(monDs) + '~' + fmtShortDate(friDs) + ')') : '';
        var fullLbl = label + rangeTxt;
        weekLabels.push(fullLbl);
        if (badge) {
          rowByWeekId[label] = r;
          rowIdxByWeekId[label] = idx;
        }
      });

      var activeYear = (mYearSelect && mYearSelect.value) || String(new Date().getFullYear());
      var yearWeeksDesc = getYearWeekMetaList(activeYear);
      var optionsHtml = '<option value="ALL">전체 주차</option>' + (
        yearWeeksDesc.length > 0
          ? yearWeeksDesc.map(function (w) {
              return '<option value="' + escHtml(w.id) + '">' + escHtml(w.label) + '</option>';
            }).join('')
          : weekLabels.slice().reverse().map(function (lbl, rIdx) {
              var origIdx = weekLabels.length - 1 - rIdx;
              return '<option value="ROW_' + origIdx + '">' + escHtml(lbl) + '</option>';
            }).join('')
      );

      weekSelect.innerHTML = optionsHtml;
      if (!selectedWeekId) selectedWeekId = 'ALL';
      var hasOpt = Array.prototype.some.call(weekSelect.options, function (o) { return o.value === selectedWeekId; });
      if (!hasOpt) selectedWeekId = 'ALL';
      weekSelect.value = selectedWeekId;
      weekSelect.dataset.syncing = '1';
      weekSelect.dispatchEvent(new Event('change', { bubbles: false }));
      delete weekSelect.dataset.syncing;

      var html = '';
      if (selectedWeekId === 'ALL') {
        rows.forEach(function (r, rIdx) {
          var dayCells = Array.prototype.slice.call(r.querySelectorAll('.att-day-cell'));
          var weekHtml = '';
          for (var d = 1; d <= 5; d++) {
            if (dayCells[d]) {
              weekHtml += buildDayRowHtml(dayCells[d], rIdx, d, '');
            }
          }
          if (weekHtml) {
            html += '<div class="m-cal-week-divider">' + escHtml(weekLabels[rIdx] || '') + '</div>' + weekHtml;
          }
        });
      } else {
        var targetRow = rowByWeekId[selectedWeekId] || rows[Number(String(selectedWeekId).replace('ROW_', '')) || 0] || rows[0];
        var wIdxNum = rowIdxByWeekId[selectedWeekId] !== undefined ? rowIdxByWeekId[selectedWeekId] : 0;
        // 접혀 있는 주차(+N 더보기)가 있으면 모바일에서는 해당 주차의 모든 품목이 다 보이도록 자동 펼침
        var expandBtn = targetRow.querySelector('.att-week-expand-btn:not(.is-expanded)');
        if (expandBtn && !targetRow.classList.contains('is-week-expanded')) {
          expandBtn.click();
          return;
        }
        var dayCells = Array.prototype.slice.call(targetRow.querySelectorAll('.att-day-cell'));
        for (var d = 1; d <= 5; d++) {
          if (dayCells[d]) {
            html += buildDayRowHtml(dayCells[d], wIdxNum, d, '');
          }
        }
      }

      daysList.innerHTML = html || '<div class="m-empty-box">표시할 평일(월~금) 데이터가 없습니다.</div>';
    }

    syncMobileCalendarCards = renderMobileWeek;

    calObs = new MutationObserver(function () {
      calObs.disconnect();
      try {
        renderMobileWeek();
      } finally {
        calObs.observe(calBody, { childList: true, subtree: true });
      }
    });
    calObs.observe(calBody, { childList: true, subtree: true });
    renderMobileWeek();
  }

  /* ========================================================================
     5단계: 물류관리 (#tab-logistics) 모바일 카드 뷰 & 2단계 QR 입고·적치 스캐너
     - Step 1: 품목 QR (품목코드/로트번호/수량 예: AAAA/26-001/3000) 스캔 -> 입고대기 비교
     - Step 2: 일치 품목 확인 후 렉 QR (예: A-01-1) 스캔 -> 해당 자리에 입고·적치 저장
     ======================================================================== */
  function initMobileLogisticsView() {
    var inboundPane = document.getElementById('lg-pane-inbound');
    var mainCard = inboundPane ? inboundPane.querySelector('.lg-main-card') : null;
    if (!inboundPane || !mainCard) return;

    // 1) 상단 QR 스캔 버튼 바 추가
    var qrBar = document.createElement('div');
    qrBar.className = 'm-lg-qr-bar';
    qrBar.innerHTML =
      '<button type="button" class="m-lg-qr-open-btn" id="btn-m-lg-qr-scan">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect>' +
          '<rect x="3" y="14" width="7" height="7"></rect><path d="M14 14h3v3h-3zM17 17h4v4h-4zM14 20h3"></path>' +
        '</svg>' +
        '<span>QR 입고 · 렉 적치 스캔</span>' +
      '</button>';
    inboundPane.insertBefore(qrBar, mainCard);

    // 2) 입고대기 목록 테이블 -> 모바일 카드형 변환
    var lgTable = inboundPane.querySelector('.lg-table');
    if (lgTable) {
      if (!lgTable.id) lgTable.id = 'lg-inbound-table';
      createMobileViewModule({
        tableId: lgTable.id,
        tbodyId: 'lg-inbound-tbody',
        scrollWrapSelector: '.lg-table-scroll',
        hasWeekFilter: false,
        render: function (table, tbody, cardList, countLabel) {
          var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
          var dataRows = rows.filter(function (tr) { return tr.querySelectorAll('td').length > 3; });
          if (countLabel) countLabel.textContent = '목록 ' + dataRows.length + '건';

          if (!dataRows.length) {
            cardList.innerHTML = '<div class="m-empty-box">표시할 물류 입고/적치 내역이 없습니다.</div>';
            return;
          }

          cardList.innerHTML = dataRows.map(function (tr, rIdx) {
            var cells = tr.querySelectorAll('td');
            var status = cellText(cells, 1) || '-';
            var line = cellText(cells, 2) || '-';
            var itemInfo = cellText(cells, 3) || '-';
            var lotNo = cellText(cells, 4) || '-';
            var qtyInfo = cellText(cells, 5) || '-';
            var locInfo = cellText(cells, 6) || '-';
            var inDate = cellText(cells, 7) || '-';

            var hasAccept = !!tr.querySelector('.lg-btn-accept');
            var hasPlace = !!tr.querySelector('.lg-btn-place');
            var hasShip = !!tr.querySelector('.lg-btn-ship');

            var btnsHtml = '';
            if (hasAccept) btnsHtml += '<button type="button" class="btn btn-primary" data-m-lg-act="accept" data-m-lg-idx="' + rIdx + '">입고확인</button>';
            if (hasPlace) btnsHtml += '<button type="button" class="btn btn-outline" data-m-lg-act="place" data-m-lg-idx="' + rIdx + '">적치</button>';
            if (hasShip) btnsHtml += '<button type="button" class="btn btn-outline" data-m-lg-act="ship" data-m-lg-idx="' + rIdx + '">출고</button>';

            var stCls = status.indexOf('보관') >= 0 ? 'st-done' : (status.indexOf('적치') >= 0 ? 'st-reg' : 'st-apply');

            return (
              '<article class="m-data-card">' +
                '<div class="m-card-top">' +
                  '<span class="m-card-tag">' + escHtml(line) + ' · LOT ' + escHtml(lotNo) + '</span>' +
                  '<span class="m-card-status ' + stCls + '">' + escHtml(status) + '</span>' +
                '</div>' +
                '<h3 class="m-card-title">' + escHtml(itemInfo) + '</h3>' +
                '<div class="m-card-meta">' +
                  '<div class="m-meta-item"><span class="m-meta-label">보관수량 · 파렛트</span><span class="m-meta-val">' + escHtml(qtyInfo) + '</span></div>' +
                  '<div class="m-meta-item"><span class="m-meta-label">적치 위치</span><span class="m-meta-val">' + escHtml(locInfo) + '</span></div>' +
                '</div>' +
                (inDate && inDate !== '-' ? '<div class="m-card-sub" style="margin-top:6px; margin-bottom:0;">입고일자: ' + escHtml(inDate) + '</div>' : '') +
                (btnsHtml ? '<div class="m-lg-card-actions">' + btnsHtml + '</div>' : '') +
              '</article>'
            );
          }).join('');
        }
      });
    }

    // 카드 버튼 클릭 -> 원본 테이블 버튼 클릭 전달
    mainCard.addEventListener('click', function (e) {
      var actBtn = e.target.closest('[data-m-lg-act]');
      if (!actBtn) return;
      var act = actBtn.getAttribute('data-m-lg-act');
      var idx = parseInt(actBtn.getAttribute('data-m-lg-idx') || '-1', 10);
      var tbody = document.getElementById('lg-inbound-tbody');
      if (!tbody) return;
      var dataRows = Array.prototype.slice.call(tbody.querySelectorAll('tr')).filter(function (tr) {
        return tr.querySelectorAll('td').length > 3;
      });
      var tr = dataRows[idx];
      if (!tr) return;
      var targetSel = act === 'accept' ? '.lg-btn-accept' : (act === 'place' ? '.lg-btn-place' : '.lg-btn-ship');
      var origBtn = tr.querySelector(targetSel);
      if (origBtn) origBtn.click();
    });

    // 3) 다중 파렛트 QR 입고·적치 스캐너 모달 생성
    var modal = document.createElement('div');
    modal.className = 'm-qr-modal-overlay';
    modal.id = 'm-qr-scan-modal';
    modal.innerHTML =
      '<div class="m-qr-modal-card">' +
        '<div class="m-qr-modal-head">' +
          '<h3>QR 입고 · 렉 적치</h3>' +
          '<button type="button" class="m-qr-modal-close" id="btn-m-qr-close" aria-label="닫기">×</button>' +
        '</div>' +
        '<div class="m-qr-modal-body">' +
          '<div class="m-qr-top-bar">' +
            '<span class="m-qr-step-pill" id="m-qr-step-pill">1단계 · 물품 QR 연속 등록</span>' +
            '<button type="button" class="m-qr-cam-toggle-btn" id="btn-m-qr-toggle-cam">카메라 끄기</button>' +
          '</div>' +
          '<div class="m-qr-reader-box" id="m-qr-reader-box"></div>' +
          '<div class="m-qr-status-msg" id="m-qr-status-msg"></div>' +
          '<div class="m-qr-manual-row">' +
            '<input type="text" id="m-qr-manual-input" placeholder="품목 QR 입력 (예: AAAA/26-001/3000)">' +
            '<button type="button" id="btn-m-qr-manual-submit">등록</button>' +
          '</div>' +
          '<div class="m-qr-scanned-list" id="m-qr-scanned-list"></div>' +
          '<div class="m-qr-actions-row" id="m-qr-confirm-row" style="display:none;">' +
            '<button type="button" class="btn btn-outline" id="btn-m-qr-mode-item">물품 더 등록</button>' +
            '<button type="button" class="btn btn-primary" id="btn-m-qr-commit-all">일괄 적치 확정</button>' +
          '</div>' +
          '<div class="m-qr-done-log" id="m-qr-done-log" style="display:none;"></div>' +
        '</div>' +
      '</div>' +
      '<div class="m-qr-confirm-overlay" id="m-qr-confirm-overlay">' +
        '<div class="m-qr-confirm-card" role="dialog" aria-modal="true" aria-labelledby="m-qr-cf-title">' +
          '<div class="m-qr-confirm-head">' +
            '<h4 id="m-qr-cf-title">입고 물품 확인</h4>' +
            '<button type="button" class="m-qr-modal-close" id="btn-m-qr-cf-close" aria-label="닫기">×</button>' +
          '</div>' +
          '<p class="m-qr-confirm-desc">스캔한 물품 정보가 맞는지 확인 후 진행해 주세요.</p>' +
          '<div class="m-qr-confirm-grid">' +
            '<div class="m-qr-confirm-row"><span>품목코드</span><strong id="m-qr-cf-code">-</strong></div>' +
            '<div class="m-qr-confirm-row"><span>품명</span><strong id="m-qr-cf-name">-</strong></div>' +
            '<div class="m-qr-confirm-row"><span>로트번호</span><strong id="m-qr-cf-lot">-</strong></div>' +
            '<div class="m-qr-confirm-row"><span>로트수량</span><strong id="m-qr-cf-qty">-</strong></div>' +
          '</div>' +
          '<div class="m-qr-confirm-actions">' +
            '<button type="button" class="btn btn-outline" id="btn-m-qr-cf-cancel">취소</button>' +
            '<button type="button" class="btn btn-primary" id="btn-m-qr-cf-ok">확인 (렉 적치로)</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    var stepPill = document.getElementById('m-qr-step-pill');
    var statusMsg = document.getElementById('m-qr-status-msg');
    var scannedListEl = document.getElementById('m-qr-scanned-list');
    var manualInp = document.getElementById('m-qr-manual-input');
    var confirmRow = document.getElementById('m-qr-confirm-row');
    var doneLogEl = document.getElementById('m-qr-done-log');

    var scanMode = 'item'; // 'item' | 'rack'
    var targetPalletIdx = -1;
    var scannedPallets = []; // [{ certId, code, name, lotNo, remainQty, qty, slotId }]
    var doneLogs = [];
    var html5Qr = null;
    var cameraActive = false;
    var lastDecoded = '';
    var lastDecodedAt = 0;
    var pendingConfirmLot = null;
    var camToggleBtn = document.getElementById('btn-m-qr-toggle-cam');
    var qrConfirmOverlay = document.getElementById('m-qr-confirm-overlay');
    var qrCfCodeEl = document.getElementById('m-qr-cf-code');
    var qrCfNameEl = document.getElementById('m-qr-cf-name');
    var qrCfLotEl = document.getElementById('m-qr-cf-lot');
    var qrCfQtyEl = document.getElementById('m-qr-cf-qty');

    function openQrConfirmPopup(item) {
      pendingConfirmLot = item;
      if (qrCfCodeEl) qrCfCodeEl.textContent = item.code || '-';
      if (qrCfNameEl) qrCfNameEl.textContent = item.name || '-';
      if (qrCfLotEl) qrCfLotEl.textContent = item.lotNo || '-';
      if (qrCfQtyEl) {
        var lotTotal = Number(item.totalQty || item.remainQty || item.qty || 0);
        var scanQty = Number(item.qty || 0);
        qrCfQtyEl.textContent = (scanQty && scanQty !== lotTotal)
          ? lotTotal.toLocaleString() + '개 (이번 입고 ' + scanQty.toLocaleString() + '개)'
          : lotTotal.toLocaleString() + '개';
      }
      if (qrConfirmOverlay) qrConfirmOverlay.classList.add('is-open');
    }

    function closeQrConfirmPopup(resetLast) {
      pendingConfirmLot = null;
      if (qrConfirmOverlay) qrConfirmOverlay.classList.remove('is-open');
      if (resetLast) lastDecoded = '';
    }

    function updateCamToggleUI() {
      var readerEl = document.getElementById('m-qr-reader-box');
      if (readerEl) readerEl.style.display = cameraActive ? '' : 'none';
      if (camToggleBtn) {
        camToggleBtn.textContent = cameraActive ? '카메라 끄기' : '카메라 켜기';
        camToggleBtn.classList.toggle('is-off', !cameraActive);
      }
    }

    function vibrateOk() {
      try { if (navigator.vibrate) navigator.vibrate(90); } catch (e) {}
    }

    function showQrStatus(type, text) {
      statusMsg.className = 'm-qr-status-msg' + (type ? ' is-' + type : '');
      statusMsg.textContent = text || '';
      statusMsg.style.display = text ? 'block' : 'none';
    }

    function stopCamera() {
      cameraActive = false;
      updateCamToggleUI();
      if (!html5Qr) return Promise.resolve();
      var inst = html5Qr;
      html5Qr = null;
      return inst.stop().then(function () {
        try { inst.clear(); } catch (e) {}
      }).catch(function () {});
    }

    function startCamera() {
      var readerEl = document.getElementById('m-qr-reader-box');
      if (!readerEl) return;
      if (typeof window.Html5Qrcode === 'undefined') {
        cameraActive = false;
        updateCamToggleUI();
        showQrStatus('info', '카메라 모듈 로딩 중이거나 오프라인입니다. 아래 입력란에 QR 값을 직접 입력(또는 스캐너 입력)하세요.');
        return;
      }
      stopCamera().then(function () {
        try {
          cameraActive = true;
          updateCamToggleUI();
          html5Qr = new window.Html5Qrcode('m-qr-reader-box');
          html5Qr.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            function (decodedText) {
              if (pendingConfirmLot) return;
              var now = Date.now();
              if (decodedText === lastDecoded && now - lastDecodedAt < 1600) return;
              lastDecoded = decodedText;
              lastDecodedAt = now;
              handleQrInput(decodedText);
            },
            function () {}
          ).catch(function () {
            cameraActive = false;
            updateCamToggleUI();
            showQrStatus('info', '카메라를 실행할 수 없습니다 (HTTPS 접속 및 카메라 권한 필요). 아래 입력란으로 테스트·입력할 수 있습니다.');
          });
        } catch (err) {
          cameraActive = false;
          updateCamToggleUI();
          showQrStatus('info', '카메라 초기화 실패. 아래 입력란을 이용해 주세요.');
        }
      });
    }

    function setScanMode(mode, idx) {
      scanMode = mode;
      targetPalletIdx = typeof idx === 'number' ? idx : -1;
      if (mode === 'item') {
        stepPill.textContent = '1단계 · 물품 QR 연속 스캔';
        stepPill.classList.remove('is-rack-mode');
        manualInp.value = '';
        manualInp.placeholder = '품목 QR 입력 (예: AAAA/26-001/3000)';
      } else {
        var target = scannedPallets[targetPalletIdx];
        stepPill.textContent = '2단계 · 렉 QR 스캔' + (target ? ' (' + target.code + ' ' + target.qty.toLocaleString() + '개)' : '');
        stepPill.classList.add('is-rack-mode');
        manualInp.value = '';
        manualInp.placeholder = '렉 번호 QR 입력 (예: A-01-1)';
      }
      renderScannedPallets();
    }

    function getLotScannedSum(certId) {
      return scannedPallets.reduce(function (s, p) {
        return p.certId === certId ? s + p.qty : s;
      }, 0);
    }

    function renderScannedPallets() {
      if (!scannedPallets.length) {
        scannedListEl.innerHTML = '';
        confirmRow.style.display = 'none';
        return;
      }
      confirmRow.style.display = 'flex';
      var slots = (window.LogisticsModule && typeof window.LogisticsModule.getAllSlotOptions === 'function')
        ? window.LogisticsModule.getAllSlotOptions()
        : [];
      var slotOptsHtml = '<option value="">렉 위치 선택 ▾</option>' + slots.map(function (sl) {
        var tag = sl.used > 0 ? ' [' + sl.used + '/' + sl.capacity + 'P]' : '';
        return '<option value="' + escHtml(sl.slotId) + '">' + escHtml(sl.slotId + tag) + '</option>';
      }).join('');

      scannedListEl.innerHTML = scannedPallets.map(function (p, idx) {
        var lotSum = getLotScannedSum(p.certId);
        var isTarget = targetPalletIdx === idx;
        var isRackScanning = scanMode === 'rack' && isTarget;
        return (
          '<div class="m-qr-pallet-card' + (isTarget ? ' is-targeting' : '') + '" data-p-idx="' + idx + '">' +
            '<div class="m-qr-pallet-head">' +
              '<div>' +
                (isTarget ? '<span class="m-qr-selected-badge">선택됨</span> ' : '') +
                '<strong>' + escHtml(p.name) + '</strong> <span style="color:var(--text-sub);">(' + escHtml(p.code) + ')</span>' +
              '</div>' +
              '<button type="button" class="btn btn-xs btn-ghost text-danger" data-qr-del-idx="' + idx + '">삭제</button>' +
            '</div>' +
            '<div style="display:flex; justify-content:space-between; font-size:12px;">' +
              '<span>로트 <strong>' + escHtml(p.lotNo) + '</strong> · 이번 <strong>' + Number(p.qty).toLocaleString() + '개</strong></span>' +
              '<span style="color:var(--primary,#2563eb); font-weight:700;">등록 ' + Number(lotSum).toLocaleString() + ' / 대기 ' + Number(p.remainQty).toLocaleString() + '</span>' +
            '</div>' +
            '<div class="m-qr-pallet-ctrl">' +
              '<select data-qr-sel-rack="' + idx + '">' + slotOptsHtml + '</select>' +
              '<button type="button" class="m-qr-place-one-btn" data-qr-place-one="' + idx + '">수동 적치</button>' +
              '<button type="button" class="m-qr-rack-scan-btn' + (isRackScanning ? ' is-active' : '') + '" data-qr-pick-rack="' + idx + '">' + (isRackScanning ? 'QR 찍는중...' : 'QR 적치') + '</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      scannedPallets.forEach(function (p, idx) {
        var sel = scannedListEl.querySelector('select[data-qr-sel-rack="' + idx + '"]');
        if (sel && p.slotId) sel.value = p.slotId;
      });
    }

    function renderDoneLogs() {
      if (!doneLogs.length) {
        doneLogEl.style.display = 'none';
        doneLogEl.innerHTML = '';
        return;
      }
      doneLogEl.style.display = 'flex';
      doneLogEl.innerHTML = '<div style="font-weight:700; color:var(--text-sub);">방금 입고·적치 완료</div>' +
        doneLogs.slice(0, 5).map(function (msg) {
          return '<div class="m-qr-done-item">✓ ' + escHtml(msg) + '</div>';
        }).join('');
    }

    function handleQrInput(rawText) {
      var raw = String(rawText || '').trim();
      if (!raw) return;

      if (!window.LogisticsModule || typeof window.LogisticsModule.findLotByQr !== 'function') {
        showQrStatus('error', '물류관리 모듈이 아직 준비되지 않았습니다.');
        return;
      }

      // 품목 QR 형식('/' 포함)이면 물품 스캔으로 처리
      if (scanMode === 'item' || raw.indexOf('/') >= 0) {
        if (raw.indexOf('/') < 0) {
          showQrStatus('error', '1단계에서는 품목 QR(예: AAAA/26-001/3000)을 먼저 스캔하세요.');
          return;
        }
        var parts = raw.split('/').map(function (s) { return s.trim(); });
        var code = parts[0] || '';
        var lotNo = parts[1] || '';
        var qty = parts[2] ? Number(String(parts[2]).replace(/[^0-9]/g, '')) : 0;

        if (!code || !lotNo) {
          showQrStatus('error', '형식이 올바르지 않습니다. (예: AAAA/26-001/3000)');
          return;
        }

        var res = window.LogisticsModule.findLotByQr(code, lotNo, qty);
        if (!res.ok) {
          showQrStatus('error', res.message);
          return;
        }

        var lot = res.lot;
        var addQty = qty > 0 ? qty : lot.remainQty;
        var alreadyScanned = getLotScannedSum(lot.certId);

        if (alreadyScanned >= lot.remainQty || alreadyScanned + addQty > lot.remainQty) {
          showQrStatus('error', '중복 스캔! [' + lot.name + ' / ' + lot.lotNo + '] 대기 수량(' + lot.remainQty.toLocaleString() + '개)을 이미 모두 스캔했습니다. (현재 ' + alreadyScanned.toLocaleString() + '개)');
          return;
        }

        vibrateOk();
        openQrConfirmPopup({
          certId: lot.certId,
          code: lot.code,
          name: lot.name,
          lotNo: lot.lotNo,
          totalQty: lot.totalQty,
          remainQty: lot.remainQty,
          qty: addQty
        });
      } else {
        // 2단계: 렉 번호 QR (예: A-01-1)
        var slotId = raw.toUpperCase();
        var slotInfo = window.LogisticsModule.getSlotInfo ? window.LogisticsModule.getSlotInfo(slotId) : null;
        if (!slotInfo || slotInfo.disabled) {
          showQrStatus('error', '사용할 수 없거나 존재하지 않는 렉 번호입니다: ' + slotId);
          return;
        }
        var idx = targetPalletIdx >= 0 && scannedPallets[targetPalletIdx]
          ? targetPalletIdx
          : scannedPallets.findIndex(function (p) { return !p.slotId; });
        if (idx < 0) idx = scannedPallets.length - 1;
        if (idx < 0) {
          showQrStatus('error', '먼저 1단계 품목 QR을 등록해 주세요.');
          return;
        }
        var targetItem = scannedPallets[idx];
        placePalletAtIndex(idx, slotId);
      }
    }

    async function placePalletAtIndex(idx, slotId) {
      var p = scannedPallets[idx];
      if (!p) return;
      var targetSlot = String(slotId || p.slotId || '').trim().toUpperCase();
      if (!targetSlot) {
        showQrStatus('error', '적치할 렉 위치를 선택하거나 QR을 스캔해 주세요.');
        return;
      }
      var res = await window.LogisticsModule.acceptAndPlaceByQr(p.certId, targetSlot, p.qty);
      if (!res || !res.ok) {
        showQrStatus('error', (res && res.message) || '적치 처리 중 오류가 발생했습니다.');
        return;
      }
      vibrateOk();
      doneLogs.unshift(p.name + ' (' + p.lotNo + ') ' + p.qty.toLocaleString() + '개 → ' + targetSlot);
      scannedPallets.splice(idx, 1);
      if (scannedPallets.length > 0) {
        var nextIdx = Math.min(idx, scannedPallets.length - 1);
        setScanMode('rack', nextIdx);
      } else {
        setScanMode('item');
      }
      renderDoneLogs();
      showQrStatus('success', p.name + ' → ' + targetSlot + ' 적치 완료!');
    }

    camToggleBtn?.addEventListener('click', function () {
      if (cameraActive) {
        stopCamera();
        showQrStatus('info', '카메라가 꺼졌습니다. 등록된 품목을 선택해 수동 적치하거나 다시 카메라를 켜세요.');
      } else {
        startCamera();
      }
    });

    scannedListEl.addEventListener('click', function (e) {
      var delBtn = e.target.closest('[data-qr-del-idx]');
      if (delBtn) {
        var dIdx = parseInt(delBtn.getAttribute('data-qr-del-idx'), 10);
        scannedPallets.splice(dIdx, 1);
        if (targetPalletIdx === dIdx) setScanMode('item');
        else renderScannedPallets();
        return;
      }
      var placeBtn = e.target.closest('[data-qr-place-one]');
      if (placeBtn) {
        var plIdx = parseInt(placeBtn.getAttribute('data-qr-place-one'), 10);
        var selEl = scannedListEl.querySelector('select[data-qr-sel-rack="' + plIdx + '"]');
        var chosenSlot = selEl ? selEl.value : (scannedPallets[plIdx]?.slotId || '');
        placePalletAtIndex(plIdx, chosenSlot);
        return;
      }
      var pickBtn = e.target.closest('[data-qr-pick-rack]');
      if (pickBtn) {
        var pIdx = parseInt(pickBtn.getAttribute('data-qr-pick-rack'), 10);
        setScanMode('rack', pIdx);
        if (!cameraActive) startCamera();
        showQrStatus('info', '카메라로 선택한 품목의 렉 QR 스티커(예: A-01-1)를 스캔하세요.');
        return;
      }
      if (!e.target.closest('select, button')) {
        var card = e.target.closest('.m-qr-pallet-card');
        if (card) {
          var cIdx = parseInt(card.getAttribute('data-p-idx'), 10);
          if (!isNaN(cIdx)) {
            targetPalletIdx = cIdx;
            renderScannedPallets();
          }
        }
      }
    });

    scannedListEl.addEventListener('change', function (e) {
      var sel = e.target.closest('select[data-qr-sel-rack]');
      if (!sel) return;
      var idx = parseInt(sel.getAttribute('data-qr-sel-rack'), 10);
      if (scannedPallets[idx]) {
        scannedPallets[idx].slotId = sel.value || '';
      }
    });

    document.getElementById('btn-m-qr-mode-item')?.addEventListener('click', function () {
      setScanMode('item');
      showQrStatus('info', '추가할 품목 QR을 스캔하세요.');
    });

    document.getElementById('btn-m-qr-commit-all')?.addEventListener('click', async function () {
      if (!scannedPallets.length) return;
      var missing = scannedPallets.filter(function (p) { return !p.slotId; });
      if (missing.length > 0) {
        showQrStatus('error', '렉 위치가 지정되지 않은 파렛트가 ' + missing.length + '건 있습니다. 렉 QR을 찍거나 선택해 주세요.');
        return;
      }
      for (var i = 0; i < scannedPallets.length; i++) {
        var p = scannedPallets[i];
        var res = await window.LogisticsModule.acceptAndPlaceByQr(p.certId, p.slotId, p.qty);
        if (!res || !res.ok) {
          showQrStatus('error', (res && res.message) || '적치 처리 중 오류가 발생했습니다.');
          return;
        }
        doneLogs.unshift(p.name + ' (' + p.lotNo + ') ' + p.qty.toLocaleString() + '개 → ' + p.slotId);
      }
      vibrateOk();
      scannedPallets = [];
      setScanMode('item');
      renderDoneLogs();
      showQrStatus('success', '입고 및 렉 적치 저장이 완료되었습니다!');
    });

    function openQrModal() {
      scannedPallets = [];
      closeQrConfirmPopup(true);
      setScanMode('item');
      renderDoneLogs();
      showQrStatus('', '');
      modal.classList.add('is-open');
      startCamera();
    }

    function closeQrModal() {
      closeQrConfirmPopup(true);
      modal.classList.remove('is-open');
      stopCamera();
    }

    document.getElementById('btn-m-qr-cf-ok')?.addEventListener('click', function () {
      if (!pendingConfirmLot) return;
      var item = pendingConfirmLot;
      scannedPallets.push({
        certId: item.certId,
        code: item.code,
        name: item.name,
        lotNo: item.lotNo,
        remainQty: item.remainQty,
        qty: item.qty,
        slotId: ''
      });
      var newIdx = scannedPallets.length - 1;
      closeQrConfirmPopup(true);
      manualInp.value = '';
      vibrateOk();
      setScanMode('rack', newIdx);
      showQrStatus('success', '[' + item.name + '] 1단계 확인 완료! 렉 QR을 스캔하거나 아래에서 렉을 선택해 수동 적치하세요.');
    });
    document.getElementById('btn-m-qr-cf-cancel')?.addEventListener('click', function () {
      closeQrConfirmPopup(true);
    });
    document.getElementById('btn-m-qr-cf-close')?.addEventListener('click', function () {
      closeQrConfirmPopup(true);
    });
    qrConfirmOverlay?.addEventListener('click', function (e) {
      if (e.target === qrConfirmOverlay) closeQrConfirmPopup(true);
    });

    document.getElementById('btn-m-lg-qr-scan')?.addEventListener('click', openQrModal);
    document.getElementById('btn-m-qr-close')?.addEventListener('click', closeQrModal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeQrModal();
    });
    document.getElementById('btn-m-qr-manual-submit')?.addEventListener('click', function () {
      handleQrInput(manualInp.value);
    });
    manualInp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleQrInput(manualInp.value);
      }
    });

    // 4) 물품적치현황 (#lg-pane-rackmap): QR 출고리스트 담기 + 출고대기 카드 스택 + 상세보기/출고확정
    var rackPane = document.getElementById('lg-pane-rackmap');
    if (rackPane) {
      var rackMobileHost = document.createElement('div');
      rackMobileHost.className = 'm-lg-rackmap-mobile';
      rackMobileHost.innerHTML =
        '<button type="button" class="m-lg-qr-open-btn" id="btn-m-lg-ob-qr-scan">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect>' +
            '<rect x="3" y="14" width="7" height="7"></rect><path d="M14 14h3v3h-3zM17 17h4v4h-4zM14 20h3"></path>' +
          '</svg>' +
          '<span>QR 출고리스트 담기</span>' +
        '</button>' +
        '<div class="m-card-list" id="m-lg-ob-pending-list" style="display:flex;"></div>';
      rackPane.appendChild(rackMobileHost);

      var pendingListEl = document.getElementById('m-lg-ob-pending-list');
      var openPendingIds = {};

      function renderMobilePendingCards() {
        if (!pendingListEl || !window.LogisticsModule || typeof window.LogisticsModule.getOutboundState !== 'function') return;
        var st = window.LogisticsModule.getOutboundState();
        var pending = st.pending || [];

        if (!pending.length) {
          pendingListEl.innerHTML = '<div class="m-empty-box">담긴 출고리스트가 없습니다.<br>위 [QR 출고리스트 담기] 버튼을 눌러 출고할 품목을 스캔하세요.</div>';
          return;
        }

        pendingListEl.innerHTML = pending.map(function (pend) {
          var items = Array.isArray(pend.items) ? pend.items : [];
          var totalQty = items.reduce(function (s, it) { return s + (Number(it.qty) || 0); }, 0);
          var isOpen = !!openPendingIds[pend.id];

          var itemsHtml = items.map(function (it) {
            return (
              '<div class="m-lg-ob-item-row">' +
                '<div style="min-width:0; flex:1;">' +
                  '<div style="font-weight:700;">' + escHtml(it.name || it.code) + '</div>' +
                  '<div style="font-size:11.5px; color:var(--text-sub);">LOT ' + escHtml(it.lotNo || '-') + ' · 렉 ' + escHtml(it.slotId || '-') + '</div>' +
                '</div>' +
                '<strong style="white-space:nowrap; color:var(--primary,#2563eb);">' + escHtml(Number(it.qty || 0).toLocaleString()) + '개</strong>' +
              '</div>'
            );
          }).join('');

          return (
            '<article class="m-lg-ob-pending-card' + (isOpen ? ' is-open' : '') + '" data-pend-id="' + escHtml(pend.id) + '">' +
              '<div class="m-card-top">' +
                '<span class="m-card-tag">' + escHtml(pend.date || '-') + '</span>' +
                '<span class="m-card-status st-reg">' + items.length + '품목 · ' + Number(totalQty).toLocaleString() + '개</span>' +
              '</div>' +
              '<h3 class="m-card-title">' + escHtml(pend.siteName || '현장명 없음') + '</h3>' +
              '<div class="m-card-sub" style="margin-bottom:0;">작성: ' + escHtml(pend.createdBy || '-') + ' · 눌러서 상세보기 ' + (isOpen ? '▴' : '▾') + '</div>' +
              '<div class="m-lg-ob-pending-detail">' +
                itemsHtml +
                '<div class="m-lg-card-actions">' +
                  '<button type="button" class="btn btn-primary" data-m-pend-act="confirm" data-pend-id="' + escHtml(pend.id) + '">출고</button>' +
                  '<button type="button" class="btn btn-outline text-danger" data-m-pend-act="delete" data-pend-id="' + escHtml(pend.id) + '">삭제</button>' +
                '</div>' +
              '</div>' +
            '</article>'
          );
        }).join('');
      }

      pendingListEl.addEventListener('click', function (e) {
        var actBtn = e.target.closest('[data-m-pend-act]');
        if (actBtn) {
          e.stopPropagation();
          var pid = actBtn.getAttribute('data-pend-id');
          var act = actBtn.getAttribute('data-m-pend-act');
          if (act === 'confirm' && window.LogisticsModule) {
            window.LogisticsModule.confirmPendingById(pid).then(function (res) {
              if (res && !res.ok) alert(res.message);
              renderMobilePendingCards();
            });
          } else if (act === 'delete' && window.LogisticsModule) {
            if (confirm('이 출고리스트를 삭제하시겠습니까?')) {
              window.LogisticsModule.deletePendingById(pid).then(renderMobilePendingCards);
            }
          }
          return;
        }

        var card = e.target.closest('.m-lg-ob-pending-card');
        if (!card) return;
        var pid = card.getAttribute('data-pend-id');
        openPendingIds[pid] = !openPendingIds[pid];
        card.classList.toggle('is-open', !!openPendingIds[pid]);
      });

      // 출고리스트 QR 담기 모달
      var obModal = document.createElement('div');
      obModal.className = 'm-qr-modal-overlay';
      obModal.id = 'm-lg-ob-qr-modal';
      obModal.innerHTML =
        '<div class="m-qr-modal-card">' +
          '<div class="m-qr-modal-head">' +
            '<h3>QR 출고리스트 담기</h3>' +
            '<button type="button" class="m-qr-modal-close" id="btn-m-ob-qr-close" aria-label="닫기">×</button>' +
          '</div>' +
          '<div class="m-qr-modal-body">' +
            '<div class="m-qr-manual-row">' +
              '<input type="text" id="m-ob-site-input" placeholder="출고 현장명 입력 (예: 평택 고덕)">' +
              '<button type="button" id="btn-m-ob-site-set">현장 설정</button>' +
            '</div>' +
            '<div class="m-qr-reader-box" id="m-ob-qr-reader-box"></div>' +
            '<div class="m-qr-status-msg" id="m-ob-qr-status"></div>' +
            '<div class="m-qr-manual-row">' +
              '<input type="text" id="m-ob-qr-input" placeholder="출고 품목 QR 입력 (예: AAAA/26-001/3000)">' +
              '<button type="button" id="btn-m-ob-qr-add">담기</button>' +
            '</div>' +
            '<div class="m-qr-matched-box" id="m-ob-cart-summary" style="display:none;"></div>' +
            '<div class="m-qr-actions-row">' +
              '<button type="button" class="btn btn-primary" id="btn-m-ob-save-list">출고리스트 저장</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="m-qr-confirm-overlay" id="m-ob-confirm-overlay">' +
          '<div class="m-qr-confirm-card" role="dialog" aria-modal="true" aria-labelledby="m-ob-cf-title">' +
            '<div class="m-qr-confirm-head">' +
              '<h4 id="m-ob-cf-title">출고 물품 확인</h4>' +
              '<button type="button" class="m-qr-modal-close" id="btn-m-ob-cf-close" aria-label="닫기">×</button>' +
            '</div>' +
            '<p class="m-qr-confirm-desc">출고할 물품이 맞는지 확인하고 수량을 입력해 주세요.</p>' +
            '<div class="m-qr-confirm-grid">' +
              '<div class="m-qr-confirm-row"><span>품목코드</span><strong id="m-ob-cf-code">-</strong></div>' +
              '<div class="m-qr-confirm-row"><span>품명</span><strong id="m-ob-cf-name">-</strong></div>' +
              '<div class="m-qr-confirm-row"><span>로트번호</span><strong id="m-ob-cf-lot">-</strong></div>' +
              '<div class="m-qr-confirm-row"><span>적치 / 가용수량</span><strong id="m-ob-cf-stock">-</strong></div>' +
            '</div>' +
            '<div class="m-qr-confirm-qty-box">' +
              '<label for="m-ob-cf-qty">출고 수량 <span id="m-ob-cf-max-hint"></span></label>' +
              '<input type="number" id="m-ob-cf-qty" class="m-qr-confirm-qty-input" inputmode="numeric" min="1" placeholder="수량 입력">' +
            '</div>' +
            '<div class="m-qr-confirm-err" id="m-ob-cf-err"></div>' +
            '<div class="m-qr-confirm-actions">' +
              '<button type="button" class="btn btn-outline" id="btn-m-ob-cf-cancel">취소</button>' +
              '<button type="button" class="btn btn-primary" id="btn-m-ob-cf-ok">확인 · 담기</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(obModal);

      var obSiteInp = document.getElementById('m-ob-site-input');
      var obStatusEl = document.getElementById('m-ob-qr-status');
      var obQrInp = document.getElementById('m-ob-qr-input');
      var obCartSummary = document.getElementById('m-ob-cart-summary');
      var obHtml5Qr = null;
      var obLastCode = '';
      var obLastAt = 0;
      var pendingObConfirm = null;
      var obConfirmOverlay = document.getElementById('m-ob-confirm-overlay');
      var obCfCodeEl = document.getElementById('m-ob-cf-code');
      var obCfNameEl = document.getElementById('m-ob-cf-name');
      var obCfLotEl = document.getElementById('m-ob-cf-lot');
      var obCfStockEl = document.getElementById('m-ob-cf-stock');
      var obCfMaxHintEl = document.getElementById('m-ob-cf-max-hint');
      var obCfQtyInp = document.getElementById('m-ob-cf-qty');
      var obCfErrEl = document.getElementById('m-ob-cf-err');

      function openObConfirmPopup(lot, slotId, scannedQty) {
        pendingObConfirm = { lot: lot, slotId: slotId, scannedQty: scannedQty };
        if (obCfCodeEl) obCfCodeEl.textContent = lot.code || '-';
        if (obCfNameEl) obCfNameEl.textContent = lot.name || '-';
        if (obCfLotEl) obCfLotEl.textContent = lot.lotNo || '-';
        if (obCfStockEl) {
          var slotTxt = (lot.slots || []).map(function (s) {
            return s.slotId + '(' + Number(s.avail).toLocaleString() + ')';
          }).join(', ');
          obCfStockEl.textContent = (slotTxt ? slotTxt + ' · ' : '') + '총 ' + Number(lot.availQty).toLocaleString() + '개';
        }
        if (obCfMaxHintEl) obCfMaxHintEl.textContent = '(최대 ' + Number(lot.availQty).toLocaleString() + '개)';
        if (obCfErrEl) { obCfErrEl.textContent = ''; obCfErrEl.style.display = 'none'; }
        if (obCfQtyInp) {
          var initQty = scannedQty > 0 ? Math.min(scannedQty, lot.availQty) : lot.availQty;
          obCfQtyInp.max = String(lot.availQty);
          obCfQtyInp.value = String(initQty);
        }
        if (obConfirmOverlay) obConfirmOverlay.classList.add('is-open');
        setTimeout(function () {
          if (obCfQtyInp) { obCfQtyInp.focus(); obCfQtyInp.select(); }
        }, 60);
      }

      function closeObConfirmPopup(resetLast) {
        pendingObConfirm = null;
        if (obConfirmOverlay) obConfirmOverlay.classList.remove('is-open');
        if (obCfErrEl) { obCfErrEl.textContent = ''; obCfErrEl.style.display = 'none'; }
        if (resetLast) obLastCode = '';
      }

      function submitObConfirmPopup() {
        if (!pendingObConfirm || !window.LogisticsModule) return;
        var lot = pendingObConfirm.lot;
        var rawQty = obCfQtyInp ? obCfQtyInp.value : '';
        var qty = parseInt(String(rawQty).replace(/[^0-9]/g, ''), 10) || 0;
        if (qty <= 0) {
          if (obCfErrEl) { obCfErrEl.textContent = '1개 이상의 출고 수량을 입력해 주세요.'; obCfErrEl.style.display = 'block'; }
          return;
        }
        if (qty > lot.availQty) {
          if (obCfErrEl) { obCfErrEl.textContent = '가용 수량(' + Number(lot.availQty).toLocaleString() + '개)을 초과할 수 없습니다.'; obCfErrEl.style.display = 'block'; }
          return;
        }
        var st = window.LogisticsModule.getOutboundState();
        if (!st.cart) {
          var siteVal = (obSiteInp.value || '').trim();
          if (!siteVal) {
            if (obCfErrEl) { obCfErrEl.textContent = '상단에 출고 현장명을 먼저 입력해 주세요.'; obCfErrEl.style.display = 'block'; }
            return;
          }
          window.LogisticsModule.startOrSetOutboundCart(siteVal);
        }
        var res = window.LogisticsModule.addCartItemByQr(lot.code, lot.lotNo, qty, pendingObConfirm.slotId);
        if (!res || !res.ok) {
          if (obCfErrEl) { obCfErrEl.textContent = (res && res.message) || '출고리스트 담기에 실패했습니다.'; obCfErrEl.style.display = 'block'; }
          return;
        }
        closeObConfirmPopup(true);
        obQrInp.value = '';
        renderObCartSummary();
        showObStatus('success', res.message);
        try { if (navigator.vibrate) navigator.vibrate(90); } catch (e) {}
      }

      function showObStatus(type, msg) {
        obStatusEl.className = 'm-qr-status-msg' + (type ? ' is-' + type : '');
        obStatusEl.textContent = msg || '';
        obStatusEl.style.display = msg ? 'block' : 'none';
      }

      function renderObCartSummary() {
        if (!window.LogisticsModule) return;
        var st = window.LogisticsModule.getOutboundState();
        var cart = st.cart;
        if (cart && cart.siteName && !obSiteInp.value) obSiteInp.value = cart.siteName;
        if (!cart || !cart.items || !cart.items.length) {
          obCartSummary.style.display = 'none';
          obCartSummary.innerHTML = '';
          return;
        }
        var totalQ = cart.items.reduce(function (s, it) { return s + (Number(it.qty) || 0); }, 0);
        obCartSummary.style.display = 'flex';
        obCartSummary.innerHTML =
          '<div><strong>현장: ' + escHtml(cart.siteName) + '</strong> (' + cart.items.length + '건 · 총 ' + totalQ.toLocaleString() + '개)</div>' +
          cart.items.map(function (it) {
            return '<div style="font-size:12px;">• ' + escHtml(it.name || it.code) + ' (' + escHtml(it.lotNo) + ' / ' + escHtml(it.slotId) + ') : <strong>' + Number(it.qty).toLocaleString() + '개</strong></div>';
          }).join('');
      }

      function handleObQr(rawText) {
        var raw = String(rawText || '').trim();
        if (!raw || !window.LogisticsModule) return;

        // 현장명이 아직 설정되지 않았으면 입력창 값 확인
        var st = window.LogisticsModule.getOutboundState();
        if (!st.cart) {
          var siteVal = (obSiteInp.value || '').trim();
          if (!siteVal) {
            showObStatus('error', '먼저 상단에 출고 현장명을 입력해 주세요.');
            return;
          }
        }

        var parts = raw.split('/').map(function (s) { return s.trim(); });
        var code = parts[0] || '';
        var lotNo = parts[1] || '';
        var qty = parts[2] ? Number(String(parts[2]).replace(/[^0-9]/g, '')) : 0;
        var slotId = parts[3] || '';
        if (!code || !lotNo) {
          showObStatus('error', 'QR 형식이 올바르지 않습니다. (예: AAAA/26-001/3000)');
          return;
        }

        var res = typeof window.LogisticsModule.findOutboundLotByQr === 'function'
          ? window.LogisticsModule.findOutboundLotByQr(code, lotNo, slotId)
          : null;
        if (!res) {
          showObStatus('error', '물류관리 모듈이 아직 준비되지 않았습니다.');
          return;
        }
        if (!res.ok) {
          showObStatus('error', res.message);
          return;
        }
        try { if (navigator.vibrate) navigator.vibrate(90); } catch (e) {}
        openObConfirmPopup(res.lot, slotId, qty);
      }

      function stopObCam() {
        if (!obHtml5Qr) return Promise.resolve();
        var inst = obHtml5Qr;
        obHtml5Qr = null;
        return inst.stop().then(function () { try { inst.clear(); } catch (e) {} }).catch(function () {});
      }

      function openObModal() {
        closeObConfirmPopup(true);
        showObStatus('', '');
        renderObCartSummary();
        obModal.classList.add('is-open');
        if (typeof window.Html5Qrcode === 'undefined') {
          showObStatus('info', '카메라 모듈 미연결 상태입니다. 아래 입력란으로 QR 값을 직접 입력할 수 있습니다.');
          return;
        }
        stopObCam().then(function () {
          try {
            obHtml5Qr = new window.Html5Qrcode('m-ob-qr-reader-box');
            obHtml5Qr.start(
              { facingMode: 'environment' },
              { fps: 10, qrbox: { width: 220, height: 220 } },
              function (decoded) {
                if (pendingObConfirm) return;
                var now = Date.now();
                if (decoded === obLastCode && now - obLastAt < 1800) return;
                obLastCode = decoded;
                obLastAt = now;
                handleObQr(decoded);
              },
              function () {}
            ).catch(function () {
              showObStatus('info', '카메라를 실행할 수 없습니다 (HTTPS 및 권한 필요). 아래 입력란으로 테스트할 수 있습니다.');
            });
          } catch (err) {
            showObStatus('info', '카메라 초기화 실패. 아래 입력란을 이용해 주세요.');
          }
        });
      }

      function closeObModal() {
        closeObConfirmPopup(true);
        obModal.classList.remove('is-open');
        stopObCam();
      }

      document.getElementById('btn-m-ob-cf-ok')?.addEventListener('click', submitObConfirmPopup);
      document.getElementById('btn-m-ob-cf-cancel')?.addEventListener('click', function () { closeObConfirmPopup(true); });
      document.getElementById('btn-m-ob-cf-close')?.addEventListener('click', function () { closeObConfirmPopup(true); });
      obConfirmOverlay?.addEventListener('click', function (e) {
        if (e.target === obConfirmOverlay) closeObConfirmPopup(true);
      });
      obCfQtyInp?.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); submitObConfirmPopup(); }
      });

      document.getElementById('btn-m-lg-ob-qr-scan')?.addEventListener('click', openObModal);
      document.getElementById('btn-m-ob-qr-close')?.addEventListener('click', closeObModal);
      obModal.addEventListener('click', function (e) { if (e.target === obModal) closeObModal(); });
      document.getElementById('btn-m-ob-site-set')?.addEventListener('click', function () {
        var res = window.LogisticsModule && window.LogisticsModule.startOrSetOutboundCart(obSiteInp.value);
        if (res && !res.ok) showObStatus('error', res.message);
        else { showObStatus('success', '현장 설정 완료! 이제 품목 QR을 스캔해 담으세요.'); renderObCartSummary(); }
      });
      document.getElementById('btn-m-ob-qr-add')?.addEventListener('click', function () { handleObQr(obQrInp.value); });
      obQrInp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); handleObQr(obQrInp.value); }
      });
      document.getElementById('btn-m-ob-save-list')?.addEventListener('click', function () {
        if (!window.LogisticsModule) return;
        var st = window.LogisticsModule.getOutboundState();
        if (!st.cart || !st.cart.items || !st.cart.items.length) {
          showObStatus('error', '출고리스트에 담긴 품목이 없습니다.');
          return;
        }
        window.LogisticsModule.saveOutboundCartToPending().then(function () {
          closeObModal();
          renderMobilePendingCards();
        });
      });

      var rackObsHost = document.getElementById('lg-outbound-cart-dock');
      if (rackObsHost) {
        new MutationObserver(renderMobilePendingCards).observe(rackObsHost, { childList: true, subtree: true, attributes: true });
      }
      renderMobilePendingCards();
    }

    // 5) 출고이력관리 (#lg-pane-outbound): 출고이력 카드형 뷰
    var obPane = document.getElementById('lg-pane-outbound');
    var obTable = obPane ? obPane.querySelector('.lg-table') : null;
    if (obPane && obTable) {
      if (!obTable.id) obTable.id = 'lg-outbound-table';
      createMobileViewModule({
        tableId: obTable.id,
        tbodyId: 'lg-outbound-tbody',
        scrollWrapSelector: '.lg-table-scroll',
        hasWeekFilter: false,
        render: function (table, tbody, cardList, countLabel) {
          var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
          var dataRows = rows.filter(function (tr) { return tr.querySelectorAll('td').length > 3; });
          if (countLabel) countLabel.textContent = '이력 ' + dataRows.length + '건';

          if (!dataRows.length) {
            cardList.innerHTML = '<div class="m-empty-box">표시할 출고 이력이 없습니다.</div>';
            return;
          }

          cardList.innerHTML = dataRows.map(function (tr, rIdx) {
            var cells = tr.querySelectorAll('td');
            var obNo = cellText(cells, 0) || '-';
            var obDate = cellText(cells, 1) || '-';
            var site = cellText(cells, 2) || '-';
            var itemCnt = cellText(cells, 3) || '-';
            var totalQty = cellText(cells, 4) || '-';
            var summary = cellText(cells, 5) || '-';
            var manager = cellText(cells, 6) || '-';
            var status = cellText(cells, 7) || '-';
            var hasCancel = !!tr.querySelector('.lg-ob-cancel-btn');
            var stCls = status.indexOf('취소') >= 0 ? 'st-pending' : 'st-done';

            return (
              '<article class="m-data-card">' +
                '<div class="m-card-top">' +
                  '<span class="m-card-tag">' + escHtml(obDate) + ' · ' + escHtml(obNo) + '</span>' +
                  '<span class="m-card-status ' + stCls + '">' + escHtml(status) + '</span>' +
                '</div>' +
                '<h3 class="m-card-title">' + escHtml(site) + '</h3>' +
                '<div class="m-card-sub">' + escHtml(summary) + '</div>' +
                '<div class="m-card-meta">' +
                  '<div class="m-meta-item"><span class="m-meta-label">품목 수 / 총 수량</span><span class="m-meta-val">' + escHtml(itemCnt + ' / ' + totalQty) + '</span></div>' +
                  '<div class="m-meta-item"><span class="m-meta-label">담당자</span><span class="m-meta-val">' + escHtml(manager) + '</span></div>' +
                '</div>' +
                (hasCancel ? '<div class="m-lg-card-actions"><button type="button" class="btn btn-outline text-danger" data-m-ob-cancel-idx="' + rIdx + '">출고취소</button></div>' : '') +
              '</article>'
            );
          }).join('');
        }
      });

      obPane.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-m-ob-cancel-idx]');
        if (!btn) return;
        var idx = parseInt(btn.getAttribute('data-m-ob-cancel-idx') || '-1', 10);
        var tbody = document.getElementById('lg-outbound-tbody');
        if (!tbody) return;
        var dataRows = Array.prototype.slice.call(tbody.querySelectorAll('tr')).filter(function (tr) {
          return tr.querySelectorAll('td').length > 3;
        });
        var tr = dataRows[idx];
        var origBtn = tr ? tr.querySelector('.lg-ob-cancel-btn') : null;
        if (origBtn) origBtn.click();
      });
    }
  }

  /* ========================================================================
     6단계: 생산일보 (#tab-production) 모바일: 일보작성 전용 + 반 드롭다운 + 카드형
     ======================================================================== */
  var syncMobileProductionCards = null;

  function initMobileProductionView() {
    var dailyView = document.getElementById('prod-daily-view');
    var lineGroup = document.getElementById('prod-line-filter-group');
    var container = document.getElementById('prod-line-cards-container');
    if (!dailyView || !lineGroup || !container) return;

    // 0) 상단 요약 슬롯(감지기반 일보 등) 생성
    var prodSummarySlot = document.createElement('div');
    prodSummarySlot.className = 'm-prod-summary-slot';
    dailyView.insertBefore(prodSummarySlot, dailyView.firstChild);

    // 1) 작업반 드롭다운 추가 (감지기반 / 유도등반 / 수신기반 / 전체)
    var toolbarFirst = dailyView.querySelector('.panel-toolbar > .toolbar-group:first-child');
    var lineSelect = document.createElement('select');
    lineSelect.className = 'm-prod-line-select';
    lineSelect.setAttribute('aria-label', '작업반 선택');
    lineSelect.innerHTML =
      '<option value="ALL">전체 반</option>' +
      '<option value="감지기반">감지기반</option>' +
      '<option value="유도등반">유도등반</option>' +
      '<option value="수신기반">수신기반</option>';

    if (toolbarFirst) {
      toolbarFirst.insertBefore(lineSelect, toolbarFirst.firstChild);
    }

    function syncLineSelect() {
      var activeBtn = lineGroup.querySelector('.plan-seg-btn.active');
      var curLine = activeBtn ? (activeBtn.getAttribute('data-line') || 'ALL') : 'ALL';
      lineSelect.value = curLine;
    }

    lineSelect.addEventListener('change', function () {
      var val = lineSelect.value || 'ALL';
      var btn = lineGroup.querySelector('.plan-seg-btn[data-line="' + val + '"]');
      if (btn) btn.click();
    });

    new MutationObserver(syncLineSelect).observe(lineGroup, { attributes: true, subtree: true, attributeFilter: ['class'] });
    syncLineSelect();

    // 2) 생산일보 반별 테이블 -> 카드형 변환 + 입력 동기화
    var prodMode = 'card';
    var prodObs = null;

    function renderProdCards() {
      if (prodObs) prodObs.disconnect();
      try {
        var firstHeader = container.querySelector('.table-section-card .table-section-header');
        if (isMobileWidth() && firstHeader) {
          prodSummarySlot.innerHTML = '';
          prodSummarySlot.appendChild(firstHeader.cloneNode(true));
        } else {
          prodSummarySlot.innerHTML = '';
        }

        var cards = Array.prototype.slice.call(container.querySelectorAll('.table-section-card'));
        cards.forEach(function (sectionCard) {
          var tableWrap = sectionCard.querySelector('.table-container');
          var table = sectionCard.querySelector('table.production-table');
          if (!tableWrap || !table) return;

          var switchBar = sectionCard.querySelector('.m-view-switch-bar');
          var cardList = sectionCard.querySelector('.m-card-list');

          if (!switchBar) {
            switchBar = document.createElement('div');
            switchBar.className = 'm-view-switch-bar';
            switchBar.innerHTML =
              '<div class="m-view-switch-left"><span class="m-count-label"></span></div>' +
              '<div style="display:inline-flex; align-items:center; gap:6px; margin-left:auto;">' +
                '<button type="button" class="btn btn-sm btn-save-success m-prod-inline-save">저장</button>' +
                '<div class="m-view-seg" role="group" aria-label="보기 전환">' +
                  '<button type="button" class="m-view-seg-btn' + (prodMode === 'card' ? ' active' : '') + '" data-m-mode="card">카드형</button>' +
                  '<button type="button" class="m-view-seg-btn' + (prodMode === 'table' ? ' active' : '') + '" data-m-mode="table">표 보기</button>' +
                '</div>' +
              '</div>';
            cardList = document.createElement('div');
            cardList.className = 'm-card-list';
            tableWrap.parentElement.insertBefore(switchBar, tableWrap);
            tableWrap.parentElement.insertBefore(cardList, tableWrap);

            switchBar.addEventListener('click', function (e) {
              if (e.target.closest('.m-prod-inline-save')) {
                document.getElementById('btn-prod-save')?.click();
                return;
              }
              var btn = e.target.closest('.m-view-seg-btn');
              if (!btn) return;
              prodMode = btn.getAttribute('data-m-mode') || 'card';
              renderProdCards();
            });
          }

          switchBar.querySelectorAll('.m-view-seg-btn').forEach(function (b) {
            b.classList.toggle('active', b.getAttribute('data-m-mode') === prodMode);
          });

          if (!isMobileWidth()) {
            tableWrap.classList.remove('m-table-hidden-on-mobile');
            cardList.classList.add('is-hidden');
            return;
          }

          if (prodMode === 'table') {
            cardList.classList.add('is-hidden');
            tableWrap.classList.remove('m-table-hidden-on-mobile');
            return;
          }

          cardList.classList.remove('is-hidden');
          tableWrap.classList.add('m-table-hidden-on-mobile');

          var ths = Array.prototype.slice.call(table.querySelectorAll('thead th'));
          var workerNames = [];
          ths.forEach(function (th, idx) {
            if (th.classList.contains('prod-worker-th')) {
              var wName = th.getAttribute('data-worker-name') || th.textContent.replace(/\s+/g, ' ').trim();
              workerNames.push({ idx: idx, name: wName });
            }
          });

          var rows = Array.prototype.slice.call(table.querySelectorAll('tbody tr'));
          var dataRows = rows.filter(function (tr) { return tr.querySelectorAll('td').length > 3; });
          var countEl = switchBar.querySelector('.m-count-label');
          if (countEl) countEl.textContent = '작성 ' + dataRows.length + '건';

          if (!dataRows.length) {
            cardList.innerHTML = '<div class="m-empty-box">작업 내역이 없습니다.</div>';
            return;
          }

          var lastItemName = '';
          var lastLotNo = '';
          cardList.innerHTML = '';

          dataRows.forEach(function (tr, rIdx) {
            var tds = Array.prototype.slice.call(tr.querySelectorAll('td'));
            var hasMergedHead = tds.length >= ths.length - 1;
            var offset = tds.length - ths.length;

            // 병합(rowspan)된 행 처리: 품목/로트 셀이 있는 행이면 갱신, 없으면 직전 값 유지
            var itemName = lastItemName;
            var lotNo = lastLotNo;
            var procIdx, detailIdx, actualIdx, hoursIdx;

            if (tds[0] && tds[0].hasAttribute('rowspan') || hasMergedHead) {
              itemName = tds[1] ? tds[1].textContent.replace(/\s+/g, ' ').trim() : '-';
              lotNo = tds[2] ? tds[2].textContent.replace(/\s+/g, ' ').trim() : '-';
              lastItemName = itemName;
              lastLotNo = lotNo;
              procIdx = 3;
              detailIdx = 4;
              actualIdx = 5;
              hoursIdx = tds.length - 2;
            } else {
              // 앞의 No/품목/로트(3칸)가 rowspan으로 생략된 행
              procIdx = 0;
              detailIdx = 1;
              actualIdx = 2;
              hoursIdx = tds.length - 2;
            }

            var procName = tds[procIdx] ? tds[procIdx].textContent.replace(/\s+/g, ' ').trim() : '-';
            var detailText = tds[detailIdx] ? tds[detailIdx].textContent.replace(/\s+/g, ' ').trim() : '';
            var hoursText = tds[hoursIdx] ? tds[hoursIdx].textContent.replace(/\s+/g, ' ').trim() : '-';

            var cardEl = document.createElement('article');
            cardEl.className = 'm-data-card';
            cardEl.innerHTML =
              '<div class="m-card-top">' +
                '<span class="m-card-tag">' + escHtml(procName) + ' · LOT ' + escHtml(lotNo || '-') + '</span>' +
                '<span class="m-card-status st-reg">공수 ' + escHtml(hoursText || '0h') + '</span>' +
              '</div>' +
              '<h3 class="m-card-title">' + escHtml(itemName || '-') + '</h3>' +
              (detailText && detailText !== '-' ? '<div class="m-card-sub">' + escHtml(detailText) + '</div>' : '');

            var inpGrid = document.createElement('div');
            inpGrid.className = 'm-prod-inputs-grid';

            // 실적수량 입력 연동 (콤마 포함 값도 정상 표시되도록 text + numeric, readonly 유지)
            var actualTd = tds[actualIdx];
            var actualInp = actualTd ? actualTd.querySelector('input') : null;
            if (actualInp) {
              var actWrap = document.createElement('div');
              actWrap.className = 'm-prod-inp-item';
              var isRO = actualInp.readOnly || actualInp.hasAttribute('readonly');
              actWrap.innerHTML = '<label>실적수량</label><input type="text" inputmode="numeric" value="' + escHtml(actualInp.value) + '"' + (isRO ? ' readonly' : '') + '>';
              var mActInp = actWrap.querySelector('input');
              if (!isRO) {
                mActInp.addEventListener('change', function () {
                  actualInp.value = mActInp.value;
                  actualInp.dispatchEvent(new Event('input', { bubbles: true }));
                  actualInp.dispatchEvent(new Event('change', { bubbles: true }));
                });
              }
              inpGrid.appendChild(actWrap);
            }

            // 작업자별 시간 입력 연동 (offset 보정)
            workerNames.forEach(function (wn) {
              var tdIdx = wn.idx + offset;
              var wTd = tds[tdIdx];
              var wInp = wTd ? wTd.querySelector('input') : null;
              if (!wInp) return;
              var wWrap = document.createElement('div');
              wWrap.className = 'm-prod-inp-item';
              wWrap.innerHTML = '<label>' + escHtml(wn.name) + ' (h)</label><input type="number" step="0.1" inputmode="decimal" value="' + escHtml(wInp.value) + '">';
              var mWInp = wWrap.querySelector('input');
              mWInp.addEventListener('change', function () {
                wInp.value = mWInp.value;
                wInp.dispatchEvent(new Event('input', { bubbles: true }));
                wInp.dispatchEvent(new Event('change', { bubbles: true }));
              });
              inpGrid.appendChild(wWrap);
            });

            if (inpGrid.children.length > 0) {
              cardEl.appendChild(inpGrid);
            }
            cardList.appendChild(cardEl);
          });
        });
      } finally {
        if (prodObs) prodObs.observe(container, { childList: true, subtree: true });
      }
    }

    syncMobileProductionCards = renderProdCards;
    prodObs = new MutationObserver(renderProdCards);
    renderProdCards();
  }

  /* ========================================================================
     7단계: 모바일 대시보드 대체 퀵 메뉴 (작업시간 측정 · QR 입고 · QR 출고)
     ======================================================================== */
  function initMobileQuickHome() {
    var dashTab = document.getElementById('tab-dashboard');
    if (!dashTab) return;

    var quickHome = document.createElement('div');
    quickHome.className = 'm-quick-home';
    quickHome.innerHTML =
      '<div class="m-quick-hero">' +
        '<h2>현장 빠른 실행</h2>' +
        '<p>자주 사용하는 측정 · QR 입출고 작업을 바로 시작하세요.</p>' +
      '</div>' +
      '<div class="m-quick-primary-grid">' +
        '<button type="button" class="m-quick-action-card" data-m-quick="timer">' +
          '<div class="m-quick-icon-box is-timer">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>' +
          '</div>' +
          '<div class="m-quick-text">' +
            '<div class="m-quick-title">작업시간 측정</div>' +
            '<div class="m-quick-desc">생산실적 화면에서 품목별 조립·검사 시간 측정</div>' +
          '</div>' +
        '</button>' +
        '<button type="button" class="m-quick-action-card" data-m-quick="qr-in">' +
          '<div class="m-quick-icon-box is-in">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect><path d="M14 14h3v3h-3zM17 17h4v4h-4zM14 20h3"></path></svg>' +
          '</div>' +
          '<div class="m-quick-text">' +
            '<div class="m-quick-title">QR 입고 · 렉 적치</div>' +
            '<div class="m-quick-desc">품목 QR 스캔 후 렉 번호(A-01-1)로 바로 적치</div>' +
          '</div>' +
        '</button>' +
        '<button type="button" class="m-quick-action-card" data-m-quick="qr-out">' +
          '<div class="m-quick-icon-box is-out">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>' +
          '</div>' +
          '<div class="m-quick-text">' +
            '<div class="m-quick-title">QR 출고</div>' +
            '<div class="m-quick-desc">출고 품목 QR 스캔 담기 및 출고 처리</div>' +
          '</div>' +
        '</button>' +
      '</div>' +
      '<div class="m-quick-sub-label">기타 메뉴 바로가기</div>' +
      '<div class="m-quick-sub-grid">' +
        '<button type="button" class="m-quick-mini-btn" data-m-go-tab="tab-plan">생산계획</button>' +
        '<button type="button" class="m-quick-mini-btn" data-m-go-tab="tab-receiver-plan">수신기계획</button>' +
        '<button type="button" class="m-quick-mini-btn" data-m-go-tab="tab-certification">검정현황</button>' +
        '<button type="button" class="m-quick-mini-btn" data-m-go-tab="tab-quality">품질검사</button>' +
        '<button type="button" class="m-quick-mini-btn" data-m-go-tab="tab-production">생산일보</button>' +
        '<button type="button" class="m-quick-mini-btn" data-m-go-tab="tab-attendance" data-m-go-line="schedule">생산일정</button>' +
        '<button type="button" class="m-quick-mini-btn" data-m-go-tab="tab-attendance" data-m-go-line="issue">자재요청</button>' +
        '<button type="button" class="m-quick-mini-btn" data-m-go-tab="tab-attendance" data-m-go-line="attendance">근태관리</button>' +
      '</div>';

    dashTab.appendChild(quickHome);

    // 퀵 메뉴 '작업시간 측정' 클릭 시 반 선택 팝업 모달
    var lineModal = document.createElement('div');
    lineModal.className = 'm-qr-modal-overlay';
    lineModal.id = 'm-quick-line-modal';
    lineModal.innerHTML =
      '<div class="m-qr-modal-card m-quick-line-card">' +
        '<div class="m-qr-modal-head">' +
          '<div class="m-quick-line-head-title">' +
            '<span class="m-quick-line-head-ico">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>' +
            '</span>' +
            '<div>' +
              '<h3>작업시간 측정</h3>' +
              '<div class="m-quick-line-sub">측정할 작업반을 선택하세요</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="m-qr-modal-close" id="btn-m-quick-line-close" aria-label="닫기">×</button>' +
        '</div>' +
        '<div class="m-qr-modal-body">' +
          '<div class="m-quick-line-list">' +
            '<button type="button" class="m-quick-line-choice is-detector" data-pick-line="감지기반">' +
              '<span class="m-line-dot"></span>' +
              '<span class="m-line-text"><strong>감지기반</strong><small>감지기 조립 · 검사 시간 측정</small></span>' +
              '<span class="m-line-arrow">›</span>' +
            '</button>' +
            '<button type="button" class="m-quick-line-choice is-guide" data-pick-line="유도등반">' +
              '<span class="m-line-dot"></span>' +
              '<span class="m-line-text"><strong>유도등반</strong><small>유도등 조립 · 검사 시간 측정</small></span>' +
              '<span class="m-line-arrow">›</span>' +
            '</button>' +
            '<button type="button" class="m-quick-line-choice is-receiver" data-pick-line="수신기반">' +
              '<span class="m-line-dot"></span>' +
              '<span class="m-line-text"><strong>수신기반</strong><small>수신기 조립 · 검사 시간 측정</small></span>' +
              '<span class="m-line-arrow">›</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(lineModal);

    document.getElementById('btn-m-quick-line-close')?.addEventListener('click', function () {
      lineModal.classList.remove('is-open');
    });
    lineModal.addEventListener('click', function (e) {
      if (e.target === lineModal) {
        lineModal.classList.remove('is-open');
        return;
      }
      var choice = e.target.closest('[data-pick-line]');
      if (!choice) return;
      var lineName = choice.getAttribute('data-pick-line');
      lineModal.classList.remove('is-open');
      var navItem = document.querySelector('.nav-dropdown-item[data-parent-tab="tab-inspection"][data-line="' + lineName + '"]');
      if (navItem) navItem.click();
    });

    quickHome.addEventListener('click', function (e) {
      var quickBtn = e.target.closest('[data-m-quick]');
      if (quickBtn) {
        var act = quickBtn.getAttribute('data-m-quick');
        if (act === 'timer') {
          lineModal.classList.add('is-open');
        } else if (act === 'qr-in') {
          var inNav = document.querySelector('.nav-dropdown-item[data-parent-tab="tab-logistics"][data-lg-sub="inbound"]') ||
                      document.querySelector('.nav-dropdown-item[data-parent-tab="tab-logistics"]');
          if (inNav) inNav.click();
          setTimeout(function () {
            document.getElementById('btn-m-lg-qr-scan')?.click();
          }, 180);
        } else if (act === 'qr-out') {
          var outNav = document.querySelector('.nav-dropdown-item[data-parent-tab="tab-logistics"][data-lg-sub="rackmap"]') ||
                       document.querySelectorAll('.nav-dropdown-item[data-parent-tab="tab-logistics"]')[1];
          if (outNav) outNav.click();
          setTimeout(function () {
            document.getElementById('btn-m-lg-ob-qr-scan')?.click();
          }, 180);
        }
        return;
      }

      var tabBtn = e.target.closest('[data-m-go-tab]');
      if (tabBtn) {
        var targetTab = tabBtn.getAttribute('data-m-go-tab');
        var targetLine = tabBtn.getAttribute('data-m-go-line');
        var navMatch = targetLine
          ? document.querySelector('.nav-dropdown-item[data-parent-tab="' + targetTab + '"][data-line="' + targetLine + '"]')
          : (document.querySelector('.nav-dropdown-item[data-parent-tab="' + targetTab + '"]') ||
             document.querySelector('.nav-tab[data-tab="' + targetTab + '"]'));
        if (navMatch) navMatch.click();
      }
    });
  }

  // QR 모달 등이 열려 있을 때 배경 페이지가 같이 스크롤되지 않도록 터치 스크롤 전파 차단
  document.addEventListener('touchmove', function (e) {
    if (!isMobileWidth()) return;
    var openOverlay = document.querySelector('.m-qr-modal-overlay.is-open, .m-cal-sched-popup-overlay.is-open');
    if (!openOverlay) return;
    var scrollCard = e.target.closest('.m-qr-modal-card, .m-cal-sched-popup-card');
    if (!scrollCard) {
      e.preventDefault();
    }
  }, { passive: false });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileShell);
  } else {
    initMobileShell();
  }
})();
