(function () {
  'use strict';

  const STORE_KEY = 'boss_assist_queue_v3';
  const JOB_PATH_RE = /\/web\/geek\/jobs?/;

  const T = {
    title: '\u0042\u004f\u0053\u0053 \u6295\u9012\u52a9\u624b',
    note: '\u5148\u7528 BOSS \u9875\u9762\u81ea\u5e26\u6761\u4ef6\u7b5b\u9009\u804c\u4f4d\uff0c\u518d\u751f\u6210\u961f\u5217\u81ea\u52a8\u6295\u9012\u3002',
    max: '\u6700\u591a\u5904\u7406',
    exclude: '\u6392\u9664\u8bcd',
    excludePlaceholder: '\u7528\u9017\u53f7\u5206\u9694',
    skipApplied: '\u8df3\u8fc7\u5df2\u6c9f\u901a/\u5df2\u6295\u9012',
    interval: '\u6295\u9012\u95f4\u9694 \u79d2',
    statusReady: '\u5728\u804c\u4f4d\u5217\u8868\u9875\u70b9\u51fb\u201c\u751f\u6210\u961f\u5217\u201d\u3002',
    scan: '\u751f\u6210\u961f\u5217',
    auto: '\u81ea\u52a8\u6295\u9012',
    stop: '\u505c\u6b62',
    next: '\u4e0b\u4e00\u4e2a',
    prev: '\u4e0a\u4e00\u4e2a',
    open: '\u6253\u5f00\u8be6\u60c5',
    apply: '\u6295\u9012\u5f53\u524d',
    clear: '\u6e05\u9664',
    queued: '\u961f\u5217',
    done: '\u5df2\u5904\u7406',
    queueList: '\u5f85\u6295\u961f\u5217',
  };

  const WORDS = {
    excludeDefault: ['\u5916\u5305', '\u57f9\u8bad', '\u9500\u552e', '\u5ba2\u670d', '\u4fdd\u9669'],
    card: ['\u85aa', '\u7ecf\u9a8c', '\u5b66\u5386', '\u516c\u53f8', '\u804c\u4f4d', '\u62db\u8058', '\u6c9f\u901a', '\u6295\u9012', '\u5b9e\u4e60', '\u5143/\u5929', '/\u5929'],
    applied: ['\u5df2\u6c9f\u901a', '\u5df2\u6295\u9012', '\u7ee7\u7eed\u6c9f\u901a', '\u5df2\u7533\u8bf7'],
    applyButtons: ['\u7acb\u5373\u6c9f\u901a', '\u6295\u9012', '\u7533\u8bf7\u804c\u4f4d', '\u7ee7\u7eed\u6c9f\u901a'],
    success: ['\u6295\u9012\u6210\u529f', '\u6c9f\u901a\u6210\u529f', '\u5df2\u53d1\u8d77\u6c9f\u901a', '\u53d1\u9001\u6210\u529f', '\u5df2\u6210\u529f', '\u5df2\u5411BOSS\u53d1\u9001\u6d88\u606f', '\u5411BOSS\u53d1\u9001\u6d88\u606f'],
    stay: ['\u7559\u5728\u6b64\u9875', '\u7559\u5728\u5f53\u524d\u9875', '\u7559\u4e0b'],
    close: ['\u6211\u77e5\u9053\u4e86', '\u77e5\u9053\u4e86', '\u597d\u7684', '\u597d', '\u786e\u5b9a', '\u786e\u8ba4', '\u5173\u95ed', '\u5b8c\u6210'],
    verify: ['\u9a8c\u8bc1\u7801', '\u5b89\u5168\u9a8c\u8bc1', '\u6ed1\u5757', '\u62d6\u52a8\u6ed1\u5757', '\u8bf7\u767b\u5f55', '\u626b\u7801\u767b\u5f55', '\u767b\u5f55BOSS', '\u8eab\u4efd\u9a8c\u8bc1'],
  };

  const state = {
    queue: [],
    index: -1,
    running: false,
    applying: false,
    collapsed: false,
  };

  let cfg = {
    max: 30,
    excludeWords: WORDS.excludeDefault.join(','),
    skipApplied: true,
    intervalSeconds: 8,
  };

  function maxJobs() {
    return Math.max(1, Math.min(100, Number(cfg.max) || 30));
  }

  function intervalSeconds() {
    const value = Number(cfg.intervalSeconds);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function includesAny(text, words) {
    return words.some(word => text.includes(word));
  }

  function applyButtonSelector() {
    return 'button,a,[role="button"],.btn,[class*="btn"],[class*="button"],[class*="op"],[class*="chat"],[class*="apply"],span,div';
  }

  function isApplyButtonText(text) {
    return includesAny(text, WORDS.applyButtons) && !includesAny(text, WORDS.applied);
  }

  function isSmallControl(el) {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.width <= 360 && rect.height <= 120;
  }

  function hasApplyButtonChild(el) {
    return Array.from(el.children).some(child => visible(child) && isSmallControl(child) && isApplyButtonText(textOf(child)));
  }

  function isApplyButton(el) {
    const text = textOf(el);
    return visible(el) && isSmallControl(el) && text.length <= 40 && isApplyButtonText(text) && !hasApplyButtonChild(el);
  }

  function loadConfig() {
    try {
      cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(STORE_KEY) || '{}'));
    } catch (_) {}
    cfg.max = maxJobs();
    if (cfg.intervalSeconds === undefined || cfg.intervalSeconds === null) cfg.intervalSeconds = 8;
  }

  function saveConfig() {
    localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
  }

  function isJobPage() {
    return JOB_PATH_RE.test(location.pathname);
  }

  function visible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  }

  function textOf(el) {
    return (el && (el.innerText || el.textContent) || '').replace(/\s+/g, '');
  }

  function getCards() {
    const selectors = ['.job-list-box li', '.job-card-wrapper', '.search-job-result li', '.job-card-box', '[class*="job-card"]'];
    for (const selector of selectors) {
      const cards = Array.from(document.querySelectorAll(selector)).filter(el => {
        const text = textOf(el);
        return text && (/[Kk]/.test(text) || /\d+-\d+(\u5143\/\u5929|\/\u5929)/.test(text) || includesAny(text, WORDS.card));
      });
      if (cards.length) return cards;
    }
    return [];
  }

  function readJob(card) {
    const text = (card.innerText || '').trim();
    const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
    const link = card.querySelector('a[href]');
    return {
      card,
      text,
      title: lines[0] || '\u672a\u547d\u540d\u804c\u4f4d',
      href: link ? link.href : '',
    };
  }

  function refreshJobCard(job) {
    if (job.card && job.card.isConnected) return job;
    const cards = getCards();
    const match = cards.map(readJob).find(item => {
      if (job.href && item.href && item.href === job.href) return true;
      return item.title === job.title || textOf(item.card).includes(job.title);
    });
    if (match) {
      job.card = match.card;
      job.text = match.text;
      job.href = match.href || job.href;
    }
    return job;
  }

  function excludeList() {
    return String(cfg.excludeWords || '').split(/[,，\n]/).map(s => s.trim()).filter(Boolean);
  }

  function shouldKeep(job) {
    if (cfg.skipApplied && includesAny(job.text, WORDS.applied)) return false;
    return !excludeList().some(word => job.text.includes(word));
  }

  function clearMarks() {
    document.querySelectorAll('.ba-job-current,.ba-job-queued,.ba-job-skip,.ba-job-done').forEach(el => {
      el.classList.remove('ba-job-current', 'ba-job-queued', 'ba-job-skip', 'ba-job-done');
      const badge = el.querySelector(':scope > .ba-badge');
      if (badge) badge.remove();
    });
  }

  function addBadge(card, text) {
    const old = card.querySelector(':scope > .ba-badge');
    if (old) old.textContent = text;
    else {
      const badge = document.createElement('span');
      badge.className = 'ba-badge';
      badge.textContent = text;
      card.appendChild(badge);
    }
  }

  function scan() {
    clearMarks();
    const cards = getCards();
    state.queue = [];
    state.index = -1;

    for (const card of cards) {
      const job = readJob(card);
      if (shouldKeep(job) && state.queue.length < maxJobs()) {
        job.selected = true;
        state.queue.push(job);
        card.classList.add('ba-job-queued');
        addBadge(card, T.queued);
      } else {
        card.classList.add('ba-job-skip');
      }
    }

    setStatus(`\u5df2\u8bfb\u53d6\u5f53\u524d\u9875\u9762\u7b5b\u9009\u7ed3\u679c\uff1a${cards.length} \u4e2a\u804c\u4f4d\uff0c\u961f\u5217 ${state.queue.length} \u4e2a\u3002`);
    renderQueueList();
    updateButtons();
    return { cards: cards.length, queued: state.queue.length };
  }

  function findScrollParent(el) {
    let node = el && el.parentElement;
    while (node && node !== document.body && node !== document.documentElement) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(`${style.overflowY}${style.overflow}`) && node.scrollHeight > node.clientHeight + 40) return node;
      node = node.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  async function loadMoreJobs() {
    const cards = getCards();
    const last = cards[cards.length - 1];
    const scroller = findScrollParent(last || document.body);
    try {
      if (last && typeof last.scrollIntoView === 'function') last.scrollIntoView({ behavior: 'smooth', block: 'end' });
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    } catch (_) {
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
      window.scrollTo(0, document.documentElement.scrollHeight);
    }
    await wait(1200);
  }

  async function scanToMax() {
    const target = maxJobs();
    let previousCards = -1;
    let stableCount = 0;
    let result = scan();

    while (result.queued < target && stableCount < 3) {
      setStatus(`\u6b63\u5728\u52a0\u8f7d\u66f4\u591a\u804c\u4f4d... \u5df2\u5165\u961f ${result.queued}/${target}\uff0c\u5df2\u5237\u65b0 ${result.cards} \u4e2a`);
      await loadMoreJobs();
      result = scan();
      if (result.cards <= previousCards) stableCount += 1;
      else stableCount = 0;
      previousCards = result.cards;
    }

    setStatus(`\u961f\u5217\u5df2\u751f\u6210\uff1a${result.queued}/${target} \u4e2a\u3002${result.queued < target ? '\u9875\u9762\u672a\u7ee7\u7eed\u52a0\u8f7d\u66f4\u591a\u804c\u4f4d\u3002' : ''}`);
    renderQueueList();
    updateButtons();
    return result;
  }

  function markCurrent() {
    document.querySelectorAll('.ba-job-current').forEach(el => el.classList.remove('ba-job-current'));
    const job = state.queue[state.index];
    if (job && job.card && job.card.classList) job.card.classList.add('ba-job-current');
    renderQueueList();
  }

  function renderQueueList() {
    const list = document.querySelector('#boss_assist_panel .ba-queue-list');
    if (!list) return;

    if (!state.queue.length) {
      list.innerHTML = '<div class="ba-queue-empty">\u6682\u65e0\u961f\u5217</div>';
      return;
    }

    list.innerHTML = state.queue.map((job, index) => {
      const safeTitle = escapeHtml(job.title || '\u672a\u547d\u540d\u804c\u4f4d');
      const active = index === state.index ? ' ba-queue-item-active' : '';
      const skipped = job.selected === false ? ' ba-queue-item-skipped' : '';
      const checked = job.selected === false ? '' : ' checked';
      return `
        <label class="ba-queue-item${active}${skipped}" title="${safeTitle}">
          <input type="checkbox" data-queue-index="${index}"${checked}>
          <span class="ba-queue-index">${index + 1}</span>
          <span class="ba-queue-title">${safeTitle}</span>
        </label>
      `;
    }).join('');
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[ch]);
  }

  function setQueueItemSelected(index, selected) {
    const job = state.queue[index];
    if (!job) return;
    job.selected = selected;
    if (job.card && job.card.classList) {
      job.card.classList.remove('ba-job-queued', 'ba-job-current', 'ba-job-skip');
      const badge = job.card.querySelector(':scope > .ba-badge');
      if (selected) {
        job.card.classList.add('ba-job-queued');
        addBadge(job.card, T.queued);
      } else {
        job.card.classList.add('ba-job-skip');
        if (badge) badge.remove();
      }
    }
    setStatus(`${selected ? '\u5df2\u6062\u590d' : '\u5df2\u8df3\u8fc7'}\uff1a${job.title}\u3002`);
    markCurrent();
    updateButtons();
  }

  function jump(delta) {
    if (!state.queue.length) scan();
    if (!state.queue.length) {
      setStatus('\u5f53\u524d\u9875\u9762\u6ca1\u6709\u53ef\u5904\u7406\u804c\u4f4d\u3002');
      return;
    }
    state.index = (state.index + delta + state.queue.length) % state.queue.length;
    const job = state.queue[state.index];
    markCurrent();
    if (job.card && typeof job.card.scrollIntoView === 'function') job.card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setStatus(`\u5f53\u524d ${state.index + 1}/${state.queue.length}\uff1a${job.title}`);
  }

  function openCurrent() {
    if (!state.queue.length) scan();
    if (state.index < 0) jump(1);
    const job = state.queue[state.index];
    if (!job) return;
    if (job.href) window.open(job.href, '_blank', 'noopener');
    else job.card.click();
    setStatus(`\u5df2\u6253\u5f00\uff1a${job.title}`);
  }

  function applyButtonCandidates(scope) {
    if (!scope || !scope.querySelectorAll) return [];
    const roots = scope.nodeType === 1 ? [scope] : [];
    return roots.concat(Array.from(scope.querySelectorAll(applyButtonSelector())));
  }

  function findApplyButton(scope) {
    const candidates = applyButtonCandidates(scope);
    return candidates.find(isApplyButton);
  }

  function closestJobCard(el) {
    return el ? el.closest('.job-list-box li,.job-card-wrapper,.search-job-result li,.job-card-box,[class*="job-card"]') : null;
  }

  function insideJobList(el) {
    return Boolean(el && el.closest('.job-list-box,.search-job-result'));
  }

  function sameCard(a, b) {
    return a && b && (a === b || a.contains(b) || b.contains(a));
  }

  function titleTokens(title) {
    return String(title || '')
      .split(/[\s·|｜/\\()[\]【】,，-]+/)
      .map(s => s.trim())
      .filter(s => s.length >= 2)
      .slice(0, 3);
  }

  function looksLikeCurrentDetail(scope, job) {
    const text = textOf(scope);
    const tokens = titleTokens(job.title);
    if (!tokens.length) return true;
    return tokens.some(token => text.includes(token));
  }

  function findDetailScopes(job) {
    const selectors = [
      '.job-detail-box',
      '.job-detail',
      '.detail-box',
      '.job-sec',
      '[class*="job-detail"]',
      '[class*="detail"]',
    ];
    return selectors
      .flatMap(selector => Array.from(document.querySelectorAll(selector)))
      .filter(el => visible(el) && !closestJobCard(el) && looksLikeCurrentDetail(el, job));
  }

  async function waitForCurrentDetail(job) {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const scopes = findDetailScopes(job);
      if (scopes.length) return scopes;
      await wait(250);
    }
    return [];
  }

  function findApplyButtonForJob(job, scopes) {
    const cardButton = findApplyButton(job.card);
    if (cardButton) return cardButton;

    for (const scope of scopes || []) {
      const button = findApplyButton(scope);
      if (button) return button;
    }

    const candidates = applyButtonCandidates(document);
    const strictButton = candidates.find(el => {
      const card = insideJobList(el) ? closestJobCard(el) : null;
      if (card && !sameCard(card, job.card)) return false;
      if (card && sameCard(card, job.card)) return false;
      return isApplyButton(el) && looksLikeCurrentDetail(el.closest('[class*="detail"],.job-detail-box,.job-detail,.detail-box') || el.parentElement || el, job);
    });
    if (strictButton) return strictButton;

    const looseButtons = candidates.filter(el => {
      if (!isApplyButton(el)) return false;
      const card = insideJobList(el) ? closestJobCard(el) : null;
      return !card || sameCard(card, job.card);
    });
    return looseButtons.find(el => textOf(el).includes('\u7acb\u5373\u6c9f\u901a')) ||
      looseButtons.find(el => textOf(el).includes('\u6295\u9012')) ||
      looseButtons.find(el => textOf(el).includes('\u7533\u8bf7\u804c\u4f4d')) ||
      looseButtons[0] ||
      null;
  }

  async function waitForApplyButtonForJob(job, scopes) {
    const deadline = Date.now() + 5000;
    let currentScopes = scopes || [];
    while (Date.now() < deadline) {
      const freshScopes = findDetailScopes(job);
      if (freshScopes.length) currentScopes = freshScopes;
      const button = findApplyButtonForJob(job, currentScopes);
      if (button) return button;
      await wait(250);
    }
    return null;
  }

  function findDialogButton(words) {
    const candidates = Array.from(document.querySelectorAll('button,a,[role="button"],.btn,[class*="btn"]'));
    return candidates.find(el => visible(el) && includesAny(textOf(el), words));
  }

  function findStayButton(scope) {
    const selectors = 'button,a,[role="button"],.btn,[class*="btn"],span,div';
    const candidates = Array.from(scope.querySelectorAll(selectors)).filter(visible);
    return candidates.find(el => {
      const rect = el.getBoundingClientRect();
      return rect.width <= 260 && rect.height <= 90 && includesAny(textOf(el), WORDS.stay);
    });
  }

  function findVisibleOverlayText() {
    const selectors = [
      '[role="dialog"]',
      '[class*="dialog"]',
      '[class*="modal"]',
      '[class*="popup"]',
      '[class*="verify"]',
      '[class*="captcha"]',
      '.geetest_panel',
    ];
    return selectors
      .flatMap(selector => Array.from(document.querySelectorAll(selector)))
      .filter(visible)
      .map(textOf)
      .join('\n');
  }

  function findVisibleOverlays() {
    const selectors = [
      '[role="dialog"]',
      '[class*="dialog"]',
      '[class*="modal"]',
      '[class*="popup"]',
      '[class*="toast"]',
      '[class*="notice"]',
      '[class*="success"]',
      '[class*="verify"]',
      '[class*="captcha"]',
      '.geetest_panel',
    ];
    return selectors
      .flatMap(selector => Array.from(document.querySelectorAll(selector)))
      .filter(visible);
  }

  function findVisibleSuccessElements() {
    const viewportArea = window.innerWidth * window.innerHeight;
    return Array.from(document.querySelectorAll('body *')).filter(el => {
      if (!visible(el)) return false;
      if (!includesAny(textOf(el), WORDS.success)) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width * rect.height > viewportArea * 0.7) return false;
      return !Array.from(el.children).some(child => visible(child) && includesAny(textOf(child), WORDS.success));
    });
  }

  function hasSuccessDialog() {
    const overlays = findVisibleOverlays();
    if (overlays.some(el => includesAny(textOf(el), WORDS.success))) return true;
    return findVisibleSuccessElements().length > 0;
  }

  function findSuccessContainer() {
    const overlays = findVisibleOverlays();
    const overlay = overlays.find(el => includesAny(textOf(el), WORDS.success));
    if (overlay) return overlay;
    const successEl = findVisibleSuccessElements()[0];
    return successEl ? successEl.closest('[role="dialog"],[class*="dialog"],[class*="modal"],[class*="popup"],[class*="toast"],[class*="notice"]') || successEl.parentElement || successEl : document.body;
  }

  function closeLabel(el) {
    return `${el.getAttribute('aria-label') || ''}${el.getAttribute('title') || ''}${el.className || ''}${textOf(el)}`;
  }

  function isCloseLike(el) {
    const text = textOf(el);
    const label = closeLabel(el);
    return includesAny(text, WORDS.close) ||
      /close|cancel|confirm|ok/i.test(label) ||
      label.includes('\u5173\u95ed') ||
      text === 'x' ||
      text === 'X' ||
      text === '\u00d7' ||
      text === '\u2715';
  }

  function clickElement(el) {
    if (!el) return false;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(type => {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y }));
    });
    return true;
  }

  function findCloseControl(scope) {
    const buttonSelectors = [
      'button',
      'a',
      '[role="button"]',
      '.btn',
      '[class*="btn"]',
      '[class*="close"]',
      '[aria-label]',
      '[title]',
      'span',
      'div',
      'i',
      'svg',
    ];
    const roots = scope && scope.nodeType === 1 ? [scope] : [];
    const candidates = roots.concat(Array.from(scope.querySelectorAll(buttonSelectors.join(',')))).filter(visible);
    const smallCandidates = candidates.filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width <= 260 && rect.height <= 90;
    });

    return smallCandidates.find(isCloseLike) || candidates.find(isCloseLike);
  }

  function findGlobalCloseControlNear(container) {
    const rect = container.getBoundingClientRect();
    const candidates = Array.from(document.querySelectorAll('button,a,[role="button"],[class*="close"],[aria-label],[title],span,div,i,svg'))
      .filter(visible)
      .filter(isCloseLike)
      .filter(el => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const nearContainer = cx >= rect.left - 80 && cx <= rect.right + 80 && cy >= rect.top - 80 && cy <= rect.bottom + 80;
        const small = r.width <= 260 && r.height <= 90;
        return nearContainer && small;
      });
    return candidates[0] || null;
  }

  function clickContainerTopRight(container) {
    if (!container || container === document.body) return false;
    const rect = container.getBoundingClientRect();
    const points = [
      [rect.right - 18, rect.top + 18],
      [rect.right - 28, rect.top + 28],
      [rect.right - 16, rect.top + 42],
    ];
    for (const [x, y] of points) {
      const el = document.elementFromPoint(x, y);
      if (el && visible(el)) {
        clickElement(el);
        return true;
      }
    }
    return false;
  }

  function hasVerificationOrLogin() {
    if (/passport|login|verify/i.test(location.href)) return true;
    const verifyNodes = Array.from(document.querySelectorAll('iframe[src*="captcha"], iframe[src*="verify"], [class*="captcha"], [class*="verify"], .geetest_panel'));
    if (verifyNodes.some(visible)) {
      return true;
    }
    return includesAny(findVisibleOverlayText(), WORDS.verify);
  }

  async function closeSuccessDialog() {
    const deadline = Date.now() + 10000;
    let sawSuccess = false;

    while (Date.now() < deadline) {
      if (!hasSuccessDialog()) return true;

      sawSuccess = true;
      const container = findSuccessContainer();
      const closeControl =
        findStayButton(container) ||
        findDialogButton(WORDS.stay) ||
        findCloseControl(container) ||
        findGlobalCloseControlNear(container) ||
        findDialogButton(WORDS.close) ||
        findCloseControl(document);

      if (closeControl) {
        clickElement(closeControl);
        await wait(800);
        if (!hasSuccessDialog()) return true;
      }

      if (clickContainerTopRight(container)) {
        await wait(800);
        if (!hasSuccessDialog()) return true;
      }

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
      await wait(800);
      if (!hasSuccessDialog()) return true;

      await wait(300);
    }

    return !sawSuccess;
  }

  async function applyCurrent() {
    if (state.applying) return false;
    state.applying = true;
    try {
      if (!state.queue.length) await scanToMax();
      if (state.index < 0) jump(1);

      const job = state.queue[state.index];
      if (!job) {
        setStatus('\u6ca1\u6709\u5f53\u524d\u804c\u4f4d\u3002');
        return false;
      }
      refreshJobCard(job);
      if (!job.card || !job.card.isConnected) {
        setStatus(`\u5f53\u524d\u804c\u4f4d\u5361\u7247\u5df2\u5931\u6548\uff0c\u8df3\u8fc7\uff1a${job.title}`);
        return false;
      }

      if (hasVerificationOrLogin()) {
        stopAuto('\u68c0\u6d4b\u5230\u767b\u5f55\u6216\u5b89\u5168\u9a8c\u8bc1\uff0c\u5df2\u6682\u505c\u3002\u8bf7\u4eba\u5de5\u5904\u7406\u540e\u91cd\u65b0\u5f00\u59cb\u3002');
        return false;
      }

      if (job.card && typeof job.card.scrollIntoView === 'function') job.card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await wait(500);

      clickElement(job.card);
      const detailScopes = await waitForCurrentDetail(job);
      let btn = await waitForApplyButtonForJob(job, detailScopes);

      if (!btn) {
        setStatus(`\u672a\u627e\u5230\u6295\u9012\u6309\u94ae\uff0c\u8df3\u8fc7\uff1a${job.title}`);
        return false;
      }

      clickElement(btn);
      setStatus(`\u5df2\u70b9\u51fb\uff1a${textOf(btn)}\uff0c\u7b49\u5f85\u6210\u529f\u63d0\u793a...`);
      await wait(1200);

      if (hasVerificationOrLogin()) {
        stopAuto('\u70b9\u51fb\u540e\u51fa\u73b0\u767b\u5f55\u6216\u5b89\u5168\u9a8c\u8bc1\uff0c\u5df2\u6682\u505c\u3002');
        return false;
      }

      const successClosed = await closeSuccessDialog();
      if (!successClosed) {
        stopAuto('\u6295\u9012\u6210\u529f\u5f39\u7a97\u672a\u80fd\u81ea\u52a8\u5173\u95ed\uff0c\u5df2\u6682\u505c\u3002\u8bf7\u624b\u52a8\u5173\u95ed\u540e\u518d\u7ee7\u7eed\u3002');
        return false;
      }
      job.card.classList.remove('ba-job-queued', 'ba-job-current');
      job.card.classList.add('ba-job-done');
      addBadge(job.card, T.done);
      setStatus(`\u5df2\u5904\u7406 ${state.index + 1}/${state.queue.length}\uff1a${job.title}`);
      return true;
    } finally {
      state.applying = false;
    }
  }

  async function startAuto() {
    if (state.running) return;
    if (!state.queue.length) await scanToMax();
    if (!state.queue.length) {
      setStatus('\u961f\u5217\u4e3a\u7a7a\u3002\u8bf7\u5148\u7528 BOSS \u539f\u751f\u7b5b\u9009\uff0c\u518d\u751f\u6210\u961f\u5217\u3002');
      return;
    }

    state.running = true;
    updateButtons();

    while (state.running) {
      if (state.index < 0) state.index = 0;
      if (state.index >= state.queue.length) break;

      const job = state.queue[state.index];
      if (job.selected === false) {
        state.index += 1;
        continue;
      }
      markCurrent();
      if (job.card && typeof job.card.scrollIntoView === 'function') job.card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setStatus(`\u81ea\u52a8\u6295\u9012 ${state.index + 1}/${state.queue.length}\uff1a${job.title}`);

      const applied = await applyCurrent();
      if (!state.running) break;
      if (!applied) {
        state.index += 1;
        continue;
      }

      state.index += 1;
      if (state.index >= state.queue.length) break;

      const interval = intervalSeconds();
      if (interval > 0) {
        setStatus(`\u7b49\u5f85 ${interval}s \u540e\u7ee7\u7eed\u4e0b\u4e00\u4e2a...`);
        await wait(interval * 1000);
      }
    }

    if (state.running) stopAuto('\u81ea\u52a8\u6295\u9012\u5b8c\u6210\u3002');
  }

  function stopAuto(message) {
    state.running = false;
    updateButtons();
    if (message) setStatus(message);
  }

  function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function setStatus(text) {
    const el = document.querySelector('#boss_assist_panel .ba-status');
    if (el) el.textContent = text;
  }

  function ignorePanelError(error) {
    console.debug('[BOSS Assist] ignored panel error:', error);
    setStatus('\u5df2\u5ffd\u7565\u4e00\u4e2a\u9875\u9762\u5f02\u5e38\uff0c\u529f\u80fd\u53ef\u7ee7\u7eed\u4f7f\u7528\u3002');
    updateButtons();
  }

  function updateButtons() {
    const panel = document.getElementById('boss_assist_panel');
    if (!panel) return;
    const start = panel.querySelector('[data-action="auto"]');
    const stop = panel.querySelector('[data-action="stop"]');
    if (start) start.disabled = state.running;
    if (stop) stop.disabled = !state.running;
  }

  function createPanel() {
    if (!isJobPage()) {
      removePanel();
      return;
    }
    if (document.getElementById('boss_assist_panel')) return;

    const panel = document.createElement('div');
    panel.id = 'boss_assist_panel';
    panel.innerHTML = `
      <div class="ba-header">
        <div class="ba-title">${T.title}</div>
        <button class="ba-collapse" type="button" title="\u6536\u8d77">-</button>
      </div>
      <div class="ba-body">
        <div class="ba-note">${T.note}</div>
        <div class="ba-field">
          <div class="ba-label">${T.max}</div>
          <input class="ba-input" data-field="max" type="number" min="1" max="100">
        </div>
        <div class="ba-field">
          <div class="ba-label">${T.exclude}</div>
          <textarea class="ba-input ba-textarea" data-field="excludeWords" placeholder="${T.excludePlaceholder}"></textarea>
        </div>
        <label class="ba-check ba-field">
          <input type="checkbox" data-field="skipApplied">
          <span>${T.skipApplied}</span>
        </label>
        <div class="ba-field">
          <div class="ba-label">${T.interval}</div>
          <input class="ba-input" data-field="intervalSeconds" type="number">
          <div class="ba-hint">\u6295\u9012\u95f4\u9694\uff0c\u8bf7\u52ff\u5c0f\u4e8e4s</div>
        </div>
        <div class="ba-status">${T.statusReady}</div>
        <div class="ba-queue">
          <div class="ba-label">${T.queueList}</div>
          <div class="ba-queue-list"><div class="ba-queue-empty">\u6682\u65e0\u961f\u5217</div></div>
        </div>
        <div class="ba-actions">
          <button class="ba-button ba-button-primary" data-action="scan" type="button">${T.scan}</button>
          <button class="ba-button ba-button-primary" data-action="auto" type="button">${T.auto}</button>
          <button class="ba-button ba-button-danger" data-action="stop" type="button">${T.stop}</button>
          <button class="ba-button ba-button-secondary" data-action="next" type="button">${T.next}</button>
          <button class="ba-button ba-button-secondary" data-action="open" type="button">${T.open}</button>
          <button class="ba-button ba-button-primary" data-action="apply" type="button">${T.apply}</button>
          <button class="ba-button ba-button-secondary" data-action="prev" type="button">${T.prev}</button>
          <button class="ba-button ba-button-danger" data-action="clear" type="button">${T.clear}</button>
        </div>
      </div>
    `;
    document.documentElement.appendChild(panel);
    syncForm(panel);
    bindPanel(panel);
    makeDraggable(panel);
    updateButtons();
  }

  function removePanel() {
    clearMarks();
    const panel = document.getElementById('boss_assist_panel');
    if (panel) panel.remove();
  }

  function syncForm(panel) {
    panel.querySelector('[data-field="max"]').value = cfg.max;
    panel.querySelector('[data-field="excludeWords"]').value = cfg.excludeWords;
    panel.querySelector('[data-field="skipApplied"]').checked = Boolean(cfg.skipApplied);
    panel.querySelector('[data-field="intervalSeconds"]').value = cfg.intervalSeconds ?? '';
  }

  function readForm(panel) {
    const maxInput = panel.querySelector('[data-field="max"]');
    const intervalInput = panel.querySelector('[data-field="intervalSeconds"]');
    cfg.max = Math.max(1, Math.min(100, Number(maxInput.value) || 30));
    cfg.excludeWords = panel.querySelector('[data-field="excludeWords"]').value.trim();
    cfg.skipApplied = panel.querySelector('[data-field="skipApplied"]').checked;
    cfg.intervalSeconds = intervalInput.value.trim();
    maxInput.value = cfg.max;
    saveConfig();
  }

  function bindPanel(panel) {
    panel.addEventListener('input', event => {
      try {
        if (event.target.matches('.ba-input')) readForm(panel);
      } catch (error) {
        ignorePanelError(error);
      }
    });
    panel.addEventListener('change', event => {
      try {
        if (event.target.matches('[data-queue-index]')) {
          setQueueItemSelected(Number(event.target.dataset.queueIndex), event.target.checked);
          return;
        }
        readForm(panel);
      } catch (error) {
        ignorePanelError(error);
      }
    });
    panel.addEventListener('click', async event => {
      try {
        const action = event.target.dataset.action;
        if (!action) return;
        readForm(panel);
        if (action === 'scan') await scanToMax();
        if (action === 'next') jump(1);
        if (action === 'prev') jump(-1);
        if (action === 'open') openCurrent();
        if (action === 'apply') await applyCurrent();
        if (action === 'auto') await startAuto();
        if (action === 'stop') stopAuto('\u5df2\u505c\u6b62\u81ea\u52a8\u6295\u9012\u3002');
        if (action === 'clear') {
          stopAuto();
          clearMarks();
          state.queue = [];
          state.index = -1;
          renderQueueList();
          setStatus('\u5df2\u6e05\u9664\u961f\u5217\u6807\u8bb0\u3002');
        }
      } catch (error) {
        ignorePanelError(error);
      }
    });
    panel.querySelector('.ba-collapse').addEventListener('click', () => {
      state.collapsed = !state.collapsed;
      panel.querySelector('.ba-body').style.display = state.collapsed ? 'none' : '';
      panel.querySelector('.ba-collapse').textContent = state.collapsed ? '+' : '-';
    });
  }

  function makeDraggable(panel) {
    const header = panel.querySelector('.ba-header');
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;
    header.addEventListener('mousedown', event => {
      if (event.target.closest('button')) return;
      dragging = true;
      const rect = panel.getBoundingClientRect();
      offsetX = event.clientX - rect.left;
      offsetY = event.clientY - rect.top;
      panel.style.left = rect.left + 'px';
      panel.style.top = rect.top + 'px';
      panel.style.right = 'auto';
    });
    document.addEventListener('mousemove', event => {
      if (!dragging) return;
      panel.style.left = Math.max(8, event.clientX - offsetX) + 'px';
      panel.style.top = Math.max(8, event.clientY - offsetY) + 'px';
    });
    document.addEventListener('mouseup', () => {
      dragging = false;
    });
  }

  function watchRoute() {
    let last = location.href;
    setInterval(() => {
      if (location.href === last) return;
      last = location.href;
      setTimeout(createPanel, 600);
    }, 700);
  }

  function init() {
    loadConfig();
    createPanel();
    watchRoute();
    const observer = new MutationObserver(() => {
      if (isJobPage() && !document.getElementById('boss_assist_panel')) createPanel();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
