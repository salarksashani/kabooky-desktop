'use strict';

/* Kabooky Desktop computer-assistant web UI.
 *
 * This page is served from the web (GitHub Pages by default) and runs inside the
 * desktop app, where the preload exposes the narrow `window.kabookyDesktop` bridge.
 * It has no direct local access: every action goes through the desktop main process
 * and every risky action is approved in the local System Access Center. */

(() => {
  const STORAGE_KEY = 'kabooky-computer-chat-v1';
  const MAX_HISTORY = 16;
  const MAX_CONTENT = 8000;
  const MAX_TOTAL = 64000;
  const WATCHDOG_MS = 15 * 60 * 1000;

  const $ = (id) => document.getElementById(id);
  const messagesEl = $('messages');
  const chatEl = $('chat');
  const outsideEl = $('outside');
  const inputEl = $('input');
  const composer = $('composer');
  const sendBtn = $('send');
  const cancelBtn = $('cancel');
  const statusPill = $('status-pill');
  const gateEl = $('gate');
  const gateTitle = $('gate-title');
  const gateText = $('gate-text');
  const gateAction = $('gate-action');
  const folderHint = $('folder-hint');
  const errorBanner = $('error-banner');
  const progressEl = $('progress');
  const progressTitle = $('progress-title');
  const progressSpinner = $('progress-spinner');
  const toolList = $('tool-list');
  const approvalEl = $('approval');
  const approvalTitle = $('approval-title');
  const approvalSummary = $('approval-summary');
  const newChatBtn = $('new-chat');
  const toastEl = $('toast');
  const topActions = document.querySelector('.top-actions');

  const bridge = window.kabookyDesktop || null;
  let status = null;
  let messages = [];
  let tools = [];
  let pendingApproval = null;
  let activeChatId = null;
  let waiting = false;
  let cancelling = false;
  let watchdog = null;
  let toastTimer = null;
  let statusSequence = 0;
  let statusLoading = false;

  const TOOL_STATE_TEXT = {
    requested: 'در حال آماده‌سازی…',
    running: 'در حال اجرا…',
    ok: 'انجام شد',
    failed: 'ناموفق',
    denied: 'اجازه داده نشد',
  };

  const REASON_TEXT = {
    computer_off: 'دسترسی خاموش است',
    capability_off: 'این قابلیت خاموش است',
    approval_denied: 'تأیید نشد',
    denied: 'تأیید نشد',
    expired: 'مهلت تأیید تمام شد',
    cancelled: 'لغو شد',
    too_many_pending: 'درخواست‌های باز زیاد است',
    app_closing: 'برنامه در حال بسته شدن است',
    invalid_tool: 'ابزار نامعتبر',
    screen_session: 'نشست کنترل صفحه فعال است',
    master_off: 'دسترسی اصلی خاموش شد',
    run_finished: 'اجرا تمام شد',
    button: 'دکمه توقف',
    shortcut: 'میان‌بر توقف',
    taken_over: 'کنترل توسط کاربر متوقف شد',
  };

  const ERROR_TEXT = {
    busy: 'دستیار هنوز مشغول است. چند لحظه صبر کنید و دوباره تلاش کنید.',
    computer_off: 'دسترسی به کامپیوتر خاموش است. از مرکز دسترسی آن را روشن کنید.',
    provider_missing: 'مدل هوش مصنوعی تنظیم نشده است. از مرکز دسترسی آن را تنظیم کنید.',
    invalid_request: 'درخواست نامعتبر بود. صفحه را دوباره باز کنید.',
    unknown: 'ارتباط با دستیار برقرار نشد. لطفاً دوباره تلاش کنید.',
  };

  const TOOL_ICON = {
    requested: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke-dasharray="3 4"/></svg>',
    running: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.6 2.6 5.4-5.6"/></svg>',
    failed: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/></svg>',
    denied: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.4 2.9 8.4 7 9.7 4.1-1.3 7-5.3 7-9.7V6l-7-3Z"/><path d="m9.5 10 5 5M14.5 10l-5 5"/></svg>',
  };

  const SUGGESTION_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z"/><path d="M8 12h7M8 15h5"/></svg>';

  const WELCOME_HTML = `
    <div class="welcome">
      <span class="welcome-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 4v3M9 12h.01M15 12h.01M9.5 15.2c1.5 1 3.5 1 5 0"/></svg>
      </span>
      <h1>چه کاری برایتان انجام دهم؟</h1>
      <p>می‌توانم با اجازهٔ شما فایل‌ها را بخوانم یا بسازم، Word و Excel را مدیریت کنم، برنامه‌ها را باز کنم و صفحه را ببینم. کارهای حساس فقط با تأیید شما در پنجرهٔ محلی اجرا می‌شوند.</p>
      <div class="suggestions">
        <button type="button" class="suggestion" data-prompt="یک فایل اکسل از پوشهٔ Documents من پیدا کن و خلاصه‌ای از داده‌هایش بده.">${SUGGESTION_ICON}<span>خواندن اطلاعات یک فایل Excel</span></button>
        <button type="button" class="suggestion" data-prompt="یک فایل Word جدید بساز و در آن یک گزارش کوتاه فارسی بنویس و ذخیره کن.">${SUGGESTION_ICON}<span>ساختن یک سند Word فارسی</span></button>
        <button type="button" class="suggestion" data-prompt="برنامهٔ Notepad را باز کن.">${SUGGESTION_ICON}<span>باز کردن یک برنامه</span></button>
        <button type="button" class="suggestion" data-prompt="یک تصویر از صفحه بگیر و بگو الان چه برنامه‌ای باز است.">${SUGGESTION_ICON}<span>دیدن صفحه و گفتن وضعیت</span></button>
      </div>
    </div>`;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function clip(value, max) {
    const text = typeof value === 'string' ? value.trim() : '';
    return text.length > max ? `${text.slice(0, max)}…` : text;
  }

  function toast(message, kind = '') {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastEl.className = `toast ${kind}`.trim();
    toastEl.textContent = message;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4200);
  }

  function showError(message) {
    errorBanner.textContent = message;
    errorBanner.hidden = false;
  }

  function hideError() {
    errorBanner.hidden = true;
    errorBanner.textContent = '';
  }

  function generateChatId() {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        const uuid = crypto.randomUUID();
        if (/^[a-z0-9-]{8,64}$/.test(uuid)) return uuid;
      }
    } catch { /* fall through */ }
    let random = '';
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(8);
        crypto.getRandomValues(bytes);
        random = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
      }
    } catch { /* fall through */ }
    if (!random) random = Math.random().toString(36).slice(2, 12).padEnd(10, '0');
    return `chat-${Date.now().toString(36)}-${random}`.slice(0, 64);
  }

  function stripIpcPrefix(value) {
    return String(value || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  }

  function normalizeFailure(failure) {
    if (failure && typeof failure === 'object') {
      if (typeof failure.error === 'string') return failure.error;
      if (typeof failure.code === 'string') return failure.code;
      if (typeof failure.message === 'string') {
        const text = stripIpcPrefix(failure.message).toLowerCase();
        for (const code of ['busy', 'computer_off', 'provider_missing', 'invalid_request']) {
          if (text === code || text.includes(code)) return code;
        }
        if (/already running|run in progress/.test(text)) return 'busy';
        if (/computer.*(off|disabled)/.test(text)) return 'computer_off';
        if (/provider.*(missing|not configured)/.test(text)) return 'provider_missing';
        if (/invalid|validation|malformed/.test(text)) return 'invalid_request';
        return 'unknown';
      }
    }
    if (typeof failure === 'string') {
      const text = stripIpcPrefix(failure).toLowerCase();
      for (const code of ['busy', 'computer_off', 'provider_missing', 'invalid_request']) {
        if (text === code || text.includes(code)) return code;
      }
      return 'unknown';
    }
    return 'unknown';
  }

  function failureText(failure) {
    const code = normalizeFailure(failure);
    return ERROR_TEXT[code] || ERROR_TEXT.unknown;
  }

  function isValidHistory(array) {
    if (!Array.isArray(array)) return false;
    return array.every((message) => message
      && (message.role === 'user' || message.role === 'assistant')
      && typeof message.content === 'string'
      && message.content.length > 0);
  }

  function loadMessages() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!isValidHistory(parsed)) return [];
      return parsed.slice(-40);
    } catch {
      return [];
    }
  }

  function saveMessages() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch { /* storage may be unavailable; the chat still works in memory */ }
  }

  /** Match the main-process caps: last 16 messages, 8000 chars each, 64000 total. */
  function buildPayload(history) {
    const trimmed = history.slice(-MAX_HISTORY).map((message) => ({
      role: message.role,
      content: String(message.content).slice(0, MAX_CONTENT),
    }));
    let total = trimmed.reduce((sum, message) => sum + message.content.length, 0);
    while (trimmed.length > 1 && total > MAX_TOTAL) {
      total -= trimmed[0].content.length;
      trimmed.shift();
    }
    return trimmed;
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
  }

  function renderMessages() {
    messagesEl.textContent = '';
    if (!messages.length) {
      const welcome = document.createElement('div');
      welcome.innerHTML = WELCOME_HTML; // static, trusted markup
      messagesEl.appendChild(welcome);
    }
    for (const message of messages) {
      const row = el('div', `msg ${message.role}`);
      const bubble = el('div', 'bubble');
      bubble.dir = 'auto';
      bubble.textContent = message.content;
      row.appendChild(bubble);
      messagesEl.appendChild(row);
    }
    if (waiting) {
      const row = el('div', 'msg assistant');
      const bubble = el('div', 'bubble typing');
      bubble.appendChild(document.createTextNode('در حال فکر کردن'));
      const dots = el('span', 'typing-dots');
      dots.appendChild(el('i'));
      dots.appendChild(el('i'));
      dots.appendChild(el('i'));
      bubble.appendChild(dots);
      row.appendChild(bubble);
      messagesEl.appendChild(row);
    }
    scrollToBottom();
  }

  function renderToolList() {
    toolList.textContent = '';
    for (const item of tools) {
      const row = el('li', `tool-row ${item.state}`);
      const icon = el('span', 'tool-icon');
      icon.innerHTML = TOOL_ICON[item.state] || TOOL_ICON.running;
      row.appendChild(icon);
      const text = el('span', 'tool-text');
      text.appendChild(el('span', '', item.label || item.tool || 'ابزار'));
      const stateText = TOOL_STATE_TEXT[item.state] || item.state;
      text.appendChild(document.createTextNode(' — '));
      text.appendChild(el('span', 'tool-state', stateText));
      if (item.summary) {
        text.appendChild(document.createTextNode(` (${clip(item.summary, 160)})`));
      } else if (item.reason) {
        text.appendChild(document.createTextNode(` (${REASON_TEXT[item.reason] || clip(item.reason, 80)})`));
      }
      row.appendChild(text);
      toolList.appendChild(row);
    }
  }

  function renderProgress() {
    const show = waiting;
    progressEl.hidden = !show;
    if (!show) return;
    renderToolList();
    progressTitle.textContent = tools.length ? 'در حال انجام کار' : 'در حال فکر کردن…';
    progressSpinner.hidden = !waiting;
  }

  function renderApproval() {
    const show = !!pendingApproval;
    approvalEl.hidden = !show;
    if (!show) return;
    approvalTitle.textContent = pendingApproval.title || 'نیاز به تأیید شما';
    approvalSummary.textContent = pendingApproval.summary || 'این کار فقط بعد از تأیید در پنجرهٔ محلی اجرا می‌شود.';
  }

  function isReady() {
    return !!(status && status.computerEnabled && status.providerConfigured);
  }

  function updateComposer() {
    const ready = isReady();
    const locked = waiting || !ready;
    inputEl.disabled = locked;
    sendBtn.disabled = locked || !inputEl.value.trim();
    sendBtn.hidden = waiting;
    cancelBtn.hidden = !waiting;
    cancelBtn.disabled = cancelling;
    newChatBtn.disabled = waiting;
    composer.setAttribute('aria-busy', waiting ? 'true' : 'false');
    renderGate();
    renderProgress();
    renderApproval();
  }

  function renderGate() {
    if (!status) {
      gateEl.hidden = true;
      folderHint.hidden = true;
      return;
    }
    const providerMissing = !status.providerConfigured;
    const computerOff = !status.computerEnabled;
    const show = (providerMissing || computerOff) && !waiting;
    gateEl.hidden = !show;
    folderHint.hidden = !(isReady() && status.foldersCount === 0 && !show);
    if (!show) return;
    if (providerMissing && computerOff) {
      gateTitle.textContent = 'دستیار هنوز آماده نیست';
      gateText.textContent = 'برای استفاده، مدل هوش مصنوعی و دسترسی به کامپیوتر را در مرکز دسترسی تنظیم کنید.';
      gateAction.textContent = 'باز کردن مرکز دسترسی';
    } else if (providerMissing) {
      gateTitle.textContent = 'مدل هوش مصنوعی تنظیم نشده است';
      gateText.textContent = 'یک مدل سازگار با OpenAI (Ollama محلی یا سرویس ابری) در مرکز دسترسی تنظیم کنید.';
      gateAction.textContent = 'تنظیم مدل';
    } else {
      gateTitle.textContent = 'دسترسی به کامپیوتر خاموش است';
      gateText.textContent = 'برای اینکه دستیار بتواند کارها را انجام دهد، کلید دسترسی را در مرکز دسترسی روشن کنید.';
      gateAction.textContent = 'روشن کردن دسترسی';
    }
  }

  function renderStatusPill() {
    if (!status) {
      statusPill.className = 'pill off';
      statusPill.textContent = 'در حال بررسی…';
      return;
    }
    if (status.sessionActive) {
      statusPill.className = 'pill warn';
      statusPill.innerHTML = '<i class="dot"></i>کنترل صفحه فعال';
      return;
    }
    if (status.computerEnabled && status.providerConfigured) {
      statusPill.className = 'pill';
      statusPill.innerHTML = '<i class="dot"></i>دستیار آماده است';
    } else if (!status.providerConfigured) {
      statusPill.className = 'pill warn';
      statusPill.innerHTML = '<i class="dot"></i>مدل تنظیم نشده';
    } else {
      statusPill.className = 'pill off';
      statusPill.innerHTML = '<i class="dot"></i>دسترسی خاموش';
    }
  }

  function applyStatus(next) {
    if (!next || typeof next !== 'object') return;
    // A status event or a newer fetch wins over an older in-flight status() response.
    statusSequence += 1;
    status = next;
    renderStatusPill();
    updateComposer();
  }

  async function refreshStatus() {
    if (!bridge) return;
    if (statusLoading) return;
    statusLoading = true;
    const sequence = ++statusSequence;
    try {
      const next = await bridge.agent.status();
      if (sequence === statusSequence) applyStatus(next);
    } catch {
      /* Keep the last known status; a real send will surface a useful error. */
    } finally {
      statusLoading = false;
    }
  }

  async function openAccessCenter(section) {
    if (!bridge) return;
    try {
      await bridge.system.openAccessCenter(section);
    } catch {
      toast('باز کردن مرکز دسترسی ممکن نشد.', 'error');
    }
  }

  function openAccessForSetup() {
    if (!status) return openAccessCenter('access');
    if (!status.providerConfigured) return openAccessCenter('provider');
    return openAccessCenter('access');
  }

  function resetRunState() {
    waiting = false;
    activeChatId = null;
    cancelling = false;
    pendingApproval = null;
    tools = [];
    if (watchdog) {
      clearTimeout(watchdog);
      watchdog = null;
    }
  }

  function startWatchdog(chatId) {
    if (watchdog) clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (waiting && activeChatId === chatId) {
        toast('مدت اجرای این درخواست طولانی شد. آن را متوقف کردم.', 'error');
        bridge.agent.cancel(chatId).catch(() => {});
        resetRunState();
        updateComposer();
        renderProgress();
        renderApproval();
        renderMessages();
      }
    }, WATCHDOG_MS);
  }

  function finalizeRunningTools(reason = 'ناتمام ماند') {
    for (const item of tools) {
      if (item.state === 'requested' || item.state === 'running') {
        item.state = 'failed';
        item.summary = reason;
      }
    }
  }

  function findActiveTool(tool, label) {
    for (let index = tools.length - 1; index >= 0; index -= 1) {
      const item = tools[index];
      if (item.tool === tool && (item.label === label || !label)) {
        if (item.state === 'requested' || item.state === 'running') return index;
      }
    }
    return -1;
  }

  function applyToolEvent(event) {
    const tool = typeof event.tool === 'string' ? event.tool : '';
    const label = typeof event.label === 'string' ? event.label : tool;
    if (event.type === 'tool_requested') {
      tools.push({ tool, label, state: 'requested' });
      if (tools.length > 12) tools = tools.slice(-12);
      return;
    }
    const index = findActiveTool(tool, label);
    if (index < 0) {
      if (event.type === 'tool_started') tools.push({ tool, label, state: 'running' });
      else if (event.type === 'tool_finished') tools.push({ tool, label, state: event.ok ? 'ok' : 'failed', summary: event.summary });
      else if (event.type === 'tool_denied') tools.push({ tool, label, state: 'denied', reason: event.reason });
      return;
    }
    const item = tools[index];
    if (event.type === 'tool_started') item.state = 'running';
    else if (event.type === 'tool_finished') {
      item.state = event.ok ? 'ok' : 'failed';
      if (event.summary) item.summary = event.summary;
    } else if (event.type === 'tool_denied') {
      item.state = 'denied';
      if (event.reason) item.reason = event.reason;
    }
  }

  function handleEvent(event) {
    if (!event || typeof event !== 'object') return;
    if (event.type === 'status') {
      applyStatus(event.status);
      return;
    }
    if (!event.chatId || event.chatId !== activeChatId) return;
    switch (event.type) {
      case 'tool_requested':
      case 'tool_started':
      case 'tool_finished':
      case 'tool_denied':
        applyToolEvent(event);
        renderProgress();
        break;
      case 'approval_needed':
        pendingApproval = {
          approvalId: event.approvalId,
          title: event.title || 'نیاز به تأیید شما',
          summary: event.summary || 'این کار فقط بعد از تأیید در پنجرهٔ محلی اجرا می‌شود.',
        };
        renderApproval();
        break;
      case 'approval_resolved':
        if (pendingApproval && pendingApproval.approvalId === event.approvalId) pendingApproval = null;
        renderApproval();
        break;
      case 'done': {
        const content = typeof event.content === 'string' ? event.content : '';
        if (content.trim()) {
          messages.push({ role: 'assistant', content });
          saveMessages();
        } else {
          showError('پاسخ نهایی از مدل دریافت نشد.');
        }
        resetRunState();
        hideError();
        renderMessages();
        updateComposer();
        refreshStatus();
        break;
      }
      case 'error': {
        const text = typeof event.message === 'string' && event.message.trim()
          ? event.message
          : 'اجرای درخواست ناموفق بود.';
        finalizeRunningTools('اجرا ناتمام ماند');
        resetRunState();
        showError(text);
        renderMessages();
        updateComposer();
        refreshStatus();
        break;
      }
      case 'cancelled': {
        finalizeRunningTools('لغو شد');
        resetRunState();
        renderMessages();
        updateComposer();
        toast('اجرای درخواست متوقف شد.');
        refreshStatus();
        break;
      }
      default:
        break;
    }
  }

  async function cancelRun() {
    if (!waiting || !activeChatId || cancelling || !bridge) return;
    cancelling = true;
    updateComposer();
    const chatId = activeChatId;
    try {
      await bridge.agent.cancel(chatId);
    } catch {
      /* The terminal event is authoritative; fall through to the timeout below. */
    }
    setTimeout(() => {
      if (waiting && activeChatId === chatId) {
        resetRunState();
        updateComposer();
        renderMessages();
        showError('توقف اجرای درخواست تأیید نشد. لطفاً دوباره تلاش کنید.');
        refreshStatus();
      }
    }, 3500);
  }

  async function send() {
    if (!bridge || waiting || !isReady()) return;
    const text = inputEl.value.trim();
    if (!text) return;
    hideError();
    const chatId = generateChatId();
    const userMessage = { role: 'user', content: text };
    messages.push(userMessage);
    saveMessages();
    inputEl.value = '';
    autoGrow();
    renderMessages();
    tools = [];
    pendingApproval = null;
    waiting = true;
    cancelling = false;
    activeChatId = chatId;
    startWatchdog(chatId);
    updateComposer();
    scrollToBottom();

    const payload = buildPayload(messages);
    let result;
    try {
      result = await bridge.agent.chat({ chatId, messages: payload });
    } catch (error) {
      result = { ok: false, error: normalizeFailure(error) };
    }

    if (!result || result.ok !== true) {
      // Expected startup failures resolve as {ok:false,error}; restore the composer.
      if (activeChatId === chatId) {
        messages.pop();
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40))); } catch { /* ignore */ }
        inputEl.value = text;
        autoGrow();
        resetRunState();
        renderMessages();
        updateComposer();
      }
      showError(failureText(result && result.error ? result : { error: result && result.error }));
    }
  }

  function autoGrow() {
    inputEl.style.height = 'auto';
    inputEl.style.height = `${Math.min(inputEl.scrollHeight, 180)}px`;
  }

  function updateInputState() {
    sendBtn.disabled = waiting || !isReady() || !inputEl.value.trim();
  }

  function clearConversation() {
    if (waiting) {
      toast('ابتدا اجرای فعلی را متوقف کنید.');
      return;
    }
    messages = [];
    tools = [];
    pendingApproval = null;
    hideError();
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    renderMessages();
    updateComposer();
    inputEl.focus();
  }

  function bindUi() {
    messagesEl.addEventListener('click', (event) => {
      const button = event.target && event.target.closest ? event.target.closest('[data-prompt]') : null;
      if (!button || waiting || !isReady()) return;
      inputEl.value = button.getAttribute('data-prompt') || '';
      autoGrow();
      updateInputState();
      inputEl.focus();
    });
    $('open-access').addEventListener('click', () => {
      const providerMissing = status && !status.providerConfigured;
      openAccessCenter(providerMissing ? 'provider' : 'access');
    });
    newChatBtn.addEventListener('click', clearConversation);
    $('open-approval').addEventListener('click', () => openAccessCenter('requests'));
    gateAction.addEventListener('click', openAccessForSetup);
    $('folder-hint-action').addEventListener('click', () => openAccessCenter('access'));
    composer.addEventListener('submit', (event) => {
      event.preventDefault();
      send();
    });
    inputEl.addEventListener('input', () => {
      autoGrow();
      updateInputState();
    });
    inputEl.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.shiftKey) return;
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      if (!waiting) send();
    });
    cancelBtn.addEventListener('click', cancelRun);
  }

  function init() {
    if (!bridge || !bridge.agent || typeof bridge.agent.status !== 'function'
      || typeof bridge.agent.chat !== 'function' || typeof bridge.agent.cancel !== 'function'
      || typeof bridge.agent.onEvent !== 'function' || !bridge.system
      || typeof bridge.system.openAccessCenter !== 'function') {
      chatEl.hidden = true;
      outsideEl.hidden = false;
      if (topActions) topActions.hidden = true;
      return;
    }
    chatEl.hidden = false;
    outsideEl.hidden = true;
    messages = loadMessages();
    renderMessages();
    bridge.agent.onEvent(handleEvent);
    bindUi();
    autoGrow();
    updateComposer();
    refreshStatus();
    window.addEventListener('focus', refreshStatus);
    setTimeout(refreshStatus, 700);
  }

  init();
})();
