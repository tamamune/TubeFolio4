// =================================================================
// TubeFolio - Main Application Script (Manifest V3 & Standalone Full Compatible)
// CSP Strict Compliant: No Inline Scripts/Handlers, Pure Event Delegation
// =================================================================

document.addEventListener('DOMContentLoaded', () => {
  // アイコン初期化
  if (typeof lucide !== 'undefined' && lucide.createIcons) {
    lucide.createIcons();
  }

  const htmlEl = document.documentElement;
  const toolbar = document.getElementById('tubeToolbar');
  const topHoverTrigger = document.getElementById('topHoverTrigger');
  const titleContainer = document.getElementById('titleContainer');
  const titleTrigger = document.getElementById('titleTrigger');
  const titleSettingsMenu = document.getElementById('titleSettingsMenu');
  const titleChevronIcon = document.getElementById('titleChevronIcon');

  const menuThemeToggleBtn = document.getElementById('menuThemeToggleBtn');
  const menuThemeBadge = document.getElementById('menuThemeBadge');
  const menuThemeIconContainer = document.getElementById('menuThemeIconContainer');

  const notificationBtn = document.getElementById('notificationBtn');
  const notificationPanel = document.getElementById('notificationPanel');

  const viewCinematic = document.getElementById('viewCinematic');
  const viewLibrary = document.getElementById('viewLibrary');
  const tabBtnCinematic = document.getElementById('tabBtnCinematic');
  const tabBtnLibrary = document.getElementById('tabBtnLibrary');

  const categoryFilterBar = document.getElementById('categoryFilterBar');
  const chipScrollLeftWrap = document.getElementById('chipScrollLeftWrap');
  const chipScrollRightWrap = document.getElementById('chipScrollRightWrap');
  const chipScrollLeftBtn = document.getElementById('chipScrollLeftBtn');
  const chipScrollRightBtn = document.getElementById('chipScrollRightBtn');

  const videoPlayerModal = document.getElementById('videoPlayerModal');
  const modalYoutubeIframe = document.getElementById('modalYoutubeIframe');
  const modalVideoTitle = document.getElementById('modalVideoTitle');
  const modalVideoChannel = document.getElementById('modalVideoChannel');
  const modalCloseBtn = document.getElementById('modalCloseBtn');

  const sortSelect = document.getElementById('sortSelect');
  const toolbarSearchInput = document.getElementById('toolbarSearchInput');

  const authModal = document.getElementById('authModal');
  const authModalCloseBtn = document.getElementById('authModalCloseBtn');
  const menuAccountSettingBtn = document.getElementById('menuAccountSettingBtn');
  const settingsModal = document.getElementById('settingsModal');
  const settingsModalCloseBtn = document.getElementById('settingsModalCloseBtn');
  const menuSettingsBtn = document.getElementById('menuSettingsBtn');
  const playbackModeHint = document.getElementById('playbackModeHint');
  const videoColsSelect = document.getElementById('videoColsSelect');
  const shortsColsSelect = document.getElementById('shortsColsSelect');
  const settingsVideoColsLabel = document.getElementById('settingsVideoColsLabel');
  const settingsShortsColsLabel = document.getElementById('settingsShortsColsLabel');
  const menuTestDummyBtn = document.getElementById('menuTestDummyBtn');
  const menuTestBadge = document.getElementById('menuTestBadge');
  const menuAuthStatusBadge = document.getElementById('menuAuthStatusBadge');

  // =================================================================
  // 0. ユーティリティ関数 (エスケープ・時間/公開日パース・画像フォールバック・トースト)
  // =================================================================
  const FALLBACK_THUMB = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80';

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseDurationToSec(durationStr) {
    if (!durationStr || typeof durationStr !== 'string') return -1;
    const trimmed = durationStr.trim();
    if (/^(?:ショート|SHORTS?)$/i.test(trimmed)) return 30;
    if (/^(?:ライブ|LIVE|配信中|NEW)$/i.test(trimmed)) return -1;
    const match = trimmed.match(/^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})$/);
    if (!match) return -1;
    const h = match[1] ? parseInt(match[1], 10) : 0;
    const m = parseInt(match[2], 10);
    const s = parseInt(match[3], 10);
    return h * 3600 + m * 60 + s;
  }

  function parsePublishedAgeSec(publishedText, addedAt, fallbackIndex = 0) {
    if (publishedText && typeof publishedText === 'string') {
      const txt = publishedText.trim();
      if (/^(?:ライブ|LIVE|配信中|視聴中|watching)/i.test(txt)) return 0;

      const secM = txt.match(/(\d+)\s*(?:秒前|seconds?\s*ago)/i);
      if (secM) return parseInt(secM[1], 10);

      const minM = txt.match(/(\d+)\s*(?:分前|minutes?\s*ago)/i);
      if (minM) return parseInt(minM[1], 10) * 60;

      const hrM = txt.match(/(\d+)\s*(?:時間前|hours?\s*ago)/i);
      if (hrM) return parseInt(hrM[1], 10) * 3600;

      const dayM = txt.match(/(\d+)\s*(?:日前|days?\s*ago)/i);
      if (dayM) return parseInt(dayM[1], 10) * 86400;

      const wkM = txt.match(/(\d+)\s*(?:週間前|weeks?\s*ago)/i);
      if (wkM) return parseInt(wkM[1], 10) * 604800;

      const moM = txt.match(/(\d+)\s*(?:か月前|ヶ月前|months?\s*ago)/i);
      if (moM) return parseInt(moM[1], 10) * 2592000;

      const yrM = txt.match(/(\d+)\s*(?:年前|years?\s*ago)/i);
      if (yrM) return parseInt(yrM[1], 10) * 31536000;
    }

    if (addedAt) {
      const parsed = Date.parse(addedAt);
      if (!Number.isNaN(parsed)) {
        return Math.max(0, Math.floor((Date.now() - parsed) / 1000));
      }
    }

    return 1e9 + fallbackIndex;
  }

  function attachImgFallback(container) {
    if (!container) return;
    container.querySelectorAll('img[data-fallback]').forEach((img) => {
      img.addEventListener('error', () => {
        const fb = img.getAttribute('data-fallback') || FALLBACK_THUMB;
        if (img.src !== fb) {
          img.src = fb;
        }
      }, { once: true });
    });
  }

  let toastTimer = null;
  function showToast(message) {
    let toast = document.getElementById('tubeFolioToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'tubeFolioToast';
      toast.className = 'fixed bottom-6 right-6 z-[120] px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-medium shadow-xl border border-stone-700 dark:border-stone-300 transition-all duration-200 opacity-0 translate-y-2 pointer-events-none';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.remove('opacity-0', 'translate-y-2');
    toast.classList.add('opacity-100', 'translate-y-0');

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('opacity-100', 'translate-y-0');
      toast.classList.add('opacity-0', 'translate-y-2');
    }, 2400);
  }

  // =================================================================
  // 0.5 システム & ユーザー操作ログ基盤
  // =================================================================
  const APP_LOGS_STORAGE_KEY = 'tubeFolio_app_logs';
  const APP_LOGS_MAX_COUNT = 500;
  let appLogsCache = [];
  try {
    const rawLogs = localStorage.getItem(APP_LOGS_STORAGE_KEY);
    const parsedLogs = rawLogs ? JSON.parse(rawLogs) : [];
    if (Array.isArray(parsedLogs)) appLogsCache = parsedLogs.slice(-APP_LOGS_MAX_COUNT);
  } catch (_) {}

  function saveAppLogs() {
    try {
      localStorage.setItem(APP_LOGS_STORAGE_KEY, JSON.stringify(appLogsCache.slice(-APP_LOGS_MAX_COUNT)));
    } catch (_) {}
  }

  function addAppLog(category, action, detail = '', level = 'info') {
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ts: new Date().toISOString(),
      level: level || 'info',
      category: category || 'system',
      action: String(action || ''),
      detail: detail ? String(detail) : ''
    };
    appLogsCache.push(entry);
    if (appLogsCache.length > APP_LOGS_MAX_COUNT) {
      appLogsCache = appLogsCache.slice(-APP_LOGS_MAX_COUNT);
    }
    saveAppLogs();
    const logsTabEl = document.getElementById('settingsTabLogs');
    if (logsTabEl && !logsTabEl.classList.contains('hidden')) {
      renderLogSearchPanel();
    }
  }

  function getLogCategoryLabel(cat) {
    const map = {
      user: 'ユーザー操作',
      system: 'システム',
      notify: '通知',
      drive: 'Google Drive',
      auth: 'アカウント',
      folder: 'フォルダ',
      playlist: '再生リスト'
    };
    return map[cat] || cat;
  }

  function renderLogSearchPanel() {
    const container = document.getElementById('logListContainer');
    const countEl = document.getElementById('logCountLabel');
    const queryEl = document.getElementById('logSearchInput');
    const catEl = document.getElementById('logCategoryFilter');
    const lvlEl = document.getElementById('logLevelFilter');
    if (!container) return;

    const q = (queryEl ? queryEl.value : '').trim().toLowerCase();
    const cat = catEl ? catEl.value : 'all';
    const lvl = lvlEl ? lvlEl.value : 'all';

    const filtered = [...appLogsCache].reverse().filter(item => {
      if (cat !== 'all' && item.category !== cat) return false;
      if (lvl !== 'all' && item.level !== lvl) return false;
      if (q) {
        const hay = `${item.action} ${item.detail} ${item.category} ${getLogCategoryLabel(item.category)} ${item.level}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (countEl) {
      countEl.textContent = `${filtered.length} 件 / 全 ${appLogsCache.length} 件`;
    }

    if (filtered.length === 0) {
      container.innerHTML = '<div class="py-10 text-center text-xs text-lenval-muted dark:text-stone-400 font-sans">該当するログはありません</div>';
      return;
    }

    container.innerHTML = filtered.map(item => {
      const d = new Date(item.ts);
      const timeStr = isNaN(d.getTime())
        ? item.ts
        : d.toLocaleString('ja-JP', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const lvlBadge = item.level === 'error'
        ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
        : item.level === 'warn'
          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20';
      return `<div class="px-3 py-2 space-y-0.5 hover:bg-white/60 dark:hover:bg-stone-900/60 transition-colors">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-[10px] text-lenval-muted dark:text-stone-500">${escapeHtml(timeStr)}</span>
          <span class="text-[9px] px-1.5 py-0.5 rounded border uppercase font-semibold ${lvlBadge}">${escapeHtml(item.level)}</span>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-sans">${escapeHtml(getLogCategoryLabel(item.category))}</span>
          <span class="font-sans font-medium text-lenval-dark dark:text-stone-100">${escapeHtml(item.action)}</span>
        </div>
        ${item.detail ? `<div class="text-[10px] text-lenval-muted dark:text-stone-400 break-all pl-1 font-sans">${escapeHtml(item.detail)}</div>` : ''}
      </div>`;
    }).join('');
  }

  addAppLog('system', 'アプリ起動', `モード: ${(typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) ? 'Chrome拡張機能' : 'ブラウザ'}`);

  // =================================================================
  // 1. テーマ切り替え機能 (即時SVG切替 & localStorage永続化)
  // =================================================================
  const MOON_ICON_SVG = '<svg id="menuThemeIconSvg" class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  const SUN_ICON_SVG = '<svg id="menuThemeIconSvg" class="w-4 h-4 text-amber-500 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';

  function applyTheme(isDark, shouldSync = false) {
    if (isDark) {
      htmlEl.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      htmlEl.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    try {
      localStorage.setItem('tubeFolio_theme', isDark ? 'dark' : 'light');
    } catch (e) {}

    if (menuThemeIconContainer) {
      menuThemeIconContainer.innerHTML = isDark ? SUN_ICON_SVG : MOON_ICON_SVG;
    }
    if (menuThemeBadge) {
      menuThemeBadge.textContent = isDark ? 'Light' : 'Dark';
    }
    if (shouldSync && typeof scheduleDriveSync === 'function') {
      scheduleDriveSync('generalSettings');
    }
  }

  function toggleTheme(event) {
    if (event) event.stopPropagation();
    const willBeDark = !htmlEl.classList.contains('dark');
    applyTheme(willBeDark, true);
  }

  if (menuThemeToggleBtn) {
    menuThemeToggleBtn.addEventListener('click', toggleTheme);
  }

  try {
    const savedTheme = localStorage.getItem('tubeFolio_theme');
    applyTheme(savedTheme === 'dark');
  } catch (e) {
    applyTheme(false);
  }

  // =================================================================
  // 2. タイトルメニュー開閉機能 (ホバー ＆ クリック両対応・アニメーション)
  // =================================================================
  let menuCloseTimeout = null;
  let isMenuPinned = false;

  function openSettingsMenu() {
    if (menuCloseTimeout) {
      clearTimeout(menuCloseTimeout);
      menuCloseTimeout = null;
    }
    if (typeof toggleFolderNavDropdown === 'function') toggleFolderNavDropdown(false);
    if (typeof togglePlaylistNavDropdown === 'function') togglePlaylistNavDropdown(false);
    if (titleSettingsMenu) {
      titleSettingsMenu.classList.remove('menu-hidden');
      titleSettingsMenu.classList.add('menu-visible');
    }
    if (titleChevronIcon) {
      titleChevronIcon.style.transform = 'rotate(180deg)';
    }
  }

  function closeSettingsMenu(force = false) {
    if (isMenuPinned && !force) return;
    menuCloseTimeout = setTimeout(() => {
      if (titleSettingsMenu) {
        titleSettingsMenu.classList.remove('menu-visible');
        titleSettingsMenu.classList.add('menu-hidden');
      }
      if (titleChevronIcon) {
        titleChevronIcon.style.transform = 'rotate(0deg)';
      }
      isMenuPinned = false;
    }, 150);
  }

  function toggleSettingsMenu(event) {
    if (event) event.stopPropagation();
    if (!titleSettingsMenu) return;
    if (titleSettingsMenu.classList.contains('menu-visible')) {
      if (!isMenuPinned) {
        isMenuPinned = true;
        openSettingsMenu();
      } else {
        closeSettingsMenu(true);
      }
    } else {
      isMenuPinned = true;
      openSettingsMenu();
    }
  }

  if (titleTrigger) {
    titleTrigger.addEventListener('click', toggleSettingsMenu);
  }

  if (titleContainer) {
    titleContainer.addEventListener('pointerenter', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      openSettingsMenu();
    });
    titleContainer.addEventListener('pointerleave', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      closeSettingsMenu(false);
    });
  }

  document.addEventListener('click', (e) => {
    if (titleContainer && !titleContainer.contains(e.target)) {
      closeSettingsMenu(true);
    }
  });

  // =================================================================
  // 3. ツールバースマートスクロール (下スクロールで隠し、上接近で再表示)
  // =================================================================
  let lastScrollY = window.scrollY;
  let isMouseNearTop = false;

  function showToolbar() {
    if (toolbar) toolbar.classList.remove('toolbar-hidden');
  }

  function hideToolbar() {
    if (!toolbar) return;
    if (window.scrollY <= 30 || isMouseNearTop) return;
    if (titleSettingsMenu && titleSettingsMenu.classList.contains('menu-visible')) {
      closeSettingsMenu(true);
    }
    if (notificationPanel) {
      notificationPanel.classList.add('hidden');
    }
    toolbar.classList.add('toolbar-hidden');
  }

  window.addEventListener('scroll', () => {
    const currentScrollY = window.scrollY;

    if (toolbar) {
      if (currentScrollY > 10) {
        toolbar.classList.add('toolbar-scrolled');
      } else {
        toolbar.classList.remove('toolbar-scrolled');
      }
    }

    if (currentScrollY <= 30) {
      showToolbar();
    } else if (currentScrollY > lastScrollY && currentScrollY > 60) {
      hideToolbar();
    } else if (currentScrollY < lastScrollY) {
      showToolbar();
    }

    lastScrollY = currentScrollY;
  }, { passive: true });

  if (window.scrollY > 10 && toolbar) {
    toolbar.classList.add('toolbar-scrolled');
  }

  window.addEventListener('mousemove', (e) => {
    if (e.clientY <= 40) {
      isMouseNearTop = true;
      showToolbar();
    } else {
      isMouseNearTop = false;
    }
  });

  if (topHoverTrigger) {
    topHoverTrigger.addEventListener('mouseenter', () => {
      isMouseNearTop = true;
      showToolbar();
    });
  }

  // =================================================================
  // 4. 通知ベル開閉
  // =================================================================
  if (notificationBtn && notificationPanel) {
    notificationBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notificationPanel.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!notificationPanel.contains(e.target) && !notificationBtn.contains(e.target)) {
        notificationPanel.classList.add('hidden');
      }
    });
  }

  // =================================================================
  // 5. 統一データモデル・状態管理 & デフォルトデータ定義
  // =================================================================
  const DUMMY_VIDEOS = [
    {
      id: 'L_LUpnjgPso',
      title: 'Minimalist Architecture: Sacred Spaces in Silence',
      channel: 'ArchDaily',
      category: 'architecture',
      categoryLabel: '建築・空間',
      duration: '24:18',
      publishedText: '2時間前',
      status: 'watched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
      reason: '★ 建築リサーチからのおすすめ'
    },
    {
      id: 'LXb3EKWsInQ',
      title: 'Untouched Earth — 4K Wilderness & Cinematography',
      channel: 'National Cinema',
      category: 'nature',
      categoryLabel: '自然・風景',
      duration: '18:45',
      publishedText: '6時間前',
      status: 'unwatched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1518457607834-6e8d80c183c5?auto=format&fit=crop&w=800&q=80',
      reason: '★ 高評価動画「4K自然」の関連'
    },
    {
      id: 'EngW7tLk6R8',
      title: 'Rain in Tokyo — Ambient Street Sounds & Visuals',
      channel: 'Tokyo Narrative Lab',
      category: 'ambient',
      categoryLabel: '環境音楽・Lo-Fi',
      duration: '42:10',
      publishedText: '1日前',
      status: 'playing',
      isRecommended: false,
      thumbnail: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
      reason: '★ アンビエント・Lo-Fiの最新'
    },
    {
      id: '5qap5aO4i9A',
      title: 'Nordic Modernist Living — Studio Apartment Philosophy',
      channel: 'Design Anthology',
      category: 'architecture',
      categoryLabel: '建築・空間',
      duration: '15:30',
      publishedText: '3日前',
      status: 'unwatched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
      reason: '★ 高評価動画「北欧デザイン」の関連動画'
    },
    {
      id: 'M7lc1UVf-VE',
      title: 'The Art of Film Editing — Rhythm and Visual Language',
      channel: 'Studio Cine Lab',
      category: 'cinema',
      categoryLabel: '映画・演出',
      duration: '31:05',
      publishedText: '5日前',
      status: 'unwatched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=800&q=80',
      reason: '★ 登録チャンネル: Studio Cine Lab の新着'
    },
    {
      id: 'jfKfPfyJRdk',
      title: 'Midnight Radio Beats — Lo-Fi Chill Sessions',
      channel: 'Lofi Records',
      category: 'ambient',
      categoryLabel: '環境音楽・Lo-Fi',
      duration: '58:00',
      publishedText: '1週間前',
      status: 'unwatched',
      isRecommended: false,
      thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
      reason: '★ 作業用BGMリコメンド'
    },
    {
      id: 'ysz5S6PUM-U',
      title: 'Modern Typography in Motion — Visual Design Showcase',
      channel: 'Typography Now',
      category: 'cinema',
      categoryLabel: '映画・演出',
      duration: '08:45',
      publishedText: '2週間前',
      status: 'unwatched',
      isRecommended: false,
      thumbnail: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
      reason: '★ デザインカテゴリー新着'
    },
    {
      id: 'kJQP7kiw5Fk',
      title: 'Acoustic Reverberation in Concrete Spaces',
      channel: 'Acoustic Arch',
      category: 'architecture',
      categoryLabel: '建築・空間',
      duration: '11:15',
      publishedText: '1か月前',
      status: 'unwatched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80',
      reason: '★ 音響建築のおすすめ'
    }
  ];

  // 本物YouTube動画初期リスト (実測実データ)
  const DEFAULT_REAL_VIDEOS = [
    {
      id: 'jg2BN6jBfp8',
      title: '【抽選でプレゼント】限定文庫カバーサイン会！ ～有隣堂しか知らない世界193～',
      channel: '有隣堂しか知らない世界',
      duration: '11:06:29',
      publishedText: '1日前',
      thumbnail: 'https://i.ytimg.com/vi/jg2BN6jBfp8/hqdefault.jpg',
      category: 'おすすめ',
      isRecommended: true
    },
    {
      id: 'sKcbqaba83o',
      title: '三軒茶屋駅の地下通路で会社員の50代男性が殴られ死亡 防犯カメラに肩がぶつかり口論の末...',
      channel: 'TBS NEWS DIG Powered by JNN',
      duration: '0:36',
      publishedText: '3時間前',
      thumbnail: 'https://i.ytimg.com/vi/sKcbqaba83o/hqdefault.jpg',
      category: 'ニュース',
      isRecommended: true
    },
    {
      id: 'X5YLC4yN9_k',
      title: '女子高生ミスコン2026 授賞式生配信🎥✨',
      channel: '女子高生ミスコン・男子高生ミスターコン・JCミスコン公式チャンネル',
      duration: 'ライブ',
      publishedText: 'ライブ',
      thumbnail: 'https://i.ytimg.com/vi/X5YLC4yN9_k/hqdefault.jpg',
      category: 'ライブ',
      isRecommended: true
    },
    {
      id: 'x9M7ghTPaaU',
      title: '東京建築家による7階建てコンパクト住宅、59平方メートル/635平方フィート',
      channel: 'NEVER TOO SMALL',
      duration: '11:13',
      publishedText: '5日前',
      thumbnail: 'https://i.ytimg.com/vi/x9M7ghTPaaU/hqdefault.jpg',
      category: '観光',
      isRecommended: true
    },
    {
      id: 'Wgw9tBynJck',
      title: '建築家が東京の645平方フィートの自宅に7階建てを建てた方法 | Architectural Digest',
      channel: 'Architectural Digest',
      duration: '11:45',
      publishedText: '2週間前',
      thumbnail: 'https://i.ytimg.com/vi/Wgw9tBynJck/hqdefault.jpg',
      category: '観光',
      isRecommended: true
    },
    {
      id: 'WCqVF4mOinE',
      title: 'Tokyo Beyond the Usual | 3 Days of Architecture, Antique Market, Art & Local Finds',
      channel: 'Riri Travels',
      duration: '28:20',
      publishedText: '3週間前',
      thumbnail: 'https://i.ytimg.com/vi/WCqVF4mOinE/hqdefault.jpg',
      category: '観光',
      isRecommended: true
    },
    {
      id: 'dmS8nR1i6Mw',
      title: 'How Two Japanese Architects Live on the Edge in Small Home, 57sqm',
      channel: 'NEVER TOO SMALL',
      duration: '15:57',
      publishedText: '1か月前',
      thumbnail: 'https://i.ytimg.com/vi/dmS8nR1i6Mw/hqdefault.jpg',
      category: 'おすすめ',
      isRecommended: true
    },
    {
      id: 'CO25BP0yd5A',
      title: '4K Tokyo 🇯🇵 : The City Of Luxury Architecture',
      channel: 'Archwalks',
      duration: '19:17',
      publishedText: '2か月前',
      thumbnail: 'https://i.ytimg.com/vi/CO25BP0yd5A/hqdefault.jpg',
      category: '観光',
      isRecommended: true
    },
    {
      id: 'dQw4w9WgXcQ',
      title: '30秒で巡るミニマルコンクリートの光と影 #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '4時間前',
      viewsText: '4,257回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: '9bZkp7q19f0',
      title: '日本の小さな建築ギャラリー・空間ディテール #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '1日前',
      viewsText: '1.9万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: 'L_LUpnjgPso',
      title: '【NGシーン】なわとびでギネス記録にチャレンジ... #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '2日前',
      viewsText: '1.2万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1518457607834-6e8d80c183c5?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: 'LXb3EKWsInQ',
      title: '【どういうこと!?】大阪の建築イベント密着ショート #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '4日前',
      viewsText: '30万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: 'EngW7tLk6R8',
      title: '北海道の方言いくつ出てきた？【おすすめ屋】 #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '6日前',
      viewsText: '9,368回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: 'kJQP7kiw5Fk',
      title: '【徹底解説】2026年最新の空間デザインと照明設計のコツ',
      channel: 'Design Studio Tokyo',
      duration: '14:22',
      publishedText: '5時間前',
      viewsText: '4.2万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
      category: 'デザイン',
      isRecommended: true,
      isShort: false
    },
    {
      id: 'JGwWNGJdvx8',
      title: '朝のコーヒーと建築巡り Vlog — 京都・岡崎エリア散歩',
      channel: 'Kyoto Walk Log',
      duration: '18:05',
      publishedText: '8時間前',
      viewsText: '1.8万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80',
      category: '観光',
      isRecommended: true,
      isShort: false
    },
    {
      id: 'fJ9rUzIMcZQ',
      title: '作業用 Lo-Fi HipHop & 雨音サウンド 2時間ノンストップ',
      channel: 'Ambient Sound Lab',
      duration: '1:58:10',
      publishedText: '12時間前',
      viewsText: '12万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=800&q=80',
      category: '音楽',
      isRecommended: true,
      isShort: false
    },
    {
      id: '3JZ_D3ELwOQ',
      title: 'プロカメラマンが選ぶ2026年の単焦点レンズベスト3',
      channel: 'Cinema Lens JP',
      duration: '11:48',
      publishedText: '1日前',
      viewsText: '6.5万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
      category: 'カメラ',
      isRecommended: true,
      isShort: false
    },
    {
      id: 'RgKAFK5djSk',
      title: '【料理】フライパン1つで作る極上ボロネーゼの黄金比',
      channel: 'Bistro Home',
      duration: '9:34',
      publishedText: '2日前',
      viewsText: '23万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80',
      category: '料理',
      isRecommended: true,
      isShort: false
    },
    {
      id: 'OPf0YbXqDm0',
      title: 'ミニマルデスクツアー 2026｜配線ゼロの快適ワークスペース',
      channel: 'Desk Craft',
      duration: '15:12',
      publishedText: '3日前',
      viewsText: '9.1万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80',
      category: 'ガジェット',
      isRecommended: true,
      isShort: false
    },
    {
      id: 'YQHsXMglC9A',
      title: '夜の東京ドライブ 4K HDR 60fps — 首都高C1外回り',
      channel: 'Tokyo Night Drive',
      duration: '28:40',
      publishedText: '4日前',
      viewsText: '8.4万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=800&q=80',
      category: '観光',
      isRecommended: true,
      isShort: false
    },
    {
      id: 'CevxZvSJLk8',
      title: '最新インディーゲーム特集：今月遊ぶべき注目タイトル5選',
      channel: 'Game Discovery',
      duration: '16:27',
      publishedText: '5日前',
      viewsText: '15万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=800&q=80',
      category: 'ゲーム',
      isRecommended: true,
      isShort: false
    },
    {
      id: 'hT_nvWreIhg',
      title: '30秒でわかる！美しい余白レイアウトの秘密 #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '1日前',
      viewsText: '5.4万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: '09R8_2nJtjg',
      title: 'コーヒーを一番美味しく淹れる湯温テスト #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '2日前',
      viewsText: '2.8万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: 'pRpeEdMmmQ0',
      title: '夜の渋谷スクランブル交差点タイムラプス #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '3日前',
      viewsText: '11万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: '60ItHLz5WEA',
      title: 'キーボード打鍵音 ASMR（カスタム静音軸） #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '4日前',
      viewsText: '4.1万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    },
    {
      id: 'SlPhMPnQ58k',
      title: '1分で完成する簡単カフェ風サンドイッチ #shorts',
      channel: 'YouTube Shorts',
      duration: 'ショート',
      publishedText: '5日前',
      viewsText: '7.6万回視聴',
      thumbnail: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=450&h=800&q=80',
      category: 'ショート',
      isRecommended: true,
      isShort: true
    }
  ];

  // 画像1枚目準拠のデフォルトYouTubeチップ (YouTube未同期時のフォールバック)
  const DEFAULT_YOUTUBE_CHIPS = [
    { label: 'すべて', isSelected: true, token: null, isAll: true },
    { label: 'ゲーム', isSelected: false, token: null, isAll: false },
    { label: '音楽', isSelected: false, token: null, isAll: false },
    { label: 'ニュース', isSelected: false, token: null, isAll: false },
    { label: 'ライブ', isSelected: false, token: null, isAll: false },
    { label: 'ミックス', isSelected: false, token: null, isAll: false },
    { label: 'ポッドキャスト', isSelected: false, token: null, isAll: false },
    { label: '観光', isSelected: false, token: null, isAll: false },
    { label: '料理', isSelected: false, token: null, isAll: false },
    { label: 'アクション＆アドベンチャー ゲーム', isSelected: false, token: null, isAll: false },
    { label: 'アニメーション', isSelected: false, token: null, isAll: false },
    { label: '最近アップロードされた動画', isSelected: false, token: null, isAll: false }
  ];

  // ダミーモード用チップ
  const DUMMY_CHIPS = [
    { label: 'すべて', filterKey: 'all', isAll: true },
    { label: 'おすすめ', filterKey: 'recommended', isAll: false, isRec: true },
    { label: '建築・空間', filterKey: 'architecture', isAll: false },
    { label: '映画・演出', filterKey: 'cinema', isAll: false },
    { label: '自然・風景', filterKey: 'nature', isAll: false },
    { label: '環境音楽・Lo-Fi', filterKey: 'ambient', isAll: false },
    { label: '未視聴のみ', filterKey: 'unwatched', isAll: false }
  ];

  const isExtensionEnv = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

  let currentDataMode = 'real';
  try {
    currentDataMode = localStorage.getItem('tubeFolio_data_mode') || 'real';
  } catch (e) {}

  let currentPlaybackMode = 'internal';
  let currentMobilePlaybackMode = 'browser_tab';
  function isMobileBrowser() {
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  }
  try {
    const savedPlayback = localStorage.getItem('tubeFolio_playback_mode');
    if (savedPlayback === 'youtube_tab' || savedPlayback === 'internal') {
      currentPlaybackMode = savedPlayback;
    }
    const savedMobilePlayback = localStorage.getItem('tubeFolio_mobile_playback_mode');
    if (savedMobilePlayback === 'mobile_youtube' || savedMobilePlayback === 'browser_tab') {
      currentMobilePlaybackMode = savedMobilePlayback;
    }
  } catch (e) {}

  let currentViewMode = 'cinematic';
  try {
    const savedView = localStorage.getItem('tubeFolio_view_mode');
    if (savedView === 'cinematic' || savedView === 'library') {
      currentViewMode = savedView;
    }
  } catch (e) {}

  let currentRealVideos = [];
  let currentYtChips = [];
  let currentChipVideos = null; // null = 「すべて」表示
  let activeChipLabel = 'すべて';
  let isLoadingChipFeed = false;
  let isInitialSyncing = false;
  const YT_TOOLS_SETTINGS_KEY = 'tubeFolio_yt_tools_settings';
  let ytToolsSettings = { adFastForward: true, sponsorBlock: true, autoSubtitle: true, closeChapterOnSelect: false, pipEnabled: true, pipPosition: 'bottom-right', endScreenEnabled: true, endScreenBeforeSec: 0, ytThumbQuickSave: true, bedtimeEnabled: false, bedtimeStart: '23:30', bedtimeEnd: '06:00', breakEnabled: false, breakMinutes: 60 };
  try {
    const rawYtTools = localStorage.getItem(YT_TOOLS_SETTINGS_KEY);
    if (rawYtTools) {
      const parsedYt = JSON.parse(rawYtTools);
      ytToolsSettings = {
        adFastForward: parsedYt.adFastForward !== false,
        sponsorBlock: parsedYt.sponsorBlock !== false,
        autoSubtitle: parsedYt.autoSubtitle !== false,
        closeChapterOnSelect: !!parsedYt.closeChapterOnSelect,
        pipEnabled: parsedYt.pipEnabled !== false,
        pipPosition: ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'manual'].includes(parsedYt.pipPosition) ? parsedYt.pipPosition : 'bottom-right',
        endScreenEnabled: parsedYt.endScreenEnabled !== false,
        endScreenBeforeSec: Math.max(0, Number(parsedYt.endScreenBeforeSec) || 0),
        ytThumbQuickSave: parsedYt.ytThumbQuickSave !== false,
        bedtimeEnabled: !!parsedYt.bedtimeEnabled,
        bedtimeStart: typeof parsedYt.bedtimeStart === 'string' && /^\d{2}:\d{2}$/.test(parsedYt.bedtimeStart) ? parsedYt.bedtimeStart : '23:30',
        bedtimeEnd: typeof parsedYt.bedtimeEnd === 'string' && /^\d{2}:\d{2}$/.test(parsedYt.bedtimeEnd) ? parsedYt.bedtimeEnd : '06:00',
        breakEnabled: !!parsedYt.breakEnabled,
        breakMinutes: Math.max(5, Number(parsedYt.breakMinutes) || 60)
      };
    }
  } catch (_) {}
  function saveYtToolsSettings() {
    try { localStorage.setItem(YT_TOOLS_SETTINGS_KEY, JSON.stringify(ytToolsSettings)); } catch (_) {}
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ tubeFolio_yt_tools_settings: ytToolsSettings }).catch(() => {});
    }
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
  }
  function renderYtToolsSettingsUI() {
    const adEl = document.getElementById('settingsYtAdFastForwardToggle');
    const sbEl = document.getElementById('settingsYtSponsorBlockToggle');
    const subEl = document.getElementById('settingsYtAutoSubtitleToggle');
    const closeChapEl = document.getElementById('settingsYtCloseChapterOnSelectToggle');
    const pipEl = document.getElementById('settingsYtPipEnabledToggle');
    const pipPosEl = document.getElementById('settingsYtPipPositionSelect');
    const endEl = document.getElementById('settingsYtEndScreenEnabledToggle');
    const endSecEl = document.getElementById('settingsYtEndScreenBeforeSecSelect');
    const thumbQsEl = document.getElementById('settingsYtThumbQuickSaveToggle');
    const bedEnEl = document.getElementById('settingsYtBedtimeEnabledToggle');
    const bedStartEl = document.getElementById('settingsYtBedtimeStartInput');
    const bedEndEl = document.getElementById('settingsYtBedtimeEndInput');
    const brkEnEl = document.getElementById('settingsYtBreakEnabledToggle');
    const brkMinEl = document.getElementById('settingsYtBreakMinutesSelect');
    if (adEl) adEl.checked = ytToolsSettings.adFastForward !== false;
    if (sbEl) sbEl.checked = ytToolsSettings.sponsorBlock !== false;
    if (subEl) subEl.checked = ytToolsSettings.autoSubtitle !== false;
    if (closeChapEl) closeChapEl.checked = !!ytToolsSettings.closeChapterOnSelect;
    if (pipEl) pipEl.checked = ytToolsSettings.pipEnabled !== false;
    if (pipPosEl) pipPosEl.value = ytToolsSettings.pipPosition || 'bottom-right';
    if (endEl) endEl.checked = ytToolsSettings.endScreenEnabled !== false;
    if (endSecEl) endSecEl.value = String(Math.max(0, Number(ytToolsSettings.endScreenBeforeSec) || 0));
    if (thumbQsEl) thumbQsEl.checked = ytToolsSettings.ytThumbQuickSave !== false;
    if (bedEnEl) bedEnEl.checked = !!ytToolsSettings.bedtimeEnabled;
    if (bedStartEl) bedStartEl.value = ytToolsSettings.bedtimeStart || '23:30';
    if (bedEndEl) bedEndEl.value = ytToolsSettings.bedtimeEnd || '06:00';
    if (brkEnEl) brkEnEl.checked = !!ytToolsSettings.breakEnabled;
    if (brkMinEl) brkMinEl.value = String(ytToolsSettings.breakMinutes || 60);
  }
  if (isExtensionEnv && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({ tubeFolio_yt_tools_settings: ytToolsSettings }).catch(() => {});
  }
  [
    ['settingsYtAdFastForwardToggle', 'adFastForward'],
    ['settingsYtSponsorBlockToggle', 'sponsorBlock'],
    ['settingsYtAutoSubtitleToggle', 'autoSubtitle'],
    ['settingsYtCloseChapterOnSelectToggle', 'closeChapterOnSelect'],
    ['settingsYtPipEnabledToggle', 'pipEnabled'],
    ['settingsYtEndScreenEnabledToggle', 'endScreenEnabled'],
    ['settingsYtThumbQuickSaveToggle', 'ytThumbQuickSave'],
    ['settingsYtBedtimeEnabledToggle', 'bedtimeEnabled'],
    ['settingsYtBreakEnabledToggle', 'breakEnabled']
  ].forEach(([elId, key]) => {
    const el = document.getElementById(elId);
    if (el) {
      el.addEventListener('change', (e) => {
        ytToolsSettings[key] = !!e.target.checked;
        saveYtToolsSettings();
      });
    }
  });
  const settingsYtPipPositionSelect = document.getElementById('settingsYtPipPositionSelect');
  if (settingsYtPipPositionSelect) {
    settingsYtPipPositionSelect.addEventListener('change', (e) => {
      ytToolsSettings.pipPosition = e.target.value || 'bottom-right';
      saveYtToolsSettings();
    });
  }
  const settingsYtEndScreenBeforeSecSelect = document.getElementById('settingsYtEndScreenBeforeSecSelect');
  if (settingsYtEndScreenBeforeSecSelect) {
    settingsYtEndScreenBeforeSecSelect.addEventListener('change', (e) => {
      ytToolsSettings.endScreenBeforeSec = Math.max(0, Number(e.target.value) || 0);
      saveYtToolsSettings();
    });
  }
  const settingsYtBedtimeStartInput = document.getElementById('settingsYtBedtimeStartInput');
  if (settingsYtBedtimeStartInput) {
    settingsYtBedtimeStartInput.addEventListener('change', (e) => {
      if (e.target.value) { ytToolsSettings.bedtimeStart = e.target.value; saveYtToolsSettings(); }
    });
  }
  const settingsYtBedtimeEndInput = document.getElementById('settingsYtBedtimeEndInput');
  if (settingsYtBedtimeEndInput) {
    settingsYtBedtimeEndInput.addEventListener('change', (e) => {
      if (e.target.value) { ytToolsSettings.bedtimeEnd = e.target.value; saveYtToolsSettings(); }
    });
  }
  const settingsYtBreakMinutesSelect = document.getElementById('settingsYtBreakMinutesSelect');
  if (settingsYtBreakMinutesSelect) {
    settingsYtBreakMinutesSelect.addEventListener('change', (e) => {
      ytToolsSettings.breakMinutes = Math.max(5, Number(e.target.value) || 60);
      saveYtToolsSettings();
    });
  }
  renderYtToolsSettingsUI();

  let currentSort = (sortSelect && sortSelect.value) || 'recommended';
  let currentSearchQuery = '';
  function parsePreviewUiScale(val, fallback = 70) {
    if (val === null || val === undefined || val === '') return fallback;
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const clamped = Math.min(120, Math.max(0.01, n));
    return clamped < 1 ? Number(clamped.toFixed(2)) : Math.round(clamped);
  }

  let videoProgressMap = {};
  let thumbPreviewEnabled = localStorage.getItem('tubeFolio_thumb_preview_enabled') !== '0';
  let thumbPreviewUiScale = parsePreviewUiScale(localStorage.getItem('tubeFolio_thumb_preview_ui_scale'), 70);

  function getVideoWatchedPercent(v) {
    if (!v) return 0;
    return Math.min(100, Math.max(0, Number(v.watchedPercent) || 0, Number(videoProgressMap[v.id]) || 0));
  }

  function saveThumbPreviewSettings() {
    try {
      localStorage.setItem('tubeFolio_thumb_preview_enabled', thumbPreviewEnabled ? '1' : '0');
      localStorage.setItem('tubeFolio_thumb_preview_ui_scale', String(thumbPreviewUiScale));
    } catch (_) {}
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
  }

  function renderThumbPreviewSettingsUI() {
    const toggleEl = document.getElementById('settingsThumbPreviewToggle');
    const rangeEl = document.getElementById('settingsThumbPreviewUiScale');
    const labelEl = document.getElementById('settingsThumbPreviewUiScaleLabel');
    if (toggleEl) toggleEl.checked = !!thumbPreviewEnabled;
    if (rangeEl) rangeEl.value = String(thumbPreviewUiScale);
    if (labelEl) labelEl.textContent = `${thumbPreviewUiScale}%`;
  }
  renderThumbPreviewSettingsUI();

  const settingsThumbPreviewToggleEl = document.getElementById('settingsThumbPreviewToggle');
  if (settingsThumbPreviewToggleEl) {
    settingsThumbPreviewToggleEl.addEventListener('change', () => {
      thumbPreviewEnabled = !!settingsThumbPreviewToggleEl.checked;
      saveThumbPreviewSettings();
      if (!thumbPreviewEnabled) stopThumbPreview();
    });
  }
  const settingsThumbPreviewUiScaleEl = document.getElementById('settingsThumbPreviewUiScale');
  if (settingsThumbPreviewUiScaleEl) {
    settingsThumbPreviewUiScaleEl.addEventListener('input', () => {
      thumbPreviewUiScale = parsePreviewUiScale(settingsThumbPreviewUiScaleEl.value, 70);
      saveThumbPreviewSettings();
      renderThumbPreviewSettingsUI();
      if (activePreviewWrap) {
        const layer = activePreviewWrap.querySelector('.tf-thumb-preview-layer');
        if (layer) applyPreviewIframeScale(layer);
      }
    });
  }
  document.querySelectorAll('[data-preview-scale-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      thumbPreviewUiScale = parsePreviewUiScale(btn.getAttribute('data-preview-scale-preset'), 70);
      saveThumbPreviewSettings();
      renderThumbPreviewSettingsUI();
      if (activePreviewWrap) {
        const layer = activePreviewWrap.querySelector('.tf-thumb-preview-layer');
        if (layer) applyPreviewIframeScale(layer);
      }
    });
  });

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    try {
      chrome.storage.local.get(['tubeFolio_video_progress_map'], (res) => {
        if (res && res.tubeFolio_video_progress_map && typeof res.tubeFolio_video_progress_map === 'object') {
          videoProgressMap = res.tubeFolio_video_progress_map;
        }
      });
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.tubeFolio_video_progress_map && changes.tubeFolio_video_progress_map.newValue) {
          videoProgressMap = changes.tubeFolio_video_progress_map.newValue;
        }
      });
    } catch (_) {}
  }

  let activePreviewWrap = null;
  let activePreviewTimer = null;

  function stopThumbPreview() {
    if (activePreviewTimer) {
      clearTimeout(activePreviewTimer);
      activePreviewTimer = null;
    }
    if (activePreviewWrap) {
      const layer = activePreviewWrap.querySelector('.tf-thumb-preview-layer');
      if (layer) layer.remove();
      activePreviewWrap = null;
    }
  }

  function buildThumbPreviewEmbedUrl(videoId) {
    return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&mute=1&rel=0&playsinline=1&origin=${encodeURIComponent('https://tubefolio.app')}`;
  }

  function applyPreviewIframeScale(layer) {
    if (!layer) return;
    const iframe = layer.querySelector('iframe');
    if (iframe) {
      // iframe.src を再設定すると再生がリセットされるため、CSS transform のみ更新する
      const s = Math.max(0.2, thumbPreviewUiScale / 100);
      iframe.style.width = `${(100 / s).toFixed(3)}%`;
      iframe.style.height = `${(100 / s).toFixed(3)}%`;
      iframe.style.transform = `scale(${s})`;
      iframe.style.transformOrigin = 'top left';
    }
    const lbl = layer.querySelector('[data-preview-scale-label]');
    if (lbl) lbl.textContent = `${thumbPreviewUiScale}%`;
  }

  function startThumbPreview(thumbWrap, videoId) {
    if (!thumbPreviewEnabled || !thumbWrap || !videoId) return;
    if (activePreviewWrap === thumbWrap && thumbWrap.querySelector('.tf-thumb-preview-layer')) return;
    stopThumbPreview();
    activePreviewWrap = thumbWrap;

    const layer = document.createElement('div');
    layer.className = 'tf-thumb-preview-layer';
    layer.dataset.videoId = videoId;
    layer.style.cssText = 'position:absolute;inset:0;z-index:15;overflow:hidden;background:#000;border-radius:inherit;cursor:pointer;';

    const iframe = document.createElement('iframe');
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.allowFullscreen = false;
    iframe.style.cssText = 'border:0;display:block;pointer-events:none;';
    iframe.src = buildThumbPreviewEmbedUrl(videoId);
    layer.appendChild(iframe);

    const ctrl = document.createElement('div');
    ctrl.style.cssText = 'position:absolute;top:6px;right:6px;z-index:30;pointer-events:auto;display:inline-flex;align-items:center;gap:2px;padding:2px 4px;border-radius:9999px;background:rgba(0,0,0,0.72);backdrop-filter:blur(4px);color:#fff;font-size:10px;font-family:monospace;';
    ctrl.innerHTML = `
      <button type="button" data-preview-zoom="-5" title="UIを縮小" style="width:18px;height:18px;border:none;background:transparent;color:#fff;cursor:pointer;font-weight:700;line-height:1;">−</button>
      <span data-preview-scale-label style="min-width:30px;text-align:center;">${thumbPreviewUiScale}%</span>
      <button type="button" data-preview-zoom="5" title="UIを拡大" style="width:18px;height:18px;border:none;background:transparent;color:#fff;cursor:pointer;font-weight:700;line-height:1;">＋</button>
    `;
    ctrl.addEventListener('mousedown', (ev) => { ev.stopPropagation(); });
    ctrl.addEventListener('auxclick', (ev) => { ev.stopPropagation(); });
    ctrl.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const btn = ev.target.closest('[data-preview-zoom]');
      if (!btn) return;
      const delta = Number(btn.getAttribute('data-preview-zoom')) || 0;
      const nextRaw = thumbPreviewUiScale <= 0.01 && delta > 0 ? delta : thumbPreviewUiScale + delta;
      thumbPreviewUiScale = parsePreviewUiScale(nextRaw, 70);
      saveThumbPreviewSettings();
      renderThumbPreviewSettingsUI();
      applyPreviewIframeScale(layer);
    });
    layer.appendChild(ctrl);

    applyPreviewIframeScale(layer);
    thumbWrap.appendChild(layer);
  }

  function bindThumbPreviewEvents(thumbWrap, videoId) {
    if (!thumbWrap || !videoId) return;
    thumbWrap.addEventListener('mouseenter', () => {
      if (!thumbPreviewEnabled) return;
      if (activePreviewTimer) clearTimeout(activePreviewTimer);
      activePreviewTimer = setTimeout(() => startThumbPreview(thumbWrap, videoId), 500);
    });
    thumbWrap.addEventListener('mouseleave', () => {
      if (activePreviewTimer) {
        clearTimeout(activePreviewTimer);
        activePreviewTimer = null;
      }
      if (activePreviewWrap === thumbWrap) stopThumbPreview();
    });
  }

  const WATCHED_IDS_KEY = 'tubeFolio_watched_90_ids';
  let watchedVideoIds = new Set();
  try {
    const savedWatched = JSON.parse(localStorage.getItem(WATCHED_IDS_KEY) || '[]');
    if (Array.isArray(savedWatched)) watchedVideoIds = new Set(savedWatched.filter(Boolean));
  } catch (_) {}
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    try {
      chrome.storage.local.get(['tubeFolio_watched_90_ids'], (res) => {
        if (res && Array.isArray(res.tubeFolio_watched_90_ids)) {
          res.tubeFolio_watched_90_ids.forEach(id => { if (id) watchedVideoIds.add(id); });
          if (hideWatchedVideos && typeof renderVideos === 'function') renderVideos();
        }
      });
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.tubeFolio_watched_90_ids && Array.isArray(changes.tubeFolio_watched_90_ids.newValue)) {
          changes.tubeFolio_watched_90_ids.newValue.forEach(id => { if (id) watchedVideoIds.add(id); });
          if (hideWatchedVideos && typeof renderVideos === 'function') renderVideos();
        }
      });
    } catch (_) {}
  }
  function markVideoWatched(videoId) {
    if (!videoId) return;
    watchedVideoIds.add(videoId);
    try {
      localStorage.setItem(WATCHED_IDS_KEY, JSON.stringify(Array.from(watchedVideoIds).slice(-2000)));
    } catch (_) {}
  }
  let hideWatchedVideos = localStorage.getItem('tubeFolio_hide_watched') === '1';
  let hideMembersOnlyVideos = localStorage.getItem('tubeFolio_hide_members') === '1';
  function isVideoWatched(v) {
    return !!v && (v.status === 'watched' || !!v.isWatched || watchedVideoIds.has(v.id));
  }
  function isVideoMembersOnly(v) {
    return !!v && (!!v.isMembersOnly || /メンバー限定|メンバーのみ|Members only/i.test(`${v.title || ''} ${v.publishedText || ''} ${v.viewsText || ''} ${v.duration || ''}`));
  }
  let customVideos = [];
  let isBookmarkNavActive = false;
  let isFolderPageActive = false;
  let currentModalVideo = null;
  const chipFeedCache = new Map();

  // 無限スクロール & 続き読み込み状態 (YouTube本家風: 動画→ショート→動画...)
  const VALID_VIDEO_COLS = new Set(['auto', '2', '3', '4', '5', '6']);
  const VALID_SHORTS_COLS = new Set(['auto', '3', '4', '5', '6', '7', '8']);

  let currentVideoCols = 'auto';
  let currentShortsCols = 'auto';
  try {
    const savedV = localStorage.getItem('tubeFolio_video_cols');
    if (savedV && VALID_VIDEO_COLS.has(savedV)) currentVideoCols = savedV;
    const savedS = localStorage.getItem('tubeFolio_shorts_cols');
    if (savedS && VALID_SHORTS_COLS.has(savedS)) currentShortsCols = savedS;
  } catch (e) {}

  function getNormalChunkSize() {
    if (currentVideoCols !== 'auto') {
      return Math.max(2, parseInt(currentVideoCols, 10) * 2);
    }
    return 8;
  }

  function getShortsShelfSize() {
    if (currentShortsCols !== 'auto') {
      return Math.max(3, parseInt(currentShortsCols, 10));
    }
    if (typeof window !== 'undefined') {
      if (window.innerWidth >= 1280) return 7;
      if (window.innerWidth >= 1024) return 5;
      if (window.innerWidth >= 640) return 4;
      return 2;
    }
    return 7;
  }

  let visibleNormalLimit = getNormalChunkSize() + Math.ceil(getNormalChunkSize() / 2);
  let visibleShortsLimit = getShortsShelfSize();
  let homeContinuationToken = null;
  const chipContinuationMap = new Map();
  let isLoadingMoreFeed = false;

  function resetFeedPagination() {
    const chunk = getNormalChunkSize();
    visibleNormalLimit = chunk + Math.ceil(chunk / 2);
    visibleShortsLimit = getShortsShelfSize();
  }

  function getActiveContinuationToken() {
    if (currentDataMode !== 'real' || isBookmarkNavActive || currentSearchQuery) return null;
    if (activeChipLabel === 'すべて' || activeChipLabel.toLowerCase() === 'all') {
      return homeContinuationToken;
    }
    return chipContinuationMap.get(activeChipLabel) || null;
  }

  function setActiveContinuationToken(token) {
    if (activeChipLabel === 'すべて' || activeChipLabel.toLowerCase() === 'all') {
      homeContinuationToken = token || null;
    } else {
      chipContinuationMap.set(activeChipLabel, token || null);
    }
  }

  let bookmarkedIds = new Set();
  let bookmarkedVideos = {};
  try {
    const savedBm = JSON.parse(localStorage.getItem('tubeFolio_bookmarks') || '[]');
    if (Array.isArray(savedBm)) {
      bookmarkedIds = new Set(savedBm);
    }
    const savedBmVideos = JSON.parse(localStorage.getItem('tubeFolio_bookmark_videos') || '{}');
    if (savedBmVideos && typeof savedBmVideos === 'object' && !Array.isArray(savedBmVideos)) {
      bookmarkedVideos = savedBmVideos;
    }
  } catch (e) {}

  function saveBookmarks() {
    try {
      localStorage.setItem('tubeFolio_bookmarks', JSON.stringify(Array.from(bookmarkedIds)));
      localStorage.setItem('tubeFolio_bookmark_videos', JSON.stringify(bookmarkedVideos));
    } catch (e) {}
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('bookmarks');
  }

  function findVideoMetaById(videoId) {
    if (!videoId) return null;
    const pools = [customVideos, currentRealVideos, folderVideos, DUMMY_VIDEOS];
    for (const pool of pools) {
      if (Array.isArray(pool)) {
        const found = pool.find(v => v && v.id === videoId);
        if (found) return found;
      }
    }
    if (currentModalVideo && currentModalVideo.id === videoId) return currentModalVideo;
    return null;
  }

  function toggleBookmark(videoId) {
    if (!videoId) return;
    if (bookmarkedIds.has(videoId)) {
      bookmarkedIds.delete(videoId);
      delete bookmarkedVideos[videoId];
      showToast('ブックマークを解除しました');
    } else {
      bookmarkedIds.add(videoId);
      const meta = findVideoMetaById(videoId);
      if (meta) {
        bookmarkedVideos[videoId] = {
          id: meta.id,
          title: meta.title || '',
          channel: meta.channel || '',
          channelId: meta.channelId || '',
          channelAvatar: meta.channelAvatar || '',
          duration: meta.duration || '',
          publishedText: meta.publishedText || '',
          addedAt: meta.addedAt || new Date().toISOString(),
          thumbnail: meta.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          category: meta.category || 'architecture',
          categoryLabel: meta.categoryLabel || ''
        };
      }
      showToast('ブックマークに保存しました');
    }
    saveBookmarks();
    renderAllViews();
  }

  // =================================================================
  // 6. チップバー描画・横スクロール制御・YouTubeトピック切り替え
  // =================================================================
  function updateChipScrollButtons() {
    if (!categoryFilterBar) return;
    const { scrollLeft, scrollWidth, clientWidth } = categoryFilterBar;
    const hasOverflowLeft = scrollLeft > 6;
    const hasOverflowRight = scrollLeft + clientWidth < scrollWidth - 6;

    if (chipScrollLeftWrap) {
      if (hasOverflowLeft) chipScrollLeftWrap.classList.remove('hidden');
      else chipScrollLeftWrap.classList.add('hidden');
    }
    if (chipScrollRightWrap) {
      if (hasOverflowRight) chipScrollRightWrap.classList.remove('hidden');
      else chipScrollRightWrap.classList.add('hidden');
    }
  }

  if (chipScrollLeftBtn && categoryFilterBar) {
    chipScrollLeftBtn.addEventListener('click', () => {
      categoryFilterBar.scrollBy({ left: -280, behavior: 'smooth' });
    });
  }
  if (chipScrollRightBtn && categoryFilterBar) {
    chipScrollRightBtn.addEventListener('click', () => {
      categoryFilterBar.scrollBy({ left: 280, behavior: 'smooth' });
    });
  }
  if (categoryFilterBar) {
    categoryFilterBar.addEventListener('scroll', updateChipScrollButtons, { passive: true });
    categoryFilterBar.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        categoryFilterBar.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    }, { passive: false });
  }
  window.addEventListener('resize', updateChipScrollButtons);

  function renderChipBar() {
    if (!categoryFilterBar) return;

    const chipsToRender =
      currentDataMode === 'dummy'
        ? DUMMY_CHIPS
        : (currentYtChips && currentYtChips.length > 0 ? currentYtChips : DEFAULT_YOUTUBE_CHIPS);

    // 現在の選択チップがリストに無ければ先頭（「すべて」）に戻す
    const exists = chipsToRender.some(c => c.label === activeChipLabel);
    if (!exists && chipsToRender.length > 0) {
      activeChipLabel = chipsToRender[0].label;
      currentChipVideos = null;
    }

    categoryFilterBar.innerHTML = '';

    chipsToRender.forEach((chip) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = !isBookmarkNavActive && chip.label === activeChipLabel;

      let stateClass = '';
      if (isActive) {
        stateClass = chip.isRec ? 'chip-rec-active' : 'chip-active';
      }
      btn.className = `yt-chip-btn ${stateClass} px-3.5 py-1.5 rounded-lg text-xs font-medium flex-shrink-0 transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap`;
      btn.setAttribute('data-chip-label', chip.label);

      if (chip.isRec) {
        btn.innerHTML = `
          <svg class="w-3.5 h-3.5 ${isActive ? 'text-current' : 'text-amber-500'} flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>
          <span>${escapeHtml(chip.label)}</span>
        `;
      } else {
        btn.textContent = chip.label;
      }

      if (isLoadingChipFeed && isActive) {
        const spinner = document.createElement('span');
        spinner.className = 'inline-block w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin ml-1';
        btn.appendChild(spinner);
      }

      btn.addEventListener('click', () => selectChip(chip));
      categoryFilterBar.appendChild(btn);
    });

    requestAnimationFrame(updateChipScrollButtons);
  }

  function selectChip(chip) {
    if (!chip) return;
    isBookmarkNavActive = false;
    activeChipLabel = chip.label;
    resetFeedPagination();

    if (currentDataMode === 'dummy') {
      currentChipVideos = null;
      renderChipBar();
      renderAllViews();
      return;
    }

    // 「すべて」チップの場合
    if (chip.isAll) {
      currentChipVideos = null;
      isLoadingChipFeed = false;
      renderChipBar();
      renderAllViews();
      return;
    }

    // キャッシュがあれば即表示
    if (chipFeedCache.has(chip.label)) {
      currentChipVideos = chipFeedCache.get(chip.label);
      isLoadingChipFeed = false;
      renderChipBar();
      renderAllViews();
      return;
    }

    // 本物YouTube (Chrome拡張機能環境でtoken/browseIdがある場合)
    const hasExtensionApi = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage;
    if (hasExtensionApi && (chip.token || chip.browseId)) {
      isLoadingChipFeed = true;
      renderChipBar();
      renderAllViews();

      chrome.runtime.sendMessage({
        action: 'FETCH_YOUTUBE_CHIP_FEED',
        token: chip.token,
        label: chip.label,
        isAll: !!chip.isAll,
        browseId: chip.browseId,
        params: chip.params
      }, (response) => {
        isLoadingChipFeed = false;
        if (response && response.success && Array.isArray(response.videos) && response.videos.length > 0) {
          chipFeedCache.set(chip.label, response.videos);
          if (response.continuation) {
            chipContinuationMap.set(chip.label, response.continuation);
          }
          if (activeChipLabel === chip.label) {
            currentChipVideos = response.videos;
          }
        } else {
          // 取得できなかった場合でもローカルフィルタフォールバックに移行できるよう null
          if (activeChipLabel === chip.label) {
            currentChipVideos = null;
          }
          showToast(`「${chip.label}」のYouTubeフィードを取得できないためローカル表示します`);
        }
        renderChipBar();
        renderAllViews();
      });
      return;
    }

    // ローカルプレビューやトークン無しチップの場合はローカルフィルタ表示
    currentChipVideos = null;
    renderChipBar();
    renderAllViews();
  }

  // =================================================================
  // 7. 動画リストのフィルタ＆4種ソート (新しい・古い・長い・短い)
  // =================================================================
  function matchChipLocally(video, chipLabel) {
    if (!chipLabel || chipLabel === 'すべて' || chipLabel.toLowerCase() === 'all') return true;
    const lbl = chipLabel.toLowerCase();
    const cat = (video.category || '').toLowerCase();
    const catLbl = (video.categoryLabel || '').toLowerCase();
    const title = (video.title || '').toLowerCase();
    const channel = (video.channel || '').toLowerCase();
    const dur = (video.duration || '').toLowerCase();

    if (chipLabel === 'おすすめ') return !!video.isRecommended;
    if (chipLabel === '未視聴のみ') return (video.status || 'unwatched') === 'unwatched';
    if (chipLabel === 'ショート' || lbl === 'shorts') return !!video.isShort;
    if (chipLabel === 'ライブ') return /^(?:ライブ|live|配信中)$/i.test(dur) || title.includes('生配信') || title.includes('live');
    if (chipLabel === '最近アップロードされた動画') {
      const age = parsePublishedAgeSec(video.publishedText, video.addedAt, 999);
      return age <= 7 * 86400;
    }

    if (cat === lbl || catLbl === lbl) return true;

    const dummyMap = {
      '建築・空間': 'architecture',
      '映画・演出': 'cinema',
      '自然・風景': 'nature',
      '環境音楽・lo-fi': 'ambient'
    };
    if (dummyMap[lbl] && cat === dummyMap[lbl]) return true;

    return title.includes(lbl) || channel.includes(lbl) || cat.includes(lbl);
  }

  function getActiveVideoList() {
    let baseList = [];

    if (currentDataMode === 'dummy') {
      const combined = [...customVideos, ...DUMMY_VIDEOS];
      baseList = combined.filter(v => matchChipLocally(v, activeChipLabel));
    } else {
      // 拡張機能環境では実データ未取得時にダミー(DEFAULT_REAL_VIDEOS)を挟まない
      const realSource = (currentRealVideos && currentRealVideos.length > 0)
        ? currentRealVideos
        : (isExtensionEnv ? [] : DEFAULT_REAL_VIDEOS);
      const seen = new Set();
      const mergedAll = [];
      [...customVideos, ...realSource].forEach(v => {
        if (v && v.id && !seen.has(v.id)) {
          seen.add(v.id);
          mergedAll.push(v);
        }
      });

      if (activeChipLabel === 'すべて' || activeChipLabel.toLowerCase() === 'all') {
        baseList = mergedAll;
      } else if (Array.isArray(currentChipVideos)) {
        baseList = [...currentChipVideos];
      } else {
        baseList = mergedAll.filter(v => matchChipLocally(v, activeChipLabel));
      }
    }

    // 左ナビ「ブックマーク」フィルタ
    if (isBookmarkNavActive) {
      const presentIds = new Set(baseList.map(v => v && v.id).filter(Boolean));
      const extras = [];
      bookmarkedIds.forEach(id => {
        if (!presentIds.has(id) && bookmarkedVideos[id]) {
          extras.push(bookmarkedVideos[id]);
        }
      });
      if (extras.length > 0) {
        baseList = [...baseList, ...extras];
      }
      baseList = baseList.filter(v => bookmarkedIds.has(v.id));
    }

    // キーワード検索フィルタ
    if (currentSearchQuery) {
      const q = currentSearchQuery.toLowerCase();
      baseList = baseList.filter(v => {
        const hay = `${v.title || ''} ${v.channel || ''} ${v.category || ''} ${v.categoryLabel || ''} ${v.publishedText || ''}`.toLowerCase();
        return hay.includes(q);
      });
    }

    if (hideWatchedVideos) {
      baseList = baseList.filter(v => !isVideoWatched(v));
    }
    if (hideMembersOnlyVideos) {
      baseList = baseList.filter(v => !isVideoMembersOnly(v));
    }

    // ソート (おすすめ[読み込み順] / 新しい / 古い / 長い / 短い)
    if (currentSort === 'recommended') {
      return baseList;
    }
    const indexed = baseList.map((video, idx) => ({
      video,
      idx,
      ageSec: parsePublishedAgeSec(video.publishedText, video.addedAt, idx),
      durSec: parseDurationToSec(video.duration)
    }));

    indexed.sort((a, b) => {
      if (currentSort === 'newest') {
        if (a.ageSec !== b.ageSec) return a.ageSec - b.ageSec;
        return a.idx - b.idx;
      }
      if (currentSort === 'oldest') {
        if (a.ageSec !== b.ageSec) return b.ageSec - a.ageSec;
        return b.idx - a.idx;
      }
      if (currentSort === 'longest') {
        const aKnown = a.durSec >= 0;
        const bKnown = b.durSec >= 0;
        if (aKnown && !bKnown) return -1;
        if (!aKnown && bKnown) return 1;
        if (aKnown && bKnown && a.durSec !== b.durSec) return b.durSec - a.durSec;
        return a.idx - b.idx;
      }
      if (currentSort === 'shortest') {
        const aKnown = a.durSec >= 0;
        const bKnown = b.durSec >= 0;
        if (aKnown && !bKnown) return -1;
        if (!aKnown && bKnown) return 1;
        if (aKnown && bKnown && a.durSec !== b.durSec) return a.durSec - b.durSec;
        return a.idx - b.idx;
      }
      return a.idx - b.idx;
    });

    return indexed.map(item => item.video);
  }

  // =================================================================
  // 8. 3ビュー完全レンダリング (グリッド / リスト)
  // =================================================================
  function getStatusMeta(v) {
    if (v.status === 'watched') {
      return {
        label: '視聴済',
        cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50'
      };
    }
    if (v.status === 'playing') {
      return {
        label: '再生中',
        cls: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800/50'
      };
    }
    if (v.publishedText) {
      return {
        label: v.publishedText,
        cls: 'bg-lenval-surface dark:bg-stone-800 text-stone-500 dark:text-stone-400'
      };
    }
    return {
      label: '未視聴',
      cls: 'bg-lenval-surface dark:bg-stone-800 text-stone-500 dark:text-stone-400'
    };
  }

  function isShortVideo(v) {
    return !!(v && (v.isShort || /^(?:ショート|SHORTS?)$/i.test((v.duration || '').trim())));
  }

  function getCategoryDisplay(v) {
    if (currentDataMode === 'dummy') {
      return v.categoryLabel || v.category || 'Architecture';
    }
    if (isShortVideo(v)) {
      return 'Shorts';
    }
    if (activeChipLabel && activeChipLabel !== 'すべて') {
      return activeChipLabel;
    }
    return (v.category && v.category !== 'recommended') ? v.category : 'YouTube Feed';
  }

  const CHANNEL_AVATAR_PALETTE = [
    '#3F6212', '#1D4ED8', '#7C2D12', '#6D28D9', '#0F766E', '#B45309', '#9D174D', '#374151'
  ];

  function getChannelAvatarBg(channelName) {
    const str = String(channelName || 'Y');
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return CHANNEL_AVATAR_PALETTE[Math.abs(hash) % CHANNEL_AVATAR_PALETTE.length];
  }

  // 動画に紐づくフォルダ一覧を取得（channelId / チャンネル名で照合）
  function getFoldersForVideo(v) {
    if (!v || !Array.isArray(folders) || folders.length === 0) return [];
    const matched = [];
    const seen = new Set();
    const chId = v.channelId || '';
    const chName = String(v.channel || '').trim();
    const chNameLower = chName.toLowerCase();
    let resolvedChId = chId;
    if (!resolvedChId && chNameLower) {
      const normName = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const targetNorm = normName(chName);
      if (Array.isArray(subscribedChannels) && subscribedChannels.length > 0) {
        const found = subscribedChannels.find(c => normName(c.title) === targetNorm);
        if (found && found.id) resolvedChId = found.id;
      }
      if (!resolvedChId && typeof resolvedChannelInfoMap !== 'undefined') {
        resolvedChannelInfoMap.forEach((info, cid) => {
          if (!resolvedChId && info && normName(info.title) === targetNorm) resolvedChId = cid;
        });
      }
    }
    for (const f of folders) {
      if (!f || !Array.isArray(f.channelIds)) continue;
      const hit = (resolvedChId && f.channelIds.includes(resolvedChId))
        || (chName && f.channelIds.includes('name:' + chName));
      if (hit && !seen.has(f.id)) {
        seen.add(f.id);
        matched.push(f);
      }
    }
    return matched;
  }

  // チャンネルが登録済みか判定（未取得時は null を返す）
  function isChannelSubscribed(v) {
    if (v && v.fromSubscriptions) return true;
    if (!v) return null;
    if (getFoldersForVideo(v).length > 0) return true;
    if (!Array.isArray(subscribedChannels) || subscribedChannels.length === 0) return null;
    const hasRealSubIds = subscribedChannels.some(c => c && c.id && String(c.id).startsWith('UC'));
    if (!hasRealSubIds) return null;
    let chId = (v.channelId || '').trim();
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const chNameLower = norm(v.channel);
    if (!chId && chNameLower && typeof resolvedChannelInfoMap !== 'undefined') {
      resolvedChannelInfoMap.forEach((info, cid) => {
        if (!chId && info && norm(info.title) === chNameLower) chId = cid;
      });
    }
    if (!chId && !chNameLower) return null;
    return subscribedChannels.some(c =>
      (chId && c.id === chId) || (chNameLower && norm(c.title) === chNameLower)
    );
  }

  // サムネイル左上に所属フォルダ名バッジを描画
  function renderThumbFolderBadgesHtml(v) {
    const matched = getFoldersForVideo(v);
    if (matched.length === 0) return '';
    const visible = matched.slice(0, 2);
    const rest = matched.length - visible.length;
    const pills = visible.map(f => `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-xs border border-white/15 text-[10px] font-medium text-white leading-none max-w-[110px] shadow-xs"><span class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background-color:${escapeHtml(f.color || '#3B82F6')}"></span><span class="truncate">${escapeHtml(f.name)}</span></span>`).join('');
    const more = rest > 0 ? `<span class="px-1.5 py-0.5 rounded-md bg-black/75 border border-white/15 text-[10px] font-medium text-white leading-none">+${rest}</span>` : '';
    return `<div class="absolute top-2 left-2 z-10 flex flex-wrap items-center gap-1 pointer-events-none max-w-[calc(100%-16px)]">${pills}${more}</div>`;
  }

  // チャンネル名・投稿時間の後ろにフォルダ名バッジを描画
  function renderVideoFolderBadgesHtml(v) {
    const matched = getFoldersForVideo(v);
    if (matched.length === 0) return '';
    const visible = matched.slice(0, 2);
    const rest = matched.length - visible.length;
    const pills = visible.map(f => `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-stone-300/70 dark:border-stone-700/80 text-[10px] text-lenval-muted dark:text-stone-400 leading-none max-w-[100px]"><span class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background-color:${escapeHtml(f.color || '#78716C')}"></span><span class="truncate">${escapeHtml(f.name)}</span></span>`).join('');
    const more = rest > 0 ? `<span class="px-1 py-0.5 rounded border border-stone-300/70 dark:border-stone-700/80 text-[10px] text-lenval-muted dark:text-stone-400 leading-none">+${rest}</span>` : '';
    return `<span class="inline-flex flex-wrap items-center gap-1 ml-1.5 align-middle">${pills}${more}</span>`;
  }

  function openUrlInTab(url, active = true) {
    if (!url) return;
    if (isExtensionEnv && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url, active }, () => { void chrome.runtime.lastError; });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  function openYouTubeChannel(video, active = true) {
    if (!video) return;
    if (video.channelUrl) {
      openUrlInTab(video.channelUrl, active);
      return;
    }
    let chId = (video.channelId || '').trim();
    const chName = (video.channel || '').trim();
    if (!chId.startsWith('UC') && chName && Array.isArray(subscribedChannels)) {
      const found = subscribedChannels.find(c => c && c.title === chName && c.id && String(c.id).startsWith('UC'));
      if (found) chId = String(found.id);
    }
    if (chId.startsWith('UC')) {
      openUrlInTab(`https://www.youtube.com/channel/${encodeURIComponent(chId)}`, active);
      return;
    }
    const fallbackUrl = (chName && chName !== 'YouTube')
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(chName)}&sp=EgIQAg%253D%253D`
      : '';
    if (video.id && isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'RESOLVE_VIDEO_CHANNEL_URL', videoId: video.id }, (res) => {
        const resolvedUrl = (res && res.success && res.url) ? res.url : fallbackUrl;
        if (res && res.success && res.url) video.channelUrl = res.url;
        openUrlInTab(resolvedUrl, active);
      });
      return;
    }
    openUrlInTab(fallbackUrl, active);
  }

  function openVideoInNewTab(video, active = false) {
    if (!video || !video.id) return;
    stopThumbPreview();
    const isShort = !!video.isShort || /^(?:ショート|SHORTS?)$/i.test((video.duration || '').trim());
    const url = isShort
      ? `https://www.youtube.com/shorts/${encodeURIComponent(video.id)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
    openUrlInTab(url, active);
  }

  function bindMiddleClickOpen(el, v, isShort = false) {
    if (!el || !v) return;
    el.addEventListener('mousedown', (e) => {
      if (e.button === 1 && !e.target.closest('[data-action]:not([data-action="open-channel"])') && !e.target.closest('[data-preview-zoom]')) {
        e.preventDefault();
      }
    });
    el.addEventListener('auxclick', (e) => {
      if (e.button !== 1) return;
      if (e.target.closest('[data-action="open-channel"]')) {
        e.preventDefault();
        e.stopPropagation();
        openYouTubeChannel(v, false);
        return;
      }
      if (e.target.closest('[data-action]') || e.target.closest('[data-preview-zoom]')) return;
      e.preventDefault();
      e.stopPropagation();
      openVideoInNewTab(isShort ? { ...v, isShort: true } : v, false);
    });
  }

  function createYouTubeVideoCard(v, index) {
    const card = document.createElement('div');
    card.className = 'yt-video-card group cursor-pointer flex flex-col';
    card.setAttribute('data-video-id', v.id);
    card.setAttribute('data-title', v.title || '');
    card.setAttribute('data-channel', v.channel || '');
    card.setAttribute('data-order', String(index + 1));

    const isBookmarked = bookmarkedIds.has(v.id);
    const isLive = /^(?:ライブ|LIVE|配信中)$/i.test((v.duration || '').trim());
    const channelName = v.channel || 'YouTube';
    const initialChar = channelName.trim().charAt(0).toUpperCase() || 'Y';
    const avatarBg = getChannelAvatarBg(channelName);

    const avatarHtml = v.channelAvatar
      ? `<img src="${escapeHtml(v.channelAvatar)}" alt="${escapeHtml(channelName)}" class="w-9 h-9 rounded-full object-cover flex-shrink-0 bg-stone-800">`
      : `<div class="w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-white text-xs font-semibold select-none" style="background-color:${avatarBg}">${escapeHtml(initialChar)}</div>`;

    const durBadge = v.duration
      ? `<span class="${isLive ? 'yt-live-badge bg-red-600' : 'yt-duration-badge bg-black/80'} absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[11px] font-medium font-mono text-white leading-tight tracking-tight">${escapeHtml(v.duration)}</span>`
      : '';

    const metaLine = [v.viewsText, v.publishedText].filter(Boolean).join(' ・ ');
    const subStatus = isChannelSubscribed(v);
    const subLineClass = subStatus === true ? 'yt-thumb-sub' : (subStatus === false ? 'yt-thumb-unsub' : '');
    const isQuickSaved = quickSavedVideoIds.has(v.id);
    const quickSaveTitle = `${quickSavePlaylistTitle || '後で見る'}に保存`;
    const watchedPct = getVideoWatchedPercent(v);
    const seekBarHtml = watchedPct > 0
      ? `<div class="absolute bottom-0 left-0 right-0 h-[3.5px] bg-white/30 z-20 pointer-events-none"><div class="h-full bg-red-600" style="width:${watchedPct}%"></div></div>`
      : '';

    card.innerHTML = `
      <div class="yt-thumb-wrap ${subLineClass} relative aspect-video w-full">
        <img src="${escapeHtml(v.thumbnail || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}"
             loading="lazy"
             data-fallback="${FALLBACK_THUMB}"
             alt="${escapeHtml(v.title)}"
             class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300">
        <button type="button" data-action="quick-save-playlist" data-video-id="${escapeHtml(v.id)}" class="absolute bottom-2 left-2 z-30 w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${isQuickSaved ? 'bg-emerald-600 text-white opacity-100 shadow-md' : 'bg-black/75 hover:bg-black/90 text-white opacity-80 group-hover:opacity-100'}" title="${escapeHtml(quickSaveTitle)}">
          <i data-lucide="${isQuickSaved ? 'check' : 'clock'}" class="w-3.5 h-3.5"></i>
        </button>
        ${durBadge}
        ${seekBarHtml}
        <div class="absolute inset-0 bg-black/15 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <div class="w-11 h-11 rounded-full bg-black/70 text-white flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
            <i data-lucide="play" class="w-5 h-5 fill-current ml-0.5"></i>
          </div>
        </div>
      </div>
      <div class="flex items-start gap-3 pt-3 pr-1">
        ${avatarHtml}
        <div class="flex-1 min-w-0">
          <h3 class="text-[14px] font-medium leading-[1.35] line-clamp-2 text-lenval-dark dark:text-[#F1F1F1] group-hover:text-black dark:group-hover:text-white">
            ${escapeHtml(v.title)}
          </h3>
          <p class="yt-meta-sub text-[12px] text-lenval-muted dark:text-[#AAAAAA] mt-1 truncate">
            <span data-action="open-channel" class="hover:underline hover:text-lenval-dark dark:hover:text-white cursor-pointer" title="YouTubeチャンネルを開く">${escapeHtml(channelName)}</span>${!metaLine ? renderVideoFolderBadgesHtml(v) : ''}
          </p>
          ${metaLine ? `<p class="yt-meta-sub text-[12px] text-lenval-muted dark:text-[#AAAAAA] flex items-center flex-wrap gap-y-0.5"><span>${escapeHtml(metaLine)}</span>${renderVideoFolderBadgesHtml(v)}</p>` : ''}
        </div>
        <button type="button" data-action="playlist-menu" data-video-id="${escapeHtml(v.id)}" class="yt-action-btn p-1.5 rounded-full hover:bg-stone-200/70 dark:hover:bg-white/10 transition-colors flex-shrink-0 text-lenval-muted dark:text-[#AAAAAA] opacity-70 group-hover:opacity-100 cursor-pointer" title="再生リストに保存">
          <i data-lucide="more-vertical" class="w-4 h-4"></i>
        </button>
      </div>
    `;

    bindThumbPreviewEvents(card.querySelector('.yt-thumb-wrap'), v.id);
    bindMiddleClickOpen(card, v, false);

    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="open-channel"]')) {
        e.stopPropagation();
        openYouTubeChannel(v);
        return;
      }
      if (e.target.closest('[data-action]')) return;
      playVideo(v);
    });

    return card;
  }

  function createShortVerticalCard(v) {
    const card = document.createElement('div');
    card.className = 'shorts-grid-card group cursor-pointer flex flex-col';
    card.setAttribute('data-video-id', v.id);
    card.setAttribute('data-title', v.title || '');

    const isBookmarked = bookmarkedIds.has(v.id);
    const subText = v.viewsText || v.publishedText || 'YouTube Shorts';
    const fallbackHq = `https://i.ytimg.com/vi/${escapeHtml(v.id)}/hqdefault.jpg`;
    const isGenericLandscapeThumb = !v.thumbnail || /\/(?:hq|mq|sd|default|hq720)\.jpg(?:\?|$)/i.test(v.thumbnail);
    const primaryThumb = isGenericLandscapeThumb
      ? `https://i.ytimg.com/vi/${escapeHtml(v.id)}/oar2.jpg`
      : escapeHtml(v.thumbnail);
    const subStatus = isChannelSubscribed(v);
    const subLineClass = subStatus === true ? 'yt-thumb-sub' : (subStatus === false ? 'yt-thumb-unsub' : '');
    const isQuickSaved = quickSavedVideoIds.has(v.id);
    const quickSaveTitle = `${quickSavePlaylistTitle || '後で見る'}に保存`;
    const watchedPct = getVideoWatchedPercent(v);
    const seekBarHtml = watchedPct > 0
      ? `<div class="absolute bottom-0 left-0 right-0 h-[3.5px] bg-white/30 z-20 pointer-events-none"><div class="h-full bg-red-600" style="width:${watchedPct}%"></div></div>`
      : '';

    card.innerHTML = `
      <div class="tf-short-thumb-wrap ${subLineClass} relative aspect-[9/16] rounded-xl overflow-hidden bg-stone-900 shadow-sm group-hover:shadow-lg transition-all duration-300">
        <img src="${primaryThumb}"
             data-fallback="${fallbackHq}"
             alt="${escapeHtml(v.title)}"
             class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300">
        <button type="button" data-action="quick-save-playlist" data-video-id="${escapeHtml(v.id)}" class="absolute bottom-2 left-2 z-30 w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${isQuickSaved ? 'bg-emerald-600 text-white opacity-100 shadow-md' : 'bg-black/75 hover:bg-black/90 text-white opacity-80 group-hover:opacity-100'}" title="${escapeHtml(quickSaveTitle)}">
          <i data-lucide="${isQuickSaved ? 'check' : 'clock'}" class="w-3.5 h-3.5"></i>
        </button>
        ${seekBarHtml}
        <div class="absolute inset-0 bg-black/15 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <div class="w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
            <i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i>
          </div>
        </div>
      </div>
      <div class="pt-2.5 flex items-start justify-between gap-1.5">
        <div class="min-w-0 flex-1 space-y-0.5">
          <h3 class="text-[13px] font-medium leading-snug line-clamp-2 text-lenval-dark dark:text-[#F1F1F1]">
            ${escapeHtml(v.title)}
          </h3>
          <p class="text-[12px] text-lenval-muted dark:text-[#AAAAAA] flex items-center flex-wrap gap-y-0.5"><span class="truncate">${escapeHtml(subText)}</span>${renderVideoFolderBadgesHtml(v)}</p>
        </div>
        <button type="button" data-action="playlist-menu" data-video-id="${escapeHtml(v.id)}" class="p-1 rounded-full hover:bg-stone-200/70 dark:hover:bg-white/10 transition-colors flex-shrink-0 text-lenval-muted dark:text-[#AAAAAA] opacity-70 group-hover:opacity-100 cursor-pointer" title="再生リストに保存">
          <i data-lucide="more-vertical" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;

    bindThumbPreviewEvents(card.querySelector('.tf-short-thumb-wrap'), v.id);
    bindMiddleClickOpen(card, v, true);

    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-action]')) return;
      playVideo({ ...v, isShort: true });
    });

    return card;
  }

  function createShortsShelfElement(shortsSlice, shelfIndex) {
    const section = document.createElement('section');
    section.className = 'yt-shorts-shelf space-y-4 py-5 border-y border-lenval-border/70 dark:border-stone-800/90';
    section.setAttribute('data-shelf-index', String(shelfIndex));

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between';
    header.innerHTML = `
      <div class="flex items-center gap-2.5">
        <svg class="w-6 h-6 flex-shrink-0" viewBox="0 0 24 24" fill="none">
          <path d="M17.77 10.32l-1.2-.5L17.77 9c1.07-.6 1.45-1.95.85-3.02-.6-1.07-1.95-1.45-3.02-.85L6.57 10.2c-1.07.6-1.45 1.95-.85 3.02.27.48.69.84 1.2 1.03l1.2.5-1.2.82c-1.07.6-1.45 1.95-.85 3.02.6 1.07 1.95 1.45 3.02.85l9.03-5.07c1.07-.6 1.45-1.95.85-3.02-.27-.48-.69-.84-1.2-1.03z" fill="#FF0000"/>
          <path d="M10 15V9l5 3-5 3z" fill="#FFFFFF"/>
        </svg>
        <h2 class="yt-shelf-title text-[18px] font-bold tracking-tight text-lenval-dark dark:text-[#F1F1F1]">ショート</h2>
      </div>
    `;
    section.appendChild(header);

    const grid = document.createElement('div');
    if (currentShortsCols !== 'auto') {
      grid.className = 'yt-shorts-grid grid gap-4';
      grid.style.gridTemplateColumns = `repeat(${parseInt(currentShortsCols, 10)}, minmax(0, 1fr))`;
    } else {
      grid.className = 'yt-shorts-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4';
    }
    shortsSlice.forEach(v => grid.appendChild(createShortVerticalCard(v)));
    section.appendChild(grid);

    return section;
  }

  function renderGridView(videos) {
    const streamContainer = document.getElementById('gridFeedStream');
    const statusBox = document.getElementById('gridLoadingOrEmpty');
    const countEl = document.getElementById('gridCountText');

    const allNormal = videos.filter(v => !isShortVideo(v));
    const allShorts = videos.filter(v => isShortVideo(v));
    const normalVideos = allNormal.slice(0, visibleNormalLimit);
    const shortVideos = allShorts.slice(0, visibleShortsLimit);

    if (countEl) {
      if (isInitialSyncing && videos.length === 0) {
        countEl.textContent = 'YouTubeから最新一覧を読み込み中...';
      } else if (allShorts.length > 0 && allNormal.length > 0) {
        const shownTotal = normalVideos.length + shortVideos.length;
        const feedLabel = isBookmarkNavActive
        ? 'ブックマーク'
        : (activeChipLabel && activeChipLabel !== 'すべて' && activeChipLabel.toLowerCase() !== 'all')
          ? `「${escapeHtml(activeChipLabel)}」`
          : 'おすすめ';
      countEl.innerHTML = `${feedLabel}表示中 <strong class="text-lenval-dark dark:text-stone-100 font-semibold">${shownTotal}</strong> 本（動画 ${normalVideos.length} ・ ショート ${shortVideos.length}）`;
      } else {
        const labelSuffix = isBookmarkNavActive
          ? 'ブックマーク動画'
          : (currentDataMode === 'real' ? `YouTube動画 (${escapeHtml(activeChipLabel)})` : '保存動画');
        countEl.innerHTML = `全 <strong class="text-lenval-dark dark:text-stone-100 font-semibold">${videos.length}</strong> 本の${labelSuffix}`;
      }
    }

    if (!streamContainer) return;

    if (isLoadingChipFeed || (isInitialSyncing && videos.length === 0)) {
      const msg = isLoadingChipFeed
        ? `「${escapeHtml(activeChipLabel)}」の動画をYouTubeから取得中...`
        : 'YouTubeから最新のフィードを取得中...';
      streamContainer.innerHTML = '';
      if (statusBox) {
        statusBox.classList.remove('hidden');
        statusBox.innerHTML = `
          <div class="py-16 flex flex-col items-center justify-center gap-3 text-lenval-muted dark:text-stone-400 text-xs">
            <div class="w-6 h-6 border-2 border-stone-400 border-t-transparent rounded-full animate-spin"></div>
            <span>${msg}</span>
          </div>
        `;
      }
      return;
    }

    if (videos.length === 0) {
      streamContainer.innerHTML = '';
      if (statusBox) {
        statusBox.classList.remove('hidden');
        statusBox.innerHTML = `
          <div class="py-16 text-center text-xs text-lenval-muted dark:text-stone-400 border border-dashed border-lenval-border dark:border-stone-800 rounded-xl">
            該当する動画がありません。上部の「一覧を更新」またはアカウント設定からYouTubeを同期してください。
          </div>
        `;
      }
      return;
    }

    if (statusBox) {
      statusBox.classList.add('hidden');
      statusBox.innerHTML = '';
    }

    streamContainer.innerHTML = '';

    // ショートのみのフィードの場合
    if (normalVideos.length === 0 && shortVideos.length > 0) {
      streamContainer.appendChild(createShortsShelfElement(shortVideos, 0));
      attachImgFallback(streamContainer);
      return;
    }

    // YouTube本家風インターリーブ: 動画2行 → ショート棚1行 → 動画2行 → ショート棚1行 ...
    const normalChunkSize = getNormalChunkSize();
    const shortsShelfSize = getShortsShelfSize();
    let nIdx = 0;
    let sIdx = 0;
    let blockIndex = 0;
    let shelfIndex = 0;

    while (nIdx < normalVideos.length || sIdx < shortVideos.length) {
      if (nIdx < normalVideos.length) {
        const chunk = normalVideos.slice(nIdx, nIdx + normalChunkSize);
        const videoGrid = document.createElement('div');
        if (currentVideoCols !== 'auto') {
          videoGrid.className = 'yt-video-grid-block grid gap-x-4 gap-y-8';
          videoGrid.style.gridTemplateColumns = `repeat(${parseInt(currentVideoCols, 10)}, minmax(0, 1fr))`;
        } else {
          videoGrid.className = 'yt-video-grid-block grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8';
        }
        videoGrid.setAttribute('data-block-index', String(blockIndex++));
        chunk.forEach((v, i) => videoGrid.appendChild(createYouTubeVideoCard(v, nIdx + i)));
        streamContainer.appendChild(videoGrid);
        nIdx += chunk.length;
      }

      if (sIdx < shortVideos.length) {
        const remainingShorts = shortVideos.length - sIdx;
        if (remainingShorts >= shortsShelfSize) {
          const shelfChunk = shortVideos.slice(sIdx, sIdx + shortsShelfSize);
          streamContainer.appendChild(createShortsShelfElement(shelfChunk, shelfIndex++));
          sIdx += shelfChunk.length;
        } else if (nIdx >= normalVideos.length) {
          // 1行分に満たない端数ショートは次の読み込みで揃うまで保留（無限ループ防止のためbreak）
          break;
        }
      }
    }

    attachImgFallback(streamContainer);
  }

  function buildLibraryRow(v, isShort) {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-lenval-surface/40 dark:hover:bg-stone-900/30 transition-colors group cursor-pointer';

    const isBookmarked = bookmarkedIds.has(v.id);
    const statusMeta = getStatusMeta(v);
    const catDisp = getCategoryDisplay(v);
    const ytUrl = isShort
      ? `https://www.youtube.com/shorts/${encodeURIComponent(v.id)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
    const lenCell = isShort
      ? '<span class="shorts-badge inline-block px-2 py-0.5 rounded bg-red-600 text-[10px] font-semibold text-white">Shorts</span>'
      : escapeHtml(v.duration || '--:--');
    const thumbBox = isShort
      ? `<img src="${escapeHtml(v.thumbnail || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}" data-fallback="https://i.ytimg.com/vi/${escapeHtml(v.id)}/hqdefault.jpg" class="w-14 h-20 object-cover rounded border border-lenval-border dark:border-stone-800 flex-shrink-0" alt="Short">`
      : `<img src="${escapeHtml(v.thumbnail || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}" data-fallback="${FALLBACK_THUMB}" class="w-32 h-[72px] object-cover rounded border border-lenval-border dark:border-stone-800 flex-shrink-0" alt="Thumb">`;
    const subLabel = isShort ? (v.viewsText || statusMeta.label) : statusMeta.label;

    tr.innerHTML = `
      <td class="py-3 px-4">
        <div class="flex items-center gap-3">
          ${thumbBox}
          <div class="min-w-0">
            <p class="font-medium text-lenval-dark dark:text-stone-100 group-hover:underline line-clamp-1">${escapeHtml(v.title)}</p>
            <span class="text-[10px] text-lenval-muted dark:text-stone-400">${escapeHtml(subLabel)}</span>
          </div>
        </div>
      </td>
      <td class="py-3 px-4 text-lenval-muted dark:text-stone-400 max-w-[180px] truncate"><span data-action="open-channel" class="hover:underline hover:text-lenval-dark dark:hover:text-white cursor-pointer" title="YouTubeチャンネルを開く">${escapeHtml(v.channel || 'YouTube')}</span></td>
      <td class="py-3 px-4">
        <span class="px-2 py-0.5 rounded-full bg-lenval-surface dark:bg-stone-800 border border-lenval-border dark:border-stone-700 text-[10px] whitespace-nowrap">${escapeHtml(catDisp)}</span>
      </td>
      <td class="py-3 px-4 text-center font-mono text-lenval-muted dark:text-stone-400 whitespace-nowrap">${lenCell}</td>
    `;

    bindMiddleClickOpen(tr, v, false);

    tr.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="open-channel"]')) {
        e.stopPropagation();
        openYouTubeChannel(v);
        return;
      }
      if (e.target.closest('[data-action]')) return;
      playVideo(v);
    });

    return tr;
  }

  let librarySortKey = null; // null | 'title' | 'channel' | 'category' | 'duration'
  let librarySortDir = 'asc';

  function sortLibraryVideosList(list) {
    if (!librarySortKey) return list;
    const mul = librarySortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (librarySortKey === 'duration') {
        const da = isShortVideo(a) ? 0 : parseDurationToSec(a.duration);
        const db = isShortVideo(b) ? 0 : parseDurationToSec(b.duration);
        return ((da < 0 ? 999999 : da) - (db < 0 ? 999999 : db)) * mul;
      }
      const va = librarySortKey === 'title'
        ? String(a.title || '')
        : librarySortKey === 'channel'
          ? String(a.channel || '')
          : String(getCategoryDisplay(a) || '');
      const vb = librarySortKey === 'title'
        ? String(b.title || '')
        : librarySortKey === 'channel'
          ? String(b.channel || '')
          : String(getCategoryDisplay(b) || '');
      return va.localeCompare(vb, 'ja') * mul;
    });
  }

  document.querySelectorAll('[data-library-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.getAttribute('data-library-sort');
      if (!key) return;
      if (librarySortKey === key) {
        librarySortDir = librarySortDir === 'asc' ? 'desc' : 'asc';
      } else {
        librarySortKey = key;
        librarySortDir = 'asc';
      }
      document.querySelectorAll('[data-library-sort]').forEach((el) => {
        const ind = el.querySelector('.library-sort-ind');
        if (!ind) return;
        const k = el.getAttribute('data-library-sort');
        ind.textContent = k === librarySortKey ? (librarySortDir === 'asc' ? '▲' : '▼') : '';
      });
      renderLibraryView(getActiveVideoList());
    });
  });

  const libraryBackToGridBtn = document.getElementById('libraryBackToGridBtn');
  if (libraryBackToGridBtn) {
    libraryBackToGridBtn.addEventListener('click', () => {
      const tabBtn = document.getElementById('tabBtnCinematic');
      if (tabBtn) tabBtn.click();
    });
  }

  function renderLibraryView(videos) {
    const tbody = document.getElementById('libraryTableBody');
    const totalEl = document.getElementById('libraryTotalCount');
    const bmCountEl = document.getElementById('libraryUnwatchedCount');

    if (totalEl) totalEl.textContent = `${videos.length}本`;
    if (bmCountEl) bmCountEl.textContent = `${bookmarkedIds.size}本`;
    if (!tbody) return;

    if (isLoadingChipFeed || (isInitialSyncing && videos.length === 0)) {
      const msg = isLoadingChipFeed
        ? `「${escapeHtml(activeChipLabel)}」のリストを読み込み中...`
        : 'YouTubeから最新のリストを取得中...';
      tbody.innerHTML = `
        <tr>
          <td colspan="4" class="py-12 text-center text-xs text-lenval-muted dark:text-stone-400">
            <div class="inline-flex items-center gap-2">
              <span class="w-4 h-4 border-2 border-stone-400 border-t-transparent rounded-full animate-spin"></span>
              <span>${msg}</span>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    if (videos.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" class="py-12 text-center text-xs text-lenval-muted dark:text-stone-400">
            該当する動画がありません。
          </td>
        </tr>
      `;
      return;
    }

    const normalVideos = sortLibraryVideosList(videos.filter(v => !isShortVideo(v)));
    const shortVideos = sortLibraryVideosList(videos.filter(v => isShortVideo(v)));

    tbody.innerHTML = '';

    normalVideos.forEach((v) => tbody.appendChild(buildLibraryRow(v, false)));

    if (shortVideos.length > 0) {
      const sepRow = document.createElement('tr');
      sepRow.className = 'bg-lenval-surface/70 dark:bg-stone-900/70';
      sepRow.innerHTML = `
        <td colspan="4" class="py-2 px-4 text-xs font-semibold text-lenval-dark dark:text-stone-200">
          <div class="flex items-center gap-2">
            <svg class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none">
              <path d="M17.77 10.32l-1.2-.5L17.77 9c1.07-.6 1.45-1.95.85-3.02-.6-1.07-1.95-1.45-3.02-.85L6.57 10.2c-1.07.6-1.45 1.95-.85 3.02.27.48.69.84 1.2 1.03l1.2.5-1.2.82c-1.07.6-1.45 1.95-.85 3.02.6 1.07 1.95 1.45 3.02.85l9.03-5.07c1.07-.6 1.45-1.95.85-3.02-.27-.48-.69-.84-1.2-1.03z" fill="#FF0000"/>
              <path d="M10 15V9l5 3-5 3z" fill="#FFFFFF"/>
            </svg>
            <span>Shorts (${shortVideos.length}本)</span>
          </div>
        </td>
      `;
      tbody.appendChild(sepRow);
      shortVideos.forEach((v) => tbody.appendChild(buildLibraryRow(v, true)));
    }

    attachImgFallback(tbody);
  }

  const feedLoadMoreSentinel = document.getElementById('feedLoadMoreSentinel');
  const feedLoadMoreSpinner = document.getElementById('feedLoadMoreSpinner');
  const feedLoadMoreBtn = document.getElementById('feedLoadMoreBtn');
  const feedEndNotice = document.getElementById('feedEndNotice');

  function updateLoadMoreSentinel(videos) {
    if (!feedLoadMoreSentinel) return;
    if (isFolderPageActive) {
      feedLoadMoreSentinel.classList.add('hidden');
      return;
    }
    if (isLoadingChipFeed || (isInitialSyncing && videos.length === 0) || videos.length === 0) {
      feedLoadMoreSentinel.classList.add('hidden');
      return;
    }

    const totalNormal = videos.filter(v => !isShortVideo(v)).length;
    const totalShorts = videos.filter(v => isShortVideo(v)).length;
    const hasLocalMore = visibleNormalLimit < totalNormal || visibleShortsLimit < totalShorts;
    const hasRemoteMore = !!(isExtensionEnv && getActiveContinuationToken());

    feedLoadMoreSentinel.classList.remove('hidden');

    if (isLoadingMoreFeed) {
      if (feedLoadMoreSpinner) {
        feedLoadMoreSpinner.classList.remove('hidden');
        feedLoadMoreSpinner.classList.add('flex');
      }
      if (feedLoadMoreBtn) feedLoadMoreBtn.classList.add('hidden');
      if (feedEndNotice) feedEndNotice.classList.add('hidden');
    } else if (hasLocalMore || hasRemoteMore) {
      if (feedLoadMoreSpinner) {
        feedLoadMoreSpinner.classList.add('hidden');
        feedLoadMoreSpinner.classList.remove('flex');
      }
      if (feedLoadMoreBtn) feedLoadMoreBtn.classList.remove('hidden');
      if (feedEndNotice) feedEndNotice.classList.add('hidden');
    } else {
      if (feedLoadMoreSpinner) {
        feedLoadMoreSpinner.classList.add('hidden');
        feedLoadMoreSpinner.classList.remove('flex');
      }
      if (feedLoadMoreBtn) feedLoadMoreBtn.classList.add('hidden');
      if (feedEndNotice) feedEndNotice.classList.remove('hidden');
    }
  }

  function loadMoreFeed() {
    if (isLoadingMoreFeed || isLoadingChipFeed || isInitialSyncing) return;

    if (typeof homeFeedOverrideMode !== 'undefined' && homeFeedOverrideMode === 'search' && typeof loadMoreSearchOverrideFeed === 'function') {
      loadMoreSearchOverrideFeed();
      return;
    }

    const videos = getActiveVideoList();
    const totalNormal = videos.filter(v => !isShortVideo(v)).length;
    const totalShorts = videos.filter(v => isShortVideo(v)).length;
    const hasLocalMore = visibleNormalLimit < totalNormal || visibleShortsLimit < totalShorts;
    const remoteToken = isExtensionEnv ? getActiveContinuationToken() : null;

    // 1. まず手元に未表示のアイテムがあれば即座に次の「動画→ショート」チャンクを展開
    if (hasLocalMore) {
      visibleNormalLimit += getNormalChunkSize();
      visibleShortsLimit += getShortsShelfSize();
      renderAllViews();
      return;
    }

    // 2. 拡張機能環境で YouTube continuation トークンがあれば次のページを YouTube から自動取得
    if (remoteToken && chrome.runtime && chrome.runtime.sendMessage) {
      isLoadingMoreFeed = true;
      updateLoadMoreSentinel(videos);
    if (typeof checkLoadMoreSentinelInView === 'function') {
      requestAnimationFrame(() => checkLoadMoreSentinelInView());
    }

      const targetChipLabel = activeChipLabel;
      chrome.runtime.sendMessage({
        action: 'FETCH_MORE_YOUTUBE_FEED',
        token: remoteToken,
        label: targetChipLabel
      }, (response) => {
        isLoadingMoreFeed = false;
        if (response && response.success && Array.isArray(response.videos) && response.videos.length > 0) {
          const isAllActive = targetChipLabel === 'すべて' || targetChipLabel.toLowerCase() === 'all';
          if (isAllActive) {
            const seen = new Set(currentRealVideos.map(v => v.id));
            const appended = response.videos.filter(v => v && v.id && !seen.has(v.id));
            currentRealVideos = [...currentRealVideos, ...appended];
            homeContinuationToken = response.continuation || null;
          } else {
            const prev = chipFeedCache.get(targetChipLabel) || currentChipVideos || [];
            const seen = new Set(prev.map(v => v.id));
            const appended = response.videos.filter(v => v && v.id && !seen.has(v.id));
            const merged = [...prev, ...appended];
            chipFeedCache.set(targetChipLabel, merged);
            chipContinuationMap.set(targetChipLabel, response.continuation || null);
            if (activeChipLabel === targetChipLabel) {
              currentChipVideos = merged;
            }
          }
          visibleNormalLimit += getNormalChunkSize();
          visibleShortsLimit += getShortsShelfSize();
        } else {
          // これ以上続きがない場合はトークンをクリア
          setActiveContinuationToken(null);
        }
        renderAllViews();
      });
    }
  }

  if (feedLoadMoreBtn) {
    feedLoadMoreBtn.addEventListener('click', () => loadMoreFeed());
  }

  function checkLoadMoreSentinelInView() {
    if (!feedLoadMoreSentinel || feedLoadMoreSentinel.classList.contains('hidden')) return;
    const rect = feedLoadMoreSentinel.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 450) {
      loadMoreFeed();
    }
  }

  if (feedLoadMoreSentinel && typeof IntersectionObserver !== 'undefined') {
    const feedObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          loadMoreFeed();
        }
      });
    }, { rootMargin: '450px 0px' });
    feedObserver.observe(feedLoadMoreSentinel);
  }

  let scrollLoadMoreTimer = null;
  window.addEventListener('scroll', () => {
    if (scrollLoadMoreTimer) return;
    scrollLoadMoreTimer = setTimeout(() => {
      scrollLoadMoreTimer = null;
      checkLoadMoreSentinelInView();
    }, 120);
  }, { passive: true });

  function renderAllViews() {
    if (typeof homeFeedOverrideMode !== 'undefined' && homeFeedOverrideMode) {
      if (typeof renderHomeOverrideView === 'function') renderHomeOverrideView();
      if (isFolderPageActive) renderFolderVideos();
      if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
      return;
    }
    const videos = getActiveVideoList();
    renderGridView(videos);
    renderLibraryView(videos);
    updateLoadMoreSentinel(videos);
    if (typeof checkLoadMoreSentinelInView === 'function') {
      requestAnimationFrame(() => checkLoadMoreSentinelInView());
    }
    if (isFolderPageActive) renderFolderVideos();

    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  // =================================================================
  // 9. 表示スタイル切り替え (グリッド / リスト)
  // =================================================================
  const views = {
    cinematic: { el: viewCinematic, btn: tabBtnCinematic },
    library: { el: viewLibrary, btn: tabBtnLibrary }
  };

  function switchHomeView(activeName, shouldSync = false) {
    if (!views[activeName]) activeName = 'cinematic';
    currentViewMode = activeName;
    try {
      localStorage.setItem('tubeFolio_view_mode', activeName);
    } catch (e) {}
    if (shouldSync && typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');

    Object.keys(views).forEach(key => {
      const item = views[key];
      if (!item.el || !item.btn) return;
      if (key === activeName) {
        item.el.classList.remove('hidden');
        item.btn.className = 'home-view-tab px-3 py-1 rounded-full font-medium transition-all flex items-center gap-1.5 bg-white dark:bg-stone-800 text-lenval-dark dark:text-white shadow-sm cursor-pointer';
      } else {
        item.el.classList.add('hidden');
        item.btn.className = 'home-view-tab px-3 py-1 rounded-full font-medium transition-all flex items-center gap-1.5 text-lenval-muted hover:text-lenval-dark dark:text-stone-400 dark:hover:text-stone-200 cursor-pointer';
      }
    });

    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  if (tabBtnCinematic) tabBtnCinematic.addEventListener('click', () => switchHomeView('cinematic', true));
  if (tabBtnLibrary) tabBtnLibrary.addEventListener('click', () => switchHomeView('library', true));

  // 初期表示ビュー復元
  switchHomeView(currentViewMode);

  // =================================================================
  // 10. ソート & 検索イベント
  // =================================================================
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      currentSort = e.target.value;
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
      resetFeedPagination();
      renderAllViews();
    });
  }

  if (toolbarSearchInput) {
    toolbarSearchInput.addEventListener('input', (e) => {
      currentSearchQuery = e.target.value.trim();
      resetFeedPagination();
      renderAllViews();
    });
  }

  const toolbarSearchBtn = document.getElementById('toolbarSearchBtn');
  if (toolbarSearchBtn) {
    toolbarSearchBtn.addEventListener('click', () => {
      if (typeof executeToolbarSearch === 'function') {
        executeToolbarSearch();
      }
    });
  }
  if (toolbarSearchInput) {
    toolbarSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (typeof executeToolbarSearch === 'function') executeToolbarSearch();
      }
    });
  }

  // =================================================================
  // 11. データモード切り替え (本物YouTube ⇔ テスト用ダミー)
  // =================================================================
  function applyDataMode(mode) {
    currentDataMode = mode;
    try {
      localStorage.setItem('tubeFolio_data_mode', mode);
    } catch (e) {}

    activeChipLabel = 'すべて';
    currentChipVideos = null;
    isBookmarkNavActive = false;
    resetFeedPagination();

    if (menuTestBadge) {
      if (mode === 'dummy') {
        menuTestBadge.textContent = 'ダミー';
        menuTestBadge.className = 'text-[9px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-mono font-medium whitespace-nowrap flex-shrink-0';
      } else {
        menuTestBadge.textContent = '本物YouTube';
        menuTestBadge.className = 'text-[9px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-mono font-medium whitespace-nowrap flex-shrink-0';
      }
    }

    renderChipBar();
    renderAllViews();
  }

  if (menuTestDummyBtn) {
    menuTestDummyBtn.addEventListener('click', () => {
      closeSettingsMenu(true);
      const nextMode = (currentDataMode === 'real') ? 'dummy' : 'real';
      applyDataMode(nextMode);
    });
  }

  // =================================================================
  // 12. 環境設定 (再生方法切替) & YouTube 動画再生
  // =================================================================
  function applyPlaybackMode(mode, notify = false) {
    currentPlaybackMode = mode === 'youtube_tab' ? 'youtube_tab' : 'internal';
    try {
      localStorage.setItem('tubeFolio_playback_mode', currentPlaybackMode);
    } catch (e) {}
    if (isExtensionEnv) {
      chrome.storage.local.set({ tubeFolio_playback_mode: currentPlaybackMode }).catch(() => {});
    }

    document.querySelectorAll('[data-playback-option]').forEach((btn) => {
      const opt = btn.getAttribute('data-playback-option');
      const isSelected = opt === currentPlaybackMode;
      btn.classList.toggle('option-active', isSelected);
      const innerDot = btn.querySelector('.playback-radio-dot > span');
      if (innerDot) {
        innerDot.classList.toggle('hidden', !isSelected);
      }
    });

    if (playbackModeHint) {
      playbackModeHint.textContent = currentPlaybackMode === 'youtube_tab'
        ? 'カードをクリックするとYouTubeの新しいタブで開きます'
        : 'カードをクリックすると内部プレイヤーで再生されます';
    }

    if (notify) {
      showToast(
        currentPlaybackMode === 'youtube_tab'
          ? '再生設定: YouTubeで新しいタブで再生'
          : '再生設定: 内部プレイヤーで再生'
      );
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
    }
  }

  function applyMobilePlaybackMode(mode, notify = false) {
    currentMobilePlaybackMode = mode === 'mobile_youtube' ? 'mobile_youtube' : 'browser_tab';
    try {
      localStorage.setItem('tubeFolio_mobile_playback_mode', currentMobilePlaybackMode);
    } catch (e) {}
    if (isExtensionEnv) {
      chrome.storage.local.set({ tubeFolio_mobile_playback_mode: currentMobilePlaybackMode }).catch(() => {});
    }

    document.querySelectorAll('[data-mobile-playback-option]').forEach((btn) => {
      const opt = btn.getAttribute('data-mobile-playback-option');
      const isSelected = opt === currentMobilePlaybackMode;
      btn.classList.toggle('option-active', isSelected);
    });

    if (notify) {
      showToast(
        currentMobilePlaybackMode === 'mobile_youtube'
          ? 'モバイル再生設定: モバイル版YouTubeで再生'
          : 'モバイル再生設定: タブでYouTube再生'
      );
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
    }
  }

  function applyGridColumns(videoCols, shortsCols, notify = false) {
    const nextV = VALID_VIDEO_COLS.has(String(videoCols)) ? String(videoCols) : currentVideoCols;
    const nextS = VALID_SHORTS_COLS.has(String(shortsCols)) ? String(shortsCols) : currentShortsCols;
    const changed = nextV !== currentVideoCols || nextS !== currentShortsCols;
    currentVideoCols = nextV;
    currentShortsCols = nextS;

    try {
      localStorage.setItem('tubeFolio_video_cols', currentVideoCols);
      localStorage.setItem('tubeFolio_shorts_cols', currentShortsCols);
    } catch (e) {}
    if (isExtensionEnv) {
      chrome.storage.local.set({
        tubeFolio_video_cols: currentVideoCols,
        tubeFolio_shorts_cols: currentShortsCols
      }).catch(() => {});
    }

    if (videoColsSelect) videoColsSelect.value = currentVideoCols;
    if (shortsColsSelect) shortsColsSelect.value = currentShortsCols;
    if (settingsVideoColsLabel) {
      settingsVideoColsLabel.textContent = currentVideoCols === 'auto' ? '自動' : `${currentVideoCols}列`;
    }
    if (settingsShortsColsLabel) {
      settingsShortsColsLabel.textContent = currentShortsCols === 'auto' ? '自動' : `${currentShortsCols}列`;
    }

    document.querySelectorAll('[data-video-cols]').forEach((btn) => {
      const val = btn.getAttribute('data-video-cols');
      btn.classList.toggle('option-active', val === currentVideoCols);
    });
    document.querySelectorAll('[data-shorts-cols]').forEach((btn) => {
      const val = btn.getAttribute('data-shorts-cols');
      btn.classList.toggle('option-active', val === currentShortsCols);
    });

    if (changed) {
      resetFeedPagination();
      renderAllViews();
    }

    if (notify) {
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
      const vText = currentVideoCols === 'auto' ? '自動' : `${currentVideoCols}列`;
      const sText = currentShortsCols === 'auto' ? '自動' : `${currentShortsCols}列`;
      showToast(`表示列数: 動画 ${vText} / ショート ${sText}`);
    }
  }

  let quickSavePlaylistId = 'WL';
  let quickSavePlaylistTitle = '後で見る';
  const quickSavedVideoIds = new Set();
  try {
    const savedQuickId = localStorage.getItem('tubeFolio_quick_save_playlist_id');
    const savedQuickTitle = localStorage.getItem('tubeFolio_quick_save_playlist_title');
    if (savedQuickId) quickSavePlaylistId = savedQuickId;
    if (savedQuickTitle) quickSavePlaylistTitle = savedQuickTitle;
  } catch (_) {}

  const settingsQuickSavePlaylistSelect = document.getElementById('settingsQuickSavePlaylistSelect');

  function populateQuickSavePlaylistSelect() {
    if (!settingsQuickSavePlaylistSelect) return;
    const ownList = Array.isArray(ytPlaylists)
      ? ytPlaylists.filter(p => !p.isSaved && p.id !== 'LL' && p.id !== 'WL')
      : [];
    const options = [{ id: 'WL', title: '後で見る (デフォルト)' }];
    for (const p of ownList) {
      options.push({ id: p.id, title: p.title || p.id });
    }
    if (quickSavePlaylistId && !options.some(o => o.id === quickSavePlaylistId)) {
      options.push({ id: quickSavePlaylistId, title: quickSavePlaylistTitle || quickSavePlaylistId });
    }
    settingsQuickSavePlaylistSelect.innerHTML = options
      .map(o => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.title)}</option>`)
      .join('');
    settingsQuickSavePlaylistSelect.value = quickSavePlaylistId || 'WL';
  }

  function updateQuickSaveButtonsUI(videoId = null) {
    const selector = videoId
      ? `[data-action="quick-save-playlist"][data-video-id="${CSS.escape(videoId)}"]`
      : '[data-action="quick-save-playlist"]';
    const titleText = `${quickSavePlaylistTitle || '後で見る'}に保存`;
    document.querySelectorAll(selector).forEach((btn) => {
      const vid = btn.getAttribute('data-video-id');
      const saved = vid && quickSavedVideoIds.has(vid);
      btn.setAttribute('title', titleText);
      btn.className = `absolute bottom-2 left-2 z-10 w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${saved ? 'bg-emerald-600 text-white opacity-100 shadow-md' : 'bg-black/75 hover:bg-black/90 text-white opacity-80 group-hover:opacity-100'}`;
      btn.innerHTML = `<i data-lucide="${saved ? 'check' : 'clock'}" class="w-3.5 h-3.5"></i>`;
    });
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  /**
   * 設定中の「後で見る」先再生リストの動画ID一覧を取得し、quickSavedVideoIds と UI を同期する
   */
  function syncQuickSavePlaylistVideoIds() {
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    const targetPid = quickSavePlaylistId || 'WL';
    chrome.runtime.sendMessage({ action: 'FETCH_PLAYLIST_VIDEOS', playlistId: targetPid }, (res) => {
      if (!res || !res.success || !Array.isArray(res.videos)) return;
      if ((quickSavePlaylistId || 'WL') !== targetPid) return;
      quickSavedVideoIds.clear();
      res.videos.forEach(v => {
        if (v && v.id) quickSavedVideoIds.add(v.id);
      });
      updateQuickSaveButtonsUI();
    });
  }

  if (settingsQuickSavePlaylistSelect) {
    settingsQuickSavePlaylistSelect.addEventListener('change', (e) => {
      const nextId = e.target.value || 'WL';
      const selectedOpt = e.target.options[e.target.selectedIndex];
      const nextTitle = nextId === 'WL' ? '後で見る' : ((selectedOpt && selectedOpt.textContent) || nextId);
      quickSavePlaylistId = nextId;
      quickSavePlaylistTitle = nextTitle;
      quickSavedVideoIds.clear();
      try {
        localStorage.setItem('tubeFolio_quick_save_playlist_id', nextId);
        localStorage.setItem('tubeFolio_quick_save_playlist_title', nextTitle);
      } catch (_) {}
      if (isExtensionEnv && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({
          tubeFolio_quick_save_playlist_id: nextId,
          tubeFolio_quick_save_playlist_title: nextTitle
        }).catch(() => {});
      }
      updateQuickSaveButtonsUI();
      syncQuickSavePlaylistVideoIds();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
      showToast(`保存先を「${nextTitle}」に変更しました`);
    });
  }

  function switchSettingsTab(tabName = 'general') {
    const valid = ['general', 'notify', 'tags', 'logs', 'account'].includes(tabName) ? tabName : 'general';
    const panels = {
      general: document.getElementById('settingsTabGeneral'),
      notify: document.getElementById('settingsTabNotify'),
      tags: document.getElementById('settingsTabTags'),
      logs: document.getElementById('settingsTabLogs'),
      account: document.getElementById('settingsTabAccount')
    };
    Object.keys(panels).forEach((key) => {
      if (panels[key]) panels[key].classList.toggle('hidden', key !== valid);
    });
    const settingsModalCard = document.querySelector('#settingsModal > div');
    if (settingsModalCard) {
      const isWide = valid === 'tags';
      settingsModalCard.classList.toggle('max-w-5xl', isWide);
      settingsModalCard.classList.toggle('max-w-xl', !isWide);
    }
    document.querySelectorAll('[data-settings-tab]').forEach((btn) => {
      const active = btn.getAttribute('data-settings-tab') === valid;
      btn.classList.toggle('bg-white', active);
      btn.classList.toggle('dark:bg-stone-800', active);
      btn.classList.toggle('text-lenval-dark', active);
      btn.classList.toggle('dark:text-white', active);
      btn.classList.toggle('shadow-xs', active);
      btn.classList.toggle('text-lenval-muted', !active);
      btn.classList.toggle('dark:text-stone-400', !active);
    });
    if (valid === 'general' && typeof syncFolderHoverCardToggleUI === 'function') {
      syncFolderHoverCardToggleUI();
    } else if (valid === 'notify' && typeof renderNotifySettingsUI === 'function') {
      renderNotifySettingsUI();
    } else if (valid === 'tags' && typeof loadAndRenderTagSearchTab === 'function') {
      loadAndRenderTagSearchTab();
    } else if (valid === 'assist' && typeof renderAssistSettingsUI === 'function') {
      renderAssistSettingsUI();
    } else if (valid === 'logs') {
      renderLogSearchPanel();
    } else if (valid === 'account' && typeof refreshDriveSyncUI === 'function') {
      refreshDriveSyncUI();
    }
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  document.querySelectorAll('[data-settings-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchSettingsTab(btn.getAttribute('data-settings-tab') || 'general');
    });
  });

  // ログ検索タブのイベント接続
  const logSearchInputEl = document.getElementById('logSearchInput');
  const logCategoryFilterEl = document.getElementById('logCategoryFilter');
  const logLevelFilterEl = document.getElementById('logLevelFilter');
  const logRefreshBtnEl = document.getElementById('logRefreshBtn');
  const logCopyBtnEl = document.getElementById('logCopyBtn');
  const logClearBtnEl = document.getElementById('logClearBtn');

  if (logSearchInputEl) logSearchInputEl.addEventListener('input', renderLogSearchPanel);
  if (logCategoryFilterEl) logCategoryFilterEl.addEventListener('change', renderLogSearchPanel);
  if (logLevelFilterEl) logLevelFilterEl.addEventListener('change', renderLogSearchPanel);
  if (logRefreshBtnEl) {
    logRefreshBtnEl.addEventListener('click', () => {
      renderLogSearchPanel();
      showToast('ログを再読込しました');
    });
  }
  if (logCopyBtnEl) {
    logCopyBtnEl.addEventListener('click', () => {
      const jsonText = JSON.stringify(appLogsCache, null, 2);
      navigator.clipboard.writeText(jsonText).then(() => {
        showToast('ログ(JSON)をコピーしました');
      }).catch(() => {
        showToast('コピーに失敗しました');
      });
    });
  }
  if (logClearBtnEl) {
    logClearBtnEl.addEventListener('click', () => {
      if (!window.confirm('保存されているログをすべて削除しますか？')) return;
      appLogsCache = [];
      saveAppLogs();
      addAppLog('user', 'ログをクリア');
      renderLogSearchPanel();
      showToast('ログを削除しました');
    });
  }

  function openSettingsModal(initialTab = 'general') {
    if (!settingsModal) return;
    applyPlaybackMode(currentPlaybackMode, false);
    applyGridColumns(currentVideoCols, currentShortsCols, false);
    populateQuickSavePlaylistSelect();
    if (!ytPlaylistsLoaded && !ytPlaylistsLoading) {
      loadYouTubePlaylists(false);
    }
    switchSettingsTab(initialTab);
    settingsModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function closeSettingsModal() {
    if (!settingsModal) return;
    settingsModal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  if (menuSettingsBtn) {
    menuSettingsBtn.addEventListener('click', () => {
      closeSettingsMenu(true);
      openSettingsModal();
    });
  }
  if (settingsModalCloseBtn) {
    settingsModalCloseBtn.addEventListener('click', closeSettingsModal);
  }
  if (settingsModal) {
    settingsModal.addEventListener('click', (e) => {
      if (e.target === settingsModal) closeSettingsModal();
    });
  }
  document.querySelectorAll('[data-playback-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const opt = btn.getAttribute('data-playback-option');
      applyPlaybackMode(opt, true);
    });
  });
  document.querySelectorAll('[data-mobile-playback-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const opt = btn.getAttribute('data-mobile-playback-option');
      applyMobilePlaybackMode(opt, true);
    });
  });
  applyPlaybackMode(currentPlaybackMode, false);
  applyMobilePlaybackMode(currentMobilePlaybackMode, false);

  if (videoColsSelect) {
    videoColsSelect.addEventListener('change', (e) => {
      applyGridColumns(e.target.value, currentShortsCols, true);
    });
  }
  if (shortsColsSelect) {
    shortsColsSelect.addEventListener('change', (e) => {
      applyGridColumns(currentVideoCols, e.target.value, true);
    });
  }
  document.querySelectorAll('[data-video-cols]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyGridColumns(btn.getAttribute('data-video-cols'), currentShortsCols, true);
    });
  });
  document.querySelectorAll('[data-shorts-cols]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyGridColumns(currentVideoCols, btn.getAttribute('data-shorts-cols'), true);
    });
  });
  applyGridColumns(currentVideoCols, currentShortsCols, false);

  function playVideo(video) {
    if (!video || !video.id) return;
    stopThumbPreview();
    if (isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({
        action: 'COLLECT_TAGS_FOR_VIDEO',
        videoId: video.id,
        title: video.title || '',
        channel: video.channel || ''
      }, () => { if (chrome.runtime.lastError) {} });
    }
    const isShort = !!video.isShort || /^(?:ショート|SHORTS?)$/i.test((video.duration || '').trim());
    const effectivePlaybackMode = isMobileBrowser() ? currentMobilePlaybackMode : currentPlaybackMode;
    if (effectivePlaybackMode === 'browser_tab') {
      const url = isShort
        ? `https://www.youtube.com/shorts/${encodeURIComponent(video.id)}?app=desktop`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}&app=desktop`;
      if (isExtensionEnv && chrome.tabs && chrome.tabs.create) {
        chrome.tabs.create({ url, active: true }, () => { void chrome.runtime.lastError; });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    if (effectivePlaybackMode === 'mobile_youtube') {
      const url = isShort
        ? `https://m.youtube.com/shorts/${encodeURIComponent(video.id)}`
        : `https://m.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (effectivePlaybackMode === 'youtube_tab') {
      const url = isShort
        ? `https://www.youtube.com/shorts/${encodeURIComponent(video.id)}`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    openVideoModal(video.id, video.title, video.channel, isShort, video.channelId || null);
  }

  function openVideoModal(videoId, title, channel, isShort = false, channelId = null) {
    if (!videoPlayerModal) return;
    currentModalVideo = { id: videoId, title, channel, isShort, channelId };

    if (modalVideoTitle) modalVideoTitle.textContent = title || 'YouTube Video';
    if (modalVideoChannel) modalVideoChannel.textContent = channel || 'TubeFolio';
    const modalOpenYoutubeLink = document.getElementById('modalOpenYoutubeLink');
    if (modalOpenYoutubeLink) {
      modalOpenYoutubeLink.href = isShort
        ? `https://www.youtube.com/shorts/${videoId}`
        : `https://www.youtube.com/watch?v=${videoId}`;
    }
    if (modalYoutubeIframe) {
      modalYoutubeIframe.referrerPolicy = 'strict-origin-when-cross-origin';
      modalYoutubeIframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&origin=${encodeURIComponent('https://tubefolio.app')}`;
    }
    videoPlayerModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  function closeVideoModal() {
    if (!videoPlayerModal) return;
    videoPlayerModal.classList.add('hidden');
    if (modalYoutubeIframe) modalYoutubeIframe.src = '';
    document.body.style.overflow = '';
    currentModalVideo = null;
  }

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', closeVideoModal);
  }
  if (videoPlayerModal) {
    videoPlayerModal.addEventListener('click', (e) => {
      if (e.target === videoPlayerModal) closeVideoModal();
    });
  }
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === ',') {
      e.preventDefault();
      if (settingsModal && !settingsModal.classList.contains('hidden')) {
        closeSettingsModal();
      } else {
        openSettingsModal();
      }
      return;
    }
    if (e.key === 'Escape') {
      hideFolderMenus();
      if (typeof toggleFolderNavDropdown === 'function') toggleFolderNavDropdown(false);
      if (folderEditModal && !folderEditModal.classList.contains('hidden')) {
        closeFolderEditModal();
      } else if (folderChannelPicker && !folderChannelPicker.classList.contains('hidden')) {
        closeFolderPicker();
      } else if (driveSyncModal && !driveSyncModal.classList.contains('hidden')) {
        closeDriveSyncModal();
      } else if (settingsModal && !settingsModal.classList.contains('hidden')) {
        closeSettingsModal();
      } else if (videoPlayerModal && !videoPlayerModal.classList.contains('hidden')) {
        closeVideoModal();
      }
    }
  });

  // =================================================================
  // 13. 左側ナビゲーション (ホーム / 再生リスト / フォルダ / ブックマーク)
  // =================================================================
  const navLinks = document.querySelectorAll('.nav-item-link');
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const navType = link.getAttribute('data-nav-type');

      if (navType === 'folder') {
        e.stopPropagation();
        if (typeof togglePlaylistNavDropdown === 'function') togglePlaylistNavDropdown(false);
        if (typeof closeSettingsMenu === 'function') closeSettingsMenu(true);
        const isOpen = folderNavDropdown && !folderNavDropdown.classList.contains('hidden');
        if (isOpen && !folderNavPinned) {
          folderNavPinned = true;
          toggleFolderNavDropdown(true);
        } else {
          folderNavPinned = !isOpen;
          toggleFolderNavDropdown(!isOpen);
        }
        return;
      }
      if (navType === 'playlist') {
        e.stopPropagation();
        toggleFolderNavDropdown(false);
        if (typeof closeSettingsMenu === 'function') closeSettingsMenu(true);
        const isOpen = typeof playlistNavDropdown !== 'undefined' && playlistNavDropdown && !playlistNavDropdown.classList.contains('hidden');
        if (isOpen && !playlistNavPinned) {
          playlistNavPinned = true;
          if (typeof togglePlaylistNavDropdown === 'function') togglePlaylistNavDropdown(true);
        } else {
          playlistNavPinned = !isOpen;
          if (typeof togglePlaylistNavDropdown === 'function') togglePlaylistNavDropdown(!isOpen);
        }
        return;
      }
      toggleFolderNavDropdown(false);
      if (typeof togglePlaylistNavDropdown === 'function') togglePlaylistNavDropdown(false);
      navLinks.forEach(l => {
        l.classList.remove('font-bold', 'text-black', 'dark:text-white');
        l.classList.add('text-lenval-dark/90', 'dark:text-stone-200');
      });
      link.classList.add('font-bold', 'text-black', 'dark:text-white');
      if (isFolderPageActive) showFolderPage(false);
      if (typeof showPlaylistPage === 'function' && isPlaylistPageActive) showPlaylistPage(false);

      if (navType === 'home') {
        isBookmarkNavActive = false;
        activeChipLabel = 'すべて';
        currentChipVideos = null;
        if (toolbarSearchInput) toolbarSearchInput.value = '';
        currentSearchQuery = '';
        if (typeof homeFeedOverrideMode !== 'undefined' && homeFeedOverrideMode && typeof clearHomeOverrideMode === 'function') {
          clearHomeOverrideMode();
        }
        if (homeFilterBar) homeFilterBar.classList.remove('hidden');
        switchHomeView('cinematic');
        renderChipBar();
        renderAllViews();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (navType === 'bookmark') {
        isBookmarkNavActive = true;
        if (typeof homeFeedOverrideMode !== 'undefined' && homeFeedOverrideMode && typeof clearHomeOverrideMode === 'function') {
          clearHomeOverrideMode();
        }
        if (homeFilterBar) homeFilterBar.classList.add('hidden');
        renderChipBar();
        renderAllViews();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  });

  // =================================================================
  // 14. YouTube ログイン連携 & フィード更新
  // =================================================================
  const authLoggedOutView = document.getElementById('authLoggedOutView');
  const authLoggedInView = document.getElementById('authLoggedInView');
  const modalUserAvatar = document.getElementById('modalUserAvatar');
  const modalUserName = document.getElementById('modalUserName');
  const modalUserEmail = document.getElementById('modalUserEmail');
  const modalChannelsCount = document.getElementById('modalChannelsCount');
  const modalRecommendStatus = document.getElementById('modalRecommendStatus');

  function switchAccountTab(tabName = 'youtube') {
    if (typeof refreshDriveSyncUI === 'function') {
      refreshDriveSyncUI();
    }
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    if (tabName === 'drive') {
      const drivePanel = document.getElementById('accountTabDrive');
      if (drivePanel && typeof drivePanel.scrollIntoView === 'function') {
        drivePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  function openAuthModal(initialTab = 'youtube') {
    if (typeof openSettingsModal === 'function') {
      openSettingsModal('account');
      switchAccountTab(initialTab);
    }
  }

  function closeAuthModal() {
    if (typeof closeSettingsModal === 'function') {
      closeSettingsModal();
    }
  }

  if (menuAccountSettingBtn) {
    menuAccountSettingBtn.addEventListener('click', () => {
      closeSettingsMenu(true);
      openAuthModal();
    });
  }
  if (authModalCloseBtn) {
    authModalCloseBtn.addEventListener('click', closeAuthModal);
  }
  if (authModal) {
    authModal.addEventListener('click', (e) => {
      if (e.target === authModal) closeAuthModal();
    });
  }

  let currentYtAccount = { isLoggedIn: false, userName: '', userEmail: '' };

  function applyYouTubeAccountState(account) {
    if (account && account.isLoggedIn) {
      currentYtAccount = {
        isLoggedIn: true,
        userName: account.userName || '',
        userEmail: account.userEmail || ''
      };
      if (authLoggedOutView) authLoggedOutView.classList.add('hidden');
      if (authLoggedInView) authLoggedInView.classList.remove('hidden');

      const displayName = account.userName || 'YouTube連携ユーザー';
      if (modalUserName) modalUserName.textContent = displayName;
      if (modalUserEmail) modalUserEmail.textContent = account.userEmail || 'Vivaldiブラウザ同期中';
      if (modalUserAvatar && account.userAvatar) {
        modalUserAvatar.src = account.userAvatar;
      }

      if (modalChannelsCount) {
        const count = account.channelsCount || 0;
        modalChannelsCount.textContent = count > 0 ? `${count} チャンネル` : '連携完了';
      }
      if (modalRecommendStatus) {
        modalRecommendStatus.textContent = '同期アクティブ';
      }

      if (menuAuthStatusBadge) {
        menuAuthStatusBadge.textContent = 'YT';
        menuAuthStatusBadge.className = 'text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-mono font-medium';
        menuAuthStatusBadge.title = `${displayName} のYouTubeデータを同期中`;
      }
    } else {
      if (authLoggedOutView) authLoggedOutView.classList.remove('hidden');
      if (authLoggedInView) authLoggedInView.classList.add('hidden');

      if (menuAuthStatusBadge) {
        menuAuthStatusBadge.textContent = 'YT未';
        menuAuthStatusBadge.className = 'text-[9px] px-1.5 py-0.5 rounded-full bg-lenval-surface dark:bg-stone-800 border border-lenval-border dark:border-stone-700 text-stone-500 font-mono';
        menuAuthStatusBadge.title = 'YouTube未連携 (Vivaldiでログインすると自動同期されます)';
      }
    }
    if (typeof updateDriveMismatchWarningUI === 'function') updateDriveMismatchWarningUI();
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function triggerYouTubeSync(silent = false) {
    const refreshBtn = document.getElementById('authRefreshRecBtn');
    const originalBtnHtml = refreshBtn ? refreshBtn.innerHTML : '';
    if (!silent && refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.innerHTML = '<i data-lucide="refresh-cw" class="w-4 h-4 animate-spin"></i><span>同期中...</span>';
      if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'SYNC_YOUTUBE_SESSION' }, (response) => {
        if (response && response.success) {
          if (response.data) applyYouTubeAccountState(response.data);
          if (Array.isArray(response.chips) && response.chips.length > 0) {
            currentYtChips = response.chips;
          }
          if (Array.isArray(response.videos) && response.videos.length > 0) {
            currentRealVideos = response.videos;
          }
          if (response.continuation) {
            homeContinuationToken = response.continuation;
          }
          resetFeedPagination();
          if (currentDataMode === 'real') {
            renderChipBar();
            renderAllViews();
          }
        }
        if (!silent && refreshBtn) {
          refreshBtn.disabled = false;
          if (response && response.success && response.data && response.data.isLoggedIn) {
            refreshBtn.innerHTML = '<i data-lucide="check" class="w-4 h-4 text-emerald-600"></i><span>同期完了</span>';
          } else {
            refreshBtn.innerHTML = originalBtnHtml;
          }
          if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
          setTimeout(() => {
            if (refreshBtn) {
              refreshBtn.innerHTML = originalBtnHtml;
              if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
            }
          }, 2000);
        }
      });
    } else {
      const dummyAccount = {
        isLoggedIn: true,
        userName: 'YouTubeユーザー (ローカル)',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        syncedAt: new Date().toISOString()
      };
      applyYouTubeAccountState(dummyAccount);
      if (!silent && refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.innerHTML = originalBtnHtml;
      }
    }
  }

  const authQuickLoginBtn = document.getElementById('authQuickLoginBtn');
  if (authQuickLoginBtn) authQuickLoginBtn.addEventListener('click', () => triggerYouTubeSync(false));

  const authRefreshRecBtn = document.getElementById('authRefreshRecBtn');
  if (authRefreshRecBtn) authRefreshRecBtn.addEventListener('click', () => triggerYouTubeSync(false));

  function executeRefreshFeed(btn) {
    if (!btn) return;
    const icon = btn.querySelector('svg, i');
    if (icon) icon.classList.add('animate-spin');
    btn.disabled = true;
    chipFeedCache.clear();

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      const chipsList = currentYtChips.length > 0 ? currentYtChips : DEFAULT_YOUTUBE_CHIPS;
      const activeChip = chipsList.find(c => c.label === activeChipLabel);
      if (activeChip && !activeChip.isAll && (activeChip.token || activeChip.browseId) && currentDataMode === 'real') {
        chrome.runtime.sendMessage({
          action: 'FETCH_YOUTUBE_CHIP_FEED',
          token: activeChip.token,
          label: activeChip.label,
          isAll: false,
          browseId: activeChip.browseId,
          params: activeChip.params
        }, (response) => {
          btn.disabled = false;
          const curIcon = btn.querySelector('svg, i');
          if (curIcon) curIcon.classList.remove('animate-spin');
          if (response && response.success && Array.isArray(response.videos) && response.videos.length > 0) {
            chipFeedCache.set(activeChip.label, response.videos);
            chipContinuationMap.set(activeChip.label, response.continuation || null);
            currentChipVideos = response.videos;
            resetFeedPagination();
            renderAllViews();
            showToast(`「${activeChip.label}」を更新しました`);
          }
        });
      } else {
        chrome.runtime.sendMessage({ action: 'SYNC_YOUTUBE_SESSION' }, (response) => {
          btn.disabled = false;
          const curIcon = btn.querySelector('svg, i');
          if (curIcon) curIcon.classList.remove('animate-spin');
          if (response && response.success) {
            if (response.data) applyYouTubeAccountState(response.data);
            if (Array.isArray(response.chips) && response.chips.length > 0) {
              currentYtChips = response.chips;
            }
            if (Array.isArray(response.videos) && response.videos.length > 0) {
              currentRealVideos = response.videos;
            }
            homeContinuationToken = response.continuation || null;
            resetFeedPagination();
            if (currentDataMode === 'real') {
              renderChipBar();
              renderAllViews();
            }
            showToast('YouTubeフィードを更新しました');
          }
        });
      }
    } else {
      setTimeout(() => {
        btn.disabled = false;
        const curIcon = btn.querySelector('svg, i');
        if (curIcon) curIcon.classList.remove('animate-spin');
        renderAllViews();
        showToast('一覧を更新しました');
      }, 400);
    }
  }

  // 各ビューの一覧更新ボタン (.refresh-feed-trigger)
  document.querySelectorAll('.refresh-feed-trigger').forEach((btn) => {
    btn.addEventListener('click', () => executeRefreshFeed(btn));
  });

  // ホーム右端「一覧更新」ボタン（シングルクリックで一覧更新 / ダブルクリックでツール開閉）
  const homeRefreshFeedBtn = document.getElementById('refreshFeedBtn');
  const homeToolsDrawer = document.getElementById('homeToolsDrawer');
  if (homeRefreshFeedBtn) {
    let refreshBtnClickTimer = null;
    const toggleToolsDrawer = () => {
      if (refreshBtnClickTimer) {
        clearTimeout(refreshBtnClickTimer);
        refreshBtnClickTimer = null;
      }
      if (homeToolsDrawer) homeToolsDrawer.classList.toggle('hidden');
    };
    homeRefreshFeedBtn.addEventListener('click', (e) => {
      if (e.detail === 2) {
        toggleToolsDrawer();
        return;
      }
      if (e.detail > 2) return;
      if (refreshBtnClickTimer) clearTimeout(refreshBtnClickTimer);
      refreshBtnClickTimer = setTimeout(() => {
        refreshBtnClickTimer = null;
        executeRefreshFeed(homeRefreshFeedBtn);
      }, 400);
    });
  }

  function updateHomeFilterButtonsUI() {
    const watchedBtn = document.getElementById('homeHideWatchedBtn');
    const membersBtn = document.getElementById('homeHideMembersBtn');
    if (watchedBtn) {
      watchedBtn.className = hideWatchedVideos
        ? 'h-7 px-2.5 rounded-full border border-emerald-600 bg-emerald-600 text-white text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap'
        : 'h-7 px-2.5 rounded-full border border-lenval-border dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-lenval-surface dark:hover:bg-stone-800 text-[11px] font-medium text-lenval-dark dark:text-stone-200 transition-colors cursor-pointer whitespace-nowrap';
    }
    if (membersBtn) {
      membersBtn.className = hideMembersOnlyVideos
        ? 'h-7 px-2.5 rounded-full border border-emerald-600 bg-emerald-600 text-white text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap'
        : 'h-7 px-2.5 rounded-full border border-lenval-border dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-lenval-surface dark:hover:bg-stone-800 text-[11px] font-medium text-lenval-dark dark:text-stone-200 transition-colors cursor-pointer whitespace-nowrap';
    }
  }

  const homeHideWatchedBtn = document.getElementById('homeHideWatchedBtn');
  if (homeHideWatchedBtn) {
    homeHideWatchedBtn.addEventListener('click', () => {
      hideWatchedVideos = !hideWatchedVideos;
      try { localStorage.setItem('tubeFolio_hide_watched', hideWatchedVideos ? '1' : '0'); } catch (_) {}
      updateHomeFilterButtonsUI();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
      renderAllViews();
    });
  }

  const homeHideMembersBtn = document.getElementById('homeHideMembersBtn');
  if (homeHideMembersBtn) {
    homeHideMembersBtn.addEventListener('click', () => {
      hideMembersOnlyVideos = !hideMembersOnlyVideos;
      try { localStorage.setItem('tubeFolio_hide_members', hideMembersOnlyVideos ? '1' : '0'); } catch (_) {}
      updateHomeFilterButtonsUI();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
      renderAllViews();
    });
  }
  updateHomeFilterButtonsUI();

  const authLogoutBtn = document.getElementById('authLogoutBtn');
  if (authLogoutBtn) {
    authLogoutBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.remove(['tubeFolio_youtube_account'], () => {
          applyYouTubeAccountState(null);
          showToast('YouTubeの同期連携を解除しました');
        });
      } else {
        applyYouTubeAccountState(null);
        showToast('YouTubeの同期連携を解除しました');
      }
    });
  }

  // 初期ロード時にストレージからアカウント・動画・チップ・再生設定を復元
  // キャッシュが既にある場合は即1回描画で完了し、リロード後に勝手に一覧を再リロードしない
  if (isExtensionEnv) {
    chrome.storage.local.get(
      ['tubeFolio_youtube_account', 'tubeFolio_real_videos', 'tubeFolio_yt_chips', 'tubeFolio_custom_videos', 'tubeFolio_playback_mode', 'tubeFolio_mobile_playback_mode', 'tubeFolio_cache_version', 'tubeFolio_home_continuation', 'tubeFolio_video_cols', 'tubeFolio_shorts_cols'],
      (result) => {
        if (result && result.tubeFolio_playback_mode) {
          applyPlaybackMode(result.tubeFolio_playback_mode, false);
        }
        if (result && result.tubeFolio_mobile_playback_mode) {
          applyMobilePlaybackMode(result.tubeFolio_mobile_playback_mode, false);
        }
        if (result && (result.tubeFolio_video_cols || result.tubeFolio_shorts_cols)) {
          applyGridColumns(
            result.tubeFolio_video_cols || currentVideoCols,
            result.tubeFolio_shorts_cols || currentShortsCols,
            false
          );
        }
        if (result && result.tubeFolio_youtube_account) {
          applyYouTubeAccountState(result.tubeFolio_youtube_account);
        }
        if (result && Array.isArray(result.tubeFolio_yt_chips) && result.tubeFolio_yt_chips.length > 0) {
          currentYtChips = result.tubeFolio_yt_chips;
        }
        if (result && Array.isArray(result.tubeFolio_real_videos) && result.tubeFolio_real_videos.length > 0) {
          const isLegacySearchCache = result.tubeFolio_real_videos.every(v => v.category === 'architecture');
          if (!isLegacySearchCache) {
            currentRealVideos = result.tubeFolio_real_videos;
          }
        }
        if (result && result.tubeFolio_home_continuation) {
          homeContinuationToken = result.tubeFolio_home_continuation;
        }
        if (result && Array.isArray(result.tubeFolio_custom_videos)) {
          customVideos = result.tubeFolio_custom_videos;
        }
        if (typeof initDriveSync === 'function') initDriveSync();

        const hasCachedVideos = currentRealVideos.length > 0;
        const hasTokenizedChips = currentYtChips.some(c => !!c.token);
        const isCacheCurrent = result && result.tubeFolio_cache_version === 3;

        if ((hasCachedVideos && isCacheCurrent) || currentDataMode === 'dummy') {
          isInitialSyncing = false;
          applyDataMode(currentDataMode);

          // 動画キャッシュはあるがトークン付きチップだけ未取得の場合、チップとアカウントのみ裏で補完（一覧は再描画しない）
          if (!hasTokenizedChips && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ action: 'SYNC_YOUTUBE_SESSION' }, (response) => {
              if (response && response.success) {
                if (response.data) applyYouTubeAccountState(response.data);
                if (response.continuation && !homeContinuationToken) {
                  homeContinuationToken = response.continuation;
                }
                if (Array.isArray(response.chips) && response.chips.length > 0) {
                  currentYtChips = response.chips;
                  if (currentDataMode === 'real') renderChipBar();
                }
              }
            });
          }
        } else {
          // キャッシュが空、またはv3未満の旧キャッシュのときのみ1回取得して描画
          isInitialSyncing = !hasCachedVideos;
          if (hasCachedVideos && !isCacheCurrent) {
            currentRealVideos = [];
            isInitialSyncing = true;
          }
          applyDataMode(currentDataMode);

          if (chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ action: 'SYNC_YOUTUBE_SESSION' }, (response) => {
              isInitialSyncing = false;
              if (response && response.success) {
                if (response.data) applyYouTubeAccountState(response.data);
                if (Array.isArray(response.chips) && response.chips.length > 0) {
                  currentYtChips = response.chips;
                }
                if (Array.isArray(response.videos) && response.videos.length > 0) {
                  currentRealVideos = response.videos;
                }
                if (response.continuation) {
                  homeContinuationToken = response.continuation;
                }
              }
              if (currentDataMode === 'real') {
                renderChipBar();
                renderAllViews();
              }
            });
          } else {
            isInitialSyncing = false;
            renderAllViews();
          }
        }
      }
    );

    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        if (changes.tubeFolio_yt_chips && Array.isArray(changes.tubeFolio_yt_chips.newValue) && changes.tubeFolio_yt_chips.newValue.length > 0) {
          const hadTokens = currentYtChips.some(c => !!c.token);
          if (!hadTokens) {
            currentYtChips = changes.tubeFolio_yt_chips.newValue;
            if (currentDataMode === 'real') renderChipBar();
          }
        }
      });
    }
  } else {
    applyDataMode(currentDataMode);
  }

  // =================================================================
  // 15. 動画追加 (クイック追加 / Vivaldiアクティブタブ連動)
  // =================================================================
  function addVideoItem(videoId, title, channel) {
    const newItem = {
      id: videoId,
      title: title || `追加された動画 (${videoId})`,
      channel: channel || 'User Import',
      category: 'architecture',
      categoryLabel: '新着インポート',
      duration: '',
      publishedText: '1秒前',
      addedAt: new Date().toISOString(),
      status: 'unwatched',
      isRecommended: false,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
    };
    customVideos = [newItem, ...customVideos.filter(v => v.id !== videoId)];

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ tubeFolio_custom_videos: customVideos }).catch(() => {});
    }
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('customVideos');
    renderAllViews();
  }

  const quickAddVideoBtn = document.getElementById('quickAddVideoBtn');
  if (quickAddVideoBtn) {
    quickAddVideoBtn.addEventListener('click', () => {
      const input = document.getElementById('quickAddUrlInput');
      const val = input ? input.value.trim() : '';
      if (!val) {
        showToast('YouTubeの動画URLまたはIDを入力してください');
        return;
      }
      const match = val.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
      const videoId = match ? match[1] : (val.length === 11 ? val : 'L_LUpnjgPso');
      addVideoItem(videoId, `追加された動画 (${videoId})`, 'User Import');
      if (input) input.value = '';
      showToast(`動画 ID: ${videoId} を追加しました`);
    });
  }

  const importTabBtn = document.getElementById('importTabBtn');
  if (importTabBtn) {
    importTabBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs && tabs[0]) {
            const url = tabs[0].url || '';
            const idMatch = url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
            if (idMatch) {
              const videoId = idMatch[1];
              const title = (tabs[0].title || 'YouTube Video').replace(' - YouTube', '');
              addVideoItem(videoId, title, 'Vivaldi Active Tab');
              showToast(`「${title}」を保存しました`);
            } else {
              showToast('YouTube動画ページを開いた状態で再度お試しください');
            }
          }
        });
      } else {
        addVideoItem('L_LUpnjgPso', 'Vivaldiアクティブタブの動画（テスト）', 'Vivaldi Tab');
        showToast('現在開いているタブから動画を取り込みました');
      }
    });
  }


  // =================================================================
  // 15b. フォルダ機能 (登録チャンネルをフォルダ分けして管理 / PocketTube参考)
  // =================================================================
  const FOLDER_COLORS = ['#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#78716C'];
  const FOLDER_ICONS = ['folder', 'star', 'heart', 'flame', 'music', 'gamepad-2', 'graduation-cap', 'briefcase'];

  // フォルダアイコン描画ヘルパー（PNG画像設定時は背景透明で表示）
  function renderFolderIconHtml(folder, boxClass, iconClass) {
    if (folder && folder.iconImage && String(folder.iconImage).startsWith('data:image/')) {
      return `<span class="${boxClass} flex items-center justify-center flex-shrink-0 overflow-hidden" style="background-color:transparent"><img src="${escapeHtml(folder.iconImage)}" alt="" class="w-full h-full object-contain"></span>`;
    }
    const color = escapeHtml((folder && folder.color) || '#78716C');
    const icon = escapeHtml((folder && folder.icon) || 'folder');
    return `<span class="${boxClass} flex items-center justify-center flex-shrink-0 text-white" style="background-color:${color}"><i data-lucide="${icon}" class="${iconClass}"></i></span>`;
  }

  // 画像ファイル/Blobを透過PNG（最大128x128）のData URLに変換
  function resizePngToDataUrl(fileOrBlob, maxSize = 128) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('画像として解析できませんでした'));
        img.onload = () => {
          const w = img.naturalWidth || img.width || maxSize;
          const h = img.naturalHeight || img.height || maxSize;
          const scale = Math.min(1, maxSize / Math.max(w, h));
          const tw = Math.max(1, Math.round(w * scale));
          const th = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = tw;
          canvas.height = th;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, tw, th);
          ctx.drawImage(img, 0, 0, tw, th);
          resolve(canvas.toDataURL('image/png'));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(fileOrBlob);
    });
  }

  const viewFolder = document.getElementById('viewFolder');
  const folderSidebar = document.getElementById('folderSidebar');
  const folderVideosPane = document.getElementById('folderVideosPane');
  const folderManageView = document.getElementById('folderManageView');
  const folderNavDropdown = document.getElementById('folderNavDropdown');
  const folderNavList = document.getElementById('folderNavList');
  const homeFilterBar = document.getElementById('homeFilterBar');
  const folderListContainer = document.getElementById('folderListContainer');
  const folderEmptyState = document.getElementById('folderEmptyState');
  const folderDetail = document.getElementById('folderDetail');
  const folderStatus = document.getElementById('folderStatus');
  const folderVideoGrid = document.getElementById('folderVideoGrid');
  const folderEditModal = document.getElementById('folderEditModal');
  const folderChannelPicker = document.getElementById('folderChannelPicker');
  const folderQuickAddMenu = document.getElementById('folderQuickAddMenu');
  const folderRowMenu = document.getElementById('folderRowMenu');

  let folders = [];
  let folderIconsCache = {};

  function extractFolderIconsMap(list) {
    const map = {};
    (Array.isArray(list) ? list : []).forEach(f => {
      if (f && f.id && typeof f.iconImage === 'string' && f.iconImage.startsWith('data:image/')) {
        map[f.id] = f.iconImage;
      }
    });
    return map;
  }

  function hydrateFolderIcons(list, iconsMap) {
    const map = iconsMap && typeof iconsMap === 'object' ? iconsMap : {};
    return (Array.isArray(list) ? list : []).map(f => {
      if (!f || !f.id) return f;
      if (typeof f.iconImage === 'string' && f.iconImage.startsWith('data:image/')) {
        return f;
      }
      if (typeof map[f.id] === 'string' && map[f.id].startsWith('data:image/')) {
        return { ...f, iconImage: map[f.id] };
      }
      return f;
    });
  }

  function saveFoldersToLocalStorage(list) {
    try {
      const lite = (Array.isArray(list) ? list : []).map(f => {
        if (!f || !f.iconImage) return f;
        const { iconImage, ...rest } = f;
        return rest;
      });
      localStorage.setItem('tubeFolio_folders', JSON.stringify(lite));
    } catch (_) {}
  }

  try {
    const raw = JSON.parse(localStorage.getItem('tubeFolio_folders') || '[]');
    if (Array.isArray(raw)) folders = raw.filter(f => f && f.id && f.name);
    folders.forEach(f => { if (!Array.isArray(f.channelIds)) f.channelIds = []; });
    folderIconsCache = extractFolderIconsMap(folders);
  } catch (e) {}

  function saveFolders() {
    folderIconsCache = extractFolderIconsMap(folders);
    saveFoldersToLocalStorage(folders);
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({
        tubeFolio_folders: folders,
        tubeFolio_folder_icons: folderIconsCache
      }).catch(() => {});
    }
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('folders');
  }

  if (isExtensionEnv && chrome.storage && chrome.storage.local) {
    // 起動時は chrome.storage.local を正本として読み込み、localStorage 由来の不完全データで上書きしない
    chrome.storage.local.get(['tubeFolio_folders', 'tubeFolio_folder_icons'], (res) => {
      if (res && res.tubeFolio_folder_icons && typeof res.tubeFolio_folder_icons === 'object' && !Array.isArray(res.tubeFolio_folder_icons)) {
        folderIconsCache = { ...folderIconsCache, ...res.tubeFolio_folder_icons };
      }
      if (res && Array.isArray(res.tubeFolio_folders)) {
        folders = hydrateFolderIcons(
          res.tubeFolio_folders.filter(f => f && f.id && f.name),
          folderIconsCache
        );
        folders.forEach(f => { if (!Array.isArray(f.channelIds)) f.channelIds = []; });
        folderIconsCache = extractFolderIconsMap(folders);
        saveFoldersToLocalStorage(folders);
        if (typeof renderFolderNavDropdown === 'function') renderFolderNavDropdown();
        if (isFolderPageActive && typeof renderFolderPage === 'function') {
          renderFolderPage();
          if (folderPageMode === 'manage' && typeof renderFolderManagePage === 'function') renderFolderManagePage();
        }
        if (typeof refreshDriveSyncUI === 'function') refreshDriveSyncUI();
      } else if (folders.length > 0) {
        // chrome.storage.local が未初期化の場合のみ初回マイグレーションを行う
        chrome.storage.local.set({
          tubeFolio_folders: folders,
          tubeFolio_folder_icons: folderIconsCache
        }).catch(() => {});
      }
    });
    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        let updated = false;
        if (changes.tubeFolio_folder_icons && changes.tubeFolio_folder_icons.newValue && typeof changes.tubeFolio_folder_icons.newValue === 'object') {
          folderIconsCache = { ...folderIconsCache, ...changes.tubeFolio_folder_icons.newValue };
          updated = true;
        }
        if (changes.tubeFolio_folders && Array.isArray(changes.tubeFolio_folders.newValue)) {
          folders = hydrateFolderIcons(changes.tubeFolio_folders.newValue, folderIconsCache);
          updated = true;
        } else if (updated) {
          folders = hydrateFolderIcons(folders, folderIconsCache);
        }
        if (updated) {
          saveFoldersToLocalStorage(folders);
          if (typeof renderFolderNavDropdown === 'function') renderFolderNavDropdown();
          if (isFolderPageActive && typeof renderFolderPage === 'function') renderFolderPage();
        }
      });
    }
  }

  let selectedFolderId = null;
  try { selectedFolderId = localStorage.getItem('tubeFolio_selected_folder') || null; } catch (e) {}
  let folderPageMode = 'videos';
  let folderTypeFilter = 'all';
  let folderLayout = 'grid';
  let folderChannelFilter = null;
  let folderSort = 'newest';
  let folderPeriodFilter = 'all';
  let collapsedFolderIds = new Set();
  try {
    const savedCollapsed = JSON.parse(localStorage.getItem('tubeFolio_collapsed_folders') || '[]');
    if (Array.isArray(savedCollapsed)) collapsedFolderIds = new Set(savedCollapsed);
  } catch (e) {}
  function saveCollapsedFolders() {
    try { localStorage.setItem('tubeFolio_collapsed_folders', JSON.stringify(Array.from(collapsedFolderIds))); } catch (e) {}
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
  }
  let folderVideos = [];
  let folderLoading = false;
  let folderLoadGen = 0;
  let subscribedChannels = [];
  let manageFolderFilter = 'all';
  let managePeriodFilter = 'all';
  let managePeriodTarget = 'overall';
  let manageSearchQuery = '';
  let manageSortKey = 'title';
  let manageSortAsc = true;
  let managePage = 1;
  let managePageSize = 50;
  let manageSelectedIds = new Set();
  let draggingChannelIds = [];
  let channelInsightsCache = {};
  const clearedInsightSkipHoverIds = new Set();
  let channelHoverSettings = { enabled: true, category: 'video', count: 4 };
  try {
    const savedHover = JSON.parse(localStorage.getItem('tubeFolio_channel_hover_settings') || 'null');
    if (savedHover && typeof savedHover === 'object') {
      if (typeof savedHover.enabled === 'boolean') channelHoverSettings.enabled = savedHover.enabled;
      if (['video', 'short', 'live', 'featured'].includes(savedHover.category)) channelHoverSettings.category = savedHover.category;
      const cnt = Number(savedHover.count);
      if (cnt >= 1 && cnt <= 6) channelHoverSettings.count = cnt;
      // 旧デフォルト(3件)から新デフォルト(4件)へ一度だけ移行
      if (!savedHover.v2 && cnt === 3) channelHoverSettings.count = 4;
    }
    channelHoverSettings.v2 = true;
  } catch (e) {}
  let isFetchingInsightsBatch = false;
  let stopInsightsBatchRequested = false;
  const folderVideoCache = new Map();
  const FOLDER_CACHE_TTL = 10 * 60 * 1000;

  function saveChannelHoverSettings() {
    try { localStorage.setItem('tubeFolio_channel_hover_settings', JSON.stringify(channelHoverSettings)); } catch (e) {}
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('channelHoverSettings');
  }

  function syncFolderHoverCardToggleUI() {
    const el = document.getElementById('settingsFolderHoverCardToggle');
    if (el) el.checked = channelHoverSettings.enabled !== false;
    const catEl = document.getElementById('hoverPreviewCategorySelect');
    if (catEl) catEl.value = channelHoverSettings.category || 'video';
    const cntEl = document.getElementById('hoverPreviewCountSelect');
    if (cntEl) cntEl.value = String(channelHoverSettings.count || 4);
  }

  const settingsFolderHoverCardToggleEl = document.getElementById('settingsFolderHoverCardToggle');
  if (settingsFolderHoverCardToggleEl) {
    settingsFolderHoverCardToggleEl.checked = channelHoverSettings.enabled !== false;
    settingsFolderHoverCardToggleEl.addEventListener('change', (e) => {
      channelHoverSettings.enabled = !!e.target.checked;
      saveChannelHoverSettings();
      if (!channelHoverSettings.enabled) {
        const hc = document.getElementById('channelHoverCard');
        if (hc) hc.classList.add('hidden');
      }
      showToast(channelHoverSettings.enabled ? 'フォルダ設定のチャンネルホバーメニューを表示します' : 'フォルダ設定のチャンネルホバーメニューを非表示にしました');
    });
  }

  function loadChannelInsightsCache() {
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return Promise.resolve();
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: 'GET_CHANNEL_INSIGHTS_CACHE' }, (res) => {
        if (res && res.success && res.insights && typeof res.insights === 'object') {
          channelInsightsCache = res.insights;
        }
        resolve();
      });
    });
  }
  if (isExtensionEnv) loadChannelInsightsCache();

  function matchesPeriodFilter(timestampMs, periodKey) {
    if (!periodKey || periodKey === 'all') return true;
    if (!timestampMs) return false;
    const days = (Date.now() - timestampMs) / 86400000;
    if (periodKey === '3d') return days <= 3;
    if (periodKey === '7d') return days <= 7;
    if (periodKey === '30d') return days <= 30;
    if (periodKey === '90d') return days <= 90;
    if (periodKey === '180d') return days <= 180;
    if (periodKey === '365d') return days <= 365;
    if (periodKey === 'over365d') return days > 365;
    return true;
  }

  function matchesAgeDaysFilter(days, periodKey) {
    if (!periodKey || periodKey === 'all') return true;
    if (days === null || days === undefined || isNaN(days)) return false;
    if (periodKey === '3d') return days <= 3;
    if (periodKey === '7d') return days <= 7;
    if (periodKey === '30d') return days <= 30;
    if (periodKey === '90d') return days <= 90;
    if (periodKey === '180d') return days <= 180;
    if (periodKey === '365d') return days <= 365;
    if (periodKey === 'over365d') return days > 365;
    return true;
  }

  function formatInsightDateCell(entry) {
    if (entry === undefined) return '<span class="text-[11px] text-lenval-muted/60 dark:text-stone-500">-</span>';
    if (entry === null) return '<span class="text-[11px] text-lenval-muted/70 dark:text-stone-500">なし</span>';
    if (entry.timestamp) {
      const d = new Date(entry.timestamp);
      const ymd = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
      const sub = entry.publishedText ? `<div class="text-[10px] text-lenval-muted dark:text-stone-400 truncate max-w-[110px]">${escapeHtml(entry.publishedText)}</div>` : '';
      return `<div class="font-mono text-[11px] leading-tight">${ymd}</div>${sub}`;
    }
    if (entry.publishedText) {
      return `<div class="text-[11px] text-lenval-muted dark:text-stone-300 truncate max-w-[110px]">${escapeHtml(entry.publishedText)}</div>`;
    }
    return '<span class="text-[11px] text-lenval-muted/70 dark:text-stone-500">なし</span>';
  }

  function genFolderId() { return 'f_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function getFolder(id) { return folders.find(f => f.id === id) || null; }

  function getFolderDescendantIds(id) {
    const out = [];
    (function walk(pid) {
      folders.filter(f => f.parentId === pid).forEach(c => { out.push(c.id); walk(c.id); });
    })(id);
    return out;
  }

  function getFolderChannelIds(folder) {
    const ids = new Set(folder.channelIds);
    getFolderDescendantIds(folder.id).forEach(did => {
      const d = getFolder(did);
      if (d) d.channelIds.forEach(c => ids.add(c));
    });
    return Array.from(ids);
  }

  function showFolderPage(on, mode) {
    isFolderPageActive = !!on;
    if (on && typeof showPlaylistPage === 'function' && isPlaylistPageActive) {
      showPlaylistPage(false);
    }
    if (mode) folderPageMode = mode;
    if (viewFolder) {
      viewFolder.classList.toggle('hidden', !on);
      const isManage = on && folderPageMode === 'manage';
      viewFolder.classList.toggle('grid', isManage);
      viewFolder.classList.toggle('grid-cols-1', isManage);
      viewFolder.classList.toggle('lg:grid-cols-[260px_1fr]', isManage);
      viewFolder.classList.toggle('gap-6', isManage);
      viewFolder.classList.toggle('items-start', isManage);
    }
    if (folderSidebar) folderSidebar.classList.toggle('hidden', !(on && folderPageMode === 'manage'));
    if (folderVideosPane) folderVideosPane.classList.toggle('hidden', !(on && folderPageMode === 'videos'));
    if (folderManageView) folderManageView.classList.toggle('hidden', !(on && folderPageMode === 'manage'));
    if (homeFilterBar) homeFilterBar.classList.toggle('hidden', !!on);
    if (on) {
      const searchStatusBarEl = document.getElementById('homeSearchStatusBar');
      if (searchStatusBarEl) searchStatusBarEl.classList.add('hidden');
      if (viewCinematic) viewCinematic.classList.add('hidden');
      if (viewLibrary) viewLibrary.classList.add('hidden');
      if (feedLoadMoreSentinel) feedLoadMoreSentinel.classList.add('hidden');
    } else {
      switchHomeView(currentViewMode);
    }
  }

  function renderFolderNavTree(parentId, depth) {
    return folders.filter(f => (f.parentId || null) === parentId).map(f => {
      const cnt = getFolderChannelIds(f).length;
      const sel = isFolderPageActive && folderPageMode === 'videos' && f.id === selectedFolderId;
      return `<button type="button" data-nav-folder-id="${escapeHtml(f.id)}" class="w-full flex items-center gap-2 pr-2.5 py-1.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${sel ? 'bg-stone-100 dark:bg-stone-800 font-semibold' : 'hover:bg-stone-100 dark:hover:bg-stone-800'}" style="padding-left:${10 + depth * 14}px">
        ${renderFolderIconHtml(f, 'w-5 h-5 rounded-md', 'w-3 h-3')}
        <span class="flex-1 min-w-0 truncate">${escapeHtml(f.name)}</span>
        <span class="text-[10px] text-lenval-muted dark:text-stone-400 font-mono">${cnt}</span>
      </button>${renderFolderNavTree(f.id, depth + 1)}`;
    }).join('');
  }

  function renderFolderNavDropdown() {
    if (!folderNavList) return;
    folderNavList.innerHTML = renderFolderNavTree(null, 0) || '<p class="px-3 py-3 text-[11px] text-lenval-muted dark:text-stone-400">フォルダがありません</p>';
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  let folderNavPinned = false;
  let playlistNavPinned = false;
  let isPlaylistDropdownDragging = false;

  function toggleFolderNavDropdown(forceState) {
    if (!folderNavDropdown) return;
    const willOpen = typeof forceState === 'boolean' ? forceState : folderNavDropdown.classList.contains('hidden');
    if (!willOpen) folderNavPinned = false;
    folderNavDropdown.classList.toggle('hidden', !willOpen);
    if (willOpen) renderFolderNavDropdown();
  }

  function setupNavDropdownHover(dropdownEl, toggleFn, otherToggleFn, isPinnedFn, isDraggingFn) {
    const container = dropdownEl && dropdownEl.parentElement;
    if (!container) return;
    let closeTimer = null;
    container.addEventListener('pointerenter', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      if (typeof otherToggleFn === 'function') otherToggleFn(false);
      if (typeof closeSettingsMenu === 'function') closeSettingsMenu(true);
      toggleFn(true);
    });
    container.addEventListener('dragover', () => {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    });
    container.addEventListener('pointerleave', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (typeof isPinnedFn === 'function' && isPinnedFn()) return;
      if (typeof isDraggingFn === 'function' && isDraggingFn()) return;
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        if (typeof isPinnedFn === 'function' && isPinnedFn()) return;
        if (typeof isDraggingFn === 'function' && isDraggingFn()) return;
        toggleFn(false);
      }, 150);
    });
  }
  setupNavDropdownHover(folderNavDropdown, toggleFolderNavDropdown, () => {
    if (typeof togglePlaylistNavDropdown === 'function') togglePlaylistNavDropdown(false);
  }, () => folderNavPinned);
  setTimeout(() => {
    if (typeof playlistNavDropdown !== 'undefined' && typeof togglePlaylistNavDropdown === 'function') {
      setupNavDropdownHover(playlistNavDropdown, togglePlaylistNavDropdown, toggleFolderNavDropdown, () => playlistNavPinned, () => isPlaylistDropdownDragging);
    }
  }, 0);

  function setFolderNavActive() {
    navLinks.forEach(l => {
      const isF = l.getAttribute('data-nav-type') === 'folder';
      l.classList.toggle('font-bold', isF);
      l.classList.toggle('text-black', isF);
      l.classList.toggle('dark:text-white', isF);
      l.classList.toggle('text-lenval-dark/90', !isF);
      l.classList.toggle('dark:text-stone-200', !isF);
    });
  }

  function openFolderVideosMode(folderId) {
    isBookmarkNavActive = false;
    setFolderNavActive();
    showFolderPage(true, 'videos');
    openFolder(folderId || selectedFolderId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function openFolderManageMode() {
    isBookmarkNavActive = false;
    setFolderNavActive();
    showFolderPage(true, 'manage');
    renderFolderPage();
    await getSubscribedChannels(false);
    renderFolderManagePage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---- 登録チャンネル一覧 ----
  function buildFallbackChannels() {
    const names = new Map();
    [...customVideos, ...currentRealVideos, ...DUMMY_VIDEOS].forEach(v => {
      if (v && v.channel && !/^YouTube( Shorts)?$/.test(v.channel) && !names.has(v.channel)) {
        names.set(v.channel, { id: 'name:' + v.channel, title: v.channel, avatar: v.channelAvatar || '' });
      }
    });
    return Array.from(names.values());
  }

  function getSubscribedChannels(force) {
    const useExt = isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage;
    if (!useExt) return Promise.resolve(buildFallbackChannels());
    return new Promise((resolve) => {
      const done = (list) => {
        subscribedChannels = list && list.length ? list : buildFallbackChannels();
        resolve(subscribedChannels);
      };
      const fetchRemote = () => {
        chrome.runtime.sendMessage({ action: 'FETCH_SUBSCRIBED_CHANNELS' }, (res) => {
          if (chrome.runtime.lastError || !res || !res.success) { done([]); return; }
          done(res.channels);
        });
      };
      if (force) { fetchRemote(); return; }
      chrome.storage.local.get(['tubeFolio_subscribed_channels'], (r) => {
        const cached = r && r.tubeFolio_subscribed_channels;
        if (Array.isArray(cached) && cached.length) done(cached); else fetchRemote();
      });
    });
  }

  const RESOLVED_CHANNELS_KEY = 'tubeFolio_resolved_channels_v1';
  const resolvedChannelInfoMap = new Map();
  try {
    const rawRc = localStorage.getItem(RESOLVED_CHANNELS_KEY);
    if (rawRc) {
      const parsedRc = JSON.parse(rawRc);
      if (parsedRc && typeof parsedRc === 'object') {
        Object.entries(parsedRc).forEach(([k, v]) => {
          if (k && v && v.title) resolvedChannelInfoMap.set(k, v);
        });
      }
    }
  } catch (_) {}
  function saveResolvedChannelInfoMap() {
    try {
      const obj = {};
      resolvedChannelInfoMap.forEach((v, k) => { obj[k] = v; });
      localStorage.setItem(RESOLVED_CHANNELS_KEY, JSON.stringify(obj));
    } catch (_) {}
  }
  const resolvingChannelIds = new Set();

  function ensureResolveChannelNames(ids) {
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage || !Array.isArray(ids)) return;
    const targets = ids.filter(id => id && String(id).startsWith('UC') && !resolvedChannelInfoMap.has(id) && !resolvingChannelIds.has(id));
    if (targets.length === 0) return;
    targets.slice(0, 15).forEach((chId) => {
      resolvingChannelIds.add(chId);
      chrome.runtime.sendMessage({ action: 'RESOLVE_YT_CHANNEL_NAME', handleOrUrl: `/channel/${chId}` }, (res) => {
        resolvingChannelIds.delete(chId);
        if (res && res.success && res.name) {
          resolvedChannelInfoMap.set(chId, { id: chId, title: res.name, avatar: res.avatar || '' });
          saveResolvedChannelInfoMap();
          if (isFolderPageActive) {
            if (folderPageMode === 'manage') renderFolderManagePage();
            else {
              const f = selectedFolderId ? getFolder(selectedFolderId) : null;
              if (f) renderFolderChips(f);
            }
          }
        }
      });
    });
  }

  function findChannelInfo(channelId) {
    const sub = subscribedChannels.find(c => c.id === channelId);
    if (sub) return sub;
    if (resolvedChannelInfoMap.has(channelId)) return resolvedChannelInfoMap.get(channelId);
    const pool = [...(Array.isArray(folderVideos) ? folderVideos : []), ...(Array.isArray(currentRealVideos) ? currentRealVideos : []), ...(Array.isArray(customVideos) ? customVideos : [])];
    const hit = pool.find(v => v && v.channelId === channelId && v.channel && v.channel !== channelId && v.channel !== 'YouTube');
    if (hit) {
      const info = { id: channelId, title: hit.channel, avatar: hit.channelAvatar || '' };
      resolvedChannelInfoMap.set(channelId, info);
      return info;
    }
    return null;
  }

  function folderChannelAvatarHtml(ch, size) {
    const sz = size || 'w-7 h-7';
    const title = (ch && ch.title) || '?';
    if (ch && ch.avatar) {
      return `<img src="${escapeHtml(ch.avatar)}" alt="" class="${sz} rounded-full object-cover flex-shrink-0 bg-stone-800">`;
    }
    return `<span class="${sz} rounded-full flex-shrink-0 flex items-center justify-center text-white text-[10px] font-semibold" style="background-color:${getChannelAvatarBg(title)}">${escapeHtml(title.trim().charAt(0).toUpperCase() || '?')}</span>`;
  }

  // ---- フォルダ動画の取得 ----
  function localVideosForChannelName(name) {
    const seen = new Set();
    return [...customVideos, ...currentRealVideos, ...DUMMY_VIDEOS].filter(v => {
      if (!v || v.channel !== name || seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
  }

  function fetchVideosForChannel(chId, force) {
    const cached = folderVideoCache.get(chId);
    if (!force && cached && Date.now() - cached.fetchedAt < FOLDER_CACHE_TTL) return Promise.resolve(cached.videos);
    if (chId.startsWith('name:')) {
      return Promise.resolve(localVideosForChannelName(chId.slice(5)));
    }
    const useExt = isExtensionEnv && currentDataMode === 'real' && chrome.runtime && chrome.runtime.sendMessage;
    if (!useExt) return Promise.resolve([]);
    const info = findChannelInfo(chId);
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: 'FETCH_CHANNEL_VIDEOS', channelId: chId, channelTitle: info ? info.title : '' }, (res) => {
        if (chrome.runtime.lastError || !res || !res.success) { resolve([]); return; }
        folderVideoCache.set(chId, { videos: res.videos || [], fetchedAt: Date.now() });
        resolve(res.videos || []);
      });
    });
  }

  async function loadFolderVideos(folder, force) {
    const gen = ++folderLoadGen;
    const chIds = getFolderChannelIds(folder);
    folderVideos = [];
    if (chIds.length === 0) { folderLoading = false; renderFolderVideos(); return; }
    folderLoading = true;
    renderFolderVideos();
    const results = [];
    let idx = 0;
    async function worker() {
      while (idx < chIds.length) {
        const my = chIds[idx++];
        const info = findChannelInfo(my);
        const vids = await fetchVideosForChannel(my, force);
        results.push(vids.map(v => Object.assign({}, v, {
          channelId: v.channelId || my,
          channelAvatar: v.channelAvatar || (info && info.avatar) || ''
        })));
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, chIds.length) }, worker));
    if (gen !== folderLoadGen) return;
    const seen = new Set();
    const merged = [];
    results.flat().forEach(v => { if (v && v.id && !seen.has(v.id)) { seen.add(v.id); merged.push(v); } });
    folderVideos = merged;
    folderLoading = false;
    renderFolderVideos();
  }

  // ---- フォルダ順序の並び替え ----
  function moveFolder(folderId, direction) {
    const f = getFolder(folderId);
    if (!f) return false;
    const pid = f.parentId || null;
    const siblings = folders.filter(x => (x.parentId || null) === pid);
    const idx = siblings.findIndex(x => x.id === folderId);
    if (idx < 0) return false;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= siblings.length) return false;

    const targetFolder = siblings[targetIdx];
    const fromIndex = folders.indexOf(f);
    const toIndex = folders.indexOf(targetFolder);
    if (fromIndex !== -1 && toIndex !== -1) {
      folders.splice(fromIndex, 1);
      folders.splice(toIndex, 0, f);
      saveFolders();
      renderFolderPage();
      renderFolderNavDropdown();
      showToast('フォルダの順番を変更しました');
      return true;
    }
    return false;
  }

  function reorderFolder(draggedId, targetId, position) {
    if (!draggedId || !targetId || draggedId === targetId) return;
    const dragged = getFolder(draggedId);
    const target = getFolder(targetId);
    if (!dragged || !target) return;

    const descendants = getFolderDescendantIds(draggedId);
    if (descendants.includes(targetId)) return;

    dragged.parentId = target.parentId || null;

    const fromIdx = folders.indexOf(dragged);
    if (fromIdx !== -1) {
      folders.splice(fromIdx, 1);
    }

    const targetIdx = folders.indexOf(target);
    if (targetIdx !== -1) {
      const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
      folders.splice(insertIdx, 0, dragged);
    } else {
      folders.push(dragged);
    }

    saveFolders();
    renderFolderPage();
    renderFolderNavDropdown();
    showToast('フォルダの順番を変更しました');
  }

  // フォルダを別のフォルダのサブフォルダ（またはルート）へ移動
  function moveFolderToParent(draggedId, targetParentId) {
    if (!draggedId || draggedId === targetParentId) return;
    const dragged = getFolder(draggedId);
    if (!dragged) return;
    const nextParentId = targetParentId || null;
    if (nextParentId) {
      const target = getFolder(nextParentId);
      if (!target) return;
      const descendants = getFolderDescendantIds(draggedId);
      if (descendants.includes(nextParentId)) return;
    }
    if ((dragged.parentId || null) === nextParentId) return;
    dragged.parentId = nextParentId;
    saveFolders();
    renderFolderPage();
    renderFolderNavDropdown();
    if (folderPageMode === 'manage') renderFolderManagePage();
    if (typeof renderAssistSettingsUI === 'function') renderAssistSettingsUI();
    showToast(nextParentId ? 'サブフォルダへ移動しました' : 'メインフォルダへ移動しました');
  }

  // ---- 描画 ----
  const SVG_GRIP_VERTICAL = '<svg class="w-3.5 h-3.5 text-lenval-muted cursor-grab flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>';
  const SVG_TREE_GRIP = '<svg class="folder-drag-handle w-3.5 h-3.5 text-stone-400 dark:text-stone-500 opacity-30 group-hover:opacity-100 hover:text-black dark:hover:text-white cursor-grab flex-shrink-0 transition-opacity" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>';
  const SVG_EXTERNAL_LINK = '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
  const SVG_BELL = '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  const SVG_BELL_RING = '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/><path d="M22 8c0-2.3-.8-4.3-2-6"/></svg>';
  const SVG_CHEVRON_RIGHT = '<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';
  const SVG_CHEVRON_DOWN = '<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  const SVG_MORE_VERTICAL = '<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>';

  function renderFolderTree(parentId, depth) {
    const list = folders.filter(f => (f.parentId || null) === parentId);
    return list.map((f, idx) => {
      const cnt = getFolderChannelIds(f).length;
      const sel = (folderPageMode === 'manage' ? manageFolderFilter === f.id : f.id === selectedFolderId) ? ' is-selected' : '';
      const hasChildren = folders.some(c => c.parentId === f.id);
      const isCollapsed = collapsedFolderIds.has(f.id);
      const toggleBtn = hasChildren
        ? `<button type="button" data-folder-toggle="${escapeHtml(f.id)}" class="w-4 h-4 rounded hover:bg-stone-200 dark:hover:bg-stone-700 flex items-center justify-center flex-shrink-0 cursor-pointer text-stone-400 hover:text-black dark:hover:text-white" title="${isCollapsed ? '開く' : '閉じる'}">${isCollapsed ? SVG_CHEVRON_RIGHT : SVG_CHEVRON_DOWN}</button>`
        : '<span class="w-4 h-4 flex-shrink-0"></span>';
      return `
        <div class="folder-row group flex items-center gap-1 pr-1.5 py-1.5 rounded-lg hover:bg-lenval-surface dark:hover:bg-stone-800 cursor-pointer select-none transition-colors${sel}" style="padding-left:${4 + depth * 12}px" draggable="true" data-folder-id="${escapeHtml(f.id)}" data-folder-select="${escapeHtml(f.id)}" data-folder-drop="${escapeHtml(f.id)}">
          <span title="ドラッグして並び替え・移動" class="inline-flex items-center">${SVG_TREE_GRIP}</span>
          ${toggleBtn}
          ${renderFolderIconHtml(f, 'w-5 h-5 rounded-md', 'w-3 h-3')}
          <span class="flex-1 min-w-0 truncate text-xs">${escapeHtml(f.name)}</span>
          <span class="text-[10px] text-lenval-muted dark:text-stone-400 font-mono">${cnt}</span>
          <button type="button" data-folder-menu="${escapeHtml(f.id)}" class="w-5 h-5 rounded-full opacity-0 group-hover:opacity-100 hover:bg-stone-200 dark:hover:bg-stone-700 flex items-center justify-center cursor-pointer" title="メニュー">${SVG_MORE_VERTICAL}</button>
        </div>${isCollapsed ? '' : renderFolderTree(f.id, depth + 1)}`;
    }).join('');
  }

  function getOrderedFolderTreeList() {
    const folderIdSet = new Set(folders.map(f => f && f.id).filter(Boolean));
    const ordered = [];
    const visited = new Set();
    const walk = (parentId, depth) => {
      folders
        .filter(f => (f.parentId && folderIdSet.has(f.parentId) ? f.parentId : null) === parentId)
        .forEach((f) => {
          if (visited.has(f.id)) return;
          visited.add(f.id);
          ordered.push({ folder: f, depth });
          walk(f.id, depth + 1);
        });
    };
    walk(null, 0);
    folders.forEach((f) => {
      if (f && f.id && !visited.has(f.id)) ordered.push({ folder: f, depth: 0 });
    });
    return ordered;
  }

  function buildFolderTreeOptionsHtml(selectedId = '', extraFirstOptionHtml = '') {
    const opts = getOrderedFolderTreeList().map(({ folder: f, depth }) => {
      const prefix = depth > 0 ? `${'　'.repeat(depth)}└ ` : '';
      const sel = f.id === selectedId ? ' selected' : '';
      return `<option value="${escapeHtml(f.id)}"${sel}>${escapeHtml(prefix + f.name)}</option>`;
    }).join('');
    return (extraFirstOptionHtml || '') + opts;
  }

  function updateFolderSidebarTree() {
    if (!folderListContainer) return;
    folderListContainer.innerHTML = renderFolderTree(null, 0) || '<p class="px-2 py-3 text-[11px] text-lenval-muted dark:text-stone-400">フォルダはまだありません</p>';
    if (typeof lucide !== 'undefined' && lucide.createIcons && folderListContainer.querySelector('i[data-lucide]')) {
      try { lucide.createIcons({ nodes: [folderListContainer] }); } catch (_) { lucide.createIcons(); }
    }
  }

  function renderFolderPage() {
    if (!viewFolder) return;
    if (selectedFolderId && !getFolder(selectedFolderId)) selectedFolderId = null;
    if (!selectedFolderId && folders.length) selectedFolderId = folders[0].id;
    try { localStorage.setItem('tubeFolio_selected_folder', selectedFolderId || ''); } catch (e) {}

    if (folderListContainer) folderListContainer.innerHTML = renderFolderTree(null, 0) || '<p class="px-2 py-3 text-[11px] text-lenval-muted dark:text-stone-400">フォルダはまだありません</p>';

    const folder = selectedFolderId ? getFolder(selectedFolderId) : null;
    if (folderEmptyState) folderEmptyState.classList.toggle('hidden', !!folder);
    if (folderDetail) folderDetail.classList.toggle('hidden', !folder);
    if (folder) {
      const nameEl = document.getElementById('folderDetailName');
      const iconEl = document.getElementById('folderDetailIcon');
      const chBtnLabel = document.getElementById('folderChannelsBtnLabel');
      if (nameEl) nameEl.textContent = folder.name;
      if (iconEl) {
        if (folder.iconImage && String(folder.iconImage).startsWith('data:image/')) {
          iconEl.style.backgroundColor = 'transparent';
          iconEl.innerHTML = `<img src="${escapeHtml(folder.iconImage)}" alt="" class="w-full h-full object-contain">`;
        } else {
          iconEl.style.backgroundColor = folder.color || '#78716C';
          iconEl.innerHTML = `<i data-lucide="${escapeHtml(folder.icon || 'folder')}" class="w-5 h-5"></i>`;
        }
      }
      if (chBtnLabel) chBtnLabel.textContent = `${getFolderChannelIds(folder).length} チャンネル`;
      renderFolderChips(folder);
      renderFolderControls();
    }
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function renderFolderControls() {
    document.querySelectorAll('[data-folder-type]').forEach(b => b.classList.toggle('is-active', b.getAttribute('data-folder-type') === folderTypeFilter));
    document.querySelectorAll('[data-folder-layout]').forEach(b => b.classList.toggle('is-active', b.getAttribute('data-folder-layout') === folderLayout));
    const sortEl = document.getElementById('folderSortSelect');
    if (sortEl) sortEl.value = folderSort;
    const periodEl = document.getElementById('folderPeriodFilterSelect');
    if (periodEl) periodEl.value = folderPeriodFilter;
  }

  function renderFolderChips(folder) {
    const box = document.getElementById('folderChannelChips');
    if (!box) return;
    const ids = getFolderChannelIds(folder);
    const unresolved = [];
    box.innerHTML = ids.map(id => {
      const found = findChannelInfo(id);
      if (!found && String(id).startsWith('UC')) unresolved.push(id);
      const ch = found || { id, title: id.startsWith('name:') ? id.slice(5) : (String(id).startsWith('UC') ? '読み込み中...' : id), avatar: '' };
      const active = folderChannelFilter === id;
      return `<button type="button" data-folder-chip="${escapeHtml(id)}" class="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border text-[11px] cursor-pointer ${active ? 'border-emerald-500 bg-emerald-500/10' : 'border-lenval-border dark:border-stone-700 hover:bg-lenval-surface dark:hover:bg-stone-800'}">${folderChannelAvatarHtml(ch, 'w-5 h-5')}<span class="max-w-[140px] truncate">${escapeHtml(ch.title)}</span></button>`;
    }).join('');
    if (unresolved.length > 0) ensureResolveChannelNames(unresolved);
  }

  function getVisibleFolderVideos() {
    let list = folderVideos.slice();
    if (folderChannelFilter) list = list.filter(v => v.channelId === folderChannelFilter);
    if (folderTypeFilter === 'video') list = list.filter(v => !isShortVideo(v));
    if (folderTypeFilter === 'short') list = list.filter(v => isShortVideo(v));
    if (folderPeriodFilter !== 'all') {
      list = list.filter(v => {
        const sec = parsePublishedAgeSec(v.publishedText, v.addedAt, 0);
        return matchesAgeDaysFilter(sec / 86400, folderPeriodFilter);
      });
    }
    const age = (v, i) => parsePublishedAgeSec(v.publishedText, v.addedAt, i);
    const decorated = list.map((v, i) => ({ v, a: age(v, i) }));
    if (folderSort === 'oldest') decorated.sort((x, y) => y.a - x.a);
    else if (folderSort === 'channel') decorated.sort((x, y) => String(x.v.channel || '').localeCompare(String(y.v.channel || ''), 'ja') || x.a - y.a);
    else decorated.sort((x, y) => x.a - y.a);
    return decorated.map(d => d.v);
  }

  function renderFolderVideos() {
    if (!folderVideoGrid || !isFolderPageActive) return;
    const folder = selectedFolderId ? getFolder(selectedFolderId) : null;
    if (!folder) return;
    const countEl = document.getElementById('folderVideoCount');
    const list = getVisibleFolderVideos();
    if (countEl) countEl.textContent = `${list.length} 動画`;
    folderVideoGrid.innerHTML = '';
    if (folderStatus) {
      if (folderLoading) {
        folderStatus.classList.remove('hidden');
        folderStatus.innerHTML = '<span class="inline-flex items-center gap-2"><span class="w-4 h-4 border-2 border-stone-400 border-t-transparent rounded-full animate-spin"></span>動画を読み込み中...</span>';
      } else if (getFolderChannelIds(folder).length === 0) {
        folderStatus.classList.remove('hidden');
        folderStatus.innerHTML = '<p>このフォルダにはチャンネルがありません。</p><button type="button" data-folder-open-picker class="mt-3 px-4 py-1.5 rounded-full border border-lenval-border dark:border-stone-700 hover:bg-lenval-surface dark:hover:bg-stone-800 cursor-pointer">チャンネルを追加</button>';
      } else if (list.length === 0) {
        folderStatus.classList.remove('hidden');
        folderStatus.textContent = '表示できる動画がありません。';
      } else {
        folderStatus.classList.add('hidden');
      }
    }
    if (folderLoading && list.length === 0) return;

    const normal = list.filter(v => !isShortVideo(v));
    const shorts = list.filter(v => isShortVideo(v));
    if (folderLayout === 'list') {
      if (list.length === 0) return;
      const wrap = document.createElement('div');
      wrap.className = 'border border-lenval-border dark:border-stone-800 rounded-xl overflow-hidden bg-white dark:bg-[#161618]';
      wrap.innerHTML = '<div class="overflow-x-auto"><table class="w-full text-left text-xs"><tbody class="divide-y divide-lenval-border/60 dark:divide-stone-800/80"></tbody></table></div>';
      const tb = wrap.querySelector('tbody');
      list.forEach(v => tb.appendChild(buildLibraryRow(v, isShortVideo(v))));
      folderVideoGrid.appendChild(wrap);
    } else {
      if (normal.length) {
        const g = document.createElement('div');
        g.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8';
        normal.forEach((v, i) => g.appendChild(createYouTubeVideoCard(v, i)));
        folderVideoGrid.appendChild(g);
      }
      if (shorts.length) {
        const sec = document.createElement('div');
        sec.className = 'space-y-3';
        sec.innerHTML = '<h3 class="text-sm font-bold">Shorts</h3>';
        const g = document.createElement('div');
        g.className = 'grid grid-cols-3 md:grid-cols-5 xl:grid-cols-6 gap-4';
        shorts.forEach(v => g.appendChild(createShortVerticalCard(v)));
        sec.appendChild(g);
        folderVideoGrid.appendChild(sec);
      }
    }
    attachImgFallback(folderVideoGrid);
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  async function openFolder(id) {
    selectedFolderId = id;
    folderChannelFilter = null;
    await getSubscribedChannels(false);
    renderFolderPage();
    const f = getFolder(id);
    if (f) loadFolderVideos(f, false);
  }

  // ---- 作成・編集モーダル ----
  let editingFolderId = null;
  let editDraft = { color: FOLDER_COLORS[0], icon: 'folder', iconImage: null, parentId: null };

  function renderFolderEditPalettes() {
    const cp = document.getElementById('folderColorPalette');
    const ip = document.getElementById('folderIconPalette');
    const previewEl = document.getElementById('folderIconImagePreview');
    const clearBtn = document.getElementById('folderIconImageClearBtn');
    const hasImg = !!(editDraft.iconImage && String(editDraft.iconImage).startsWith('data:image/'));
    if (cp) cp.innerHTML = FOLDER_COLORS.map(c => `<button type="button" data-folder-color="${c}" class="w-6 h-6 rounded-full cursor-pointer ring-offset-2 ring-offset-white dark:ring-offset-[#161618] ${editDraft.color === c ? 'ring-2 ring-emerald-500' : ''}" style="background-color:${c}"></button>`).join('');
    if (ip) ip.innerHTML = FOLDER_ICONS.map(i => `<button type="button" data-folder-icon="${i}" class="w-8 h-8 rounded-lg flex items-center justify-center text-white cursor-pointer ${!hasImg && editDraft.icon === i ? 'ring-2 ring-emerald-500' : 'opacity-60 hover:opacity-100'}" style="background-color:${editDraft.color}"><i data-lucide="${i}" class="w-4 h-4"></i></button>`).join('');
    if (previewEl) {
      previewEl.innerHTML = hasImg
        ? `<img src="${escapeHtml(editDraft.iconImage)}" alt="" class="w-full h-full object-contain">`
        : '<i data-lucide="image" class="w-4 h-4 text-lenval-muted dark:text-stone-500"></i>';
    }
    if (clearBtn) clearBtn.classList.toggle('hidden', !hasImg);
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  async function applyFolderIconFile(fileOrBlob) {
    if (!fileOrBlob) return;
    const type = String(fileOrBlob.type || '').toLowerCase();
    if (type && !type.includes('png') && !type.startsWith('image/')) {
      showToast('PNG 画像を選択してください');
      return;
    }
    try {
      const dataUrl = await resizePngToDataUrl(fileOrBlob, 128);
      editDraft.iconImage = dataUrl;
      renderFolderEditPalettes();
      showToast('PNG アイコンを設定しました');
    } catch (err) {
      showToast(err?.message || '画像の読み込みに失敗しました');
    }
  }

  function openFolderEditModal(folderId, presetParentId) {
    if (!folderEditModal) return;
    editingFolderId = folderId || null;
    const f = folderId ? getFolder(folderId) : null;
    editDraft = {
      color: (f && f.color) || FOLDER_COLORS[0],
      icon: (f && f.icon) || 'folder',
      iconImage: (f && f.iconImage) || null,
      parentId: f ? (f.parentId || null) : (presetParentId || null)
    };
    const titleEl = document.getElementById('folderEditTitle');
    if (titleEl) titleEl.textContent = f ? 'フォルダを編集' : '新しいフォルダ';
    const input = document.getElementById('folderNameInput');
    if (input) input.value = f ? f.name : '';
    const excluded = new Set(f ? [f.id, ...getFolderDescendantIds(f.id)] : []);
    const sel = document.getElementById('folderParentSelect');
    if (sel) {
      sel.innerHTML = '<option value="">フォルダなし</option>' + folders.filter(x => !excluded.has(x.id)).map(x => `<option value="${escapeHtml(x.id)}">${escapeHtml(x.name)}</option>`).join('');
      sel.value = editDraft.parentId || '';
    }
    const delBtn = document.getElementById('folderDeleteBtn');
    if (delBtn) delBtn.classList.toggle('hidden', !f);
    renderFolderEditPalettes();
    folderEditModal.classList.remove('hidden');
    if (input) setTimeout(() => input.focus(), 30);
  }

  function closeFolderEditModal() {
    if (folderEditModal) folderEditModal.classList.add('hidden');
    editingFolderId = null;
  }

  function saveFolderFromModal() {
    const inputEl = document.getElementById('folderNameInput');
    const name = inputEl ? inputEl.value.trim() : '';
    if (!name) { showToast('フォルダ名を入力してください'); return; }
    const parentSel = document.getElementById('folderParentSelect');
    const parentId = parentSel ? (parentSel.value || null) : null;
    if (editingFolderId) {
      const f = getFolder(editingFolderId);
      if (f) Object.assign(f, { name, parentId, color: editDraft.color, icon: editDraft.icon, iconImage: editDraft.iconImage || null });
    } else {
      const nf = { id: genFolderId(), name, parentId, color: editDraft.color, icon: editDraft.icon, iconImage: editDraft.iconImage || null, channelIds: [], createdAt: new Date().toISOString() };
      folders.push(nf);
      editingFolderId = nf.id;
      selectedFolderId = nf.id;
    }
    saveFolders();
    const savedId = editingFolderId;
    closeFolderEditModal();
    if (isFolderPageActive) {
      if (folderPageMode === 'manage') {
        renderFolderPage();
        renderFolderManagePage();
      } else {
        openFolder(savedId);
      }
    } else {
      selectedFolderId = savedId;
    }
    showToast('フォルダを保存しました');
  }

  function deleteFolder(id) {
    const f = getFolder(id);
    if (!f) return;
    if (!window.confirm(`フォルダ「${f.name}」を削除しますか？\n（中のチャンネルは登録解除されません）`)) return;
    folders.forEach(c => { if (c.parentId === id) c.parentId = f.parentId || null; });
    folders = folders.filter(x => x.id !== id);
    saveFolders();
    if (selectedFolderId === id) selectedFolderId = null;
    if (manageFolderFilter === id) manageFolderFilter = 'all';
    closeFolderEditModal();
    renderFolderPage();
    if (folderPageMode === 'manage') {
      renderFolderManagePage();
    } else {
      const next = selectedFolderId ? getFolder(selectedFolderId) : null;
      if (next) loadFolderVideos(next, false);
    }
    showToast('フォルダを削除しました');
  }

  // ---- チャンネルピッカー ----
  let pickerFolderId = null;
  let pickerSelected = new Set();

  async function openFolderPicker(folderId) {
    const f = getFolder(folderId);
    if (!f || !folderChannelPicker) return;
    pickerFolderId = folderId;
    pickerSelected = new Set(f.channelIds);
    const pickerNameEl = document.getElementById('folderPickerName');
    const searchEl = document.getElementById('folderChannelSearch');
    const onlyEl = document.getElementById('folderChannelOnlySelected');
    if (pickerNameEl) pickerNameEl.textContent = f.name;
    if (searchEl) searchEl.value = '';
    if (onlyEl) onlyEl.checked = false;
    folderChannelPicker.classList.remove('hidden');
    const listEl = document.getElementById('folderChannelList');
    if (listEl) listEl.innerHTML = '<p class="py-10 text-center text-xs text-lenval-muted">登録チャンネルを読み込み中...</p>';
    await getSubscribedChannels(false);
    renderFolderPicker();
  }

  function renderFolderPicker() {
    const listEl = document.getElementById('folderChannelList');
    if (!listEl) return;
    const searchEl = document.getElementById('folderChannelSearch');
    const onlyEl = document.getElementById('folderChannelOnlySelected');
    const countEl = document.getElementById('folderPickerCount');
    const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
    const only = onlyEl ? onlyEl.checked : false;
    const all = subscribedChannels.slice();
    // 選択済みだが一覧に無いもの (別環境で保存されたもの) も表示
    pickerSelected.forEach(id => { if (!all.some(c => c.id === id)) all.push({ id, title: id.startsWith('name:') ? id.slice(5) : id, avatar: '' }); });
    const rows = all.filter(c => (!q || c.title.toLowerCase().includes(q)) && (!only || pickerSelected.has(c.id)));
    if (countEl) countEl.textContent = String(pickerSelected.size);
    if (rows.length === 0) {
      listEl.innerHTML = '<p class="py-10 text-center text-xs text-lenval-muted dark:text-stone-400">チャンネルが見つかりません。<br>YouTubeにログインして「再取得」を押してください。</p>';
      return;
    }
    listEl.innerHTML = rows.map(c => {
      const url = c.id.startsWith('UC') ? `https://www.youtube.com/channel/${encodeURIComponent(c.id)}` : '';
      return `<label class="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-lenval-surface dark:hover:bg-stone-800 cursor-pointer text-xs">
        <input type="checkbox" data-picker-ch="${escapeHtml(c.id)}" ${pickerSelected.has(c.id) ? 'checked' : ''}>
        ${folderChannelAvatarHtml(c, 'w-7 h-7')}
        <span class="flex-1 min-w-0 truncate">${escapeHtml(c.title)}</span>
        ${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer" data-action="external-link" class="text-lenval-muted hover:text-black dark:hover:text-white"><i data-lucide="external-link" class="w-3.5 h-3.5"></i></a>` : ''}
      </label>`;
    }).join('');
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function closeFolderPicker() {
    if (!folderChannelPicker || folderChannelPicker.classList.contains('hidden')) return;
    const f = pickerFolderId ? getFolder(pickerFolderId) : null;
    folderChannelPicker.classList.add('hidden');
    if (f) {
      const before = f.channelIds.slice().sort().join(',');
      f.channelIds = Array.from(pickerSelected);
      if (before !== f.channelIds.slice().sort().join(',')) {
        saveFolders();
        if (isFolderPageActive && selectedFolderId) {
          renderFolderPage();
          const cur = getFolder(selectedFolderId);
          if (cur) loadFolderVideos(cur, false);
        }
      }
    }
    pickerFolderId = null;
  }

  // ---- 小さなメニュー (行メニュー / クイック追加) ----
  function placeMenu(menu, anchorRect) {
    menu.classList.remove('hidden');
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    let left = Math.min(anchorRect.left, window.innerWidth - mw - 8);
    let top = anchorRect.bottom + 4;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, anchorRect.top - mh - 4);
    menu.style.left = Math.max(8, left) + 'px';
    menu.style.top = top + 'px';
  }

  function hideFolderMenus() {
    if (folderRowMenu) folderRowMenu.classList.add('hidden');
    if (folderQuickAddMenu) folderQuickAddMenu.classList.add('hidden');
  }

  function showFolderRowMenu(folderId, rect) {
    if (!folderRowMenu) return;
    const f = getFolder(folderId);
    if (!f) return;
    const pid = f.parentId || null;
    const siblings = folders.filter(x => (x.parentId || null) === pid);
    const idx = siblings.findIndex(x => x.id === folderId);
    const canMoveUp = idx > 0;
    const canMoveDown = idx >= 0 && idx < siblings.length - 1;

    const item = (act, label, extraClass = '') => `<button type="button" data-folder-menu-act="${act}" data-folder-id="${escapeHtml(folderId)}" class="w-full text-left px-3 py-2 rounded-lg hover:bg-lenval-surface dark:hover:bg-stone-800 cursor-pointer flex items-center justify-between ${extraClass}"><span>${label}</span></button>`;

    let html = '';
    if (canMoveUp) {
      html += item('move-up', '↑ 上へ移動');
    }
    if (canMoveDown) {
      html += item('move-down', '↓ 下へ移動');
    }
    if (canMoveUp || canMoveDown) {
      html += '<div class="my-1 border-t border-stone-200 dark:border-stone-800"></div>';
    }
    html += item('edit', '名前・アイコンを編集');
    html += item('channels', 'チャンネルを設定');
    html += item('subfolder', 'サブフォルダを作成');
    html += item('delete', '削除', 'text-red-600 dark:text-red-400');

    folderRowMenu.innerHTML = html;
    folderQuickAddMenu.classList.add('hidden');
    placeMenu(folderRowMenu, rect);
  }

  function showFolderQuickAdd(rect) {
    if (!folderQuickAddMenu || !currentModalVideo) return;
    const v = currentModalVideo;
    const chId = v.channelId || ('name:' + (v.channel || ''));
    if (!v.channel && !v.channelId) { showToast('チャンネル情報が取得できません'); return; }
    getSubscribedChannels(false).then(() => {
      const byName = subscribedChannels.find(c => c.title === v.channel);
      const targetId = v.channelId || (byName ? byName.id : chId);
      let html = `<p class="px-3 py-1.5 text-[10px] text-stone-400 truncate">「${escapeHtml(v.channel || '')}」をフォルダに追加</p>`;
      if (folders.length === 0) {
        html += '<p class="px-3 py-2 text-stone-400">フォルダがありません</p>';
      } else {
        html += folders.map(f => {
          const on = f.channelIds.includes(targetId);
          return `<button type="button" data-quick-folder="${escapeHtml(f.id)}" data-quick-channel="${escapeHtml(targetId)}" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-stone-800 cursor-pointer">${renderFolderIconHtml(f, 'w-4 h-4 rounded', 'w-2.5 h-2.5')}<span class="flex-1 text-left truncate">${escapeHtml(f.name)}</span>${on ? '<i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400"></i>' : ''}</button>`;
        }).join('');
      }
      html += '<button type="button" data-quick-new class="w-full flex items-center gap-2 px-3 py-2 mt-1 border-t border-stone-800 hover:bg-stone-800 cursor-pointer"><i data-lucide="folder-plus" class="w-3.5 h-3.5"></i><span>新しいフォルダを作成</span></button>';
      folderQuickAddMenu.innerHTML = html;
      folderRowMenu.classList.add('hidden');
      placeMenu(folderQuickAddMenu, rect);
      if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    });
  }

  // ---- フォルダ管理画面 (チャンネル一覧 + ドラッグ&ドロップ) ----
  function renderFolderManagePage() {
    const filterSel = document.getElementById('manageFolderFilterSelect');
    const bulkSel = document.getElementById('manageBulkFolderSelect');
    const chip = document.getElementById('manageActiveFilterChip');
    const periodTargetSel = document.getElementById('managePeriodTargetSelect');
    const periodFilterSel = document.getElementById('managePeriodFilterSelect');
    const hoverCatSel = document.getElementById('hoverPreviewCategorySelect');
    const hoverCountSel = document.getElementById('hoverPreviewCountSelect');

    if (filterSel) {
      if (manageFolderFilter !== 'all' && manageFolderFilter !== 'unassigned' && !getFolder(manageFolderFilter)) {
        manageFolderFilter = 'all';
      }
      const nextFilterVal = manageFolderFilter === 'unassigned' ? 'all' : manageFolderFilter;
      filterSel.innerHTML = buildFolderTreeOptionsHtml(nextFilterVal, '<option value="all">すべてのフォルダ</option>');
      filterSel.value = nextFilterVal;
    }
    if (typeof updateManageSortUI === 'function') updateManageSortUI();
    if (typeof loadOllamaModels === 'function') loadOllamaModels(false);
    if (periodTargetSel) periodTargetSel.value = managePeriodTarget;
    if (periodFilterSel) periodFilterSel.value = managePeriodFilter;
    if (hoverCatSel) hoverCatSel.value = channelHoverSettings.category;
    if (hoverCountSel) hoverCountSel.value = String(channelHoverSettings.count);

    if (bulkSel) {
      bulkSel.innerHTML = folders.length
        ? buildFolderTreeOptionsHtml(bulkSel.value)
        : '<option value="">フォルダがありません</option>';
    }
    if (chip) {
      if (manageFolderFilter === 'all') {
        chip.classList.add('hidden');
      } else {
        const label = manageFolderFilter === 'unassigned' ? '未分類のみ' : (getFolder(manageFolderFilter)?.name || '');
        chip.classList.remove('hidden');
        chip.innerHTML = `<span>${escapeHtml(label)}</span><button type="button" id="manageClearFilterBtn" class="hover:text-red-500 cursor-pointer" title="フィルタ解除">×</button>`;
      }
    }
    loadChannelInsightsCache().then(() => {
      renderManageChannelTable();
    });
  }

  let manageUnifiedFilter = 'all';
  const assistScanByChannel = new Map();

  function getFilteredManageChannels() {
    const q = manageSearchQuery.trim().toLowerCase();
    const assignedAny = new Set();
    folders.forEach(f => f.channelIds.forEach(id => assignedAny.add(id)));
    let filterSet = null;
    if (manageFolderFilter !== 'all' && manageFolderFilter !== 'unassigned') {
      const tf = getFolder(manageFolderFilter);
      filterSet = tf ? new Set(getFolderChannelIds(tf)) : new Set();
    }
    const baseMap = new Map();
    subscribedChannels.forEach(ch => { if (ch && ch.id) baseMap.set(ch.id, ch); });
    const unresolvedIds = [];
    folders.forEach(f => {
      (Array.isArray(f.channelIds) ? f.channelIds : []).forEach(id => {
        if (!id || baseMap.has(id)) return;
        const info = findChannelInfo(id);
        if (info) {
          baseMap.set(id, info);
        } else {
          if (String(id).startsWith('UC')) unresolvedIds.push(id);
          baseMap.set(id, { id, title: id.startsWith('name:') ? id.slice(5) : id, avatar: '' });
        }
      });
    });
    if (unresolvedIds.length > 0) ensureResolveChannelNames(unresolvedIds);

    const list = Array.from(baseMap.values()).filter(ch => {
      if (q && !String(ch.title || '').toLowerCase().includes(q)) return false;
      if (manageFolderFilter === 'unassigned') {
        if (assignedAny.has(ch.id)) return false;
      } else if (filterSet && !filterSet.has(ch.id)) {
        return false;
      }
      if (manageUnifiedFilter === 'candidates') {
        const cand = assistScanByChannel.get(ch.id);
        if (!cand || cand.skipped) return false;
      } else if (manageUnifiedFilter === 'unassigned') {
        if (assignedAny.has(ch.id)) return false;
      } else if (manageUnifiedFilter === 'low') {
        const cand = assistScanByChannel.get(ch.id);
        if (!cand || cand.skipped || cand.score >= 10) return false;
      } else if (manageUnifiedFilter === 'locked') {
        if (typeof isChannelFolderLocked !== 'function' || !isChannelFolderLocked(ch.id)) return false;
      }
      if (managePeriodFilter !== 'all') {
        const ins = channelInsightsCache[ch.id];
        const ts = ins && ins.latest && ins.latest[managePeriodTarget] ? ins.latest[managePeriodTarget].timestamp : null;
        if (!matchesPeriodFilter(ts, managePeriodFilter)) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      if (manageSortKey === 'folder') {
        const fa = folders.filter(f => f.channelIds.includes(a.id)).map(f => getFolderFullPath(f.id)).join(', ') || '\uffff';
        const fb = folders.filter(f => f.channelIds.includes(b.id)).map(f => getFolderFullPath(f.id)).join(', ') || '\uffff';
        if (fa !== fb) {
          const fcmp = fa.localeCompare(fb, 'ja');
          return manageSortAsc ? fcmp : -fcmp;
        }
      }
      if (manageSortKey === 'locked') {
        const la = (typeof isChannelFolderLocked === 'function' && isChannelFolderLocked(a.id)) ? 1 : 0;
        const lb = (typeof isChannelFolderLocked === 'function' && isChannelFolderLocked(b.id)) ? 1 : 0;
        if (la !== lb) return manageSortAsc ? (lb - la) : (la - lb);
      }
      if (manageSortKey === 'notify') {
        const na = (typeof notifyChannelIds !== 'undefined' && notifyChannelIds.has(a.id)) ? 1 : 0;
        const nb = (typeof notifyChannelIds !== 'undefined' && notifyChannelIds.has(b.id)) ? 1 : 0;
        if (na !== nb) return manageSortAsc ? (nb - na) : (na - nb);
      }
      if (manageSortKey === 'score') {
        const sa = assistScanByChannel.get(a.id)?.score || 0;
        const sb = assistScanByChannel.get(b.id)?.score || 0;
        if (sa !== sb) return manageSortAsc ? (sa - sb) : (sb - sa);
      }
      if (manageSortKey === 'video' || manageSortKey === 'short' || manageSortKey === 'live') {
        const ta = channelInsightsCache[a.id]?.latest?.[manageSortKey]?.timestamp || 0;
        const tb = channelInsightsCache[b.id]?.latest?.[manageSortKey]?.timestamp || 0;
        if (ta !== tb) return manageSortAsc ? (ta - tb) : (tb - ta);
      }
      const cmp = String(a.title || '').localeCompare(String(b.title || ''), 'ja');
      return manageSortKey === 'title' ? (manageSortAsc ? cmp : -cmp) : cmp;
    });
    return list;
  }

  function renderManageChannelTable() {
    const validIds = new Set(subscribedChannels.map(c => c.id));
    manageSelectedIds.forEach(id => { if (!validIds.has(id)) manageSelectedIds.delete(id); });
    const tbody = document.getElementById('manageChannelTableBody');
    const infoEl = document.getElementById('managePageInfo');
    const prevBtn = document.getElementById('managePrevPageBtn');
    const nextBtn = document.getElementById('manageNextPageBtn');
    const allCb = document.getElementById('manageSelectAllCb');
    const sortArrow = document.getElementById('manageSortArrow');
    const sortFolderArrow = document.getElementById('manageSortFolderArrow');
    const sortLockArrow = document.getElementById('manageSortLockArrow');
    const sortNotifyArrow = document.getElementById('manageSortNotifyArrow');
    if (!tbody) return;
    if (sortArrow) sortArrow.textContent = manageSortKey === 'title' ? (manageSortAsc ? '↑' : '↓') : '';
    if (sortFolderArrow) sortFolderArrow.textContent = manageSortKey === 'folder' ? (manageSortAsc ? '↑' : '↓') : '';
    if (sortLockArrow) sortLockArrow.textContent = manageSortKey === 'locked' ? (manageSortAsc ? '↑' : '↓') : '';
    if (sortNotifyArrow) sortNotifyArrow.textContent = manageSortKey === 'notify' ? (manageSortAsc ? '↑' : '↓') : '';

    const list = getFilteredManageChannels();
    const total = list.length;
    const per = managePageSize === 'all' ? Math.max(1, total) : Number(managePageSize) || 50;
    const maxPage = Math.max(1, Math.ceil(total / per));
    if (managePage > maxPage) managePage = maxPage;
    if (managePage < 1) managePage = 1;
    const startIdx = total === 0 ? 0 : (managePage - 1) * per;
    const slice = list.slice(startIdx, startIdx + per);

    if (infoEl) infoEl.textContent = total === 0 ? '0-0/0' : `${startIdx + 1}-${startIdx + slice.length}/${total}`;
    if (prevBtn) prevBtn.disabled = managePage <= 1;
    if (nextBtn) nextBtn.disabled = managePage >= maxPage;

    if (slice.length === 0) {
      tbody.innerHTML = '<tr><td colspan="2" class="py-12 text-center text-xs text-lenval-muted dark:text-stone-400">該当するチャンネルがありません</td></tr>';
    } else {
      const buildRowFolderOpts = (selectedId) => buildFolderTreeOptionsHtml(selectedId);

      tbody.innerHTML = slice.map(ch => {
        const checked = manageSelectedIds.has(ch.id);
        const isNotifyOn = typeof notifyChannelIds !== 'undefined' && notifyChannelIds.has(ch.id);
        const url = ch.id.startsWith('UC') ? `https://www.youtube.com/channel/${encodeURIComponent(ch.id)}` : '';
        const belong = folders.filter(f => f.channelIds.includes(ch.id));
        const isLocked = typeof isChannelFolderLocked === 'function' && isChannelFolderLocked(ch.id);
        const pills = belong.length
          ? belong.map(f => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] text-white" style="background-color:${escapeHtml(f.color || '#78716C')}"><span>${escapeHtml(f.name)}</span><button type="button" data-manage-remove-ch="${escapeHtml(ch.id)}" data-manage-remove-folder="${escapeHtml(f.id)}" class="opacity-80 hover:opacity-100 ml-0.5 cursor-pointer" title="このフォルダから外す">×</button></span>`).join('')
          : '<span class="text-[10px] text-lenval-muted/70 dark:text-stone-500">未分類</span>';

        const ins = channelInsightsCache[ch.id];
        const cand = assistScanByChannel.get(ch.id);
        const showCand = cand && !cand.skipped;
        const feat = (typeof assistChannelFeatures === 'object' && assistChannelFeatures[ch.id]) ? assistChannelFeatures[ch.id] : null;
        const topWords = (feat && Array.isArray(feat.topWords) && feat.topWords.length > 0)
          ? feat.topWords
          : ((cand && Array.isArray(cand.topWords) && cand.topWords.length > 0) ? cand.topWords : []);
        const targetKwFolderId = showCand ? cand.folderId : (belong[0] ? belong[0].id : '');
        const existingKws = targetKwFolderId && typeof assistSettings === 'object' && Array.isArray(assistSettings.folderKeywords?.[targetKwFolderId])
          ? new Set(assistSettings.folderKeywords[targetKwFolderId].map(k => String(k).toLowerCase()))
          : new Set();

        const scoreBadgeClass = showCand
          ? (cand.score >= 50
            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
            : (cand.score >= 10
              ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
              : 'bg-amber-500/20 border-amber-500/50 text-amber-700 dark:text-amber-300'))
          : '';

        const lockBtnHtml = `<button type="button" data-manage-lock-ch="${escapeHtml(ch.id)}" class="w-7 h-7 rounded-lg inline-flex items-center justify-center text-xs cursor-pointer transition-colors ${isLocked ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : 'text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800'}" title="${isLocked ? 'フォルダ固定中（自動振り分け対象外・クリックで解除）' : 'フォルダを固定'}">${isLocked ? '🔒' : '🔓'}</button>`;

        const notifyBtnHtml = `<button type="button" data-manage-notify-ch="${escapeHtml(ch.id)}" data-manage-notify-title="${escapeHtml(ch.title)}" class="w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${isNotifyOn ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : 'text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800'}" title="${isNotifyOn ? '新着通知ON（10分毎）' : '新着通知OFF'}">${isNotifyOn ? SVG_BELL_RING : SVG_BELL}</button>`;

        const aiBtnHtml = `<button type="button" data-assist-ai-ch="${escapeHtml(ch.id)}" class="w-7 h-7 rounded-lg inline-flex items-center justify-center text-xs cursor-pointer transition-colors ${cand && cand.aiSuggested ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300' : 'text-stone-400 hover:text-amber-500 hover:bg-stone-200/70 dark:hover:bg-stone-800'}" title="ローカルLLMでフォルダを判定">✨</button>`;

        const hasAssistData = Boolean(
          cand ||
          (assistAiResults && assistAiResults[ch.id]) ||
          (assistChannelFeatures && assistChannelFeatures[ch.id]) ||
          (assistAppliedScanMap && assistAppliedScanMap[ch.id])
        );
        const clearAssistBtnHtml = `<button type="button" data-assist-clear-ch="${escapeHtml(ch.id)}" class="w-7 h-7 rounded-lg inline-flex items-center justify-center text-xs cursor-pointer transition-colors ${hasAssistData ? 'text-stone-400 hover:text-red-500 hover:bg-red-500/10' : 'text-stone-300 dark:text-stone-700 opacity-50 cursor-default'}" title="${hasAssistData ? 'このチャンネルのスキャン・AI判定データをクリア' : 'クリアするスキャン・AI判定データはありません'}"${hasAssistData ? '' : ' disabled'}>🗑</button>`;

        const isNewFolderCand = !!(showCand && cand.newFolderSuggested && !cand.folderId);
        const candBoxClass = isNewFolderCand
          ? 'border-violet-500/35 bg-violet-500/5 dark:bg-violet-950/20'
          : 'border-emerald-500/35 bg-emerald-500/5 dark:bg-emerald-950/20';
        const candHtml = showCand ? `
          <div class="rounded-lg border ${candBoxClass} px-2.5 py-1.5 space-y-1">
            <div class="flex flex-wrap items-center gap-1.5">
              ${isNewFolderCand
                ? `<span class="text-[11px] text-violet-600 dark:text-violet-400 font-semibold">新規提案 →</span>
                   <input type="text" data-assist-newfolder-input="${escapeHtml(ch.id)}" value="${escapeHtml(cand.proposedFolderPath || cand.folderPath || '')}" class="w-[190px] bg-white dark:bg-stone-950 border border-violet-500/50 rounded-lg px-2 py-1 text-[11px] font-medium focus:outline-none focus:border-violet-400" title="新規作成するフォルダ名（親/子 形式も可）">
                   <button type="button" data-assist-apply-ch="${escapeHtml(ch.id)}" class="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-medium cursor-pointer transition-colors">＋ 作成して適用</button>`
                : `<span class="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">提案 →</span>
                   <select data-assist-row-folder="${escapeHtml(ch.id)}" class="max-w-[220px] bg-white dark:bg-stone-950 border border-emerald-500/40 rounded-lg px-2 py-1 text-[11px] font-medium focus:outline-none cursor-pointer">${buildRowFolderOpts(cand.folderId)}</select>
                   <span class="text-xs font-bold font-mono px-2.5 py-0.5 rounded-full border ${scoreBadgeClass}">スコア ${cand.score}</span>
                   <button type="button" data-assist-apply-ch="${escapeHtml(ch.id)}" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer transition-colors">適用</button>`}
              <button type="button" data-assist-skip-ch="${escapeHtml(ch.id)}" class="w-6 h-6 rounded-lg inline-flex items-center justify-center text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 text-xs cursor-pointer transition-colors" title="この提案をスキップ">×</button>
              ${cand.hits && cand.hits.length ? `<span class="text-[11px] text-lenval-muted dark:text-stone-400 whitespace-normal break-words">一致: ${escapeHtml(cand.hits.join(' / '))}</span>` : ''}
            </div>
            ${cand.aiReason ? `<div class="text-[11px] text-amber-600 dark:text-amber-300 whitespace-normal break-words leading-snug">✨ ${escapeHtml(cand.aiReason)}</div>` : ''}
          </div>` : '';

        const topWordsPillsHtml = topWords.length > 0
          ? topWords.map((w) => {
              const added = existingKws.has(w.toLowerCase());
              return `<button type="button" data-assist-row-add-word="${escapeHtml(w)}" data-assist-row-ch="${escapeHtml(ch.id)}" class="px-1.5 py-0.5 rounded-full border text-[10px] cursor-pointer transition-colors ${added ? 'border-emerald-500/50 bg-emerald-500/25 text-emerald-700 dark:text-emerald-200 font-medium' : 'border-lenval-border dark:border-stone-700 bg-stone-50 dark:bg-stone-800/70 hover:border-emerald-500/40 hover:bg-emerald-500/15 text-lenval-muted dark:text-stone-300'}" title="${targetKwFolderId ? 'クリックで登録補助へ追加/解除' : '先にフォルダを選択または割り当ててください'}">${added ? '✓ ' : '+ '}${escapeHtml(w)}</button>`;
            }).join('')
          : '';

        const bottomMetaHtml = `
          <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div class="flex flex-wrap gap-1 flex-1 min-w-0">${topWordsPillsHtml}</div>
            <div data-manage-insight-bar="${escapeHtml(ch.id)}" class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] min-w-0 ml-auto">${buildInlineInsightBarHtml(ins)}</div>
          </div>`;

        return `<tr draggable="true" data-drag-channel="${escapeHtml(ch.id)}" class="hover:bg-lenval-surface/50 dark:hover:bg-stone-900/40 transition-colors align-top">
          <td class="py-2.5 px-2.5 w-12"><div class="flex items-center gap-1.5 pt-1"><input type="checkbox" data-manage-cb="${escapeHtml(ch.id)}" class="cursor-pointer" ${checked ? 'checked' : ''}>${SVG_GRIP_VERTICAL}</div></td>
          <td class="py-2.5 px-3 min-w-0 space-y-1.5">
            <div class="grid grid-cols-[minmax(160px,230px)_minmax(100px,1fr)_52px_60px_52px_52px] gap-2 items-center min-w-0">
              <div class="flex items-center gap-2 min-w-0">
                ${folderChannelAvatarHtml(ch, 'w-6 h-6')}
                ${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer" data-action="external-link" class="font-medium text-xs truncate hover:text-emerald-500 hover:underline">${escapeHtml(ch.title)}</a>` : `<span class="font-medium text-xs truncate">${escapeHtml(ch.title)}</span>`}
              </div>
              <div class="flex flex-wrap items-center gap-1 min-w-0">${pills}</div>
              <div class="flex items-center justify-center">${lockBtnHtml}</div>
              <div class="flex items-center justify-center">${notifyBtnHtml}</div>
              <div class="flex items-center justify-center">${aiBtnHtml}</div>
              <div class="flex items-center justify-center">${clearAssistBtnHtml}</div>
            </div>
            ${candHtml}
            ${bottomMetaHtml}
          </td>
        </tr>`;
      }).join('');
    }
    if (allCb) {
      allCb.checked = slice.length > 0 && slice.every(ch => manageSelectedIds.has(ch.id));
    }
    const bulkBar = document.getElementById('manageBulkBar');
    const bulkCount = document.getElementById('manageBulkCount');
    if (bulkBar) bulkBar.classList.toggle('hidden', manageSelectedIds.size === 0);
    if (bulkCount) bulkCount.textContent = String(manageSelectedIds.size);
    if (typeof updateManageUnifiedFilterUI === 'function') updateManageUnifiedFilterUI();
    if (typeof updateLlmBatchBtnLabel === 'function') updateLlmBatchBtnLabel();
  }

  function formatInsightDateInline(entry) {
    if (entry === undefined) return '<span class="text-[11px] text-lenval-muted/60 dark:text-stone-500">-</span>';
    if (entry === null) return '<span class="text-[11px] text-lenval-muted/70 dark:text-stone-500">なし</span>';
    if (entry.timestamp) {
      const d = new Date(entry.timestamp);
      const ymd = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
      const sub = entry.publishedText ? ` <span class="text-[10px] text-lenval-muted dark:text-stone-400">(${escapeHtml(entry.publishedText)})</span>` : '';
      return `<span class="font-mono text-[11px] text-lenval-dark dark:text-stone-200">${ymd}</span>${sub}`;
    }
    if (entry.publishedText) {
      return `<span class="text-[11px] text-lenval-muted dark:text-stone-300">${escapeHtml(entry.publishedText)}</span>`;
    }
    return '<span class="text-[11px] text-lenval-muted/70 dark:text-stone-500">なし</span>';
  }

  function buildInlineInsightBarHtml(ins) {
    const vCell = formatInsightDateInline(ins ? ins.latest?.video : undefined);
    const sCell = formatInsightDateInline(ins ? ins.latest?.short : undefined);
    const lCell = formatInsightDateInline(ins ? ins.latest?.live : undefined);
    return [
      `<span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span class="text-lenval-muted dark:text-stone-500">動画</span>${vCell}</span>`,
      `<span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span class="text-lenval-muted dark:text-stone-500">Short</span>${sCell}</span>`,
      `<span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span class="text-lenval-muted dark:text-stone-500">LIVE</span>${lCell}</span>`
    ].join('');
  }

  function updateManageRowInsightCells(chId) {
    if (!chId) return;
    const tbody = document.getElementById('manageChannelTableBody');
    if (!tbody) return;
    const ins = channelInsightsCache[chId];
    if (!ins) return;
    const rows = tbody.querySelectorAll('tr[data-drag-channel]');
    for (const tr of rows) {
      if (tr.getAttribute('data-drag-channel') === chId) {
        const bar = tr.querySelector('[data-manage-insight-bar]');
        if (bar) bar.innerHTML = buildInlineInsightBarHtml(ins);
        break;
      }
    }
  }

  function addChannelsToFolder(folderId, channelIds, opts = {}) {
    const f = getFolder(folderId);
    if (!f || !Array.isArray(channelIds) || channelIds.length === 0) return;
    let added = 0;
    channelIds.forEach(id => {
      if (id && !f.channelIds.includes(id)) {
        f.channelIds.push(id);
        added++;
      }
    });
    if (!opts.isAuto && typeof setChannelFolderLocked === 'function') {
      let lockedAny = false;
      channelIds.forEach((id) => {
        if (!id) return;
        const cand = (typeof assistScanByChannel !== 'undefined' && assistScanByChannel.get) ? assistScanByChannel.get(id) : null;
        const isSuggestedSame = !!(cand && !cand.skipped && cand.folderId && cand.folderId === folderId);
        if (!isSuggestedSame) {
          setChannelFolderLocked(id, true, true);
          lockedAny = true;
        }
      });
      if (lockedAny && typeof saveAssistSettings === 'function') saveAssistSettings();
    }
    if (added > 0) {
      saveFolders();
      if (!opts.silent) showToast(`「${f.name}」に ${added} チャンネルを追加しました`);
      if (folderPageMode === 'manage') {
        updateFolderSidebarTree();
        renderManageChannelTable();
      } else {
        renderFolderPage();
        renderFolderManagePage();
      }
    } else if (!opts.silent) {
      showToast(`「${f.name}」にはすでに追加済みです`);
    }
  }

  // ---- イベント ----
  function bindFolderEvents() {
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    ['folderCreateBtn', 'folderCreateBtn2', 'folderEmptyCreateBtn'].forEach(id => on(id, () => openFolderEditModal(null, null)));
    on('folderEditCloseBtn', closeFolderEditModal);
    on('folderEditCancelBtn', closeFolderEditModal);
    on('folderSaveBtn', saveFolderFromModal);
    on('folderDeleteBtn', () => { if (editingFolderId) deleteFolder(editingFolderId); });
    on('folderEditBtn', () => { if (selectedFolderId) openFolderEditModal(selectedFolderId); });
    on('folderChannelsBtn', () => { if (selectedFolderId) openFolderPicker(selectedFolderId); });
    on('folderPickerDoneBtn', closeFolderPicker);
    on('folderRefreshBtn', () => { const f = getFolder(selectedFolderId); if (f) { folderVideoCache.clear(); loadFolderVideos(f, true); } });
    on('folderChannelReloadBtn', async () => {
      const list = document.getElementById('folderChannelList');
      if (list) list.innerHTML = '<p class="py-10 text-center text-xs text-lenval-muted">登録チャンネルを再取得中...</p>';
      await getSubscribedChannels(true);
      renderFolderPicker();
    });
    on('folderPlayAllBtn', () => {
      const list = getVisibleFolderVideos().filter(v => !isShortVideo(v));
      const src = list.length ? list : getVisibleFolderVideos();
      if (!src.length) { showToast('再生できる動画がありません'); return; }
      if (currentPlaybackMode === 'youtube_tab' && src.length > 1) {
        const ids = src.slice(0, 50).map(v => v.id).join(',');
        window.open(`https://www.youtube.com/watch_videos?video_ids=${ids}`, '_blank', 'noopener,noreferrer');
      } else {
        playVideo(src[0]);
      }
    });
    if (folderEditModal) {
      folderEditModal.addEventListener('click', (e) => {
        if (e.target === folderEditModal) { closeFolderEditModal(); return; }
        const c = e.target.closest('[data-folder-color]');
        if (c) { editDraft.color = c.getAttribute('data-folder-color'); renderFolderEditPalettes(); return; }
        const i = e.target.closest('[data-folder-icon]');
        if (i) { editDraft.icon = i.getAttribute('data-folder-icon'); editDraft.iconImage = null; renderFolderEditPalettes(); }
      });
      const nameInputEl = document.getElementById('folderNameInput');
      if (nameInputEl) nameInputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveFolderFromModal(); });

      const iconPickBtn = document.getElementById('folderIconImagePickBtn');
      const iconInput = document.getElementById('folderIconImageInput');
      const iconClearBtn = document.getElementById('folderIconImageClearBtn');
      const iconDropZone = document.getElementById('folderIconDropZone');
      if (iconPickBtn && iconInput) {
        iconPickBtn.addEventListener('click', () => iconInput.click());
        iconInput.addEventListener('change', (e) => {
          const file = e.target.files && e.target.files[0];
          if (file) applyFolderIconFile(file);
          iconInput.value = '';
        });
      }
      if (iconClearBtn) {
        iconClearBtn.addEventListener('click', () => {
          editDraft.iconImage = null;
          renderFolderEditPalettes();
        });
      }
      if (iconDropZone) {
        iconDropZone.addEventListener('dragover', (e) => {
          e.preventDefault();
          iconDropZone.classList.add('border-emerald-500', 'bg-emerald-500/5');
        });
        iconDropZone.addEventListener('dragleave', () => {
          iconDropZone.classList.remove('border-emerald-500', 'bg-emerald-500/5');
        });
        iconDropZone.addEventListener('drop', (e) => {
          e.preventDefault();
          iconDropZone.classList.remove('border-emerald-500', 'bg-emerald-500/5');
          const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
          if (file) applyFolderIconFile(file);
        });
      }
      document.addEventListener('paste', (e) => {
        if (folderEditModal.classList.contains('hidden')) return;
        const items = e.clipboardData && e.clipboardData.items;
        if (!items) return;
        for (const item of items) {
          if (item.type && item.type.startsWith('image/')) {
            const blob = item.getAsFile();
            if (blob) {
              e.preventDefault();
              applyFolderIconFile(blob);
              break;
            }
          }
        }
      });
    }
    if (folderChannelPicker) {
      folderChannelPicker.addEventListener('click', (e) => { if (e.target === folderChannelPicker) closeFolderPicker(); });
      folderChannelPicker.addEventListener('change', (e) => {
        const cb = e.target.closest('[data-picker-ch]');
        if (cb) {
          const id = cb.getAttribute('data-picker-ch');
          if (cb.checked) pickerSelected.add(id); else pickerSelected.delete(id);
          const cntEl = document.getElementById('folderPickerCount');
          if (cntEl) cntEl.textContent = String(pickerSelected.size);
        } else if (e.target.id === 'folderChannelOnlySelected') {
          renderFolderPicker();
        }
      });
      const chSearchEl = document.getElementById('folderChannelSearch');
      if (chSearchEl) chSearchEl.addEventListener('input', renderFolderPicker);
    }
    if (viewFolder) {
      viewFolder.addEventListener('click', (e) => {
        const openVidBtn = e.target.closest('[data-folder-open-videos]');
        if (openVidBtn) {
          e.stopPropagation();
          hideFolderMenus();
          openFolderVideosMode(openVidBtn.getAttribute('data-folder-open-videos'));
          return;
        }
        const menuBtn = e.target.closest('[data-folder-menu]');
        if (menuBtn) { e.stopPropagation(); showFolderRowMenu(menuBtn.getAttribute('data-folder-menu'), menuBtn.getBoundingClientRect()); return; }
        const toggleBtn = e.target.closest('[data-folder-toggle]');
        if (toggleBtn) {
          e.stopPropagation();
          const fid = toggleBtn.getAttribute('data-folder-toggle');
          if (collapsedFolderIds.has(fid)) collapsedFolderIds.delete(fid);
          else collapsedFolderIds.add(fid);
          saveCollapsedFolders();
          renderFolderPage();
          return;
        }
        const row = e.target.closest('[data-folder-select]');
        if (row) {
          hideFolderMenus();
          const fid = row.getAttribute('data-folder-select');
          if (folderPageMode === 'manage') {
            manageFolderFilter = manageFolderFilter === fid ? 'all' : fid;
            managePage = 1;
            renderFolderPage();
            renderFolderManagePage();
          } else {
            openFolder(fid);
          }
          return;
        }
        const chip = e.target.closest('[data-folder-chip]');
        if (chip) {
          const id = chip.getAttribute('data-folder-chip');
          folderChannelFilter = folderChannelFilter === id ? null : id;
          const f = getFolder(selectedFolderId);
          if (f) renderFolderChips(f);
          renderFolderVideos();
          return;
        }
        const t = e.target.closest('[data-folder-type]');
        if (t) { folderTypeFilter = t.getAttribute('data-folder-type'); renderFolderControls(); renderFolderVideos(); return; }
        const l = e.target.closest('[data-folder-layout]');
        if (l) { folderLayout = l.getAttribute('data-folder-layout'); renderFolderControls(); renderFolderVideos(); return; }
        if (e.target.closest('[data-folder-open-picker]') && selectedFolderId) openFolderPicker(selectedFolderId);
        if (e.target.closest('#manageClearFilterBtn')) {
          manageFolderFilter = 'all';
          managePage = 1;
          renderFolderPage();
          renderFolderManagePage();
        }
      });
      const sortEl = document.getElementById('folderSortSelect');
      if (sortEl) sortEl.addEventListener('change', (e) => { folderSort = e.target.value; renderFolderVideos(); });
      const periodEl = document.getElementById('folderPeriodFilterSelect');
      if (periodEl) periodEl.addEventListener('change', (e) => { folderPeriodFilter = e.target.value; renderFolderVideos(); });
    }
    if (folderNavDropdown) {
      folderNavDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
        const fBtn = e.target.closest('[data-nav-folder-id]');
        if (fBtn) {
          toggleFolderNavDropdown(false);
          openFolderVideosMode(fBtn.getAttribute('data-nav-folder-id'));
          return;
        }
        if (e.target.closest('#folderNavCreateBtn')) {
          toggleFolderNavDropdown(false);
          openFolderEditModal(null, null);
          return;
        }
        if (e.target.closest('#folderNavManageBtn')) {
          toggleFolderNavDropdown(false);
          openFolderManageMode();
        }
      });
    }
    let draggingFolderId = null;
    if (folderListContainer) {
      folderListContainer.addEventListener('dragstart', (e) => {
        if (e.target.closest('button, a, input')) {
          e.preventDefault();
          return;
        }
        const row = e.target.closest('.folder-row[data-folder-id]');
        if (!row) return;
        draggingFolderId = row.getAttribute('data-folder-id');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', draggingFolderId);
        }
        row.classList.add('folder-dragging');
      });

      let lastDropHighlightEl = null;
      const clearDropHighlight = () => {
        if (lastDropHighlightEl) {
          lastDropHighlightEl.classList.remove('folder-drop-before', 'folder-drop-after', 'folder-drop-target');
          lastDropHighlightEl = null;
        }
      };

      folderListContainer.addEventListener('dragend', () => {
        draggingFolderId = null;
        folderListContainer.querySelectorAll('.folder-dragging').forEach(el => el.classList.remove('folder-dragging'));
        clearDropHighlight();
      });

      folderListContainer.addEventListener('dragover', (e) => {
        if (draggingChannelIds && draggingChannelIds.length > 0) {
          const row = e.target.closest('[data-folder-drop]');
          if (!row) return;
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
          if (lastDropHighlightEl !== row) {
            clearDropHighlight();
            row.classList.add('folder-drop-target');
            lastDropHighlightEl = row;
          }
          return;
        }

        if (draggingFolderId) {
          const row = e.target.closest('.folder-row[data-folder-id]');
          if (!row) return;
          const targetId = row.getAttribute('data-folder-id');
          if (targetId === draggingFolderId) {
            row.classList.remove('folder-drop-before', 'folder-drop-after');
            return;
          }
          const descendants = getFolderDescendantIds(draggingFolderId);
          if (descendants.includes(targetId)) return;

          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';

          const rect = row.getBoundingClientRect();
          const relY = e.clientY - rect.top;
          const isBefore = relY < rect.height * 0.25;
          const isAfter = relY > rect.height * 0.75;

          if (lastDropHighlightEl !== row) clearDropHighlight();
          lastDropHighlightEl = row;

          if (isBefore) {
            row.classList.add('folder-drop-before');
            row.classList.remove('folder-drop-after', 'folder-drop-target');
          } else if (isAfter) {
            row.classList.add('folder-drop-after');
            row.classList.remove('folder-drop-before', 'folder-drop-target');
          } else {
            row.classList.add('folder-drop-target');
            row.classList.remove('folder-drop-before', 'folder-drop-after');
          }
        }
      });

      folderListContainer.addEventListener('dragleave', (e) => {
        const row = e.target.closest('.folder-row');
        if (row && !row.contains(e.relatedTarget)) {
          row.classList.remove('folder-drop-before', 'folder-drop-after', 'folder-drop-target');
        }
      });

      folderListContainer.addEventListener('drop', (e) => {
        const row = e.target.closest('.folder-row[data-folder-id]');
        const wasBefore = row ? row.classList.contains('folder-drop-before') : false;
        const wasTarget = row ? row.classList.contains('folder-drop-target') : false;

        folderListContainer.querySelectorAll('.folder-drop-before, .folder-drop-after, .folder-drop-target').forEach(el => {
          el.classList.remove('folder-drop-before', 'folder-drop-after', 'folder-drop-target');
        });

        if (draggingChannelIds && draggingChannelIds.length > 0) {
          if (!row) return;
          e.preventDefault();
          let ids = draggingChannelIds.slice();
          if (ids.length === 0 && e.dataTransfer) {
            try {
              const parsed = JSON.parse(e.dataTransfer.getData('application/json') || '[]');
              if (Array.isArray(parsed)) ids = parsed;
            } catch (err) {}
          }
          draggingChannelIds = [];
          addChannelsToFolder(row.getAttribute('data-folder-drop'), ids);
          return;
        }

        if (draggingFolderId && row) {
          e.preventDefault();
          const targetId = row.getAttribute('data-folder-id');
          if (targetId && targetId !== draggingFolderId) {
            if (wasTarget) {
              moveFolderToParent(draggingFolderId, targetId);
            } else {
              const position = wasBefore ? 'before' : 'after';
              reorderFolder(draggingFolderId, targetId, position);
            }
          }
          draggingFolderId = null;
        }
      });
    }
    const manageTbody = document.getElementById('manageChannelTableBody');
    if (manageTbody) {
      manageTbody.addEventListener('dragstart', (e) => {
        if (e.target.closest('input, button, a')) { e.preventDefault(); return; }
        const tr = e.target.closest('tr[data-drag-channel]');
        if (!tr) return;
        if (hoverShowTimer) { clearTimeout(hoverShowTimer); hoverShowTimer = null; }
        if (hoverHideTimer) { clearTimeout(hoverHideTimer); hoverHideTimer = null; }
        if (typeof hideChannelHoverCard === 'function') hideChannelHoverCard();
        const chId = tr.getAttribute('data-drag-channel');
        draggingChannelIds = manageSelectedIds.has(chId) ? Array.from(manageSelectedIds) : [chId];
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'copy';
          e.dataTransfer.setData('application/json', JSON.stringify(draggingChannelIds));
        }
        tr.classList.add('is-dragging');
      });
      manageTbody.addEventListener('dragend', () => {
        draggingChannelIds = [];
        manageTbody.querySelectorAll('.is-dragging').forEach(el => el.classList.remove('is-dragging'));
        if (folderListContainer) folderListContainer.querySelectorAll('.folder-drop-target').forEach(el => el.classList.remove('folder-drop-target'));
      });
      manageTbody.addEventListener('change', (e) => {
        const cb = e.target.closest('[data-manage-cb]');
        if (!cb) return;
        const id = cb.getAttribute('data-manage-cb');
        if (cb.checked) manageSelectedIds.add(id); else manageSelectedIds.delete(id);
        renderManageChannelTable();
      });
      manageTbody.addEventListener('click', (e) => {
        const notifyBtn = e.target.closest('[data-manage-notify-ch]');
        if (notifyBtn) {
          const chId = notifyBtn.getAttribute('data-manage-notify-ch');
          const chTitle = notifyBtn.getAttribute('data-manage-notify-title') || chId;
          if (chId && typeof toggleChannelNotify === 'function') {
            toggleChannelNotify(chId, chTitle);
          }
          return;
        }
        const rm = e.target.closest('[data-manage-remove-ch]');
        if (!rm) return;
        const chId = rm.getAttribute('data-manage-remove-ch');
        const fid = rm.getAttribute('data-manage-remove-folder');
        const f = getFolder(fid);
        if (!f) return;
        f.channelIds = f.channelIds.filter(x => x !== chId);
        saveFolders();
        if (folderPageMode === 'manage') {
          updateFolderSidebarTree();
          renderManageChannelTable();
        } else {
          renderFolderPage();
          renderFolderManagePage();
        }
        showToast(`「${f.name}」から外しました`);
        addAppLog('folder', 'チャンネルをフォルダから除外', `${chId} <- ${f.name}`);
      });
    }
    on('manageChannelReloadBtn', async () => {
      const tbody = document.getElementById('manageChannelTableBody');
      if (tbody) tbody.innerHTML = '<tr><td colspan="2" class="py-12 text-center text-xs text-lenval-muted">登録チャンネルを再取得中...</td></tr>';
      await getSubscribedChannels(true);
      manageUnifiedFilter = 'all';
      managePage = 1;
      if (typeof updateManageUnifiedFilterUI === 'function') updateManageUnifiedFilterUI();
      const authCntEl = document.getElementById('authChannelCount');
      if (authCntEl && Array.isArray(subscribedChannels)) authCntEl.textContent = `${subscribedChannels.length} チャンネル`;
      renderFolderManagePage();
      if (Array.isArray(subscribedChannels)) showToast(`登録チャンネルを ${subscribedChannels.length} 件取得しました`);
    });
    const mSearch = document.getElementById('manageChannelSearch');
    if (mSearch) mSearch.addEventListener('input', (e) => { manageSearchQuery = e.target.value; managePage = 1; renderManageChannelTable(); });
    const mFilter = document.getElementById('manageFolderFilterSelect');
    if (mFilter) mFilter.addEventListener('change', (e) => { manageFolderFilter = e.target.value; managePage = 1; renderFolderPage(); renderFolderManagePage(); });
    const setManageSort = (key) => {
      if (manageSortKey === key) manageSortAsc = !manageSortAsc;
      else { manageSortKey = key; manageSortAsc = true; }
      if (typeof updateManageSortUI === 'function') updateManageSortUI();
      renderManageChannelTable();
    };
    on('manageSortChannelBtn', () => setManageSort('title'));
    on('manageSortFolderBtn', () => setManageSort('folder'));
    on('manageSortLockBtn', () => setManageSort('locked'));
    on('manageSortNotifyBtn', () => setManageSort('notify'));

    const periodTargetSel = document.getElementById('managePeriodTargetSelect');
    if (periodTargetSel) {
      periodTargetSel.addEventListener('change', () => {
        managePeriodTarget = periodTargetSel.value;
        managePage = 1;
        renderManageChannelTable();
      });
    }
    const periodFilterSel = document.getElementById('managePeriodFilterSelect');
    if (periodFilterSel) {
      periodFilterSel.addEventListener('change', () => {
        managePeriodFilter = periodFilterSel.value;
        managePage = 1;
        renderManageChannelTable();
      });
    }

    on('manageFetchInsightsBtn', () => fetchManageChannelInsightsBatch({ missingOnly: false }));
    on('manageFetchMissingInsightsBtn', () => fetchManageChannelInsightsBatch({ missingOnly: true }));
    on('manageHoverSettingsBtn', () => {
      const panel = document.getElementById('manageHoverSettingsPanel');
      if (panel) panel.classList.toggle('hidden');
    });
    const hoverCatSel = document.getElementById('hoverPreviewCategorySelect');
    if (hoverCatSel) {
      hoverCatSel.addEventListener('change', () => {
        channelHoverSettings.category = hoverCatSel.value;
        saveChannelHoverSettings();
        showToast('ホバー表示項目を更新しました');
      });
    }
    const hoverCountSel = document.getElementById('hoverPreviewCountSelect');
    if (hoverCountSel) {
      hoverCountSel.addEventListener('change', () => {
        channelHoverSettings.count = Number(hoverCountSel.value) || 4;
        saveChannelHoverSettings();
        showToast('ホバー表示件数を更新しました');
      });
    }

    // チャンネルホバープレビューカード制御
    let hoverShowTimer = null;
    let hoverHideTimer = null;
    let currentHoverChannelId = null;
    let currentHoverCategory = null;
    const hoverCard = document.getElementById('channelHoverCard');

    function renderHoverCardContent(ch, ins, activeCat) {
      if (!hoverCard) return;
      const cat = activeCat || channelHoverSettings.category || 'video';
      currentHoverCategory = cat;
      const count = Number(channelHoverSettings.count) || 4;
      const url = ch.id.startsWith('UC') ? `https://www.youtube.com/channel/${encodeURIComponent(ch.id)}` : '';

      const latestBadge = (label, entry) => {
        let txt = '未取得';
        if (entry === null) txt = 'なし';
        else if (entry && entry.timestamp) {
          const d = new Date(entry.timestamp);
          txt = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
        } else if (entry && entry.publishedText) {
          txt = entry.publishedText;
        }
        return `<span class="px-2 py-0.5 rounded bg-lenval-surface dark:bg-stone-800 text-[12px] text-lenval-muted dark:text-stone-300">${label}: <strong class="font-mono text-lenval-dark dark:text-stone-100">${escapeHtml(txt)}</strong></span>`;
      };

      let bodyHtml = '';
      if (!ins) {
        bodyHtml = '<div class="py-6 text-center text-lenval-muted dark:text-stone-400"><span class="inline-flex items-center gap-2"><span class="w-4 h-4 border-2 border-stone-400 border-t-transparent rounded-full animate-spin"></span>チャンネル情報を取得中...</span></div>';
      } else {
        const desc = ins.description ? escapeHtml(ins.description) : '説明なし';
        const tabs = [
          { key: 'video', label: '動画' },
          { key: 'short', label: 'ショート' },
          { key: 'live', label: 'LIVE配信' },
          { key: 'featured', label: 'おすすめ' }
        ];
        const items = (ins.items && Array.isArray(ins.items[cat])) ? ins.items[cat].slice(0, count) : [];
        const itemsHtml = items.length > 0
          ? items.map(v => {
              const vUrl = v.isShort ? `https://www.youtube.com/shorts/${encodeURIComponent(v.id)}` : `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
              return `<a href="${vUrl}" target="_blank" rel="noopener noreferrer" data-action="external-link" class="flex items-center gap-3 p-1 min-h-0 h-full rounded-lg hover:bg-lenval-surface dark:hover:bg-stone-800/80 transition-colors group overflow-hidden">
                <img src="${escapeHtml(v.thumbnail || '')}" alt="" class="h-full max-h-[100px] w-auto aspect-video object-cover rounded flex-shrink-0 bg-stone-800">
                <div class="min-w-0 flex-1">
                  <div class="text-[14px] font-medium line-clamp-2 group-hover:text-emerald-500 leading-snug">${escapeHtml(v.title || '')}</div>
                  <div class="text-[12px] text-lenval-muted dark:text-stone-400 mt-1">${escapeHtml(v.publishedText || '')}</div>
                </div>
              </a>`;
            }).join('')
          : '<div class="py-4 text-center text-[11px] text-lenval-muted dark:text-stone-400">表示できる動画がありません</div>';

        const rawDesc = (ins.description || '').trim();
        const displayDesc = ins.descriptionJa ? escapeHtml(ins.descriptionJa) : desc;
        bodyHtml = `
          <div class="shrink-0 flex flex-wrap gap-1.5">${latestBadge('動画', ins.latest?.video)}${latestBadge('ショート', ins.latest?.short)}${latestBadge('LIVE', ins.latest?.live)}</div>
          <div class="shrink-0 bg-lenval-surface/60 dark:bg-stone-900/60 p-2.5 rounded-lg"><p id="channelHoverDescText" class="text-[13px] text-lenval-muted dark:text-stone-300 line-clamp-6 leading-relaxed">${displayDesc}</p></div>
          <div class="shrink-0 flex items-center justify-between gap-1 border-b border-lenval-border/60 dark:border-stone-800 pb-1.5">
            <div class="flex items-center gap-1">
              ${tabs.map(t => `<button type="button" data-hover-tab="${t.key}" class="px-2.5 py-1 rounded-md text-[13px] cursor-pointer ${cat === t.key ? 'bg-emerald-600 text-white font-medium' : 'text-lenval-muted hover:bg-lenval-surface dark:hover:bg-stone-800'}">${t.label}</button>`).join('')}
            </div>
            <span class="text-[12px] text-lenval-muted dark:text-stone-400 font-mono">${count}件</span>
          </div>
          <div class="flex-1 min-h-0 overflow-hidden grid gap-1" style="grid-template-rows: repeat(${Math.max(1, items.length)}, minmax(0, 1fr));">${itemsHtml}</div>
        `;
      }

      hoverCard.innerHTML = `
        <div class="flex flex-col gap-2.5 h-full min-h-0">
          <div class="flex items-center gap-2.5">
            ${folderChannelAvatarHtml(ch, 'w-8 h-8')}
            <div class="min-w-0 flex-1">
              <div class="font-semibold text-[15px] truncate">${escapeHtml(ch.title || '')}</div>
              ${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer" data-action="external-link" class="text-[12px] text-emerald-500 hover:underline">YouTubeで開く</a>` : ''}
            </div>
          </div>
          ${bodyHtml}
        </div>
      `;
      if (ins && ins.description && !ins.descriptionJa && !/[\u3040-\u309F\u30A0-\u30FF]/.test(ins.description) && isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage) {
        const targetChId = ch.id;
        chrome.runtime.sendMessage({ action: 'TRANSLATE_TO_JA', text: ins.description }, (tRes) => {
          if (tRes && tRes.success && tRes.translated) {
            ins.descriptionJa = tRes.translated;
            if (currentHoverChannelId === targetChId) {
              const descEl = document.getElementById('channelHoverDescText');
              if (descEl) descEl.textContent = tRes.translated;
            }
          }
        });
      }
    }

    function positionHoverCard(anchorRect) {
      if (!hoverCard) return;
      hoverCard.classList.remove('hidden');
      // 「動画 最新日」列の左端から画面右端までカードを広げる
      const rightMargin = 20;
      const videoTh = document.getElementById('manageSortVideoBtn')?.closest('th');
      const thLeft = videoTh ? Math.round(videoTh.getBoundingClientRect().left) : 0;
      const left = thLeft > 12 && (window.innerWidth - thLeft - rightMargin) >= 380
        ? thLeft
        : Math.max(12, window.innerWidth - 380 - rightMargin);
      hoverCard.style.width = `${window.innerWidth - left - rightMargin}px`;
      hoverCard.style.maxWidth = 'none';
      // 縦方向も画面いっぱい近くまで広げる（最大 720px）
      const minTop = 52;
      const cardH = Math.max(420, Math.min(720, window.innerHeight - minTop - 12));
      hoverCard.style.height = `${cardH}px`;
      const maxTop = Math.max(minTop, window.innerHeight - cardH - 12);
      const top = Math.min(Math.max(minTop, anchorRect.top - 16), maxTop);
      hoverCard.style.left = `${left}px`;
      hoverCard.style.top = `${top}px`;
    }

    function showChannelHoverCard(chId, anchorEl) {
      if (channelHoverSettings.enabled === false) return;
      if (!hoverCard || !chId) return;
      const ch = findChannelInfo(chId) || { id: chId, title: chId, avatar: '' };
      currentHoverChannelId = chId;
      const ins = channelInsightsCache[chId] || null;
      renderHoverCardContent(ch, ins, channelHoverSettings.category);
      positionHoverCard(anchorEl.getBoundingClientRect());
      if (!ins && isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ action: 'FETCH_CHANNEL_INSIGHTS', channelId: chId, channelTitle: ch.title, force: true }, (res) => {
          if (res && res.success && res.insight) {
            channelInsightsCache[chId] = res.insight;
            if (currentHoverChannelId === chId && !hoverCard.classList.contains('hidden')) {
              renderHoverCardContent(ch, res.insight, currentHoverCategory);
              positionHoverCard(anchorEl.getBoundingClientRect());
            }
            updateManageRowInsightCells(chId);
          }
        });
      }
    }

    function hideChannelHoverCard() {
      if (hoverCard) hoverCard.classList.add('hidden');
      currentHoverChannelId = null;
    }

    const manageTbodyForHover = document.getElementById('manageChannelTableBody');
    if (manageTbodyForHover && hoverCard) {
      manageTbodyForHover.addEventListener('mouseover', (e) => {
        if (channelHoverSettings.enabled === false) return;
        if ((draggingChannelIds && draggingChannelIds.length > 0) || draggingFolderId) return;
        const tr = e.target.closest('tr[data-drag-channel]');
        if (!tr) return;
        const chId = tr.getAttribute('data-drag-channel');
        if (hoverHideTimer) { clearTimeout(hoverHideTimer); hoverHideTimer = null; }
        if (currentHoverChannelId === chId && !hoverCard.classList.contains('hidden')) return;
        if (hoverShowTimer) clearTimeout(hoverShowTimer);
        hoverShowTimer = setTimeout(() => showChannelHoverCard(chId, tr), 280);
      });
      manageTbodyForHover.addEventListener('mouseout', (e) => {
        const tr = e.target.closest('tr[data-drag-channel]');
        if (!tr || tr.contains(e.relatedTarget)) return;
        if (hoverShowTimer) { clearTimeout(hoverShowTimer); hoverShowTimer = null; }
        if (hoverHideTimer) clearTimeout(hoverHideTimer);
        hoverHideTimer = setTimeout(() => hideChannelHoverCard(), 220);
      });
      hoverCard.addEventListener('mouseenter', () => {
        if (hoverHideTimer) { clearTimeout(hoverHideTimer); hoverHideTimer = null; }
      });
      hoverCard.addEventListener('mouseleave', () => {
        if (hoverHideTimer) clearTimeout(hoverHideTimer);
        hoverHideTimer = setTimeout(() => hideChannelHoverCard(), 200);
      });
      hoverCard.addEventListener('click', (e) => {
        const tabBtn = e.target.closest('[data-hover-tab]');
        if (tabBtn && currentHoverChannelId) {
          const cat = tabBtn.getAttribute('data-hover-tab');
          const ch = findChannelInfo(currentHoverChannelId) || { id: currentHoverChannelId, title: currentHoverChannelId };
          const ins = channelInsightsCache[currentHoverChannelId] || null;
          renderHoverCardContent(ch, ins, cat);
        }
      });
    }

    async function fetchManageChannelInsightsBatch({ missingOnly = false } = {}) {
      if (isFetchingInsightsBatch) {
        stopInsightsBatchRequested = true;
        return;
      }
      if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
      const targets = getFilteredManageChannels().filter(ch => {
        if (!ch.id || !ch.id.startsWith('UC')) return false;
        if (missingOnly && channelInsightsCache[ch.id]) return false;
        return true;
      });
      if (targets.length === 0) {
        showToast(missingOnly ? '未取得のチャンネルはありません' : '対象チャンネルがありません');
        return;
      }
      isFetchingInsightsBatch = true;
      stopInsightsBatchRequested = false;
      const btnId = missingOnly ? 'manageFetchMissingInsightsBtn' : 'manageFetchInsightsBtn';
      const defaultLabel = missingOnly ? '未取得を取得' : '最新日を取得';
      const btn = document.getElementById(btnId);
      const prog = document.getElementById('manageInsightsProgress');
      if (btn && btn.querySelector('span')) btn.querySelector('span').textContent = '取得を停止';
      if (prog) {
        prog.classList.remove('hidden');
        prog.textContent = `0 / ${targets.length}`;
      }

      let done = 0;
      let idx = 0;
      const worker = async () => {
        while (idx < targets.length && !stopInsightsBatchRequested) {
          const ch = targets[idx++];
          const reqStartedAt = Date.now();
          await new Promise((resolve) => {
            chrome.runtime.sendMessage({ action: 'FETCH_CHANNEL_INSIGHTS', channelId: ch.id, channelTitle: ch.title, force: !missingOnly }, (res) => {
              const clearedAt = (typeof assistClearedMap === 'object' && assistClearedMap) ? (Number(assistClearedMap[ch.id]) || 0) : 0;
              if (clearedAt > reqStartedAt) {
                // 取得中にクリアされた場合は結果を破棄して復活を防ぐ
              } else if (res && res.success && res.insight) {
                channelInsightsCache[ch.id] = res.insight;
                clearedInsightSkipHoverIds.delete(ch.id);
              }
              done++;
              if (prog) prog.textContent = `${done} / ${targets.length}`;
              if (done % 3 === 0 || done === targets.length) renderManageChannelTable();
              resolve();
            });
          });
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      isFetchingInsightsBatch = false;
      if (btn && btn.querySelector('span')) btn.querySelector('span').textContent = defaultLabel;
      if (prog) prog.classList.add('hidden');
      renderManageChannelTable();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('channelInsights');
      showToast(stopInsightsBatchRequested ? '最新日の取得を中断しました' : '最新日の取得が完了しました');
    }
    const mAllCb = document.getElementById('manageSelectAllCb');
    if (mAllCb) mAllCb.addEventListener('change', (e) => {
      const list = getFilteredManageChannels();
      const per = managePageSize === 'all' ? Math.max(1, list.length) : Number(managePageSize) || 50;
      const slice = list.slice((managePage - 1) * per, managePage * per);
      slice.forEach(ch => { if (e.target.checked) manageSelectedIds.add(ch.id); else manageSelectedIds.delete(ch.id); });
      renderManageChannelTable();
    });
    const mPageSize = document.getElementById('managePageSizeSelect');
    if (mPageSize) mPageSize.addEventListener('change', (e) => { managePageSize = e.target.value; managePage = 1; renderManageChannelTable(); });
    on('managePrevPageBtn', () => { if (managePage > 1) { managePage--; renderManageChannelTable(); } });
    on('manageNextPageBtn', () => { managePage++; renderManageChannelTable(); });
    on('manageBulkAddBtn', () => {
      const sel = document.getElementById('manageBulkFolderSelect');
      if (sel && sel.value) addChannelsToFolder(sel.value, Array.from(manageSelectedIds));
    });
    on('manageBulkClearBtn', () => { manageSelectedIds.clear(); renderManageChannelTable(); });
    if (folderRowMenu) {
      folderRowMenu.addEventListener('click', (e) => {
        const b = e.target.closest('[data-folder-menu-act]');
        if (!b) return;
        const act = b.getAttribute('data-folder-menu-act');
        const id = b.getAttribute('data-folder-id');
        hideFolderMenus();
        if (act === 'move-up') moveFolder(id, 'up');
        else if (act === 'move-down') moveFolder(id, 'down');
        else if (act === 'edit') openFolderEditModal(id);
        else if (act === 'channels') openFolderPicker(id);
        else if (act === 'subfolder') openFolderEditModal(null, id);
        else if (act === 'delete') deleteFolder(id);
      });
    }
    if (folderQuickAddMenu) {
      folderQuickAddMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        const nb = e.target.closest('[data-quick-new]');
        if (nb) { hideFolderMenus(); openFolderEditModal(null, null); return; }
        const b = e.target.closest('[data-quick-folder]');
        if (!b) return;
        const f = getFolder(b.getAttribute('data-quick-folder'));
        const chId = b.getAttribute('data-quick-channel');
        if (!f || !chId) return;
        if (f.channelIds.includes(chId)) {
          f.channelIds = f.channelIds.filter(x => x !== chId);
          showToast(`「${f.name}」から外しました`);
        } else {
          f.channelIds.push(chId);
          showToast(`「${f.name}」に追加しました`);
        }
        saveFolders();
        hideFolderMenus();
      });
    }
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#folderRowMenu, #folderQuickAddMenu, [data-folder-menu], [data-action="modal-folder"]')) hideFolderMenus();
      if (!e.target.closest('#folderNavContainer')) toggleFolderNavDropdown(false);
      if (!e.target.closest('#playlistNavContainer') && typeof togglePlaylistNavDropdown === 'function') togglePlaylistNavDropdown(false);
    });
  }
  bindFolderEvents();

  // =================================================================
  // 16. グローバルイベント委譲 (ブックマーク・詳細メニュー・モーダルボタン)
  // =================================================================
  document.addEventListener('click', (e) => {
    const actionTarget = e.target.closest('[data-action]');
    if (!actionTarget) return;

    const action = actionTarget.getAttribute('data-action');
    if (action === 'external-link') {
      e.stopPropagation();
      return;
    }

    e.stopPropagation();
    if (action === 'bookmark') {
      const vid = actionTarget.getAttribute('data-video-id');
      toggleBookmark(vid);
    } else if (action === 'more-menu') {
      showToast('詳細メニュー');
    } else if (action === 'modal-bookmark') {
      if (currentModalVideo && currentModalVideo.id) {
        toggleBookmark(currentModalVideo.id);
      } else {
        showToast('ブックマークに保存しました');
      }
    } else if (action === 'modal-folder') {
      showFolderQuickAdd(actionTarget.getBoundingClientRect());
    }
  });

  // =================================================================
  // 17. Google Drive (appDataFolder) データ同期 & モーダルUI制御
  // =================================================================
  const driveSyncModal = document.getElementById('driveSyncModal');
  const menuDriveSyncBtn = document.getElementById('menuDriveSyncBtn');
  const menuDriveStatusBadge = document.getElementById('menuDriveStatusBadge');
  let driveSyncTimer = null;
  let isApplyingRemoteSync = false;
  let lastDriveAutoSyncAt = 0;
  let currentDriveStatus = { connected: false, email: '' };
  const DRIVE_BOUND_YT_USER_KEY = 'tubeFolio_drive_bound_yt_user';

  function getCurrentYtUserIdentifier() {
    if (!currentYtAccount || !currentYtAccount.isLoggedIn) return '';
    return (currentYtAccount.userEmail || currentYtAccount.userName || '').trim();
  }

  function getAccountDriveMismatchInfo(driveEmailOverride = null) {
    const driveEmail = (driveEmailOverride !== null ? driveEmailOverride : (currentDriveStatus.email || '')).trim();
    const isConnected = driveEmailOverride !== null ? !!driveEmail : !!currentDriveStatus.connected;
    if (!isConnected || !driveEmail || !currentYtAccount || !currentYtAccount.isLoggedIn) {
      return { mismatch: false, ytLabel: '', driveEmail };
    }
    const ytEmail = (currentYtAccount.userEmail || '').trim();
    const ytName = (currentYtAccount.userName || '').trim();
    const ytLabel = ytEmail && ytName && ytEmail !== ytName ? `${ytName} (${ytEmail})` : (ytEmail || ytName || 'YouTube連携ユーザー');
    const isEmailFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ytEmail);
    if (isEmailFormat && ytEmail.toLowerCase() !== driveEmail.toLowerCase()) {
      return {
        mismatch: true,
        reason: 'email_diff',
        ytLabel,
        driveEmail
      };
    }
    let boundYtUser = '';
    try {
      boundYtUser = (localStorage.getItem(DRIVE_BOUND_YT_USER_KEY) || '').trim();
    } catch (_) {}
    const currentYtId = getCurrentYtUserIdentifier();
    if (boundYtUser && currentYtId && boundYtUser.toLowerCase() !== currentYtId.toLowerCase()) {
      return {
        mismatch: true,
        reason: 'switched_yt_account',
        ytLabel,
        boundYtUser,
        driveEmail
      };
    }
    return { mismatch: false, ytLabel, driveEmail };
  }

  function updateDriveMismatchWarningUI(driveEmailOverride = null) {
    const info = getAccountDriveMismatchInfo(driveEmailOverride);
    const banner = document.getElementById('driveAccountMismatchBanner');
    const detail = document.getElementById('driveAccountMismatchDetail');
    if (banner) banner.classList.toggle('hidden', !info.mismatch);
    if (detail && info.mismatch) {
      detail.textContent = `アカウント設定: ${info.ytLabel} ／ Google Drive: ${info.driveEmail}。別アカウントのデータと混在・上書きしないようご注意ください。`;
    }
    if (menuDriveStatusBadge && currentDriveStatus.connected) {
      if (info.mismatch) {
        menuDriveStatusBadge.textContent = 'Drive!';
        menuDriveStatusBadge.className = 'text-[9px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono whitespace-nowrap flex-shrink-0';
        menuDriveStatusBadge.title = 'アカウント設定とGoogle Driveのユーザーが異なります';
      } else {
        menuDriveStatusBadge.textContent = 'Drive';
        menuDriveStatusBadge.className = 'text-[9px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-mono whitespace-nowrap flex-shrink-0';
        menuDriveStatusBadge.title = `${currentDriveStatus.email || 'Google Drive'} と連携中`;
      }
    }
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    return info;
  }

  function confirmDriveAccountBeforeSync(actionLabel, driveEmailOverride = null) {
    const info = getAccountDriveMismatchInfo(driveEmailOverride);
    if (!info.mismatch) return true;
    addAppLog('drive', 'アカウント不一致警告', `${actionLabel}: アカウント設定(${info.ytLabel}) ≠ Drive(${info.driveEmail})`, 'warn');
    const ok = window.confirm(
      `アカウント設定のユーザー（${info.ytLabel}）と Google Drive のユーザー（${info.driveEmail}）が異なります。\n\n` +
      `このまま「${actionLabel}」を実行すると、別アカウントのデータと混在・上書きされる可能性があります。\n\n` +
      `それでも同期を続行しますか？`
    );
    if (!ok) {
      showToast('ユーザー不一致のため同期を中止しました');
      addAppLog('drive', '同期を中止', `ユーザー不一致により「${actionLabel}」をキャンセル`, 'warn');
    }
    return ok;
  }

  let ytPlaylistOrder = [];

  function collectSyncData() {
    const hydratedFolders = hydrateFolderIcons(Array.isArray(folders) ? folders : [], folderIconsCache);
    const folderIcons = extractFolderIconsMap(hydratedFolders);
    return {
      folders: hydratedFolders,
      folderIcons,
      playlistOrder: Array.isArray(ytPlaylistOrder) ? ytPlaylistOrder.filter(Boolean).map(String) : [],
      bookmarks: Array.from(bookmarkedIds),
      bookmarkVideos: bookmarkedVideos && typeof bookmarkedVideos === 'object' ? bookmarkedVideos : {},
      customVideos: Array.isArray(customVideos) ? customVideos : [],
      notifyChannelIds: typeof notifyChannelIds !== 'undefined' ? Array.from(notifyChannelIds) : [],
      notifyKeywords: typeof notifySettings !== 'undefined' && Array.isArray(notifySettings.keywords) ? notifySettings.keywords : [],
      notifySettings: typeof notifySettings !== 'undefined' ? {
        enabled: !!notifySettings.enabled,
        intervalMinutes: Number(notifySettings.intervalMinutes) || 10
      } : { enabled: true, intervalMinutes: 10 },
      notificationHistory: typeof notificationHistory !== 'undefined' && Array.isArray(notificationHistory)
        ? notificationHistory.slice(0, 100)
        : [],
      assistSettings: typeof assistSettings !== 'undefined' ? assistSettings : null,
      assistChannelFeatures: typeof assistChannelFeatures === 'object' && assistChannelFeatures ? assistChannelFeatures : {},
      assistScanResults: typeof serializeAssistScanResults === 'function' ? serializeAssistScanResults() : {},
      assistAiResults: typeof assistAiResults === 'object' && assistAiResults ? assistAiResults : {},
      assistClearedMap: typeof assistClearedMap === 'object' && assistClearedMap ? assistClearedMap : {},
      tagStore: typeof cachedTagStore !== 'undefined' ? cachedTagStore : null,
      channelInsights: (typeof channelInsightsCache === 'object' && channelInsightsCache) ? channelInsightsCache : {},
      generalSettings: {
        theme: localStorage.getItem('tubeFolio_theme') || (document.documentElement.classList.contains('dark') ? 'dark' : 'light'),
        playbackMode: typeof currentPlaybackMode !== 'undefined' ? currentPlaybackMode : (localStorage.getItem('tubeFolio_playback_mode') || 'modal'),
        mobilePlaybackMode: typeof currentMobilePlaybackMode !== 'undefined' ? currentMobilePlaybackMode : (localStorage.getItem('tubeFolio_mobile_playback_mode') || 'browser_tab'),
        viewMode: localStorage.getItem('tubeFolio_view_mode') || 'grid',
        videoCols: typeof currentVideoCols !== 'undefined' ? String(currentVideoCols) : (localStorage.getItem('tubeFolio_video_cols') || '4'),
        shortsCols: typeof currentShortsCols !== 'undefined' ? String(currentShortsCols) : (localStorage.getItem('tubeFolio_shorts_cols') || '6'),
        thumbPreviewEnabled: typeof thumbPreviewEnabled !== 'undefined' ? !!thumbPreviewEnabled : true,
        thumbPreviewUiScale: typeof thumbPreviewUiScale !== 'undefined' ? Number(thumbPreviewUiScale) || 70 : 70,
        collapsedFolderIds: typeof collapsedFolderIds !== 'undefined' ? Array.from(collapsedFolderIds) : [],
        trendsPrefs: typeof trendsHours !== 'undefined' && typeof trendsCategory !== 'undefined'
          ? { hours: trendsHours, category: trendsCategory }
          : null,
        localLlmSettings: typeof localLlmSettings !== 'undefined' && localLlmSettings && typeof localLlmSettings === 'object'
          ? { ...localLlmSettings }
          : null,
        quickSavePlaylistId: typeof quickSavePlaylistId !== 'undefined' ? (quickSavePlaylistId || '') : (localStorage.getItem('tubeFolio_quick_save_playlist_id') || ''),
        quickSavePlaylistTitle: typeof quickSavePlaylistTitle !== 'undefined' ? (quickSavePlaylistTitle || '') : (localStorage.getItem('tubeFolio_quick_save_playlist_title') || ''),
        channelHoverSettings: typeof channelHoverSettings !== 'undefined' && channelHoverSettings && typeof channelHoverSettings === 'object' ? channelHoverSettings : null,
        hideWatchedVideos: !!hideWatchedVideos,
        hideMembersOnlyVideos: !!hideMembersOnlyVideos,
        sortOrder: typeof currentSort !== 'undefined' ? currentSort : 'recommended',
        playlistSortOrder: (document.getElementById('playlistSortSelect') && document.getElementById('playlistSortSelect').value) || 'recommended',
        playlistVideoCols: (document.getElementById('playlistVideoColsSelect') && document.getElementById('playlistVideoColsSelect').value) || 'auto',
        ytToolsSettings: typeof ytToolsSettings !== 'undefined' ? ytToolsSettings : null
      }
    };
  }

  function applySyncData(data) {
    if (!data || typeof data !== 'object') return;
    isApplyingRemoteSync = true;
    try {
      const prevFolderNameById = new Map();
      (Array.isArray(folders) ? folders : []).forEach(f => {
        if (f && f.id && f.name) prevFolderNameById.set(f.id, f.name);
      });
      if (Array.isArray(data.folders)) {
        const incomingIcons = (data.folderIcons && typeof data.folderIcons === 'object' && !Array.isArray(data.folderIcons))
          ? data.folderIcons
          : {};
        folderIconsCache = { ...folderIconsCache, ...incomingIcons };
        folders = hydrateFolderIcons(
          data.folders.filter(f => f && f.id && f.name),
          folderIconsCache
        );
        folders.forEach(f => { if (!Array.isArray(f.channelIds)) f.channelIds = []; });
        folderIconsCache = extractFolderIconsMap(folders);
        saveFoldersToLocalStorage(folders);
        if (isExtensionEnv && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({
            tubeFolio_folders: folders,
            tubeFolio_folder_icons: folderIconsCache
          }).catch(() => {});
        }
      }
      if (Array.isArray(data.playlistOrder)) {
        ytPlaylistOrder = Array.from(new Set(data.playlistOrder.map(id => String(id || '').trim()).filter(Boolean)));
        if (isExtensionEnv && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ tubeFolio_playlist_order: ytPlaylistOrder }).catch(() => {});
        }
        if (Array.isArray(ytPlaylists) && ytPlaylists.length > 0 && typeof applyPlaylistOrder === 'function') {
          ytPlaylists = applyPlaylistOrder(ytPlaylists);
          if (typeof renderPlaylistNavDropdown === 'function') renderPlaylistNavDropdown();
          if (typeof isPlaylistPageActive !== 'undefined' && isPlaylistPageActive && typeof selectedPlaylistId !== 'undefined' && selectedPlaylistId === '__library__' && typeof renderPlaylistLibraryGrid === 'function') {
            renderPlaylistLibraryGrid();
          }
        }
      }
      if (Array.isArray(data.bookmarks)) {
        bookmarkedIds = new Set(data.bookmarks);
        localStorage.setItem('tubeFolio_bookmarks', JSON.stringify(Array.from(bookmarkedIds)));
      }
      if (data.bookmarkVideos && typeof data.bookmarkVideos === 'object' && !Array.isArray(data.bookmarkVideos)) {
        bookmarkedVideos = data.bookmarkVideos;
        localStorage.setItem('tubeFolio_bookmark_videos', JSON.stringify(bookmarkedVideos));
      }
      if (Array.isArray(data.customVideos)) {
        customVideos = data.customVideos;
        if (isExtensionEnv) {
          chrome.storage.local.set({ tubeFolio_custom_videos: customVideos }).catch(() => {});
        }
      }
      if (Array.isArray(data.notifyChannelIds) && typeof notifyChannelIds !== 'undefined') {
        notifyChannelIds = new Set(data.notifyChannelIds.filter(Boolean));
        if (typeof saveNotifyChannelIds === 'function') saveNotifyChannelIds();
      }
      if (Array.isArray(data.notifyKeywords) && typeof notifySettings !== 'undefined') {
        notifySettings.keywords = data.notifyKeywords.map(k => String(k || '').trim()).filter(Boolean);
        if (typeof saveNotifySettings === 'function') saveNotifySettings();
      }
      if (data.notifySettings && typeof data.notifySettings === 'object' && typeof notifySettings !== 'undefined') {
        notifySettings.enabled = data.notifySettings.enabled !== false;
        const mins = Number(data.notifySettings.intervalMinutes);
        if ([5, 10, 15].includes(mins)) notifySettings.intervalMinutes = mins;
        if (typeof saveNotifySettings === 'function') saveNotifySettings();
        if (typeof renderNotifySettingsUI === 'function') renderNotifySettingsUI();
        if (typeof restartNewVideoCheckTimer === 'function') restartNewVideoCheckTimer();
      }
      if (Array.isArray(data.notificationHistory) && typeof notificationHistory !== 'undefined') {
        notificationHistory = data.notificationHistory.slice(0, 100);
        if (typeof saveNotificationHistory === 'function') saveNotificationHistory();
        if (typeof renderNotificationHistoryPanel === 'function') renderNotificationHistoryPanel();
      }
      if (data.assistSettings && typeof data.assistSettings === 'object' && typeof assistSettings !== 'undefined') {
        const rawFk = data.assistSettings.folderKeywords && typeof data.assistSettings.folderKeywords === 'object' ? data.assistSettings.folderKeywords : {};
        const currentFolderIds = new Set((Array.isArray(folders) ? folders : []).map(f => f && f.id).filter(Boolean));
        const folderIdByUniqueName = new Map();
        const nameCounts = new Map();
        (Array.isArray(folders) ? folders : []).forEach(f => {
          if (f && f.name) nameCounts.set(f.name, (nameCounts.get(f.name) || 0) + 1);
        });
        (Array.isArray(folders) ? folders : []).forEach(f => {
          if (f && f.id && f.name && nameCounts.get(f.name) === 1) folderIdByUniqueName.set(f.name, f.id);
        });
        const remappedFk = {};
        Object.entries(rawFk).forEach(([fid, arr]) => {
          if (!Array.isArray(arr) || arr.length === 0) return;
          let targetId = fid;
          if (!currentFolderIds.has(fid)) {
            const oldName = prevFolderNameById.get(fid);
            if (oldName && folderIdByUniqueName.has(oldName)) {
              targetId = folderIdByUniqueName.get(oldName);
            }
          }
          remappedFk[targetId] = Array.from(new Set([...(remappedFk[targetId] || []), ...arr]));
        });
        assistSettings = {
          enabled: !!data.assistSettings.enabled,
          folderKeywords: remappedFk,
          lockedChannelIds: Array.isArray(data.assistSettings.lockedChannelIds) ? data.assistSettings.lockedChannelIds : (assistSettings.lockedChannelIds || []),
          autoLockOnManualMove: data.assistSettings.autoLockOnManualMove !== false,
          defaultMode: data.assistSettings.defaultMode === 'add' ? 'add' : 'move'
        };
        if (typeof saveAssistSettings === 'function') saveAssistSettings();
        if (typeof renderAssistSettingsUI === 'function') renderAssistSettingsUI();
        if (typeof updateManageAssistVisibility === 'function') updateManageAssistVisibility();
      }
      if (data.assistClearedMap && typeof data.assistClearedMap === 'object' && !Array.isArray(data.assistClearedMap) && typeof assistClearedMap !== 'undefined') {
        Object.entries(data.assistClearedMap).forEach(([cid, ts]) => {
          const t = Number(ts) || 0;
          if (cid && t > (Number(assistClearedMap[cid]) || 0)) assistClearedMap[cid] = t;
        });
        try { localStorage.setItem(ASSIST_CLEARED_MAP_KEY, JSON.stringify(assistClearedMap)); } catch (_) {}
        if (isExtensionEnv && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ tubeFolio_assist_cleared_map: assistClearedMap }).catch(() => {});
        }
      }
      if (data.assistChannelFeatures && typeof data.assistChannelFeatures === 'object' && !Array.isArray(data.assistChannelFeatures) && typeof assistChannelFeatures !== 'undefined') {
        Object.entries(data.assistChannelFeatures).forEach(([cid, val]) => {
          if (!cid || !val || typeof val !== 'object') return;
          const cur = assistChannelFeatures[cid];
          const valTime = Number(val.updatedAt) || 0;
          const curTime = Number(cur && cur.updatedAt) || 0;
          const valWords = Array.isArray(val.topWords) ? val.topWords.length : 0;
          const curWords = Array.isArray(cur && cur.topWords) ? cur.topWords.length : 0;
          if (!cur || valTime > curTime || (valTime === curTime && valWords >= curWords)) {
            assistChannelFeatures[cid] = val;
          }
        });
        try { localStorage.setItem(ASSIST_CHANNEL_FEATURES_KEY, JSON.stringify(assistChannelFeatures)); } catch (_) {}
        if (isExtensionEnv && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ tubeFolio_assist_channel_features: assistChannelFeatures }).catch(() => {});
        }
      }
      if (data.assistAiResults && typeof data.assistAiResults === 'object' && !Array.isArray(data.assistAiResults) && typeof assistAiResults !== 'undefined') {
        Object.entries(data.assistAiResults).forEach(([cid, val]) => {
          if (!cid || !val || typeof val !== 'object') return;
          const cur = assistAiResults[cid];
          if (!cur || (Number(val.evaluatedAt) || 0) >= (Number(cur.evaluatedAt) || 0)) {
            assistAiResults[cid] = val;
          }
        });
        try { localStorage.setItem(ASSIST_AI_RESULTS_KEY, JSON.stringify(assistAiResults)); } catch (_) {}
        if (isExtensionEnv && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ tubeFolio_assist_ai_results: assistAiResults }).catch(() => {});
        }
      }
      if (data.assistScanResults && typeof data.assistScanResults === 'object' && !Array.isArray(data.assistScanResults) && typeof hydrateAssistScanByChannelFromObject === 'function') {
        const mergedScan = serializeAssistScanResults();
        Object.entries(data.assistScanResults).forEach(([cid, val]) => {
          if (!cid || !val || typeof val !== 'object') return;
          const cur = mergedScan[cid];
          if (!cur || (Number(val.updatedAt) || 0) >= (Number(cur.updatedAt) || 0)) {
            mergedScan[cid] = val;
          }
        });
        hydrateAssistScanByChannelFromObject(mergedScan);
        const serializedScan = serializeAssistScanResults();
        try { localStorage.setItem(ASSIST_SCAN_RESULTS_KEY, JSON.stringify(serializedScan)); } catch (_) {}
        if (isExtensionEnv && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ tubeFolio_assist_scan_results: serializedScan }).catch(() => {});
        }
      }
      if (isFolderPageActive && folderPageMode === 'manage') {
        if (typeof renderAssistScanResults === 'function') renderAssistScanResults();
        if (typeof renderAssistImportStatus === 'function') renderAssistImportStatus();
      }
      if (data.tagStore && typeof data.tagStore === 'object' && typeof cachedTagStore !== 'undefined') {
        cachedTagStore = data.tagStore;
        if (isExtensionEnv && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ tubeFolio_tag_store: cachedTagStore }).catch(() => {});
        }
        if (typeof renderTagSearchTab === 'function') renderTagSearchTab();
      }
      if (data.channelInsights && typeof data.channelInsights === 'object' && !Array.isArray(data.channelInsights) && typeof channelInsightsCache !== 'undefined') {
        Object.entries(data.channelInsights).forEach(([cid, val]) => {
          if (!cid || !val || typeof val !== 'object') return;
          const cur = channelInsightsCache[cid];
          if (!cur || (Number(val.fetchedAt) || 0) >= (Number(cur.fetchedAt) || 0)) {
            channelInsightsCache[cid] = val;
          }
        });
        if (isExtensionEnv && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ tubeFolio_channel_insights: channelInsightsCache }).catch(() => {});
        }
        if (isFolderPageActive && folderPageMode === 'manage' && typeof renderManageChannelTable === 'function') {
          renderManageChannelTable();
        }
      }
      if (data.generalSettings && typeof data.generalSettings === 'object') {
        const gs = data.generalSettings;
        if (gs.theme === 'dark' || gs.theme === 'light') {
          if (typeof applyTheme === 'function') {
            applyTheme(gs.theme === 'dark');
          } else {
            document.documentElement.classList.toggle('dark', gs.theme === 'dark');
            try { localStorage.setItem('tubeFolio_theme', gs.theme); } catch (_) {}
          }
        }
        if (gs.playbackMode && typeof applyPlaybackMode === 'function') {
          applyPlaybackMode(gs.playbackMode, false);
        }
        if (gs.mobilePlaybackMode && typeof applyMobilePlaybackMode === 'function') {
          applyMobilePlaybackMode(gs.mobilePlaybackMode, false);
        }
        if (gs.viewMode) {
          try { localStorage.setItem('tubeFolio_view_mode', gs.viewMode); } catch (_) {}
          if (typeof switchHomeView === 'function') switchHomeView(gs.viewMode, false);
        }
        if ((gs.videoCols || gs.shortsCols) && typeof applyGridColumns === 'function') {
          applyGridColumns(
            gs.videoCols || (typeof currentVideoCols !== 'undefined' ? currentVideoCols : '4'),
            gs.shortsCols || (typeof currentShortsCols !== 'undefined' ? currentShortsCols : '6'),
            false
          );
        }
        if (typeof gs.thumbPreviewEnabled === 'boolean' && typeof thumbPreviewEnabled !== 'undefined') {
          thumbPreviewEnabled = gs.thumbPreviewEnabled;
          try { localStorage.setItem('tubeFolio_thumb_preview_enabled', thumbPreviewEnabled ? '1' : '0'); } catch (_) {}
        }
        if (gs.thumbPreviewUiScale !== undefined && typeof thumbPreviewUiScale !== 'undefined' && typeof parsePreviewUiScale === 'function') {
          thumbPreviewUiScale = parsePreviewUiScale(gs.thumbPreviewUiScale, 70);
          try { localStorage.setItem('tubeFolio_thumb_preview_ui_scale', String(thumbPreviewUiScale)); } catch (_) {}
        }
        if (typeof renderThumbPreviewSettingsUI === 'function') renderThumbPreviewSettingsUI();
        if (Array.isArray(gs.collapsedFolderIds) && typeof collapsedFolderIds !== 'undefined') {
          collapsedFolderIds = new Set(gs.collapsedFolderIds.filter(Boolean));
          try { localStorage.setItem('tubeFolio_collapsed_folders', JSON.stringify(Array.from(collapsedFolderIds))); } catch (_) {}
        }
        if (gs.trendsPrefs && typeof gs.trendsPrefs === 'object' && typeof trendsHours !== 'undefined' && typeof trendsCategory !== 'undefined') {
          if (gs.trendsPrefs.hours) trendsHours = String(gs.trendsPrefs.hours);
          if (gs.trendsPrefs.category) trendsCategory = String(gs.trendsPrefs.category);
          try { localStorage.setItem('tubeFolio_trends_prefs', JSON.stringify({ hours: trendsHours, category: trendsCategory })); } catch (_) {}
        }
        if (gs.localLlmSettings && typeof gs.localLlmSettings === 'object' && typeof localLlmSettings !== 'undefined') {
          if (typeof gs.localLlmSettings.endpoint === 'string' && gs.localLlmSettings.endpoint.trim()) {
            localLlmSettings.endpoint = gs.localLlmSettings.endpoint.trim();
          }
          if (typeof gs.localLlmSettings.model === 'string') localLlmSettings.model = gs.localLlmSettings.model;
          if (typeof gs.localLlmSettings.scoreThreshold === 'string') localLlmSettings.scoreThreshold = gs.localLlmSettings.scoreThreshold;
          if (typeof gs.localLlmSettings.lockFilter === 'string') localLlmSettings.lockFilter = gs.localLlmSettings.lockFilter;
          if (typeof gs.localLlmSettings.includeJudged === 'boolean') localLlmSettings.includeJudged = gs.localLlmSettings.includeJudged;
          try { localStorage.setItem(LOCAL_LLM_SETTINGS_KEY, JSON.stringify(localLlmSettings)); } catch (_) {}
        }
        if (typeof gs.quickSavePlaylistId === 'string') {
          if (typeof quickSavePlaylistId !== 'undefined') quickSavePlaylistId = gs.quickSavePlaylistId;
          if (typeof quickSavePlaylistTitle !== 'undefined') quickSavePlaylistTitle = gs.quickSavePlaylistTitle || '';
          try {
            localStorage.setItem('tubeFolio_quick_save_playlist_id', gs.quickSavePlaylistId);
            localStorage.setItem('tubeFolio_quick_save_playlist_title', gs.quickSavePlaylistTitle || '');
          } catch (_) {}
          if (isExtensionEnv && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({
              tubeFolio_quick_save_playlist_id: gs.quickSavePlaylistId,
              tubeFolio_quick_save_playlist_title: gs.quickSavePlaylistTitle || ''
            }).catch(() => {});
          }
        }
        if (gs.channelHoverSettings && typeof gs.channelHoverSettings === 'object' && typeof channelHoverSettings !== 'undefined') {
          channelHoverSettings = { ...channelHoverSettings, ...gs.channelHoverSettings };
          try { localStorage.setItem('tubeFolio_channel_hover_settings', JSON.stringify(channelHoverSettings)); } catch (_) {}
          if (typeof syncFolderHoverCardToggleUI === 'function') syncFolderHoverCardToggleUI();
        }
        if (typeof gs.hideWatchedVideos === 'boolean') {
          hideWatchedVideos = gs.hideWatchedVideos;
          try { localStorage.setItem('tubeFolio_hide_watched', hideWatchedVideos ? '1' : '0'); } catch (_) {}
          if (typeof updateHomeFilterButtonsUI === 'function') updateHomeFilterButtonsUI();
          if (typeof updatePlaylistFilterButtonsUI === 'function') updatePlaylistFilterButtonsUI();
        }
        if (typeof gs.hideMembersOnlyVideos === 'boolean') {
          hideMembersOnlyVideos = gs.hideMembersOnlyVideos;
          try { localStorage.setItem('tubeFolio_hide_members', hideMembersOnlyVideos ? '1' : '0'); } catch (_) {}
          if (typeof updateHomeFilterButtonsUI === 'function') updateHomeFilterButtonsUI();
          if (typeof updatePlaylistFilterButtonsUI === 'function') updatePlaylistFilterButtonsUI();
        }
        if (gs.sortOrder && typeof currentSort !== 'undefined') {
          currentSort = gs.sortOrder;
          if (sortSelect) sortSelect.value = gs.sortOrder;
        }
        if (gs.playlistSortOrder) {
          const plSortEl = document.getElementById('playlistSortSelect');
          if (plSortEl) plSortEl.value = gs.playlistSortOrder;
        }
        if (gs.playlistVideoCols) {
          const plColsEl = document.getElementById('playlistVideoColsSelect');
          if (plColsEl) plColsEl.value = gs.playlistVideoCols;
        }
        if (gs.ytToolsSettings && typeof gs.ytToolsSettings === 'object' && typeof ytToolsSettings !== 'undefined') {
          ytToolsSettings = {
            adFastForward: gs.ytToolsSettings.adFastForward !== false,
            sponsorBlock: gs.ytToolsSettings.sponsorBlock !== false,
            autoSubtitle: gs.ytToolsSettings.autoSubtitle !== false,
            closeChapterOnSelect: !!gs.ytToolsSettings.closeChapterOnSelect,
            pipEnabled: gs.ytToolsSettings.pipEnabled !== false,
            pipPosition: ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'manual'].includes(gs.ytToolsSettings.pipPosition) ? gs.ytToolsSettings.pipPosition : 'bottom-right',
            endScreenEnabled: gs.ytToolsSettings.endScreenEnabled !== false,
            endScreenBeforeSec: Math.max(0, Number(gs.ytToolsSettings.endScreenBeforeSec) || 0),
            ytThumbQuickSave: gs.ytToolsSettings.ytThumbQuickSave !== false,
            bedtimeEnabled: !!gs.ytToolsSettings.bedtimeEnabled,
            bedtimeStart: typeof gs.ytToolsSettings.bedtimeStart === 'string' ? gs.ytToolsSettings.bedtimeStart : '23:30',
            bedtimeEnd: typeof gs.ytToolsSettings.bedtimeEnd === 'string' ? gs.ytToolsSettings.bedtimeEnd : '06:00',
            breakEnabled: !!gs.ytToolsSettings.breakEnabled,
            breakMinutes: Math.max(5, Number(gs.ytToolsSettings.breakMinutes) || 60)
          };
          try { localStorage.setItem(YT_TOOLS_SETTINGS_KEY, JSON.stringify(ytToolsSettings)); } catch (_) {}
          if (isExtensionEnv && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ tubeFolio_yt_tools_settings: ytToolsSettings }).catch(() => {});
          }
          if (typeof renderYtToolsSettingsUI === 'function') renderYtToolsSettingsUI();
        }
      }
      renderAllViews();
      renderFolderNavDropdown();
      if (isFolderPageActive) {
        renderFolderPage();
        if (folderPageMode === 'manage') renderFolderManagePage();
      }
      if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    } finally {
      isApplyingRemoteSync = false;
    }
  }

  const DRIVE_AUTO_SAVE_DELAY_MS = 3000;
  let driveSyncScheduleTimer = null;
  let driveSyncAutoPushInFlight = false;
  let driveSyncAutoPushPending = false;
  let lastAutoPushUpdatedAt = '';
  const driveSyncPendingReasons = new Set();

  function triggerAutoDrivePush(localData, nowIso) {
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    if (driveSyncAutoPushInFlight) {
      driveSyncAutoPushPending = true;
      return;
    }
    driveSyncAutoPushInFlight = true;
    lastAutoPushUpdatedAt = nowIso;
    const reasons = Array.from(driveSyncPendingReasons);
    driveSyncPendingReasons.clear();

    chrome.runtime.sendMessage({
      action: 'DRIVE_SYNC_NOW',
      mode: 'push',
      localData,
      localUpdatedAt: nowIso,
      interactive: false
    }, (res) => {
      driveSyncAutoPushInFlight = false;
      if (chrome.runtime.lastError || !res) {
        const msg = chrome.runtime.lastError ? chrome.runtime.lastError.message : '応答なし';
        if (typeof addAppLog === 'function') addAppLog('drive', 'Google Drive自動保存失敗', msg);
      } else if (res.skipped) {
        // 未連携時は静かにスキップする
      } else if (res.success) {
        if (typeof addAppLog === 'function') {
          addAppLog('drive', 'Google Driveへ自動保存', reasons.length ? `対象: ${reasons.join(', ')}` : '設定変更を反映');
        }
      } else {
        if (typeof addAppLog === 'function') {
          addAppLog('drive', 'Google Drive自動保存失敗', res.error || 'エラー');
        }
      }
      refreshDriveSyncUI();
      if (driveSyncAutoPushPending && driveSyncScheduleTimer === null) {
        driveSyncAutoPushPending = false;
        scheduleDriveSync('pending');
      }
    });
  }

  function scheduleDriveSync(reason = '') {
    if (isApplyingRemoteSync || !isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    if (reason) driveSyncPendingReasons.add(String(reason));
    const immediateIso = new Date().toISOString();
    chrome.storage.local.get(['tubeFolio_drive_meta'], (res) => {
      const prevMeta = (res && res.tubeFolio_drive_meta) || {};
      chrome.storage.local.set({
        tubeFolio_drive_meta: { ...prevMeta, localUpdatedAt: immediateIso, dirty: true }
      });
    });
    if (driveSyncScheduleTimer) clearTimeout(driveSyncScheduleTimer);
    driveSyncScheduleTimer = setTimeout(() => {
      driveSyncScheduleTimer = null;
      const nowIso = new Date().toISOString();
      const localData = collectSyncData();
      chrome.storage.local.get(['tubeFolio_drive_meta'], (res) => {
        const prevMeta = (res && res.tubeFolio_drive_meta) || {};
        chrome.storage.local.set({
          tubeFolio_sync_snapshot: { updatedAt: nowIso, data: localData },
          tubeFolio_drive_meta: { ...prevMeta, localUpdatedAt: nowIso, dirty: true }
        }, () => {
          refreshDriveSyncUI();
          triggerAutoDrivePush(localData, nowIso);
        });
      });
    }, DRIVE_AUTO_SAVE_DELAY_MS);
  }

  if (isExtensionEnv && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local' || isApplyingRemoteSync) return;
      const metaNew = changes.tubeFolio_drive_meta && changes.tubeFolio_drive_meta.newValue;
      const snapNew = changes.tubeFolio_sync_snapshot && changes.tubeFolio_sync_snapshot.newValue;
      if (metaNew && metaNew.dirty === false && snapNew && snapNew.data) {
        if (driveSyncScheduleTimer !== null || driveSyncAutoPushInFlight) return;
        if (lastAutoPushUpdatedAt && snapNew.updatedAt === lastAutoPushUpdatedAt) {
          refreshDriveSyncUI();
          return;
        }
        applySyncData(snapNew.data);
        refreshDriveSyncUI();
      } else if (metaNew) {
        refreshDriveSyncUI();
      }
    });
  }

  function consumePendingBgNotifyEvents(events) {
    if (!Array.isArray(events) || events.length === 0) return;
    const existingIds = new Set(
      (Array.isArray(notificationHistory) ? notificationHistory : [])
        .map(h => h && h.videoId)
        .filter(Boolean)
    );
    let addedCount = 0;
    let shownCount = 0;
    events.forEach((n) => {
      if (!n || !n.videoId) return;
      seenNotifyVideoIds.add(n.videoId);
      if (existingIds.has(n.videoId)) return;
      existingIds.add(n.videoId);
      const savedItem = addNotificationHistoryItem(n);
      addedCount++;
      if (shownCount < 3) {
        showVideoNotificationBanner(savedItem);
        shownCount++;
      }
    });
    if (addedCount > 0 || events.length > 0) {
      saveSeenNotifyVideoIds();
      chrome.storage.local.remove(['tubeFolio_notify_bg_events']).catch(() => {});
    }
  }

  if (isExtensionEnv && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local' || !changes) return;
      const bgNotifyEvents = changes.tubeFolio_notify_bg_events && changes.tubeFolio_notify_bg_events.newValue;
      if (Array.isArray(bgNotifyEvents) && bgNotifyEvents.length > 0) {
        consumePendingBgNotifyEvents(bgNotifyEvents);
      }
    });
    if (chrome.storage.local && chrome.storage.local.get) {
      setTimeout(() => {
        chrome.storage.local.get(['tubeFolio_notify_bg_events'], (res) => {
          if (chrome.runtime.lastError || !res) return;
          if (Array.isArray(res.tubeFolio_notify_bg_events) && res.tubeFolio_notify_bg_events.length > 0) {
            consumePendingBgNotifyEvents(res.tubeFolio_notify_bg_events);
          }
        });
      }, 800);
    }
  }

  function formatSyncDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleString('ja-JP', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  function renderDriveSyncDetailsTable(dataOverride = null) {
    const wrap = document.getElementById('driveSyncDetailsTableWrap');
    if (!wrap) return;
    const data = dataOverride || collectSyncData();
    const folderList = Array.isArray(data.folders) ? data.folders : [];
    const pngIconCount = folderList.filter(f => f && f.iconImage && String(f.iconImage).startsWith('data:image/')).length;
    const totalFolderChannels = folderList.reduce((sum, f) => sum + (Array.isArray(f.channelIds) ? f.channelIds.length : 0), 0);
    const playlistOrderCount = Array.isArray(data.playlistOrder) ? data.playlistOrder.length : 0;
    const bookmarkCount = Array.isArray(data.bookmarks) ? data.bookmarks.length : 0;
    const bookmarkVideoCacheCount = data.bookmarkVideos && typeof data.bookmarkVideos === 'object' ? Object.keys(data.bookmarkVideos).length : 0;
    const customVideoCount = Array.isArray(data.customVideos) ? data.customVideos.length : 0;
    const tagObj = data.tagStore && data.tagStore.tags ? data.tagStore.tags : {};
    const tagCount = Object.keys(tagObj).length;
    const pinnedTagCount = Object.values(tagObj).filter(t => t && t.pinned).length;
    const blockedTagCount = data.tagStore && Array.isArray(data.tagStore.blockedTags) ? data.tagStore.blockedTags.length : 0;
    const maxTagsCount = (data.tagStore && Number(data.tagStore.maxTags)) || 200;
    const assistFk = (data.assistSettings && data.assistSettings.folderKeywords && typeof data.assistSettings.folderKeywords === 'object')
      ? data.assistSettings.folderKeywords
      : {};
    const assistKwFolders = Object.values(assistFk).filter(arr => Array.isArray(arr) && arr.length > 0).length;
    const assistTotalKeywords = Object.values(assistFk).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0);
    const assistEnabled = !!(data.assistSettings && data.assistSettings.enabled);
    const ns = data.notifySettings || {};
    const notifyEnabled = ns.enabled !== false;
    const notifyInterval = Number(ns.intervalMinutes) || 10;
    const gs = data.generalSettings || {};
    const themeLabel = gs.theme === 'dark' ? 'ダーク' : 'ライト';
    const playbackLabel = gs.playbackMode === 'youtube' ? 'YouTubeで開く' : gs.playbackMode === 'pip' ? 'PiP' : 'モーダル';
    const viewModeLabel = gs.viewMode === 'list' ? 'リスト' : 'グリッド';
    const quickSaveLabel = gs.quickSavePlaylistTitle || gs.quickSavePlaylistId || '未設定';
    const hoverEnabled = !(gs.channelHoverSettings && gs.channelHoverSettings.enabled === false);
    const hoverLabel = hoverEnabled ? 'ON' : 'OFF';
    const ytTools = (gs.ytToolsSettings && typeof gs.ytToolsSettings === 'object') ? gs.ytToolsSettings : {};

    const rows = [
      { name: 'フォルダ設定・アイコン', value: `フォルダ: ${folderList.length}個 / PNGアイコン: ${pngIconCount}個 / 登録ch: ${totalFolderChannels}件`, mode: '通常同期' },
      { name: 'ホバー・最新日キャッシュ', value: `${Object.keys(data.channelInsights || {}).length} チャンネル`, mode: 'マージ共有' },
      { name: '再生リストの並び順', value: `並び順設定: ${playlistOrderCount} 件`, mode: '通常同期' },
      { name: 'ブックマーク', value: `${bookmarkCount} 件（詳細キャッシュ: ${bookmarkVideoCacheCount} 件）`, mode: '通常同期' },
      { name: 'URL追加動画', value: `${customVideoCount} 件`, mode: '通常同期' },
      { name: 'タグ検索データ', value: `収集タグ ${tagCount} 件（ピン留め ${pinnedTagCount} 件） / 除外 ${blockedTagCount} 件 / 上限 ${maxTagsCount} 件`, mode: '常に統合' },
      { name: '登録補助データ', value: `${assistEnabled ? 'ON' : 'OFF'}（${assistKwFolders}フォルダ / キーワード ${assistTotalKeywords}個）`, mode: '通常同期' },
      { name: 'スキャンデータ（特徴語・候補）', value: `特徴語 ${Object.keys(data.assistChannelFeatures || {}).length} ch / 候補 ${Object.keys(data.assistScanResults || {}).length} 件`, mode: '通常同期' },
      { name: 'AI判定キャッシュ', value: `判定済み ${Object.keys(data.assistAiResults || {}).length} ch`, mode: '通常同期' },
      { name: '通知設定・履歴', value: `通知 ${notifyEnabled ? 'ON' : 'OFF'}（${notifyInterval}分） / チャンネル ${(data.notifyChannelIds || []).length}件 / キーワード ${(data.notifyKeywords || []).length}件 / 履歴 ${(data.notificationHistory || []).length}件`, mode: '通常同期' },
      { name: '環境設定（表示・再生）', value: `${themeLabel} / ${playbackLabel} / ${viewModeLabel} / 動画${gs.videoCols || 4}列・ショート${gs.shortsCols || 6}列`, mode: '通常同期' },
      { name: 'フィルタ・並び替え設定', value: `視聴済み非表示: ${gs.hideWatchedVideos ? 'ON' : 'OFF'} / メンバー限定非表示: ${gs.hideMembersOnlyVideos ? 'ON' : 'OFF'} / 並び順: ${gs.sortOrder || 'recommended'}（再生リスト: ${gs.playlistSortOrder || 'recommended'}・${gs.playlistVideoCols || 'auto'}列）`, mode: '通常同期' },
      { name: 'クイック保存・ホバー設定', value: `クイック保存先: ${quickSaveLabel} / チャンネルホバー: ${hoverLabel}`, mode: '通常同期' },
      { name: 'YouTube視聴ページ拡張', value: `広告早送り: ${ytTools.adFastForward !== false ? 'ON' : 'OFF'} / SponsorBlock: ${ytTools.sponsorBlock !== false ? 'ON' : 'OFF'} / 自動字幕: ${ytTools.autoSubtitle !== false ? 'ON' : 'OFF'}`, mode: '通常同期' }
    ];

    wrap.innerHTML = `<table class="w-full text-left border-collapse text-[11px]">
      <thead class="sticky top-0 bg-lenval-surface dark:bg-stone-900 z-10">
        <tr class="border-b border-lenval-border/60 dark:border-stone-800 text-[10px] text-lenval-muted">
          <th class="py-1.5 px-3 font-medium">項目</th>
          <th class="py-1.5 px-2 font-medium">現在の内容</th>
          <th class="py-1.5 px-3 font-medium text-right">同期方式</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-lenval-border/40 dark:divide-stone-800/60">
        ${rows.map(r => `<tr>
          <td class="py-1.5 px-3 font-medium whitespace-nowrap">${escapeHtml(r.name)}</td>
          <td class="py-1.5 px-2 text-lenval-muted dark:text-stone-300">${escapeHtml(r.value)}</td>
          <td class="py-1.5 px-3 text-right whitespace-nowrap"><span class="px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-stone-800 text-[10px]">${escapeHtml(r.mode)}</span></td>
        </tr>`).join('')}
      </tbody>
    </table>`;
  }

  const driveSyncDetailsBtn = document.getElementById('driveSyncDetailsBtn');
  if (driveSyncDetailsBtn) {
    driveSyncDetailsBtn.addEventListener('click', () => {
      const panel = document.getElementById('driveSyncDetailsPanel');
      if (!panel) return;
      const willOpen = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !willOpen);
      driveSyncDetailsBtn.textContent = willOpen ? '一覧を閉じる' : '共有内容の一覧を見る';
      if (willOpen) renderDriveSyncDetailsTable();
    });
  }

  function refreshDriveSyncUI() {
    const data = collectSyncData();
    const fEl = document.getElementById('driveCountFolders');
    const bEl = document.getElementById('driveCountBookmarks');
    const cEl = document.getElementById('driveCountCustomVideos');
    if (fEl) fEl.textContent = String(data.folders.length);
    if (bEl) bEl.textContent = String(data.bookmarks.length);
    if (cEl) cEl.textContent = String(data.customVideos.length);
    if (typeof renderDriveSyncDetailsTable === 'function') renderDriveSyncDetailsTable(data);

    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    chrome.runtime.sendMessage({ action: 'DRIVE_GET_STATUS' }, (res) => {
      if (chrome.runtime.lastError || !res || !res.success) return;
      const connected = !!res.connected;
      currentDriveStatus = { connected, email: res.email || '' };
      if (menuDriveStatusBadge) {
        menuDriveStatusBadge.textContent = connected ? 'Drive' : 'Drive未';
        menuDriveStatusBadge.className = connected
          ? 'text-[9px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-mono whitespace-nowrap flex-shrink-0'
          : 'text-[9px] px-2 py-0.5 rounded-full bg-lenval-surface dark:bg-stone-800 border border-lenval-border dark:border-stone-700 text-stone-500 font-mono whitespace-nowrap flex-shrink-0';
      }
      const badge = document.getElementById('driveSyncStatusBadge');
      const accEl = document.getElementById('driveSyncAccountText');
      const timeEl = document.getElementById('driveSyncLastTimeText');
      const errBox = document.getElementById('driveSyncErrorBox');
      const clientIdIn = document.getElementById('driveClientIdInput');
      const secretIn = document.getElementById('driveClientSecretInput');
      const redirectIn = document.getElementById('driveRedirectUriInput');
      const outActions = document.getElementById('driveLoggedOutActions');
      const inActions = document.getElementById('driveLoggedInActions');
      const cfgSection = document.getElementById('driveConfigSection');

      if (badge) {
        badge.textContent = connected ? '連携中' : '未連携';
        badge.className = connected
          ? 'text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-medium'
          : 'text-[10px] px-2 py-0.5 rounded-full bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-medium';
      }
      if (accEl) accEl.textContent = connected ? (res.email || 'Google アカウント') : '-';
      if (timeEl) timeEl.textContent = formatSyncDateTime(res.meta && res.meta.lastSyncAt);
      if (errBox) {
        const errMsg = res.meta && res.meta.lastError;
        errBox.classList.toggle('hidden', !errMsg);
        if (errMsg) errBox.textContent = errMsg;
      }
      if (clientIdIn && !clientIdIn.value && res.clientId) clientIdIn.value = res.clientId;
      if (secretIn && !secretIn.value && res.hasClientSecret) secretIn.placeholder = '設定済み（変更時のみ入力）';
      if (redirectIn && res.redirectUri) redirectIn.value = res.redirectUri;
      if (outActions) outActions.classList.toggle('hidden', connected);
      if (inActions) inActions.classList.toggle('hidden', !connected);
      if (cfgSection && connected && !cfgSection.dataset.userToggled) {
        cfgSection.classList.add('hidden');
      }
      updateDriveMismatchWarningUI();
    });
  }

  function openDriveSyncModal() {
    if (titleSettingsMenu) {
      titleSettingsMenu.classList.remove('menu-visible');
      titleSettingsMenu.classList.add('menu-hidden');
    }
    openAuthModal('drive');
  }

  function closeDriveSyncModal() {
    closeAuthModal();
  }

  function initDriveSync() {
    // 起動時・タブ復帰時に自動で上書きや和集合マージを行わず、ステータス表示のみ更新する
    refreshDriveSyncUI();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastDriveAutoSyncAt < 5 * 60 * 1000) return;
    initDriveSync();
  });

  if (menuDriveSyncBtn) {
    menuDriveSyncBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openDriveSyncModal();
    });
  }
  const driveSyncModalCloseBtn = document.getElementById('driveSyncModalCloseBtn');
  if (driveSyncModalCloseBtn) driveSyncModalCloseBtn.addEventListener('click', closeDriveSyncModal);
  if (driveSyncModal) {
    driveSyncModal.addEventListener('click', (e) => {
      if (e.target === driveSyncModal) closeDriveSyncModal();
    });
  }

  const driveConfigToggleBtn = document.getElementById('driveConfigToggleBtn');
  if (driveConfigToggleBtn) {
    driveConfigToggleBtn.addEventListener('click', () => {
      const sec = document.getElementById('driveConfigSection');
      const chev = document.getElementById('driveConfigChevron');
      if (!sec) return;
      sec.dataset.userToggled = '1';
      sec.classList.toggle('hidden');
      if (chev) chev.classList.toggle('rotate-180', !sec.classList.contains('hidden'));
    });
  }

  const driveCopyRedirectBtn = document.getElementById('driveCopyRedirectBtn');
  if (driveCopyRedirectBtn) {
    driveCopyRedirectBtn.addEventListener('click', () => {
      const inp = document.getElementById('driveRedirectUriInput');
      if (!inp || !inp.value) return;
      navigator.clipboard.writeText(inp.value).then(() => {
        showToast('リダイレクト URI をコピーしました');
      }).catch(() => {
        inp.select();
        document.execCommand('copy');
        showToast('リダイレクト URI をコピーしました');
      });
    });
  }

  const driveSaveConfigBtn = document.getElementById('driveSaveConfigBtn');
  if (driveSaveConfigBtn) {
    driveSaveConfigBtn.addEventListener('click', () => {
      const cid = (document.getElementById('driveClientIdInput')?.value || '').trim();
      const csec = (document.getElementById('driveClientSecretInput')?.value || '').trim();
      if (!cid) { showToast('OAuth 2.0 Client ID を入力してください'); return; }
      chrome.runtime.sendMessage({ action: 'DRIVE_SAVE_CONFIG', clientId: cid, clientSecret: csec || undefined }, (res) => {
        if (res && res.success) {
          showToast('クライアント設定を保存しました');
          refreshDriveSyncUI();
        } else {
          showToast(res?.error || '設定の保存に失敗しました');
        }
      });
    });
  }

  function formatCompareDateTime(iso) {
    if (!iso) return '未記録 / なし';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '未記録 / なし';
    return d.toLocaleString('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function hideDriveComparePanel() {
    const box = document.getElementById('driveSyncCompareBox');
    if (box) box.classList.add('hidden');
  }

  function showDriveComparePanel(inspectRes) {
    const box = document.getElementById('driveSyncCompareBox');
    if (!box || !inspectRes) return;
    const headlineEl = document.getElementById('driveCompareHeadline');
    const localTimeEl = document.getElementById('driveCompareLocalTime');
    const localCountsEl = document.getElementById('driveCompareLocalCounts');
    const localBadgeEl = document.getElementById('driveCompareLocalBadge');
    const remoteTimeEl = document.getElementById('driveCompareRemoteTime');
    const remoteCountsEl = document.getElementById('driveCompareRemoteCounts');
    const remoteBadgeEl = document.getElementById('driveCompareRemoteBadge');
    const pullBtn = document.getElementById('driveComparePullBtn');

    const localInfo = inspectRes.local || { updatedAt: null, counts: { folders: 0, bookmarks: 0, customVideos: 0 } };
    const remoteInfo = inspectRes.remote || { exists: false, updatedAt: null, counts: { folders: 0, bookmarks: 0, customVideos: 0 } };

    let msg = 'ローカルと Google Drive の更新日時は同じです。同期方向を選択してください。';
    if (inspectRes.newerSide === 'remote') {
      msg = 'Google Drive 側のデータが新しいです。どちらを反映するか選択してください。';
    } else if (inspectRes.newerSide === 'local') {
      msg = remoteInfo.exists
        ? 'ローカル側のデータが新しいです。どちらを反映するか選択してください。'
        : 'Google Drive 上にまだデータがありません。アップロードまたは確認してください。';
    } else if (inspectRes.newerSide === 'both_empty') {
      msg = 'ローカル・Google Drive ともに同期対象データがありません。';
    }

    if (headlineEl) headlineEl.textContent = msg;
    if (localTimeEl) localTimeEl.textContent = `更新: ${formatCompareDateTime(localInfo.updatedAt)}`;
    if (localCountsEl) {
      const c = localInfo.counts || {};
      const scanCnt = Math.max(c.insights || 0, c.features || 0);
      localCountsEl.textContent = `フォルダ ${c.folders || 0} / BM ${c.bookmarks || 0} / スキャン ${scanCnt}ch / AI ${c.aiResults || 0}ch`;
    }
    if (remoteTimeEl) {
      remoteTimeEl.textContent = remoteInfo.exists
        ? `更新: ${formatCompareDateTime(remoteInfo.updatedAt)}`
        : '更新: データなし';
    }
    if (remoteCountsEl) {
      const c = remoteInfo.counts || {};
      const scanCnt = Math.max(c.insights || 0, c.features || 0);
      remoteCountsEl.textContent = remoteInfo.exists
        ? `フォルダ ${c.folders || 0} / BM ${c.bookmarks || 0} / スキャン ${scanCnt}ch / AI ${c.aiResults || 0}ch`
        : 'ファイル未作成または空';
    }

    if (localBadgeEl) localBadgeEl.classList.toggle('hidden', inspectRes.newerSide !== 'local');
    if (remoteBadgeEl) remoteBadgeEl.classList.toggle('hidden', inspectRes.newerSide !== 'remote');
    if (pullBtn) pullBtn.disabled = !remoteInfo.exists;

    box.classList.remove('hidden');
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    showToast(msg);
  }

  function inspectDriveAndPrompt(interactive = true) {
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    if (!confirmDriveAccountBeforeSync('タイムスタンプ確認')) return;
    showToast('タイムスタンプを確認中...');
    chrome.storage.local.get(['tubeFolio_drive_meta'], (storeRes) => {
      const meta = (storeRes && storeRes.tubeFolio_drive_meta) || {};
      chrome.runtime.sendMessage({
        action: 'DRIVE_INSPECT',
        localData: collectSyncData(),
        localUpdatedAt: meta.localUpdatedAt || null,
        interactive
      }, (res) => {
        if (res && res.success) {
          showDriveComparePanel(res);
        } else {
          showToast(res?.error || 'タイムスタンプの確認に失敗しました');
        }
        refreshDriveSyncUI();
      });
    });
  }

  const driveConnectBtn = document.getElementById('driveConnectBtn');
  if (driveConnectBtn) {
    driveConnectBtn.addEventListener('click', () => {
      const cid = (document.getElementById('driveClientIdInput')?.value || '').trim();
      const csec = (document.getElementById('driveClientSecretInput')?.value || '').trim();
      if (!cid) { showToast('先に OAuth 2.0 Client ID を入力してください'); return; }
      driveConnectBtn.disabled = true;
      chrome.runtime.sendMessage({ action: 'DRIVE_SAVE_CONFIG', clientId: cid, clientSecret: csec || undefined }, () => {
        chrome.storage.local.get(['tubeFolio_drive_meta'], (storeRes) => {
          const meta = (storeRes && storeRes.tubeFolio_drive_meta) || {};
          chrome.runtime.sendMessage({
            action: 'DRIVE_CONNECT',
            localData: collectSyncData(),
            localUpdatedAt: meta.localUpdatedAt || null
          }, (res) => {
            driveConnectBtn.disabled = false;
            if (res && res.success) {
              const ytId = getCurrentYtUserIdentifier();
              if (ytId) {
                try { localStorage.setItem(DRIVE_BOUND_YT_USER_KEY, ytId); } catch (_) {}
              }
              currentDriveStatus = { connected: true, email: res.email || '' };
              const mismatchInfo = updateDriveMismatchWarningUI(res.email || '');
              addAppLog('drive', 'Google Driveと連携', `アカウント: ${res.email || '-'}`);
              if (mismatchInfo.mismatch) {
                showToast('警告: アカウント設定とGoogle Driveのユーザーが異なります');
              } else {
                showToast('Google Drive と連携しました（同期方向を選択してください）');
              }
              if (res.inspected) {
                showDriveComparePanel(res);
              }
            } else {
              showToast(res?.error || 'Google Drive との連携に失敗しました');
            }
            refreshDriveSyncUI();
          });
        });
      });
    });
  }

  function runManualDriveSync(mode, interactive = true) {
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    const modeLabel = mode === 'push' ? 'Google Driveへアップロード' : mode === 'pull' ? 'Google Driveからダウンロード' : mode === 'merge' ? 'Google Driveとマージ同期' : 'Google Drive同期';
    if (!confirmDriveAccountBeforeSync(modeLabel)) return;
    showToast('Google Drive と同期中...');
    chrome.storage.local.get(['tubeFolio_drive_meta'], (storeRes) => {
      const meta = (storeRes && storeRes.tubeFolio_drive_meta) || {};
      chrome.runtime.sendMessage({
        action: 'DRIVE_SYNC_NOW',
        mode,
        localData: collectSyncData(),
        localUpdatedAt: mode === 'push' ? new Date().toISOString() : (meta.localUpdatedAt || null),
        interactive
      }, (res) => {
        if (res && res.success) {
          lastDriveAutoSyncAt = Date.now();
          if ((res.actionTaken === 'pulled' || res.actionTaken === 'merged' || res.actionTaken === 'pushed') && res.data) {
            applySyncData(res.data);
          }
          const msg = res.actionTaken === 'pushed' ? 'ローカルからアップロードしました'
            : res.actionTaken === 'pulled' ? 'Drive からダウンロードして復元しました'
            : res.actionTaken === 'merged' ? 'クラウドと統合して同期しました'
            : 'すでに最新です';
          showToast(msg);
          hideDriveComparePanel();
        } else {
          showToast(res?.error || '同期に失敗しました');
        }
        refreshDriveSyncUI();
      });
    });
  }

  const driveSyncNowBtn = document.getElementById('driveSyncNowBtn');
  if (driveSyncNowBtn) driveSyncNowBtn.addEventListener('click', () => inspectDriveAndPrompt(true));

  const driveComparePullBtn = document.getElementById('driveComparePullBtn');
  if (driveComparePullBtn) {
    driveComparePullBtn.addEventListener('click', () => {
      if (!window.confirm('Google Drive のデータでローカル（フォルダ・ブックマーク・追加動画）を更新しますか？')) return;
      runManualDriveSync('pull', true);
    });
  }

  const driveComparePushBtn = document.getElementById('driveComparePushBtn');
  if (driveComparePushBtn) {
    driveComparePushBtn.addEventListener('click', () => {
      if (!window.confirm('ローカルのデータで Google Drive 上のデータを上書きしますか？')) return;
      runManualDriveSync('push', true);
    });
  }

  const driveCompareCancelBtn = document.getElementById('driveCompareCancelBtn');
  if (driveCompareCancelBtn) {
    driveCompareCancelBtn.addEventListener('click', hideDriveComparePanel);
  }

  const drivePullBtn = document.getElementById('drivePullBtn');
  if (drivePullBtn) {
    drivePullBtn.addEventListener('click', () => {
      if (!window.confirm('クラウド上のデータで現在のローカルデータ（フォルダ・ブックマーク・追加動画）を上書き復元しますか？')) return;
      runManualDriveSync('pull', true);
    });
  }

  const drivePushBtn = document.getElementById('drivePushBtn');
  if (drivePushBtn) {
    drivePushBtn.addEventListener('click', () => {
      if (!window.confirm('現在のローカルデータでクラウド上の同期データを上書きしますか？')) return;
      runManualDriveSync('push', true);
    });
  }

  const driveDisconnectBtn = document.getElementById('driveDisconnectBtn');
  if (driveDisconnectBtn) {
    driveDisconnectBtn.addEventListener('click', () => {
      if (!window.confirm('Google Drive との連携を解除しますか？（ローカルおよびクラウドのデータは削除されません）')) return;
      chrome.runtime.sendMessage({ action: 'DRIVE_DISCONNECT' }, () => {
        try { localStorage.removeItem(DRIVE_BOUND_YT_USER_KEY); } catch (_) {}
        currentDriveStatus = { connected: false, email: '' };
        addAppLog('drive', 'Google Drive連携を解除');
        showToast('Google Drive との連携を解除しました');
        refreshDriveSyncUI();
      });
    });
  }

  // =================================================================
  // 18. YouTube 再生リスト（ナビドロップダウン / 一覧画面 / 三点リーダー保存）
  // =================================================================
  const playlistNavDropdown = document.getElementById('playlistNavDropdown');
  const playlistNavList = document.getElementById('playlistNavList');
  const playlistNavReloadBtn = document.getElementById('playlistNavReloadBtn');
  const viewPlaylist = document.getElementById('viewPlaylist');
  const videoPlaylistMenu = document.getElementById('videoPlaylistMenu');

  let ytPlaylists = [];
  let ytPlaylistsLoaded = false;
  let ytPlaylistsLoading = false;
  let isPlaylistPageActive = false;
  let selectedPlaylistId = null;
  let selectedPlaylistTitle = '';
  let playlistVideos = [];

  function applyPlaylistOrder(playlists) {
    if (!Array.isArray(playlists) || ytPlaylistOrder.length === 0) return playlists;
    const orderMap = new Map(ytPlaylistOrder.map((id, idx) => [id, idx]));
    return [...playlists].sort((a, b) => {
      const ia = orderMap.has(a.id) ? orderMap.get(a.id) : Number.MAX_SAFE_INTEGER;
      const ib = orderMap.has(b.id) ? orderMap.get(b.id) : Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
  }

  function savePlaylistOrder() {
    ytPlaylistOrder = ytPlaylists.map(p => p.id);
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ tubeFolio_playlist_order: ytPlaylistOrder });
    }
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('playlistOrder');
  }

  // 起動時にキャッシュ済みチャンネル一覧・再生リスト順・クイック保存先を読み込む
  if (isExtensionEnv && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get([
      'tubeFolio_subscribed_channels',
      'tubeFolio_playlist_order',
      'tubeFolio_quick_save_playlist_id',
      'tubeFolio_quick_save_playlist_title',
      'tubeFolio_tag_store'
    ], (res) => {
      if (res && res.tubeFolio_tag_store && typeof res.tubeFolio_tag_store === 'object' && typeof cachedTagStore !== 'undefined') {
        const rawTs = res.tubeFolio_tag_store;
        cachedTagStore = {
          maxTags: Number(rawTs.maxTags) >= 20 ? Number(rawTs.maxTags) : 200,
          blockedTags: Array.isArray(rawTs.blockedTags) ? rawTs.blockedTags : [],
          tags: rawTs.tags && typeof rawTs.tags === 'object' && !Array.isArray(rawTs.tags) ? rawTs.tags : {}
        };
      }
      if (res && Array.isArray(res.tubeFolio_subscribed_channels) && res.tubeFolio_subscribed_channels.length > 0) {
        if (!Array.isArray(subscribedChannels) || subscribedChannels.length === 0) {
          subscribedChannels = res.tubeFolio_subscribed_channels;
          if (typeof renderAllViews === 'function') renderAllViews();
        }
      }
      setTimeout(() => {
        if (typeof getSubscribedChannels === 'function') {
          getSubscribedChannels(true).then(() => {
            if (typeof renderAllViews === 'function') renderAllViews();
            if (isFolderPageActive && folderPageMode === 'manage' && typeof renderFolderManagePage === 'function') renderFolderManagePage();
          });
        }
      }, 2000);
      if (res && Array.isArray(res.tubeFolio_playlist_order)) {
        ytPlaylistOrder = res.tubeFolio_playlist_order;
        if (ytPlaylists.length > 0) {
          ytPlaylists = applyPlaylistOrder(ytPlaylists);
          renderPlaylistNavDropdown();
        }
      }
      if (res && res.tubeFolio_quick_save_playlist_id) {
        quickSavePlaylistId = res.tubeFolio_quick_save_playlist_id;
        quickSavePlaylistTitle = res.tubeFolio_quick_save_playlist_title || quickSavePlaylistId;
        populateQuickSavePlaylistSelect();
        updateQuickSaveButtonsUI();
      }
      syncQuickSavePlaylistVideoIds();
      if (typeof refreshDriveSyncUI === 'function') refreshDriveSyncUI();
    });
  }

  function renderPlaylistNavDropdown() {
    if (!playlistNavList) return;
    if (ytPlaylistsLoading && ytPlaylists.length === 0) {
      playlistNavList.innerHTML = '<div class="py-6 text-center text-[11px] text-lenval-muted dark:text-stone-400">読み込み中...</div>';
      return;
    }
    if (ytPlaylists.length === 0) {
      playlistNavList.innerHTML = '<div class="py-6 text-center text-[11px] text-lenval-muted dark:text-stone-400">再生リストが見つかりません</div>';
      return;
    }

    const ownList = ytPlaylists.filter(p => !p.isSaved);
    const savedList = ytPlaylists.filter(p => p.isSaved);

    const rowHtml = (p) => {
      const active = isPlaylistPageActive && selectedPlaylistId === p.id;
      return `<button type="button" draggable="true" data-playlist-id="${escapeHtml(p.id)}" data-playlist-title="${escapeHtml(p.title)}" class="group w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer ${active ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium' : ''}">
        <i data-lucide="grip-vertical" class="w-3 h-3 flex-shrink-0 text-stone-400/70 opacity-0 group-hover:opacity-100 cursor-grab transition-opacity"></i>
        <i data-lucide="list-video" class="w-3.5 h-3.5 flex-shrink-0 text-lenval-muted dark:text-stone-400"></i>
        <span class="flex-1 text-left truncate">${escapeHtml(p.title)}</span>
        ${p.videoCountText ? `<span class="text-[10px] text-lenval-muted dark:text-stone-500 font-mono flex-shrink-0">${escapeHtml(p.videoCountText)}</span>` : ''}
      </button>`;
    };

    let html = ownList.map(p => rowHtml(p)).join('');
    if (savedList.length > 0) {
      const libActive = isPlaylistPageActive && selectedPlaylistId === '__library__';
      html += `
        <div class="pt-1 mt-1 border-t border-stone-100 dark:border-stone-800">
          <button type="button" data-playlist-library="1" class="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer ${libActive ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : ''}">
            <i data-lucide="folder" class="w-3.5 h-3.5 text-amber-500 flex-shrink-0"></i>
            <span class="flex-1 text-left truncate">ライブラリ</span>
            <span class="text-[10px] text-lenval-muted dark:text-stone-400 font-mono">${savedList.length}</span>
          </button>
        </div>
      `;
    }
    playlistNavList.innerHTML = html;
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function loadYouTubePlaylists(force = false) {
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    ytPlaylistsLoading = true;
    renderPlaylistNavDropdown();
    chrome.runtime.sendMessage({ action: 'FETCH_YOUTUBE_PLAYLISTS', force }, (res) => {
      ytPlaylistsLoading = false;
      if (res && res.success && Array.isArray(res.playlists)) {
        ytPlaylists = applyPlaylistOrder(res.playlists);
        ytPlaylistsLoaded = true;
      } else if (res && res.error) {
        showToast(res.error);
      }
      renderPlaylistNavDropdown();
      populateQuickSavePlaylistSelect();
      if (isPlaylistPageActive && selectedPlaylistId === '__library__') {
        renderPlaylistLibraryGrid();
      }
    });
  }

  function togglePlaylistNavDropdown(forceState) {
    if (!playlistNavDropdown) return;
    const willOpen = typeof forceState === 'boolean' ? forceState : playlistNavDropdown.classList.contains('hidden');
    if (!willOpen) playlistNavPinned = false;
    playlistNavDropdown.classList.toggle('hidden', !willOpen);
    if (willOpen) {
      renderPlaylistNavDropdown();
      if (!ytPlaylistsLoaded && !ytPlaylistsLoading) {
        loadYouTubePlaylists(false);
      }
    }
  }

  function showPlaylistPage(show) {
    isPlaylistPageActive = !!show;
    if (viewPlaylist) viewPlaylist.classList.toggle('hidden', !show);
    const homeFilterBarEl = document.getElementById('homeFilterBar');
    if (show) {
      if (isFolderPageActive) showFolderPage(false);
      if (typeof homeFeedOverrideMode !== 'undefined' && homeFeedOverrideMode) {
        homeFeedOverrideMode = null;
      }
      const searchStatusBarEl = document.getElementById('homeSearchStatusBar');
      if (searchStatusBarEl) searchStatusBarEl.classList.add('hidden');
      if (homeFilterBarEl) homeFilterBarEl.classList.add('hidden');
      if (viewCinematic) viewCinematic.classList.add('hidden');
      if (viewLibrary) viewLibrary.classList.add('hidden');
      if (feedLoadMoreSentinel) feedLoadMoreSentinel.classList.add('hidden');
    } else {
      if (homeFilterBarEl) homeFilterBarEl.classList.remove('hidden');
    }
  }

  const playlistPendingRemoveTimers = new Map();

  function findPlaylistCardEl(videoId) {
    const grid = document.getElementById('playlistVideoGrid');
    if (!grid || !videoId) return null;
    const esc = CSS.escape(videoId);
    const btn = grid.querySelector(`[data-action="quick-save-playlist"][data-video-id="${esc}"], [data-action="playlist-menu"][data-video-id="${esc}"]`);
    return btn ? btn.closest('article, .group') : null;
  }

  function cancelRemoveFromCurrentPlaylist(playlistId, videoId) {
    if (!playlistId || !videoId) return;
    const key = `${playlistId}:${videoId}`;
    const timer = playlistPendingRemoveTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      playlistPendingRemoveTimers.delete(key);
    }
    const card = findPlaylistCardEl(videoId);
    if (card) card.style.opacity = '';
  }

  function scheduleRemoveFromCurrentPlaylist(playlistId, videoId) {
    if (!isPlaylistPageActive || selectedPlaylistId !== playlistId || !videoId) return;
    cancelRemoveFromCurrentPlaylist(playlistId, videoId);
    const card = findPlaylistCardEl(videoId);
    if (card) {
      card.style.transition = 'opacity 0.25s';
      card.style.opacity = '0.45';
    }
    const key = `${playlistId}:${videoId}`;
    const timer = setTimeout(() => {
      playlistPendingRemoveTimers.delete(key);
      if (!isPlaylistPageActive || selectedPlaylistId !== playlistId) return;
      playlistVideos = playlistVideos.filter(v => v.id !== videoId);
      renderPlaylistVideos();
    }, 3000);
    playlistPendingRemoveTimers.set(key, timer);
  }

  function renderPlaylistVideos() {
    const grid = document.getElementById('playlistVideoGrid');
    const countEl = document.getElementById('playlistVideoCount');
    const statusEl = document.getElementById('playlistStatus');
    let list = Array.isArray(playlistVideos) ? [...playlistVideos] : [];
    if (hideWatchedVideos) list = list.filter(v => !isVideoWatched(v));
    if (hideMembersOnlyVideos) list = list.filter(v => !isVideoMembersOnly(v));
    const plSort = (document.getElementById('playlistSortSelect') && document.getElementById('playlistSortSelect').value) || 'recommended';
    if (plSort !== 'recommended') {
      list = list.map((video, idx) => ({
        video,
        idx,
        ageSec: parsePublishedAgeSec(video.publishedText, video.addedAt, idx),
        durSec: parseDurationToSec(video.duration)
      })).sort((a, b) => {
        if (plSort === 'newest') return a.ageSec !== b.ageSec ? a.ageSec - b.ageSec : a.idx - b.idx;
        if (plSort === 'oldest') return a.ageSec !== b.ageSec ? b.ageSec - a.ageSec : b.idx - a.idx;
        if (plSort === 'longest') {
          const ak = a.durSec >= 0, bk = b.durSec >= 0;
          if (ak && !bk) return -1;
          if (!ak && bk) return 1;
          return ak && bk && a.durSec !== b.durSec ? b.durSec - a.durSec : a.idx - b.idx;
        }
        if (plSort === 'shortest') {
          const ak = a.durSec >= 0, bk = b.durSec >= 0;
          if (ak && !bk) return -1;
          if (!ak && bk) return 1;
          return ak && bk && a.durSec !== b.durSec ? a.durSec - b.durSec : a.idx - b.idx;
        }
        return a.idx - b.idx;
      }).map(x => x.video);
    }
    if (countEl) countEl.textContent = `${list.length} 動画`;
    if (!grid) return;
    grid.innerHTML = '';
    if (list.length === 0) {
      if (statusEl) {
        statusEl.classList.remove('hidden');
        statusEl.textContent = 'この再生リストには動画がありません。';
      }
      return;
    }
    if (statusEl) statusEl.classList.add('hidden');
    const plColsSel = document.getElementById('playlistVideoColsSelect');
    const plCols = plColsSel ? plColsSel.value : 'auto';
    const isPlaylistShort = (v) => isShortVideo(v) || /#shorts?\b/i.test(v.title || '');
    const normalList = list.filter(v => !isPlaylistShort(v));
    const shortList = list.filter(v => isPlaylistShort(v));

    if (normalList.length > 0) {
      const wrap = document.createElement('div');
      if (plCols !== 'auto') {
        wrap.className = 'grid gap-x-4 gap-y-8';
        wrap.style.gridTemplateColumns = `repeat(${parseInt(plCols, 10)}, minmax(0, 1fr))`;
      } else {
        const colsClass = typeof getVideoGridColsClass === 'function' ? getVideoGridColsClass() : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
        wrap.className = `grid ${colsClass} gap-x-4 gap-y-8`;
      }
      normalList.forEach((v, idx) => {
        wrap.appendChild(createYouTubeVideoCard(v, idx));
      });
      grid.appendChild(wrap);
    }

    if (shortList.length > 0) {
      grid.appendChild(createShortsShelfElement(shortList, 0));
    }
    attachImgFallback(grid);
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function renderPlaylistLibraryGrid() {
    const grid = document.getElementById('playlistVideoGrid');
    const countEl = document.getElementById('playlistVideoCount');
    const statusEl = document.getElementById('playlistStatus');
    const savedList = ytPlaylists.filter(p => p.isSaved);
    if (countEl) countEl.textContent = `${savedList.length} 件の再生リスト`;
    if (!grid) return;
    grid.innerHTML = '';
    if (savedList.length === 0) {
      if (statusEl) {
        statusEl.classList.remove('hidden');
        statusEl.textContent = 'ライブラリに保存された再生リストはありません。';
      }
      return;
    }
    if (statusEl) statusEl.classList.add('hidden');
    const colsClass = typeof getVideoGridColsClass === 'function' ? getVideoGridColsClass() : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
    const wrap = document.createElement('div');
    wrap.className = `grid ${colsClass} gap-4`;
    savedList.forEach((p) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.draggable = true;
      card.setAttribute('data-lib-playlist-id', p.id);
      card.className = 'group flex flex-col gap-2.5 text-left cursor-pointer';
      const thumbHtml = p.thumbnail
        ? `<img src="${escapeHtml(p.thumbnail)}" alt="${escapeHtml(p.title)}" class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300">`
        : `<div class="w-full h-full flex items-center justify-center bg-stone-800 text-amber-500"><i data-lucide="list-video" class="w-8 h-8"></i></div>`;
      const countBadge = p.videoCountText
        ? `<span class="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[11px] font-medium font-mono text-white leading-tight">${escapeHtml(p.videoCountText)}</span>`
        : '';
      card.innerHTML = `
        <div class="relative aspect-video w-full rounded-xl overflow-hidden bg-stone-900 border border-lenval-border/60 dark:border-stone-800">
          ${thumbHtml}
          ${countBadge}
        </div>
        <div class="min-w-0 px-0.5">
          <div class="text-sm font-medium line-clamp-2 leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">${escapeHtml(p.title)}</div>
          ${p.ownerText ? `<div class="text-xs text-lenval-muted dark:text-stone-400 truncate mt-0.5">${escapeHtml(p.ownerText)}</div>` : ''}
        </div>
      `;
      card.addEventListener('click', () => openPlaylistPage(p.id, p.title));
      wrap.appendChild(card);
    });

    // ライブラリ内カードのドラッグ＆ドロップ並び替え
    let draggingLibId = null;
    wrap.addEventListener('dragstart', (e) => {
      const card = e.target.closest('[data-lib-playlist-id]');
      if (!card) return;
      draggingLibId = card.getAttribute('data-lib-playlist-id');
      card.classList.add('opacity-50');
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });
    wrap.addEventListener('dragover', (e) => {
      if (!draggingLibId) return;
      const card = e.target.closest('[data-lib-playlist-id]');
      if (!card || card.getAttribute('data-lib-playlist-id') === draggingLibId) return;
      e.preventDefault();
      wrap.querySelectorAll('[data-lib-playlist-id]').forEach(el => el.classList.remove('ring-2', 'ring-emerald-500'));
      card.classList.add('ring-2', 'ring-emerald-500');
    });
    wrap.addEventListener('drop', (e) => {
      if (!draggingLibId) return;
      const target = e.target.closest('[data-lib-playlist-id]');
      if (!target) return;
      e.preventDefault();
      const targetId = target.getAttribute('data-lib-playlist-id');
      if (targetId && targetId !== draggingLibId) {
        const fromIdx = ytPlaylists.findIndex(p => p.id === draggingLibId);
        const toIdx = ytPlaylists.findIndex(p => p.id === targetId);
        if (fromIdx !== -1 && toIdx !== -1) {
          const [moved] = ytPlaylists.splice(fromIdx, 1);
          ytPlaylists.splice(toIdx, 0, moved);
          savePlaylistOrder();
          renderPlaylistLibraryGrid();
        }
      }
    });
    wrap.addEventListener('dragend', () => {
      draggingLibId = null;
      wrap.querySelectorAll('[data-lib-playlist-id]').forEach(el => el.classList.remove('opacity-50', 'ring-2', 'ring-emerald-500'));
    });

    grid.appendChild(wrap);
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function openPlaylistLibraryPage() {
    selectedPlaylistId = '__library__';
    selectedPlaylistTitle = 'ライブラリ';
    showPlaylistPage(true);
    navLinks.forEach(l => {
      const isPl = l.getAttribute('data-nav-type') === 'playlist';
      l.classList.toggle('font-bold', isPl);
      l.classList.toggle('text-black', isPl);
      l.classList.toggle('dark:text-white', isPl);
      l.classList.toggle('text-lenval-dark/90', !isPl);
      l.classList.toggle('dark:text-stone-200', !isPl);
    });
    const nameEl = document.getElementById('playlistDetailName');
    if (nameEl) nameEl.textContent = 'ライブラリ';
    const playAllBtn = document.getElementById('playlistPlayAllBtn');
    if (playAllBtn) playAllBtn.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderPlaylistLibraryGrid();
  }

  let playlistShortCheckToken = 0;

  function openPlaylistPage(playlistId, title) {
    if (!playlistId) return;
    const checkToken = ++playlistShortCheckToken;
    selectedPlaylistId = playlistId;
    selectedPlaylistTitle = title || '再生リスト';
    showPlaylistPage(true);
    const playAllBtn = document.getElementById('playlistPlayAllBtn');
    if (playAllBtn) playAllBtn.classList.remove('hidden');
    navLinks.forEach(l => {
      const isPl = l.getAttribute('data-nav-type') === 'playlist';
      l.classList.toggle('font-bold', isPl);
      l.classList.toggle('text-black', isPl);
      l.classList.toggle('dark:text-white', isPl);
      l.classList.toggle('text-lenval-dark/90', !isPl);
      l.classList.toggle('dark:text-stone-200', !isPl);
    });
    const nameEl = document.getElementById('playlistDetailName');
    if (nameEl) nameEl.textContent = selectedPlaylistTitle;
    const statusEl = document.getElementById('playlistStatus');
    const grid = document.getElementById('playlistVideoGrid');
    if (grid) grid.innerHTML = '';
    if (statusEl) {
      statusEl.classList.remove('hidden');
      statusEl.innerHTML = '<span class="inline-flex items-center gap-2"><span class="w-4 h-4 border-2 border-stone-400 border-t-transparent rounded-full animate-spin"></span>動画を読み込み中...</span>';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    chrome.runtime.sendMessage({ action: 'FETCH_PLAYLIST_VIDEOS', playlistId }, (res) => {
      if (checkToken !== playlistShortCheckToken || selectedPlaylistId !== playlistId) return;
      if (res && res.success) {
        if (res.title && nameEl) nameEl.textContent = res.title;
        playlistVideos = Array.isArray(res.videos) ? res.videos : [];
        renderPlaylistVideos();

        const pendingIds = Array.isArray(res.pendingShortCheckIds) ? res.pendingShortCheckIds.slice() : [];
        if (pendingIds.length > 0) {
          const runNextBatch = () => {
            if (pendingIds.length === 0) return;
            if (checkToken !== playlistShortCheckToken || selectedPlaylistId !== playlistId) return;
            const batch = pendingIds.splice(0, 24);
            chrome.runtime.sendMessage({ action: 'CHECK_VIDEOS_IS_SHORT', videoIds: batch }, (chkRes) => {
              if (checkToken !== playlistShortCheckToken || selectedPlaylistId !== playlistId) return;
              if (chkRes && chkRes.success && chkRes.results) {
                let updated = false;
                for (const v of playlistVideos) {
                  if (!v.isShort && chkRes.results[v.id] === true) {
                    v.isShort = true;
                    v.thumbnail = `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/oar2.jpg`;
                    updated = true;
                  }
                }
                if (updated) {
                  renderPlaylistVideos();
                }
              }
              if (pendingIds.length > 0) {
                runNextBatch();
              }
            });
          };
          runNextBatch();
        }
      } else {
        if (statusEl) {
          statusEl.classList.remove('hidden');
          statusEl.textContent = (res && res.error) || '再生リストの読み込みに失敗しました';
        }
      }
    });
  }

  if (playlistNavReloadBtn) {
    playlistNavReloadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadYouTubePlaylists(true);
    });
  }

  if (playlistNavList) {
    let draggingPlaylistId = null;

    playlistNavList.addEventListener('dragstart', (e) => {
      const item = e.target.closest('[data-playlist-id]');
      if (!item) return;
      isPlaylistDropdownDragging = true;
      draggingPlaylistId = item.getAttribute('data-playlist-id');
      item.classList.add('opacity-50');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggingPlaylistId);
      }
    });

    playlistNavList.addEventListener('dragover', (e) => {
      if (!draggingPlaylistId) return;
      const item = e.target.closest('[data-playlist-id]');
      if (!item || item.getAttribute('data-playlist-id') === draggingPlaylistId) return;
      e.preventDefault();
      playlistNavList.querySelectorAll('[data-playlist-id]').forEach(el => {
        el.classList.remove('border-t-2', 'border-emerald-500');
      });
      item.classList.add('border-t-2', 'border-emerald-500');
    });

    playlistNavList.addEventListener('drop', (e) => {
      if (!draggingPlaylistId) return;
      const target = e.target.closest('[data-playlist-id]');
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      const targetId = target.getAttribute('data-playlist-id');
      if (targetId && targetId !== draggingPlaylistId) {
        const fromIdx = ytPlaylists.findIndex(p => p.id === draggingPlaylistId);
        const toIdx = ytPlaylists.findIndex(p => p.id === targetId);
        if (fromIdx !== -1 && toIdx !== -1) {
          const [moved] = ytPlaylists.splice(fromIdx, 1);
          ytPlaylists.splice(toIdx, 0, moved);
          savePlaylistOrder();
          renderPlaylistNavDropdown();
        }
      }
    });

    playlistNavList.addEventListener('dragend', () => {
      draggingPlaylistId = null;
      setTimeout(() => { isPlaylistDropdownDragging = false; }, 100);
      playlistNavList.querySelectorAll('[data-playlist-id]').forEach(el => {
        el.classList.remove('opacity-50', 'border-t-2', 'border-emerald-500');
      });
    });

    playlistNavList.addEventListener('click', (e) => {
      e.stopPropagation();
      const libBtn = e.target.closest('[data-playlist-library]');
      if (libBtn) {
        togglePlaylistNavDropdown(false);
        openPlaylistLibraryPage();
        return;
      }
      const item = e.target.closest('[data-playlist-id]');
      if (item) {
        const pid = item.getAttribute('data-playlist-id');
        const ptitle = item.getAttribute('data-playlist-title') || '再生リスト';
        togglePlaylistNavDropdown(false);
        openPlaylistPage(pid, ptitle);
      }
    });
  }

  const playlistRefreshBtn = document.getElementById('playlistRefreshBtn');
  const playlistToolsDrawer = document.getElementById('playlistToolsDrawer');
  if (playlistRefreshBtn) {
    let plClickTimer = null;
    playlistRefreshBtn.addEventListener('click', (e) => {
      if (e.detail === 2) {
        if (plClickTimer) { clearTimeout(plClickTimer); plClickTimer = null; }
        if (playlistToolsDrawer) playlistToolsDrawer.classList.toggle('hidden');
        return;
      }
      if (e.detail > 2) return;
      if (plClickTimer) clearTimeout(plClickTimer);
      plClickTimer = setTimeout(() => {
        plClickTimer = null;
        if (selectedPlaylistId === '__library__') {
          loadYouTubePlaylists(true);
        } else if (selectedPlaylistId) {
          openPlaylistPage(selectedPlaylistId, selectedPlaylistTitle);
        }
      }, 400);
    });
  }

  function updatePlaylistFilterButtonsUI() {
    const wBtn = document.getElementById('playlistHideWatchedBtn');
    const mBtn = document.getElementById('playlistHideMembersBtn');
    if (wBtn) {
      wBtn.className = hideWatchedVideos
        ? 'h-7 px-2.5 rounded-full border border-emerald-600 bg-emerald-600 text-white text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap'
        : 'h-7 px-2.5 rounded-full border border-lenval-border dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-lenval-surface dark:hover:bg-stone-800 text-[11px] font-medium text-lenval-dark dark:text-stone-200 transition-colors cursor-pointer whitespace-nowrap';
    }
    if (mBtn) {
      mBtn.className = hideMembersOnlyVideos
        ? 'h-7 px-2.5 rounded-full border border-emerald-600 bg-emerald-600 text-white text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap'
        : 'h-7 px-2.5 rounded-full border border-lenval-border dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-lenval-surface dark:hover:bg-stone-800 text-[11px] font-medium text-lenval-dark dark:text-stone-200 transition-colors cursor-pointer whitespace-nowrap';
    }
  }
  const playlistHideWatchedBtn = document.getElementById('playlistHideWatchedBtn');
  if (playlistHideWatchedBtn) {
    playlistHideWatchedBtn.addEventListener('click', () => {
      hideWatchedVideos = !hideWatchedVideos;
      try { localStorage.setItem('tubeFolio_hide_watched', hideWatchedVideos ? '1' : '0'); } catch (_) {}
      updateHomeFilterButtonsUI();
      updatePlaylistFilterButtonsUI();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
      renderPlaylistVideos();
    });
  }
  const playlistHideMembersBtn = document.getElementById('playlistHideMembersBtn');
  if (playlistHideMembersBtn) {
    playlistHideMembersBtn.addEventListener('click', () => {
      hideMembersOnlyVideos = !hideMembersOnlyVideos;
      try { localStorage.setItem('tubeFolio_hide_members', hideMembersOnlyVideos ? '1' : '0'); } catch (_) {}
      updateHomeFilterButtonsUI();
      updatePlaylistFilterButtonsUI();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
      renderPlaylistVideos();
    });
  }
  const playlistSortSelect = document.getElementById('playlistSortSelect');
  if (playlistSortSelect) playlistSortSelect.addEventListener('change', () => {
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
    renderPlaylistVideos();
  });
  const playlistVideoColsSelect = document.getElementById('playlistVideoColsSelect');
  if (playlistVideoColsSelect) playlistVideoColsSelect.addEventListener('change', () => {
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
    renderPlaylistVideos();
  });
  updatePlaylistFilterButtonsUI();

  const playlistPlayAllBtn = document.getElementById('playlistPlayAllBtn');
  if (playlistPlayAllBtn) {
    playlistPlayAllBtn.addEventListener('click', () => {
      if (!playlistVideos.length) { showToast('再生できる動画がありません'); return; }
      if (currentPlaybackMode === 'youtube_tab' && playlistVideos.length > 1 && selectedPlaylistId) {
        window.open(`https://www.youtube.com/watch?v=${encodeURIComponent(playlistVideos[0].id)}&list=${encodeURIComponent(selectedPlaylistId)}`, '_blank', 'noopener,noreferrer');
      } else {
        playVideo(playlistVideos[0]);
      }
    });
  }

  // ---- 三点リーダー（再生リストチェック登録メニュー） ----
  let currentPlaylistMenuVideoId = null;

  function closeVideoPlaylistMenu() {
    if (videoPlaylistMenu) videoPlaylistMenu.classList.add('hidden');
    currentPlaylistMenuVideoId = null;
  }

  function renderVideoPlaylistMenu(videoId, options) {
    if (!videoPlaylistMenu) return;
    if (!options) {
      videoPlaylistMenu.innerHTML = '<div class="py-4 text-center text-[11px] text-lenval-muted dark:text-stone-400"><span class="inline-flex items-center gap-2"><span class="w-3.5 h-3.5 border-2 border-stone-400 border-t-transparent rounded-full animate-spin"></span>再生リストを取得中...</span></div>';
      return;
    }
    if (options.length === 0) {
      videoPlaylistMenu.innerHTML = '<div class="py-4 text-center text-[11px] text-lenval-muted dark:text-stone-400">再生リストが見つかりません</div>';
      return;
    }
    videoPlaylistMenu.innerHTML = `
      <div class="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-lenval-muted dark:text-stone-400 border-b border-lenval-border/60 dark:border-stone-800 mb-1">再生リストに保存</div>
      <div class="max-h-[240px] overflow-y-auto space-y-0.5">
        ${options.map(opt => `
          <button type="button" data-pl-option="${escapeHtml(opt.id)}" data-pl-title="${escapeHtml(opt.title)}" data-pl-contains="${opt.contains ? '1' : '0'}" class="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-lenval-surface dark:hover:bg-stone-800 transition-colors cursor-pointer text-left">
            <span class="w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${opt.contains ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-stone-400 dark:border-stone-600'}">
              ${opt.contains ? '<i data-lucide="check" class="w-3 h-3"></i>' : ''}
            </span>
            <span class="flex-1 truncate text-xs">${escapeHtml(opt.title)}</span>
          </button>
        `).join('')}
      </div>
    `;
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function openVideoPlaylistMenu(videoId, anchorBtn) {
    if (!videoPlaylistMenu || !videoId) return;
    currentPlaylistMenuVideoId = videoId;
    renderVideoPlaylistMenu(videoId, null);
    videoPlaylistMenu.classList.remove('hidden');

    const rect = anchorBtn.getBoundingClientRect();
    const menuW = videoPlaylistMenu.offsetWidth || 260;
    const menuH = 240;
    let left = rect.right - menuW;
    let top = rect.bottom + 6;
    if (left < 12) left = 12;
    if (left + menuW > window.innerWidth - 12) left = window.innerWidth - menuW - 12;
    if (top + menuH > window.innerHeight - 12) top = Math.max(12, rect.top - menuH - 6);
    videoPlaylistMenu.style.left = `${left}px`;
    videoPlaylistMenu.style.top = `${top}px`;

    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    chrome.runtime.sendMessage({ action: 'GET_VIDEO_PLAYLIST_STATUS', videoId }, (res) => {
      if (currentPlaylistMenuVideoId !== videoId) return;
      if (res && res.success) {
        renderVideoPlaylistMenu(videoId, res.options || []);
      } else {
        videoPlaylistMenu.innerHTML = `<div class="py-3 px-2 text-center text-[11px] text-red-500">${escapeHtml((res && res.error) || '取得に失敗しました')}</div>`;
      }
    });
  }

  document.addEventListener('click', (e) => {
    const quickSaveBtn = e.target.closest('[data-action="quick-save-playlist"]');
    if (quickSaveBtn) {
      e.stopPropagation();
      const vid = quickSaveBtn.getAttribute('data-video-id');
      if (!vid) return;
      if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
        showToast('Chrome拡張機能環境でのみ保存できます');
        return;
      }
      const alreadySaved = quickSavedVideoIds.has(vid);
      const nextAdd = !alreadySaved;
      const targetPid = quickSavePlaylistId || 'WL';
      const targetTitle = quickSavePlaylistTitle || '後で見る';
      quickSaveBtn.disabled = true;
      chrome.runtime.sendMessage({
        action: 'TOGGLE_VIDEO_IN_PLAYLIST',
        playlistId: targetPid,
        videoId: vid,
        add: nextAdd
      }, (res) => {
        quickSaveBtn.disabled = false;
        if (res && res.success) {
          if (nextAdd) {
            quickSavedVideoIds.add(vid);
            cancelRemoveFromCurrentPlaylist(targetPid, vid);
          } else {
            quickSavedVideoIds.delete(vid);
            scheduleRemoveFromCurrentPlaylist(targetPid, vid);
          }
          updateQuickSaveButtonsUI(vid);
          showToast(nextAdd ? `「${targetTitle}」に保存しました` : `「${targetTitle}」から削除しました`);
        } else {
          showToast((res && res.error) || '再生リストの更新に失敗しました');
        }
      });
      return;
    }
    const plBtn = e.target.closest('[data-action="playlist-menu"]');
    if (plBtn) {
      e.stopPropagation();
      const vid = plBtn.getAttribute('data-video-id');
      if (currentPlaylistMenuVideoId === vid && videoPlaylistMenu && !videoPlaylistMenu.classList.contains('hidden')) {
        closeVideoPlaylistMenu();
      } else {
        openVideoPlaylistMenu(vid, plBtn);
      }
      return;
    }
    if (videoPlaylistMenu && !videoPlaylistMenu.contains(e.target)) {
      closeVideoPlaylistMenu();
    }
    if (playlistNavDropdown && !playlistNavDropdown.contains(e.target) && !e.target.closest('[data-nav-type="playlist"]')) {
      togglePlaylistNavDropdown(false);
    }
  });

  if (videoPlaylistMenu) {
    videoPlaylistMenu.addEventListener('click', (e) => {
      const optBtn = e.target.closest('[data-pl-option]');
      if (!optBtn || !currentPlaylistMenuVideoId) return;
      e.stopPropagation();
      const pid = optBtn.getAttribute('data-pl-option');
      const ptitle = optBtn.getAttribute('data-pl-title') || '';
      const wasContains = optBtn.getAttribute('data-pl-contains') === '1';
      const nextAdd = !wasContains;
      const targetVid = currentPlaylistMenuVideoId;
      optBtn.disabled = true;
      chrome.runtime.sendMessage({
        action: 'TOGGLE_VIDEO_IN_PLAYLIST',
        playlistId: pid,
        videoId: targetVid,
        add: nextAdd
      }, (res) => {
        optBtn.disabled = false;
        if (res && res.success) {
          if (nextAdd) cancelRemoveFromCurrentPlaylist(pid, targetVid);
          else scheduleRemoveFromCurrentPlaylist(pid, targetVid);
          optBtn.setAttribute('data-pl-contains', nextAdd ? '1' : '0');
          const box = optBtn.querySelector('span:first-child');
          if (box) {
            box.className = `w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${nextAdd ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-stone-400 dark:border-stone-600'}`;
            box.innerHTML = nextAdd ? '<i data-lucide="check" class="w-3 h-3"></i>' : '';
            if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
          }
          showToast(nextAdd ? `「${ptitle}」に追加しました` : `「${ptitle}」から削除しました`);
        } else {
          showToast((res && res.error) || '再生リストの更新に失敗しました');
        }
      });
    });
  }

  // =================================================================
  // 19. 新着動画通知エンジン（10分毎チェック・独自GUIバナー・履歴・通知テスト）
  // =================================================================
  const NOTIFY_CHANNELS_KEY = 'tubeFolio_notify_channels';
  const NOTIFY_SETTINGS_KEY = 'tubeFolio_notify_settings';
  const NOTIFY_HISTORY_KEY = 'tubeFolio_notification_history';
  const NOTIFY_SEEN_IDS_KEY = 'tubeFolio_notify_seen_ids';
  const NOTIFY_BASELINE_KEY = 'tubeFolio_notify_baseline_ready';
  const VALID_NOTIFY_INTERVALS = new Set([5, 10, 15]);

  let notifyChannelIds = new Set();
  let notifySettings = { enabled: true, intervalMinutes: 10, keywords: [] };
  let notificationHistory = [];
  let seenNotifyVideoIds = new Set();
  let notifyBaselineReady = false;
  let notifyCheckInProgress = false;
  let notifyCheckTimer = null;

  try {
    const rawCh = localStorage.getItem(NOTIFY_CHANNELS_KEY);
    if (rawCh) notifyChannelIds = new Set(JSON.parse(rawCh).filter(Boolean));
  } catch (_) {}
  try {
    const rawSet = localStorage.getItem(NOTIFY_SETTINGS_KEY);
    if (rawSet) {
      const parsed = JSON.parse(rawSet);
      const mins = Number(parsed.intervalMinutes);
      notifySettings = {
        enabled: parsed.enabled !== false,
        intervalMinutes: VALID_NOTIFY_INTERVALS.has(mins) ? mins : 10,
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map(k => String(k || '').trim()).filter(Boolean) : []
      };
    }
  } catch (_) {}
  try {
    const rawHist = localStorage.getItem(NOTIFY_HISTORY_KEY);
    if (rawHist) {
      const parsed = JSON.parse(rawHist);
      if (Array.isArray(parsed)) notificationHistory = parsed.slice(0, 100);
    }
  } catch (_) {}
  try {
    const rawSeen = localStorage.getItem(NOTIFY_SEEN_IDS_KEY);
    if (rawSeen) {
      const parsed = JSON.parse(rawSeen);
      if (Array.isArray(parsed)) seenNotifyVideoIds = new Set(parsed.slice(-2000));
    }
  } catch (_) {}
  try {
    notifyBaselineReady = localStorage.getItem(NOTIFY_BASELINE_KEY) === '1';
  } catch (_) {}

  function saveNotifyChannelIds() {
    const arr = Array.from(notifyChannelIds);
    try { localStorage.setItem(NOTIFY_CHANNELS_KEY, JSON.stringify(arr)); } catch (_) {}
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [NOTIFY_CHANNELS_KEY]: arr }).catch(() => {});
    }
    if (typeof syncNotifyStateToStorage === 'function') syncNotifyStateToStorage();
  }

  function saveNotifySettings() {
    try { localStorage.setItem(NOTIFY_SETTINGS_KEY, JSON.stringify(notifySettings)); } catch (_) {}
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [NOTIFY_SETTINGS_KEY]: notifySettings }).catch(() => {});
    }
    if (typeof syncNotifyStateToStorage === 'function') syncNotifyStateToStorage();
  }

  function saveNotificationHistory() {
    notificationHistory = notificationHistory.slice(0, 100);
    try { localStorage.setItem(NOTIFY_HISTORY_KEY, JSON.stringify(notificationHistory)); } catch (_) {}
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('notificationHistory');
  }

  function saveSeenNotifyVideoIds() {
    const arr = Array.from(seenNotifyVideoIds).slice(-2000);
    seenNotifyVideoIds = new Set(arr);
    try { localStorage.setItem(NOTIFY_SEEN_IDS_KEY, JSON.stringify(arr)); } catch (_) {}
    if (typeof syncNotifyStateToStorage === 'function') syncNotifyStateToStorage();
  }

  function toggleChannelNotify(channelId, channelTitle = '') {
    if (!channelId) return;
    const willEnable = !notifyChannelIds.has(channelId);
    if (willEnable) notifyChannelIds.add(channelId);
    else notifyChannelIds.delete(channelId);
    saveNotifyChannelIds();
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('notifyChannels');
    renderManageChannelTable();
    renderNotifySettingsUI();
    const label = channelTitle || channelId;
    showToast(willEnable ? `「${label}」の新着通知をONにしました` : `「${label}」の新着通知をOFFにしました`);
    addAppLog('notify', willEnable ? 'チャンネル通知ON' : 'チャンネル通知OFF', `${label} (${channelId})`);
  }

  function renderNotifySettingsUI() {
    const toggle = document.getElementById('settingsNotifyEnabledToggle');
    const intervalSel = document.getElementById('settingsNotifyIntervalSelect');
    const countEl = document.getElementById('settingsNotifyChannelCount');
    const kwListEl = document.getElementById('settingsNotifyKeywordList');
    if (toggle) toggle.checked = !!notifySettings.enabled;
    if (intervalSel) intervalSel.value = String(notifySettings.intervalMinutes || 10);
    if (countEl) countEl.textContent = String(notifyChannelIds.size);
    if (kwListEl) {
      if (!notifySettings.keywords.length) {
        kwListEl.innerHTML = '<span class="text-[11px] text-lenval-muted dark:text-stone-500">登録されているキーワードはありません</span>';
      } else {
        kwListEl.innerHTML = notifySettings.keywords.map((kw, idx) => `
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-medium">
            <span>${escapeHtml(kw)}</span>
            <button type="button" data-remove-notify-kw="${idx}" class="hover:text-red-600 dark:hover:text-red-400 cursor-pointer leading-none" title="削除">×</button>
          </span>
        `).join('');
      }
    }
  }

  function renderNotificationHistoryPanel() {
    const dotEl = document.getElementById('notificationUnreadDot');
    const badgeEl = document.getElementById('notificationCountBadge');
    const listEl = document.getElementById('notificationHistoryList');
    const unreadCount = notificationHistory.filter(n => !n.read).length;

    if (dotEl) dotEl.classList.toggle('hidden', unreadCount === 0);
    if (badgeEl) {
      badgeEl.textContent = unreadCount > 0 ? `未読 ${unreadCount}件` : `${notificationHistory.length}件`;
    }
    if (!listEl) return;

    if (notificationHistory.length === 0) {
      listEl.innerHTML = '<p class="py-6 text-center text-[11px] text-lenval-muted dark:text-stone-400">通知履歴はまだありません</p>';
      return;
    }

    listEl.innerHTML = notificationHistory.map((item) => {
      const d = new Date(item.notifiedAt || item.publishedAt || Date.now());
      const timeText = isNaN(d.getTime()) ? '' : d.toLocaleString('ja-JP', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      const isSaved = quickSavedVideoIds.has(item.videoId);
      const rawThumb = item.thumbnail || (item.videoId ? `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg` : '');
      const thumbUrl = rawThumb.replace(/\/hqdefault\.jpg(\?|$)/i, '/mqdefault.jpg$1');
      const reasonBadge = item.isTest
        ? '<span class="flex-shrink-0 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-medium">テスト</span>'
        : item.reason === 'keyword'
          ? `<span class="flex-shrink-0 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-medium">一致: ${escapeHtml(item.matchedKeyword || '')}</span>`
          : '<span class="flex-shrink-0 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-medium">新着</span>';
      return `
        <div data-notif-history-id="${escapeHtml(item.id)}" class="group flex items-center gap-3 p-2 rounded-lg transition-colors cursor-pointer ${item.read ? 'hover:bg-lenval-surface dark:hover:bg-stone-800/70 opacity-80' : 'bg-amber-500/5 hover:bg-amber-500/10 dark:bg-amber-950/20 border border-amber-500/20'}">
          <div class="w-36 sm:w-40 aspect-video rounded-md overflow-hidden flex-shrink-0 bg-stone-800">
            <img src="${escapeHtml(thumbUrl)}" alt="" loading="lazy" class="w-full h-full object-cover block">
          </div>
          <div class="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
            <div class="space-y-1">
              <div class="flex items-center gap-1.5 min-w-0">
                ${reasonBadge}
                <span class="text-[10px] text-lenval-muted dark:text-stone-400 truncate">${escapeHtml(item.channel || '')}</span>
                ${timeText ? `<span class="text-[9px] text-lenval-muted/70 dark:text-stone-500 ml-auto flex-shrink-0 font-mono">${escapeHtml(timeText)}</span>` : ''}
              </div>
              <p class="text-xs font-medium text-lenval-dark dark:text-stone-100 line-clamp-2 leading-snug">${escapeHtml(item.title || '')}</p>
            </div>
            <div class="flex items-center justify-end">
              <button type="button" data-notif-watch-later="${escapeHtml(item.videoId)}" class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border ${isSaved ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-lenval-border dark:border-stone-700 text-lenval-muted dark:text-stone-300 hover:bg-lenval-surface dark:hover:bg-stone-800'} cursor-pointer">
                <i data-lucide="${isSaved ? 'check' : 'clock'}" class="w-2.5 h-2.5"></i>
                <span>${isSaved ? '保存済み' : '後で見る'}</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function addNotificationHistoryItem(item) {
    const rawThumb = item.thumbnail || (item.videoId ? `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg` : '');
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      videoId: item.videoId,
      title: item.title,
      channel: item.channel || '',
      channelId: item.channelId || '',
      thumbnail: rawThumb.replace(/\/hqdefault\.jpg(\?|$)/i, '/mqdefault.jpg$1'),
      publishedAt: item.publishedAt || Date.now(),
      notifiedAt: Date.now(),
      reason: item.reason || 'bell',
      matchedKeyword: item.matchedKeyword || '',
      isTest: !!item.isTest,
      read: false
    };
    notificationHistory.unshift(entry);
    saveNotificationHistory();
    renderNotificationHistoryPanel();
    return entry;
  }

  function handleWatchLaterFromNotification(videoId, btnEl, isTest = false) {
    if (!videoId) return;
    if (isTest || !isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
      const already = quickSavedVideoIds.has(videoId);
      if (already) quickSavedVideoIds.delete(videoId);
      else quickSavedVideoIds.add(videoId);
      updateQuickSaveButtonsUI(videoId);
      renderNotificationHistoryPanel();
      if (btnEl) {
        const saved = quickSavedVideoIds.has(videoId);
        btnEl.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${saved ? 'bg-emerald-600 text-white' : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-lenval-dark dark:text-stone-100'}`;
        btnEl.innerHTML = `<i data-lucide="${saved ? 'check' : 'clock'}" class="w-3.5 h-3.5"></i><span>${saved ? '保存済み' : (quickSavePlaylistTitle || '後で見る')}</span>`;
        if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
      }
      showToast(quickSavedVideoIds.has(videoId) ? `「${quickSavePlaylistTitle || '後で見る'}」に保存しました` : `「${quickSavePlaylistTitle || '後で見る'}」から削除しました`);
      addAppLog('playlist', '通知から後で見る操作', `${videoId} (${isTest ? 'テスト' : 'ローカル'})`);
      return;
    }

    const alreadySaved = quickSavedVideoIds.has(videoId);
    const nextAdd = !alreadySaved;
    const targetPid = quickSavePlaylistId || 'WL';
    const targetTitle = quickSavePlaylistTitle || '後で見る';
    if (btnEl) btnEl.disabled = true;

    chrome.runtime.sendMessage({
      action: 'TOGGLE_VIDEO_IN_PLAYLIST',
      playlistId: targetPid,
      videoId,
      add: nextAdd
    }, (res) => {
      if (btnEl) btnEl.disabled = false;
      if (res && res.success) {
        if (nextAdd) quickSavedVideoIds.add(videoId);
        else quickSavedVideoIds.delete(videoId);
        updateQuickSaveButtonsUI(videoId);
        renderNotificationHistoryPanel();
        if (btnEl) {
          btnEl.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${nextAdd ? 'bg-emerald-600 text-white' : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-lenval-dark dark:text-stone-100'}`;
          btnEl.innerHTML = `<i data-lucide="${nextAdd ? 'check' : 'clock'}" class="w-3.5 h-3.5"></i><span>${nextAdd ? '保存済み' : targetTitle}</span>`;
          if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
        }
        showToast(nextAdd ? `「${targetTitle}」に保存しました` : `「${targetTitle}」から削除しました`);
        addAppLog('playlist', nextAdd ? '通知から後で見るに追加' : '通知から後で見るを削除', `${videoId} -> ${targetTitle}`);
      } else {
        showToast((res && res.error) || '再生リストの更新に失敗しました');
        addAppLog('playlist', '通知から後で見る操作失敗', (res && res.error) || videoId, 'error');
      }
    });
  }

  const shownBannerVideoIds = new Set();

  function showVideoNotificationBanner(item) {
    const container = document.getElementById('videoNotificationContainer');
    if (!container || !item) return;
    if (!item.isTest && item.videoId) {
      if (shownBannerVideoIds.has(item.videoId)) return;
      shownBannerVideoIds.add(item.videoId);
    }

    while (container.children.length >= 4) {
      container.firstElementChild.remove();
    }

    const card = document.createElement('div');
    card.className = 'pointer-events-auto bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-md rounded-2xl border border-lenval-border dark:border-stone-700 shadow-2xl p-3 space-y-2.5 text-lenval-dark dark:text-stone-100 transition-all duration-300 opacity-0 translate-x-4';

    const badgeHtml = item.isTest
      ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold"><i data-lucide="flask-conical" class="w-3 h-3"></i>通知テスト</span>'
      : item.reason === 'keyword'
        ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold"><i data-lucide="sparkles" class="w-3 h-3"></i>キーワード: ${escapeHtml(item.matchedKeyword || '')}</span>`
        : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold"><i data-lucide="bell-ring" class="w-3 h-3"></i>新着動画</span>';

    const isSaved = quickSavedVideoIds.has(item.videoId);
    const wlLabel = quickSavePlaylistTitle || '後で見る';

    card.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        ${badgeHtml}
      </div>
      <div class="flex items-start gap-2.5 cursor-pointer" data-notify-open>
        <img src="${escapeHtml(item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`)}" alt="" class="w-24 h-14 rounded-lg object-cover flex-shrink-0 bg-stone-900 border border-lenval-border/50 dark:border-stone-800">
        <div class="min-w-0 flex-1 space-y-1">
          <p class="text-xs font-semibold leading-snug line-clamp-2 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">${escapeHtml(item.title || '')}</p>
          <p class="text-[11px] text-lenval-muted dark:text-stone-400 truncate">${escapeHtml(item.channel || '')}</p>
        </div>
      </div>
      <div class="flex items-center justify-between gap-2 pt-1 border-t border-lenval-border/50 dark:border-stone-800/80">
        <button type="button" data-notify-watch-later class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${isSaved ? 'bg-emerald-600 text-white' : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-lenval-dark dark:text-stone-100'}">
          <i data-lucide="${isSaved ? 'check' : 'clock'}" class="w-3.5 h-3.5"></i>
          <span>${isSaved ? '保存済み' : escapeHtml(wlLabel)}</span>
        </button>
        <button type="button" data-notify-close class="px-2.5 py-1 rounded-lg text-[11px] text-lenval-muted dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-lenval-dark dark:hover:text-stone-200 transition-colors cursor-pointer">
          閉じる
        </button>
      </div>
    `;

    container.appendChild(card);
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();

    requestAnimationFrame(() => {
      card.classList.remove('opacity-0', 'translate-x-4');
      card.classList.add('opacity-100', 'translate-x-0');
    });

    const closeBanner = () => {
      card.classList.add('opacity-0', 'translate-x-4');
      setTimeout(() => card.remove(), 220);
    };

    let autoCloseTimer = setTimeout(closeBanner, 20000);
    card.addEventListener('mouseenter', () => {
      if (autoCloseTimer) { clearTimeout(autoCloseTimer); autoCloseTimer = null; }
    });
    card.addEventListener('mouseleave', () => {
      if (!autoCloseTimer) autoCloseTimer = setTimeout(closeBanner, 10000);
    });

    card.querySelectorAll('[data-notify-close]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeBanner();
      });
    });

    const wlBtn = card.querySelector('[data-notify-watch-later]');
    if (wlBtn) {
      wlBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleWatchLaterFromNotification(item.videoId, wlBtn, !!item.isTest);
      });
    }

    const openArea = card.querySelector('[data-notify-open]');
    if (openArea) {
      openArea.addEventListener('click', () => {
        playVideo({
          id: item.videoId,
          title: item.title,
          channel: item.channel,
          thumbnail: item.thumbnail
        });
        closeBanner();
      });
    }
  }

  function runNewVideoCheck({ manual = false } = {}) {
    if (notifyCheckInProgress) return;
    if (!notifySettings.enabled && !manual) return;
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
      if (manual) showToast('Chrome拡張機能環境でのみ新着チェックできます');
      return;
    }

    const bellIds = Array.from(notifyChannelIds);
    const allIds = Array.isArray(subscribedChannels) ? subscribedChannels.map(c => c.id).filter(Boolean) : [];
    const keywords = Array.isArray(notifySettings.keywords) ? notifySettings.keywords : [];

    if (bellIds.length === 0 && keywords.length === 0) {
      if (manual) showToast('通知ONのチャンネルまたは例外キーワードが未設定です');
      return;
    }

    notifyCheckInProgress = true;
    const isBaseline = !notifyBaselineReady && !manual;
    addAppLog('notify', '新着動画チェック開始', `対象ベル:${bellIds.length}ch / キーワード:${keywords.length}件${isBaseline ? ' (初回)' : ''}`);

    const knownMerged = Array.from(new Set([
      ...seenNotifyVideoIds,
      ...notificationHistory.map(h => h && h.videoId).filter(Boolean)
    ]));
    chrome.runtime.sendMessage({
      action: 'CHECK_NEW_VIDEOS',
      bellChannelIds: bellIds,
      allChannelIds: allIds,
      keywords,
      knownVideoIds: knownMerged,
      baselineOnly: false
    }, (res) => {
      notifyCheckInProgress = false;
      if (chrome.runtime.lastError || !res || !res.success) {
        const errMsg = (chrome.runtime.lastError && chrome.runtime.lastError.message) || (res && res.error) || '新着チェック失敗';
        addAppLog('notify', '新着動画チェック失敗', errMsg, 'error');
        if (manual) showToast('新着チェックに失敗しました');
        return;
      }

      if (Array.isArray(res.discoveredIds)) {
        res.discoveredIds.forEach(id => seenNotifyVideoIds.add(id));
        saveSeenNotifyVideoIds();
      }

      if (isBaseline) {
        notifyBaselineReady = true;
        try { localStorage.setItem(NOTIFY_BASELINE_KEY, '1'); } catch (_) {}
      }
      syncNotifyStateToStorage();

      const rawList = Array.isArray(res.notifications) ? res.notifications : [];
      const list = isBaseline ? rawList.slice(0, 3) : rawList;
      if (list.length > 0) {
        list.forEach((n) => {
          const savedItem = addNotificationHistoryItem(n);
          showVideoNotificationBanner(savedItem);
          if (isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ action: 'BROADCAST_CUSTOM_NOTIFY_BANNER', item: savedItem }, () => { void chrome.runtime.lastError; });
          }
        });
        addAppLog('notify', '新着動画を検出', `${list.length}件を通知しました`);
        if (manual) showToast(`${list.length}件の新着動画を検出しました`);
      } else {
        const errSuffix = res.errorCount > 0 ? ` / 失敗: ${res.errorCount}ch` : '';
        addAppLog('notify', '新着動画チェック完了', `新着なし (チェック: ${res.checkedChannelsCount || 0}ch${errSuffix})`);
        if (manual) showToast('新着動画はありませんでした');
      }
    });
  }

  function triggerNotificationTest() {
    const sample = (Array.isArray(currentRealVideos) && currentRealVideos[0]) || (typeof DUMMY_VIDEOS !== 'undefined' && DUMMY_VIDEOS[0]) || null;
    const testItem = {
      videoId: (sample && sample.id) || 'dQw4w9WgXcQ',
      title: sample ? `【テスト通知】${sample.title}` : '【テスト通知】新着動画の独自GUI通知テスト',
      channel: (sample && sample.channel) || 'TubeFolio テストチャンネル',
      thumbnail: (sample && sample.thumbnail) || 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
      publishedAt: Date.now(),
      reason: 'test',
      isTest: true
    };
    const saved = addNotificationHistoryItem(testItem);
    showVideoNotificationBanner(saved);
    if (isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'BROADCAST_CUSTOM_NOTIFY_BANNER', item: saved }, () => { void chrome.runtime.lastError; });
    }
    addAppLog('notify', '通知テストを実行', testItem.title);
    showToast('テスト通知を表示しました');
  }

  const menuTestGroupBtn = document.getElementById('menuTestGroupBtn');
  const menuTestSubmenu = document.getElementById('menuTestSubmenu');
  const menuTestChevron = document.getElementById('menuTestChevron');
  if (menuTestGroupBtn && menuTestSubmenu) {
    menuTestGroupBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = menuTestSubmenu.classList.contains('hidden');
      menuTestSubmenu.classList.toggle('hidden', !willOpen);
      if (menuTestChevron) menuTestChevron.classList.toggle('rotate-180', willOpen);
    });
  }

  const menuTestNotifyBtn = document.getElementById('menuTestNotifyBtn');
  if (menuTestNotifyBtn) {
    menuTestNotifyBtn.addEventListener('click', () => {
      closeSettingsMenu(true);
      triggerNotificationTest();
    });
  }

  const menuTestSubsFeedBtn = document.getElementById('menuTestSubsFeedBtn');
  if (menuTestSubsFeedBtn) {
    menuTestSubsFeedBtn.addEventListener('click', () => {
      closeSettingsMenu(true);
      window.open('https://www.youtube.com/feed/subscriptions', '_blank', 'noopener');
    });
  }

  /**
   * 就寝時間オーバーレイの3デザイン案（A: Midnight Glow / B: Warm Amber / C: Monochrome Ripple）を
   * テスト表示・比較するためのプレビューオーバーレイを開く。
   */
  function openBedtimeDesignTestOverlay(initialVariant = 'a') {
    const existing = document.getElementById('tf-bedtime-test-overlay');
    if (existing) existing.remove();

    let currentVariant = ['a', 'b', 'c'].includes(initialVariant) ? initialVariant : 'a';

    const ov = document.createElement('div');
    ov.id = 'tf-bedtime-test-overlay';
    ov.className = 'tf-bt-overlay';

    const closeOverlay = () => {
      document.removeEventListener('keydown', onKeyDown);
      ov.remove();
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeOverlay();
    };
    document.addEventListener('keydown', onKeyDown);

    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const startStr = (ytToolsSettings && ytToolsSettings.bedtimeStart) || '23:30';
    const endStr = (ytToolsSettings && ytToolsSettings.bedtimeEnd) || '06:00';

    const render = () => {
      const labelMap = { a: 'A', b: 'B', c: 'C' };
      const label = labelMap[currentVariant] || 'A';
      const rippleHtml = currentVariant === 'c'
        ? '<span class="tf-bt-ripple"></span><span class="tf-bt-ripple r2"></span>'
        : '';

      ov.innerHTML = `
        <div class="tf-bt-switcher" role="tablist" aria-label="就寝UIデザイン案切替">
          <button type="button" class="tf-bt-switch-btn ${currentVariant === 'a' ? 'is-active' : ''}" data-variant="a">案A: Midnight Glow</button>
          <button type="button" class="tf-bt-switch-btn ${currentVariant === 'b' ? 'is-active' : ''}" data-variant="b">案B: Warm Amber</button>
          <button type="button" class="tf-bt-switch-btn ${currentVariant === 'c' ? 'is-active' : ''}" data-variant="c">案C: Monochrome Ripple</button>
          <button type="button" class="tf-bt-close-btn" id="tf-bt-test-close">× 閉じる</button>
        </div>
        <div class="tf-bt-card variant-${currentVariant}" role="dialog" aria-modal="true" aria-label="就寝時間です">
          <div class="tf-bt-header">
            <div class="tf-bt-head-left">
              <div class="tf-bt-icon-wrap">
                ${rippleHtml}
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>
                </svg>
              </div>
              <div class="tf-bt-head-meta">
                <h2 class="tf-bt-title">就寝時間です</h2>
                <div class="tf-bt-range">${escapeHtml(startStr)} 〜 ${escapeHtml(endStr)}</div>
              </div>
            </div>
            <div class="tf-bt-time">${escapeHtml(hhmm)}</div>
          </div>
          <button type="button" class="tf-bt-primary" id="tf-bt-test-sleep">就寝する</button>
          <div class="tf-bt-divider"></div>
          <div class="tf-bt-ext-label">延長する</div>
          <div class="tf-bt-seg-row" role="group" aria-label="延長時間">
            ${[10, 15, 30, 60].map((m) => `
              <button type="button" class="tf-bt-seg" data-min="${m}">+${m}分</button>
            `).join('')}
          </div>
          <button type="button" class="tf-bt-ghost" id="tf-bt-test-stayup">夜更かし（今日は表示しない）</button>
        </div>
      `;

      ov.querySelectorAll('[data-variant]').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentVariant = btn.getAttribute('data-variant') || 'a';
          render();
        });
      });

      ov.querySelectorAll('[data-min]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mins = Number(btn.getAttribute('data-min')) || 15;
          showToast(`【テスト・案${label}】${mins}分延長を選択しました`);
          closeOverlay();
        });
      });

      const closeBtn = ov.querySelector('#tf-bt-test-close');
      if (closeBtn) closeBtn.addEventListener('click', closeOverlay);

      const sleepBtn = ov.querySelector('#tf-bt-test-sleep');
      if (sleepBtn) {
        sleepBtn.addEventListener('click', () => {
          showToast(`【テスト・案${label}】就寝するを選択しました`);
          closeOverlay();
        });
      }

      const stayupBtn = ov.querySelector('#tf-bt-test-stayup');
      if (stayupBtn) {
        stayupBtn.addEventListener('click', () => {
          showToast(`【テスト・案${label}】夜更かしを選択しました`);
          closeOverlay();
        });
      }
    };

    ov.addEventListener('click', (e) => {
      if (e.target === ov) closeOverlay();
    });

    render();
    document.body.appendChild(ov);
  }

  const menuTestBedtimeBtn = document.getElementById('menuTestBedtimeBtn');
  if (menuTestBedtimeBtn) {
    menuTestBedtimeBtn.addEventListener('click', () => {
      closeSettingsMenu(true);
      openBedtimeDesignTestOverlay('a');
    });
  }

  const settingsNotifyTestBtn = document.getElementById('settingsNotifyTestBtn');
  if (settingsNotifyTestBtn) {
    settingsNotifyTestBtn.addEventListener('click', triggerNotificationTest);
  }

  const settingsNotifyCheckNowBtn = document.getElementById('settingsNotifyCheckNowBtn');
  if (settingsNotifyCheckNowBtn) {
    settingsNotifyCheckNowBtn.addEventListener('click', () => runNewVideoCheck({ manual: true }));
  }

  const settingsNotifyEnabledToggle = document.getElementById('settingsNotifyEnabledToggle');
  if (settingsNotifyEnabledToggle) {
    settingsNotifyEnabledToggle.addEventListener('change', (e) => {
      notifySettings.enabled = !!e.target.checked;
      saveNotifySettings();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('notifySettings');
      addAppLog('notify', notifySettings.enabled ? '新着通知をON' : '新着通知をOFF');
      showToast(notifySettings.enabled ? '新着動画の通知をONにしました' : '新着動画の通知をOFFにしました');
    });
  }

  function restartNewVideoCheckTimer() {
    if (notifyCheckTimer) {
      clearInterval(notifyCheckTimer);
      notifyCheckTimer = null;
    }
    const mins = VALID_NOTIFY_INTERVALS.has(Number(notifySettings.intervalMinutes))
      ? Number(notifySettings.intervalMinutes)
      : 10;
    notifyCheckTimer = setInterval(() => runNewVideoCheck({ manual: false }), mins * 60 * 1000);
  }

  const settingsNotifyIntervalSelect = document.getElementById('settingsNotifyIntervalSelect');
  if (settingsNotifyIntervalSelect) {
    settingsNotifyIntervalSelect.addEventListener('change', (e) => {
      const nextMins = Number(e.target.value);
      if (!VALID_NOTIFY_INTERVALS.has(nextMins)) return;
      notifySettings.intervalMinutes = nextMins;
      saveNotifySettings();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('notifySettings');
      restartNewVideoCheckTimer();
      addAppLog('notify', '通知チェック間隔を変更', `${nextMins}分毎`);
      showToast(`新着チェック間隔を「${nextMins}分毎」に変更しました`);
    });
  }

  const parseNotifyKeywordsText = (raw) => {
    const tokens = String(raw || '').split(/[,，、\r\n]+/).map(s => s.trim()).filter(Boolean);
    const seen = new Set();
    const result = [];
    for (const t of tokens) {
      const low = t.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        result.push(t);
      }
    }
    return result;
  };

  const settingsNotifyKeywordInput = document.getElementById('settingsNotifyKeywordInput');
  const settingsNotifyKeywordAddBtn = document.getElementById('settingsNotifyKeywordAddBtn');
  const addNotifyKeywordFromInput = () => {
    if (!settingsNotifyKeywordInput) return;
    const candidates = parseNotifyKeywordsText(settingsNotifyKeywordInput.value);
    if (candidates.length === 0) return;
    const existingSet = new Set(notifySettings.keywords.map(k => k.toLowerCase()));
    const added = [];
    for (const kw of candidates) {
      if (!existingSet.has(kw.toLowerCase())) {
        existingSet.add(kw.toLowerCase());
        notifySettings.keywords.push(kw);
        added.push(kw);
      }
    }
    settingsNotifyKeywordInput.value = '';
    if (added.length === 0) {
      showToast('同じキーワードがすでに登録されています');
      return;
    }
    saveNotifySettings();
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('notifyKeywords');
    renderNotifySettingsUI();
    addAppLog('notify', '例外キーワードを追加', added.join(', '));
    showToast(added.length === 1 ? `キーワード「${added[0]}」を追加しました` : `${added.length}件のキーワードを追加しました`);
  };
  if (settingsNotifyKeywordAddBtn) settingsNotifyKeywordAddBtn.addEventListener('click', addNotifyKeywordFromInput);
  if (settingsNotifyKeywordInput) {
    settingsNotifyKeywordInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addNotifyKeywordFromInput();
      }
    });
  }

  const settingsNotifyKeywordBulkEditBtn = document.getElementById('settingsNotifyKeywordBulkEditBtn');
  const settingsNotifyKeywordBulkWrap = document.getElementById('settingsNotifyKeywordBulkWrap');
  const settingsNotifyKeywordBulkTextarea = document.getElementById('settingsNotifyKeywordBulkTextarea');
  const settingsNotifyKeywordBulkSaveBtn = document.getElementById('settingsNotifyKeywordBulkSaveBtn');
  const settingsNotifyKeywordBulkCancelBtn = document.getElementById('settingsNotifyKeywordBulkCancelBtn');
  if (settingsNotifyKeywordBulkEditBtn && settingsNotifyKeywordBulkWrap) {
    settingsNotifyKeywordBulkEditBtn.addEventListener('click', () => {
      const willOpen = settingsNotifyKeywordBulkWrap.classList.contains('hidden');
      if (willOpen && settingsNotifyKeywordBulkTextarea) {
        settingsNotifyKeywordBulkTextarea.value = notifySettings.keywords.join(', ');
      }
      settingsNotifyKeywordBulkWrap.classList.toggle('hidden', !willOpen);
    });
  }
  if (settingsNotifyKeywordBulkCancelBtn && settingsNotifyKeywordBulkWrap) {
    settingsNotifyKeywordBulkCancelBtn.addEventListener('click', () => {
      settingsNotifyKeywordBulkWrap.classList.add('hidden');
    });
  }
  if (settingsNotifyKeywordBulkSaveBtn && settingsNotifyKeywordBulkTextarea && settingsNotifyKeywordBulkWrap) {
    settingsNotifyKeywordBulkSaveBtn.addEventListener('click', () => {
      const nextList = parseNotifyKeywordsText(settingsNotifyKeywordBulkTextarea.value);
      notifySettings.keywords = nextList;
      saveNotifySettings();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('notifyKeywords');
      renderNotifySettingsUI();
      settingsNotifyKeywordBulkWrap.classList.add('hidden');
      addAppLog('notify', '例外キーワードを一括編集', `${nextList.length}件`);
      showToast(`例外キーワードを保存しました（${nextList.length}件）`);
    });
  }

  const settingsNotifyKeywordList = document.getElementById('settingsNotifyKeywordList');
  if (settingsNotifyKeywordList) {
    settingsNotifyKeywordList.addEventListener('click', (e) => {
      const rmBtn = e.target.closest('[data-remove-notify-kw]');
      if (!rmBtn) return;
      const idx = Number(rmBtn.getAttribute('data-remove-notify-kw'));
      if (isNaN(idx) || idx < 0 || idx >= notifySettings.keywords.length) return;
      const removed = notifySettings.keywords.splice(idx, 1)[0];
      saveNotifySettings();
      if (typeof scheduleDriveSync === 'function') scheduleDriveSync('notifyKeywords');
      renderNotifySettingsUI();
      addAppLog('notify', '例外キーワードを削除', removed);
      showToast(`キーワード「${removed}」を削除しました`);
    });
  }

  const notificationMarkAllReadBtn = document.getElementById('notificationMarkAllReadBtn');
  if (notificationMarkAllReadBtn) {
    notificationMarkAllReadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notificationHistory.forEach(n => { n.read = true; });
      saveNotificationHistory();
      renderNotificationHistoryPanel();
      addAppLog('notify', '通知履歴をすべて既読化');
    });
  }

  const notificationClearBtn = document.getElementById('notificationClearBtn');
  if (notificationClearBtn) {
    notificationClearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notificationHistory = [];
      saveNotificationHistory();
      renderNotificationHistoryPanel();
      addAppLog('notify', '通知履歴をクリア');
    });
  }

  const notificationHistoryList = document.getElementById('notificationHistoryList');
  if (notificationHistoryList) {
    notificationHistoryList.addEventListener('click', (e) => {
      const wlBtn = e.target.closest('[data-notif-watch-later]');
      if (wlBtn) {
        e.stopPropagation();
        const vid = wlBtn.getAttribute('data-notif-watch-later');
        const found = notificationHistory.find(n => n.videoId === vid);
        handleWatchLaterFromNotification(vid, wlBtn, !!(found && found.isTest));
        return;
      }
      const row = e.target.closest('[data-notif-history-id]');
      if (!row) return;
      const nid = row.getAttribute('data-notif-history-id');
      const item = notificationHistory.find(n => n.id === nid);
      if (!item) return;
      item.read = true;
      saveNotificationHistory();
      renderNotificationHistoryPanel();
      if (notificationPanel) notificationPanel.classList.add('hidden');
      playVideo({
        id: item.videoId,
        title: item.title,
        channel: item.channel,
        thumbnail: item.thumbnail
      });
    });
  }

  renderNotifySettingsUI();
  renderNotificationHistoryPanel();
  function syncNotifyStateToStorage() {
    if (!isExtensionEnv || !chrome.storage || !chrome.storage.local) return;
    const allIds = Array.isArray(subscribedChannels) ? subscribedChannels.map(c => c.id).filter(Boolean) : [];
    chrome.storage.local.set({
      tubeFolio_notify_state: {
        enabled: !!notifySettings.enabled,
        intervalMinutes: Number(notifySettings.intervalMinutes) || 10,
        bellChannelIds: Array.from(notifyChannelIds),
        allChannelIds: allIds,
        keywords: Array.isArray(notifySettings.keywords) ? notifySettings.keywords : [],
        knownVideoIds: Array.from(seenNotifyVideoIds).slice(-500),
        baselineReady: !!notifyBaselineReady
      }
    }).catch(() => {});
  }

  syncNotifyStateToStorage();
  setTimeout(() => syncNotifyStateToStorage(), 1500);
  setTimeout(() => runNewVideoCheck({ manual: false }), 3500);
  restartNewVideoCheckTimer();

  // =================================================================
  // 20. ツールバー検索仕様（全体検索・日付別登録チャンネル）・タグ検索・登録補助機能
  // =================================================================
  let searchFilterScope = 'all'; // 'all' | 'subscribed' | 'unsubscribed'
  const searchFilterVideoTypes = { video: true, short: true, live: true };
  let homeFeedOverrideMode = null; // null | 'search' | 'subscriptions_by_date'
  let homeSearchResults = [];
  let homeSubsFeedVideos = [];
  let lastFetchedSearchQuery = '';

  const toolbarSearchBtnWrap = document.getElementById('toolbarSearchBtnWrap');
  const toolbarSearchMenu = document.getElementById('toolbarSearchMenu');
  const trendNewsPopover = document.getElementById('trendNewsPopover');
  const toolbarTrendsList = document.getElementById('toolbarTrendsList');
  const toolbarTrendsCount = document.getElementById('toolbarTrendsCount');
  const toolbarTrendsRefreshBtn = document.getElementById('toolbarTrendsRefreshBtn');
  const toolbarTrendsCategorySelect = document.getElementById('toolbarTrendsCategorySelect');
  let searchMenuHoverTimer = null;
  let trendNewsHideTimer = null;
  let trendNewsFetchTimer = null;
  let isPointerInsideTrendPopover = false;
  let trendsHours = 24;
  let trendsCategory = 0;
  let trendsItemsCache = [];
  let trendsLoadedForHours = null;
  const trendsNewsClientCache = new Map();

  try {
    const savedPrefs = JSON.parse(localStorage.getItem('tubeFolio_trends_prefs') || '{}');
    if ([4, 24, 48, 168].includes(Number(savedPrefs.hours))) trendsHours = Number(savedPrefs.hours);
    if (Number.isFinite(Number(savedPrefs.category))) trendsCategory = Number(savedPrefs.category);
  } catch (_) {}

  function saveTrendsPrefs() {
    try {
      localStorage.setItem('tubeFolio_trends_prefs', JSON.stringify({ hours: trendsHours, category: trendsCategory }));
    } catch (_) {}
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
  }

  function formatTrendVolume(vol) {
    const n = Number(vol) || 0;
    if (n >= 10000) return `${Math.floor(n / 10000)}万+`;
    if (n >= 1000) return `${Math.floor(n / 1000)}千+`;
    if (n > 0) return `${n}+`;
    return '';
  }

  function getTrendVolumeStyle(vol) {
    const n = Number(vol) || 0;
    if (n >= 50000) {
      return {
        chip: 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25',
        dot: 'bg-rose-500'
      };
    }
    if (n >= 10000) {
      return {
        chip: 'bg-orange-500/15 border-orange-500/40 text-orange-700 dark:text-orange-300 hover:bg-orange-500/25',
        dot: 'bg-orange-500'
      };
    }
    if (n >= 5000) {
      return {
        chip: 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25',
        dot: 'bg-amber-500'
      };
    }
    if (n >= 1000) {
      return {
        chip: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25',
        dot: 'bg-emerald-500'
      };
    }
    return {
      chip: 'bg-sky-500/12 border-sky-500/35 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20',
      dot: 'bg-sky-500'
    };
  }

  function updateTrendsControlsUI() {
    document.querySelectorAll('[data-trends-hours]').forEach((btn) => {
      const active = Number(btn.getAttribute('data-trends-hours')) === trendsHours;
      btn.className = active
        ? 'px-1.5 py-1 rounded-lg border text-[10px] font-semibold bg-emerald-500/15 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 shadow-xs cursor-pointer transition-colors'
        : 'px-1.5 py-1 rounded-lg border border-transparent text-[10px] font-medium text-lenval-muted dark:text-stone-400 hover:text-lenval-dark dark:hover:text-stone-100 hover:bg-white/60 dark:hover:bg-white/[0.06] cursor-pointer transition-colors';
    });
    if (toolbarTrendsCategorySelect) {
      toolbarTrendsCategorySelect.value = String(trendsCategory);
    }
  }

  function hideTrendNewsPopover(immediate = false) {
    if (trendNewsFetchTimer) { clearTimeout(trendNewsFetchTimer); trendNewsFetchTimer = null; }
    if (trendNewsHideTimer) { clearTimeout(trendNewsHideTimer); trendNewsHideTimer = null; }
    if (!trendNewsPopover) return;
    if (immediate) {
      trendNewsPopover.classList.add('hidden');
      return;
    }
    trendNewsHideTimer = setTimeout(() => {
      if (!isPointerInsideTrendPopover) {
        trendNewsPopover.classList.add('hidden');
      }
    }, 180);
  }

  function positionTrendNewsPopover() {
    if (!trendNewsPopover || !toolbarSearchMenu) return;
    const menuRect = toolbarSearchMenu.getBoundingClientRect();
    const popW = Math.min(380, window.innerWidth * 0.9);
    const gap = 10;
    let left = menuRect.left - popW - gap;
    if (left < 12) {
      left = menuRect.right + gap;
    }
    if (left + popW > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - popW - 12);
    }
    const top = Math.max(12, Math.min(menuRect.top, window.innerHeight - 432));
    trendNewsPopover.style.left = `${Math.round(left)}px`;
    trendNewsPopover.style.top = `${Math.round(top)}px`;
  }

  function renderTrendNewsContent(item, newsState) {
    if (!trendNewsPopover) return;
    const volText = formatTrendVolume(item.volume);
    const st = getTrendVolumeStyle(item.volume);
    const related = Array.isArray(item.related) ? item.related.slice(0, 6) : [];
    let bodyHtml = '';
    if (newsState.loading) {
      bodyHtml = '<div class="p-4 text-center text-[11px] text-lenval-muted dark:text-stone-400">ニュースを取得中...</div>';
    } else if (newsState.error) {
      bodyHtml = `<div class="p-4 text-center text-[11px] text-rose-500">${escapeHtml(newsState.error)}</div>`;
    } else if (!newsState.items || newsState.items.length === 0) {
      bodyHtml = '<div class="p-4 text-center text-[11px] text-lenval-muted dark:text-stone-400">関連ニュースが見つかりませんでした</div>';
    } else {
      bodyHtml = `<div class="divide-y divide-lenval-border/50 dark:divide-stone-800 overflow-y-auto tf-thin-scroll max-h-[280px]">
        ${newsState.items.map((n) => {
          const dt = n.publishedAt ? new Date(n.publishedAt) : null;
          const timeStr = dt && !isNaN(dt.getTime())
            ? `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
            : '';
          return `
            <a href="${escapeHtml(n.url)}" target="_blank" rel="noopener noreferrer" class="flex items-start gap-2.5 px-3.5 py-2.5 hover:bg-lenval-surface/70 dark:hover:bg-stone-800/70 transition-colors">
              ${n.thumbnail ? `<img src="${escapeHtml(n.thumbnail)}" alt="" loading="lazy" referrerpolicy="no-referrer" class="tf-trend-news-thumb w-[76px] h-[54px] rounded-lg object-cover flex-shrink-0 bg-stone-200 dark:bg-stone-800 border border-lenval-border/50 dark:border-stone-700/60">` : ''}
              <div class="min-w-0 flex-1">
                <div class="text-[11px] font-medium leading-snug text-lenval-dark dark:text-stone-100 line-clamp-2">${escapeHtml(n.title)}</div>
                <div class="mt-1 flex items-center justify-between gap-2 text-[10px] text-lenval-muted dark:text-stone-400">
                  <span class="truncate">${escapeHtml(n.source || 'ニュース')}</span>
                  <span class="flex-shrink-0 font-mono">${escapeHtml(timeStr)}</span>
                </div>
              </div>
            </a>
          `;
        }).join('')}
      </div>`;
    }

    const relatedHtml = related.length > 0
      ? `<div class="px-3.5 py-2 border-t border-lenval-border/60 dark:border-stone-800 bg-lenval-surface/40 dark:bg-stone-900/40 flex flex-wrap gap-1">
          ${related.map(r => `<button type="button" data-trend-related="${escapeHtml(r)}" class="px-1.5 py-0.5 rounded-md border border-lenval-border dark:border-stone-700 hover:bg-emerald-500/15 hover:border-emerald-500/40 text-[10px] text-lenval-muted dark:text-stone-300 cursor-pointer transition-colors">${escapeHtml(r)}</button>`).join('')}
        </div>`
      : '';

    trendNewsPopover.innerHTML = `
      <div class="px-3.5 py-2.5 border-b border-lenval-border/60 dark:border-stone-800 flex items-center justify-between gap-2 bg-lenval-surface/50 dark:bg-stone-900/60">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="w-2 h-2 rounded-full flex-shrink-0 ${st.dot}"></span>
          <span class="font-semibold text-xs truncate">${escapeHtml(item.keyword)}</span>
          ${volText ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded-full border ${st.chip} flex-shrink-0">${escapeHtml(volText)}</span>` : ''}
        </div>
        <button type="button" id="trendNewsSearchYtBtn" class="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-medium cursor-pointer flex-shrink-0 transition-colors">YT検索</button>
      </div>
      ${bodyHtml}
      ${relatedHtml}
    `;

    const ytBtn = trendNewsPopover.querySelector('#trendNewsSearchYtBtn');
    if (ytBtn) {
      ytBtn.addEventListener('click', () => {
        runTrendKeywordSearch(item.keyword);
      });
    }
    trendNewsPopover.querySelectorAll('.tf-trend-news-thumb').forEach((img) => {
      img.addEventListener('error', () => {
        img.style.display = 'none';
      });
    });
    trendNewsPopover.querySelectorAll('[data-trend-related]').forEach((rb) => {
      rb.addEventListener('click', () => {
        const kw = rb.getAttribute('data-trend-related');
        if (kw) runTrendKeywordSearch(kw);
      });
    });
  }

  function showTrendNewsPopoverForItem(item) {
    if (!trendNewsPopover || !item || !item.keyword) return;
    if (trendNewsHideTimer) { clearTimeout(trendNewsHideTimer); trendNewsHideTimer = null; }
    if (trendNewsFetchTimer) { clearTimeout(trendNewsFetchTimer); trendNewsFetchTimer = null; }

    trendNewsFetchTimer = setTimeout(() => {
      positionTrendNewsPopover();
      trendNewsPopover.classList.remove('hidden');

      const cached = trendsNewsClientCache.get(item.keyword);
      if (cached && (Date.now() - cached.ts) < 10 * 60 * 1000) {
        renderTrendNewsContent(item, { loading: false, items: cached.items });
        return;
      }

      renderTrendNewsContent(item, { loading: true });
      if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
        renderTrendNewsContent(item, { loading: false, error: 'Chrome拡張機能環境でのみ取得できます' });
        return;
      }
      chrome.runtime.sendMessage({ action: 'FETCH_GOOGLE_NEWS', keyword: item.keyword }, (res) => {
        if (chrome.runtime.lastError || !res || !res.success) {
          renderTrendNewsContent(item, { loading: false, error: 'ニュースの取得に失敗しました' });
          return;
        }
        const items = Array.isArray(res.items) ? res.items : [];
        trendsNewsClientCache.set(item.keyword, { ts: Date.now(), items });
        renderTrendNewsContent(item, { loading: false, items });
      });
    }, 200);
  }

  function runTrendKeywordSearch(keyword) {
    if (toolbarSearchInput) toolbarSearchInput.value = keyword;
    hideTrendNewsPopover(true);
    if (toolbarSearchMenu) toolbarSearchMenu.classList.add('hidden');
    if (typeof executeToolbarSearch === 'function') {
      executeToolbarSearch();
    }
  }

  function renderGoogleTrendsList() {
    if (!toolbarTrendsList) return;
    const filtered = trendsCategory === 0
      ? trendsItemsCache
      : trendsItemsCache.filter(it => Array.isArray(it.categories) && it.categories.includes(trendsCategory));

    if (toolbarTrendsCount) {
      toolbarTrendsCount.textContent = filtered.length > 0 ? `(${filtered.length})` : '';
    }

    if (filtered.length === 0) {
      toolbarTrendsList.innerHTML = '<span class="text-[11px] text-lenval-muted dark:text-stone-400">該当する急上昇ワードがありません</span>';
      return;
    }

    toolbarTrendsList.innerHTML = '';
    filtered.slice(0, 60).forEach((item) => {
      const st = getTrendVolumeStyle(item.volume);
      const volText = formatTrendVolume(item.volume);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${st.chip}`;
      btn.innerHTML = `
        <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 ${st.dot}"></span>
        <span class="truncate max-w-[160px]">${escapeHtml(item.keyword)}</span>
        ${volText ? `<span class="text-[9px] font-mono opacity-75">${escapeHtml(volText)}</span>` : ''}
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        runTrendKeywordSearch(item.keyword);
      });
      btn.addEventListener('mouseenter', () => {
        showTrendNewsPopoverForItem(item);
      });
      btn.addEventListener('mouseleave', () => {
        hideTrendNewsPopover(false);
      });
      toolbarTrendsList.appendChild(btn);
    });
  }

  function loadGoogleTrends(force = false) {
    if (!toolbarTrendsList) return;
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
      toolbarTrendsList.innerHTML = '<span class="text-[11px] text-lenval-muted dark:text-stone-400">Chrome拡張機能環境でのみ利用できます</span>';
      return;
    }
    if (!force && trendsLoadedForHours === trendsHours && trendsItemsCache.length > 0) {
      renderGoogleTrendsList();
      return;
    }
    toolbarTrendsList.innerHTML = '<span class="text-[11px] text-lenval-muted dark:text-stone-400">読み込み中...</span>';
    if (toolbarTrendsCount) toolbarTrendsCount.textContent = '';

    chrome.runtime.sendMessage({ action: 'FETCH_GOOGLE_TRENDS', hours: trendsHours, force }, (res) => {
      if (chrome.runtime.lastError || !res || !res.success) {
        toolbarTrendsList.innerHTML = '<span class="text-[11px] text-rose-500">急上昇ワードの取得に失敗しました</span>';
        return;
      }
      trendsItemsCache = Array.isArray(res.items) ? res.items : [];
      trendsLoadedForHours = trendsHours;
      renderGoogleTrendsList();
    });
  }

  updateTrendsControlsUI();

  document.querySelectorAll('[data-trends-hours]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const h = Number(btn.getAttribute('data-trends-hours')) || 24;
      if (trendsHours !== h) {
        trendsHours = h;
        saveTrendsPrefs();
        updateTrendsControlsUI();
        loadGoogleTrends(false);
      }
    });
  });

  if (toolbarTrendsCategorySelect) {
    toolbarTrendsCategorySelect.addEventListener('change', (e) => {
      trendsCategory = Number(e.target.value) || 0;
      saveTrendsPrefs();
      renderGoogleTrendsList();
    });
  }

  if (toolbarTrendsRefreshBtn) {
    toolbarTrendsRefreshBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadGoogleTrends(true);
    });
  }

  if (trendNewsPopover) {
    trendNewsPopover.addEventListener('mouseenter', () => {
      isPointerInsideTrendPopover = true;
      if (searchMenuHoverTimer) { clearTimeout(searchMenuHoverTimer); searchMenuHoverTimer = null; }
      if (trendNewsHideTimer) { clearTimeout(trendNewsHideTimer); trendNewsHideTimer = null; }
    });
    trendNewsPopover.addEventListener('mouseleave', () => {
      isPointerInsideTrendPopover = false;
      hideTrendNewsPopover(false);
      if (toolbarSearchBtnWrap && !toolbarSearchBtnWrap.matches(':hover')) {
        if (searchMenuHoverTimer) clearTimeout(searchMenuHoverTimer);
        searchMenuHoverTimer = setTimeout(() => {
          if (!isPointerInsideTrendPopover && toolbarSearchMenu) {
            toolbarSearchMenu.classList.add('hidden');
          }
        }, 180);
      }
    });
  }

  if (toolbarSearchBtnWrap && toolbarSearchMenu) {
    toolbarSearchBtnWrap.addEventListener('mouseenter', () => {
      if (searchMenuHoverTimer) { clearTimeout(searchMenuHoverTimer); searchMenuHoverTimer = null; }
      toolbarSearchMenu.classList.remove('hidden');
      loadGoogleTrends(false);
    });
    toolbarSearchBtnWrap.addEventListener('mouseleave', () => {
      if (searchMenuHoverTimer) clearTimeout(searchMenuHoverTimer);
      searchMenuHoverTimer = setTimeout(() => {
        if (isPointerInsideTrendPopover) return;
        if (toolbarTrendsCategorySelect && document.activeElement === toolbarTrendsCategorySelect) return;
        toolbarSearchMenu.classList.add('hidden');
        hideTrendNewsPopover(true);
      }, 180);
    });
  }

  function updateSearchMenuUI() {
    document.querySelectorAll('[data-search-scope]').forEach((btn) => {
      const active = btn.getAttribute('data-search-scope') === searchFilterScope;
      btn.className = active
        ? 'px-1.5 py-1 rounded-lg border text-[10px] whitespace-nowrap font-semibold bg-emerald-500/15 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 shadow-xs cursor-pointer transition-colors'
        : 'px-1.5 py-1 rounded-lg border border-transparent text-[10px] whitespace-nowrap font-medium text-lenval-muted dark:text-stone-400 hover:text-lenval-dark dark:hover:text-stone-100 hover:bg-white/60 dark:hover:bg-white/[0.06] cursor-pointer transition-colors';
    });
    document.querySelectorAll('[data-search-vtype]').forEach((btn) => {
      const vt = btn.getAttribute('data-search-vtype');
      const active = !!searchFilterVideoTypes[vt];
      btn.className = active
        ? 'px-2 py-1.5 rounded-lg border text-[11px] font-semibold bg-emerald-600 text-white border-emerald-500 shadow-xs cursor-pointer transition-colors'
        : 'px-2 py-1.5 rounded-lg border border-transparent text-[11px] font-medium text-lenval-muted dark:text-stone-400 hover:text-lenval-dark dark:hover:text-stone-100 hover:bg-white/60 dark:hover:bg-white/[0.06] cursor-pointer transition-colors';
    });
  }

  document.querySelectorAll('[data-search-scope]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      searchFilterScope = btn.getAttribute('data-search-scope') || 'all';
      updateSearchMenuUI();
      executeToolbarSearch({ trigger: 'scope' });
    });
  });

  document.querySelectorAll('[data-search-vtype]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const vt = btn.getAttribute('data-search-vtype');
      if (!vt) return;
      searchFilterVideoTypes[vt] = !searchFilterVideoTypes[vt];
      if (!searchFilterVideoTypes.video && !searchFilterVideoTypes.short && !searchFilterVideoTypes.live) {
        searchFilterVideoTypes[vt] = true;
      }
        updateSearchMenuUI();
      executeToolbarSearch({ trigger: 'vtype' });
    });
    btn.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      const vt = btn.getAttribute('data-search-vtype');
      if (!vt) return;
      searchFilterVideoTypes.video = false;
      searchFilterVideoTypes.short = false;
      searchFilterVideoTypes.live = false;
      searchFilterVideoTypes[vt] = true;
        updateSearchMenuUI();
      executeToolbarSearch({ trigger: 'vtype' });
    });
  });

  document.querySelectorAll('[data-search-tag-count]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const n = Number(btn.getAttribute('data-search-tag-count')) || 2;
      if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
        showToast('Chrome拡張機能環境でのみ利用できます');
        return;
      }
      chrome.runtime.sendMessage({ action: 'GET_TAG_STORE' }, (res) => {
        const tagsObj = (res && res.success && res.store && res.store.tags) || {};
        const allTags = Object.values(tagsObj).map(t => t && t.tag).filter(Boolean);
        // Fisher-Yates シャッフルでランダムに抽出
        for (let i = allTags.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [allTags[i], allTags[j]] = [allTags[j], allTags[i]];
        }
        const picked = allTags.slice(0, n);
        if (picked.length === 0) {
          showToast('収集されたタグがまだありません');
          return;
        }
        const orQuery = picked.map(t => /\s/.test(t) ? `"${t}"` : t).join(' | ');
        if (toolbarSearchInput) toolbarSearchInput.value = orQuery;
        if (toolbarSearchMenu) toolbarSearchMenu.classList.add('hidden');
        executeToolbarSearch({ trigger: 'tag' });
      });
    });
  });

  function collectLocalFeedVideosForSearch(includeSubs = true) {
    const base = currentDataMode === 'dummy'
      ? [...(Array.isArray(customVideos) ? customVideos : []), ...(Array.isArray(DUMMY_VIDEOS) ? DUMMY_VIDEOS : [])]
      : [...(Array.isArray(customVideos) ? customVideos : []), ...(Array.isArray(currentRealVideos) ? currentRealVideos : [])];
    if (includeSubs && Array.isArray(homeSubsFeedVideos) && homeSubsFeedVideos.length > 0) {
      base.push(...homeSubsFeedVideos);
    }
    const seen = new Set();
    const merged = [];
    base.forEach(v => {
      if (v && v.id && !seen.has(v.id)) {
        seen.add(v.id);
        merged.push(v);
      }
    });
    return merged;
  }

  function filterVideosBySearchMenu(list) {
    return (Array.isArray(list) ? list : []).filter((v) => {
      if (!v) return false;
      if (hideWatchedVideos && isVideoWatched(v)) return false;
      if (hideMembersOnlyVideos && isVideoMembersOnly(v)) return false;
      const isShort = isShortVideo(v);
      const isLive = !!v.isLive || !!v.isLiveNow || !!v.isUpcoming || /ライブ|LIVE|配信中|視聴中|watching|配信済み|Streamed|予定|プレミア/i.test(`${v.duration || ''} ${v.publishedText || ''} ${v.viewsText || ''}`);
      const isNormal = !isShort && !isLive;
      if (isShort && !searchFilterVideoTypes.short) return false;
      if (isLive && !searchFilterVideoTypes.live) return false;
      if (isNormal && !searchFilterVideoTypes.video) return false;

      if (searchFilterScope !== 'all') {
        const subStatus = isChannelSubscribed(v);
        if (searchFilterScope === 'subscribed' && subStatus !== true) return false;
        if (searchFilterScope === 'unsubscribed' && subStatus !== false) return false;
      }
      return true;
    });
  }

  function formatLocalDateKey(ts) {
    if (!ts || isNaN(ts)) return null;
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}/${m}/${day}`;
  }

  function clearHomeOverrideMode() {
    if (!homeFeedOverrideMode) return;
    homeFeedOverrideMode = null;
    const bar = document.getElementById('homeSearchStatusBar');
    if (bar) bar.classList.add('hidden');
    if (homeFilterBar && !isBookmarkNavActive && !isFolderPageActive && !(typeof isPlaylistPageActive !== 'undefined' && isPlaylistPageActive)) {
      homeFilterBar.classList.remove('hidden');
    }
    renderAllViews();
  }

  const homeSearchResetBtn = document.getElementById('homeSearchResetBtn');
  if (homeSearchResetBtn) {
    homeSearchResetBtn.addEventListener('click', () => {
      if (toolbarSearchInput) toolbarSearchInput.value = '';
      currentSearchQuery = '';
      clearHomeOverrideMode();
    });
  }

  /**
   * 動画グリッドの列数に応じた Tailwind CSS クラスを返す
   */
  function getVideoGridColsClass() {
    const colsSel = document.getElementById('videoGridColsSelect');
    const cols = colsSel ? parseInt(colsSel.value, 10) : 4;
    switch (cols) {
      case 2: return 'grid-cols-1 sm:grid-cols-2';
      case 3: return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
      case 5: return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';
      case 6: return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6';
      default: return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
    }
  }

  /**
   * ショート動画グリッドの列数に応じた Tailwind CSS クラスを返す
   */
  function getShortsGridColsClass() {
    const colsSel = document.getElementById('shortsGridColsSelect');
    const cols = colsSel ? parseInt(colsSel.value, 10) : 7;
    switch (cols) {
      case 4: return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';
      case 5: return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
      case 6: return 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6';
      case 8: return 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8';
      default: return 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7';
    }
  }

  /**
   * 通常動画とショート動画をそれぞれのカード形式（16:9 / 9:16縦長）でコンテナに描画する
   */
  function appendMixedVideoGrids(container, items) {
    const normalItems = items.filter(v => !isShortVideo(v));
    const shortItems = items.filter(v => isShortVideo(v));

    if (normalItems.length > 0) {
      const grid = document.createElement('div');
      grid.className = `yt-normal-grid grid ${getVideoGridColsClass()} gap-x-4 gap-y-8`;
      normalItems.forEach((v, idx) => grid.appendChild(createYouTubeVideoCard(v, idx)));
      container.appendChild(grid);
    }

    if (shortItems.length > 0) {
      const sGrid = document.createElement('div');
      sGrid.className = `yt-shorts-grid grid ${getShortsGridColsClass()} gap-4`;
      shortItems.forEach(v => sGrid.appendChild(createShortVerticalCard(v)));
      container.appendChild(sGrid);
    }
  }

  function renderHomeOverrideView() {
    if (isFolderPageActive || (typeof isPlaylistPageActive !== 'undefined' && isPlaylistPageActive)) return;
    if (homeFilterBar) homeFilterBar.classList.add('hidden');
    const streamContainer = document.getElementById('gridFeedStream');
    const statusBox = document.getElementById('gridLoadingOrEmpty');
    const statusBar = document.getElementById('homeSearchStatusBar');
    const statusText = document.getElementById('homeSearchStatusText');
    const countEl = document.getElementById('gridCountText');
    if (!streamContainer) return;

    if (statusBar) statusBar.classList.remove('hidden');
    if (viewCinematic) viewCinematic.classList.remove('hidden');
    if (viewLibrary) viewLibrary.classList.add('hidden');
    if (feedLoadMoreSentinel) {
      const canLoadMoreSearch = homeFeedOverrideMode === 'search' && !currentSearchQuery && isExtensionEnv && (
        (searchFilterScope === 'subscribed' && !!window.__homeSubsNextToken) ||
        (searchFilterScope !== 'subscribed' && (!!homeContinuationToken || !!window.__homeSearchFallbackToken))
      );
      feedLoadMoreSentinel.classList.toggle('hidden', !canLoadMoreSearch);
    }

    if (homeFeedOverrideMode === 'search') {
      const filtered = filterVideosBySearchMenu(homeSearchResults);
      if (statusText) {
        if (currentSearchQuery) {
          statusText.textContent = `検索結果: 「${currentSearchQuery}」 (${filtered.length} 件)`;
        } else {
          const scopeLabel = searchFilterScope === 'subscribed' ? '登録チャンネル' : searchFilterScope === 'unsubscribed' ? '未登録チャンネル' : 'すべて';
          const vtypes = [];
          if (searchFilterVideoTypes.video) vtypes.push('動画');
          if (searchFilterVideoTypes.short) vtypes.push('ショート');
          if (searchFilterVideoTypes.live) vtypes.push('Live配信');
          const vtypeLabel = vtypes.length === 3 ? 'すべて' : vtypes.join('・');
          statusText.textContent = `検索結果: ${scopeLabel} / ${vtypeLabel} (${filtered.length} 件)`;
        }
      }
      if (countEl) countEl.textContent = `${filtered.length} 本`;
      streamContainer.innerHTML = '';
      if (filtered.length === 0) {
        if (statusBox) {
          statusBox.classList.remove('hidden');
          statusBox.innerHTML = '<p class="text-sm text-lenval-muted dark:text-stone-400">条件に一致する動画が見つかりませんでした</p>';
        }
        return;
      }
      if (statusBox) statusBox.classList.add('hidden');
      appendMixedVideoGrids(streamContainer, filtered);
    } else if (homeFeedOverrideMode === 'subscriptions_by_date') {
      const filtered = filterVideosBySearchMenu(homeSubsFeedVideos);
      const vtypeParts = [];
      if (searchFilterVideoTypes.video) vtypeParts.push('動画');
      if (searchFilterVideoTypes.short) vtypeParts.push('ショート');
      if (searchFilterVideoTypes.live) vtypeParts.push('Live配信');
      const vtypeSuffix = vtypeParts.length > 0 && vtypeParts.length < 3 ? `（${vtypeParts.join('・')}）` : '';
      if (statusText) statusText.textContent = `登録チャンネルの新着一覧${vtypeSuffix} (${filtered.length} 本)`;
      if (countEl) countEl.textContent = `${filtered.length} 本`;
      streamContainer.innerHTML = '';
      if (filtered.length === 0) {
        if (statusBox) {
          statusBox.classList.remove('hidden');
          statusBox.innerHTML = '<p class="text-sm text-lenval-muted dark:text-stone-400">表示できる登録チャンネルの動画がありません</p>';
        }
        return;
      }
      if (statusBox) statusBox.classList.add('hidden');

      const isUpcomingItem = (v) => !!v.isUpcoming || !!v.upcomingStartTime || /予定|プレミア|Upcoming|Premiere/i.test(`${v.duration || ''} ${v.publishedText || ''} ${v.viewsText || ''}`);
      const isLiveNowItem = (v) => !isUpcomingItem(v) && (!!v.isLiveNow || (/ライブ|LIVE|配信中|視聴中|watching/i.test(`${v.duration || ''} ${v.publishedText || ''} ${v.viewsText || ''}`) && !/配信済み|Streamed/i.test(`${v.duration || ''} ${v.publishedText || ''} ${v.viewsText || ''}`)));

      const liveNowList = [];
      const upcomingList = [];
      const remainingForDates = [];

      filtered.forEach(v => {
        if (searchFilterVideoTypes.live && isLiveNowItem(v)) {
          liveNowList.push(v);
        } else if (searchFilterVideoTypes.live && isUpcomingItem(v)) {
          upcomingList.push(v);
        } else {
          remainingForDates.push(v);
        }
      });

      const recentKeys = [];
      const now = new Date();
      for (let i = 0; i <= 6; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        recentKeys.push(formatLocalDateKey(d.getTime()));
      }
      const recentSet = new Set(recentKeys);
      const groups = new Map();
      recentKeys.forEach(k => groups.set(k, []));
      const olderList = [];

      remainingForDates.forEach(v => {
        const k = formatLocalDateKey(v.publishedTimestamp);
        if (k && recentSet.has(k)) {
          groups.get(k).push(v);
        } else {
          olderList.push(v);
        }
      });

      const expandedDateGroups = new Set();
      const appendGroupSection = (title, items, defaultOpen = false) => {
        if (!items || items.length === 0) return;
        const sec = document.createElement('section');
        sec.className = 'space-y-4 pb-6 border-b border-lenval-border/60 dark:border-stone-800/80';
        let isOpen = defaultOpen || expandedDateGroups.has(title);

        const headerBtn = document.createElement('button');
        headerBtn.type = 'button';
        headerBtn.className = 'flex items-center gap-2.5 w-full text-left cursor-pointer group';
        const renderHeader = () => {
          headerBtn.innerHTML = `<i data-lucide="${isOpen ? 'chevron-down' : 'chevron-right'}" class="w-4 h-4 text-lenval-muted dark:text-stone-400"></i><h2 class="text-base font-bold tracking-tight text-lenval-dark dark:text-stone-100 group-hover:underline">${escapeHtml(title)}</h2><span class="text-xs font-mono px-2 py-0.5 rounded-full bg-lenval-surface dark:bg-stone-800 text-lenval-muted dark:text-stone-300">${items.length}本</span>`;
        };
        renderHeader();

        const bodyWrap = document.createElement('div');
        bodyWrap.className = isOpen ? 'space-y-4' : 'hidden space-y-4';
        let rendered = false;
        if (isOpen) {
          appendMixedVideoGrids(bodyWrap, items);
          rendered = true;
        }

        headerBtn.addEventListener('click', () => {
          isOpen = !isOpen;
          if (isOpen) {
            expandedDateGroups.add(title);
            if (!rendered) {
              appendMixedVideoGrids(bodyWrap, items);
              rendered = true;
              if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
            }
            bodyWrap.classList.remove('hidden');
          } else {
            expandedDateGroups.delete(title);
            bodyWrap.classList.add('hidden');
          }
          renderHeader();
          if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
        });

        sec.appendChild(headerBtn);
        sec.appendChild(bodyWrap);
        streamContainer.appendChild(sec);
      };

      const sortByPublishedDesc = (items) => {
        return items
          .map((v, i) => ({
            v,
            i,
            ts: (typeof v.publishedTimestamp === 'number' && Number.isFinite(v.publishedTimestamp)) ? v.publishedTimestamp : -1
          }))
          .sort((a, b) => {
            if (a.ts !== b.ts) return b.ts - a.ts;
            return a.i - b.i;
          })
          .map(x => x.v);
      };

      const expandAll = filtered.length <= 40;
      if (liveNowList.length > 0) {
        appendGroupSection('配信中', liveNowList, true);
      }
      if (upcomingList.length > 0) {
        appendGroupSection('Live配信予定', upcomingList, true);
      }
      recentKeys.forEach((k, idx) => {
        const label = idx === 0 ? `${k}（今日）` : (idx === 1 ? `${k}（昨日）` : k);
        appendGroupSection(label, sortByPublishedDesc(groups.get(k)), expandAll || idx === 0);
      });
      appendGroupSection('それ以前（残り）', sortByPublishedDesc(olderList), expandAll);

      if (window.__homeSubsNextToken) {
        const moreWrap = document.createElement('div');
        moreWrap.className = 'pt-2 pb-6 flex justify-center';
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'px-5 py-2.5 rounded-full border border-lenval-border dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-lenval-surface dark:hover:bg-stone-800 text-xs font-medium text-lenval-dark dark:text-stone-200 transition-colors cursor-pointer';
        moreBtn.textContent = window.__homeSubsLoadingMore ? '読み込み中...' : 'さらに読み込む（続き・過去の日付）';
        moreBtn.disabled = !!window.__homeSubsLoadingMore;
        moreBtn.addEventListener('click', () => {
          if (window.__homeSubsLoadingMore || !window.__homeSubsNextToken) return;
          window.__homeSubsLoadingMore = true;
          moreBtn.disabled = true;
          moreBtn.textContent = '読み込み中...';
          chrome.runtime.sendMessage({
            action: 'FETCH_SUBSCRIPTIONS_FEED',
            continuation: window.__homeSubsNextToken
          }, (res) => {
            window.__homeSubsLoadingMore = false;
            if (!res || !res.success) {
              showToast((res && res.error) || '続きの読み込みに失敗しました');
              renderHomeOverrideView();
              return;
            }
            const added = Array.isArray(res.videos) ? res.videos : [];
            const existingIds = new Set(homeSubsFeedVideos.map(v => v && v.id).filter(Boolean));
            let addedCount = 0;
            added.forEach(v => {
              if (v && v.id && !existingIds.has(v.id)) {
                existingIds.add(v.id);
                homeSubsFeedVideos.push(v);
                addedCount++;
              }
            });
            const prevTok = window.__homeSubsNextToken;
            window.__homeSubsNextToken = (res.nextToken && res.nextToken !== prevTok) ? res.nextToken : null;
            if (addedCount === 0 && !window.__homeSubsNextToken) {
              showToast('これ以上読み込める動画はありません');
            }
            renderHomeOverrideView();
          });
        });
        moreWrap.appendChild(moreBtn);
        streamContainer.appendChild(moreWrap);
      }
    }

    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  let isSearchOverrideLoadingMore = false;

  function appendUniqueSearchVideos(targetArr, newVideos) {
    const seen = new Set(targetArr.map(v => v && v.id).filter(Boolean));
    const added = [];
    (Array.isArray(newVideos) ? newVideos : []).forEach(v => {
      if (v && v.id && !seen.has(v.id)) {
        seen.add(v.id);
        targetArr.push(v);
        added.push(v);
      }
    });
    return added;
  }

  function loadMoreSearchOverrideFeed(onDone = null) {
    if (isSearchOverrideLoadingMore || homeFeedOverrideMode !== 'search' || currentSearchQuery || !isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
      if (typeof onDone === 'function') onDone(false);
      return;
    }
    if (searchFilterScope === 'subscribed') {
      if (!window.__homeSubsNextToken) {
        if (typeof onDone === 'function') onDone(false);
        return;
      }
      isSearchOverrideLoadingMore = true;
      chrome.runtime.sendMessage({
        action: 'FETCH_SUBSCRIPTIONS_FEED',
        continuation: window.__homeSubsNextToken
      }, (res) => {
        isSearchOverrideLoadingMore = false;
        const added = (res && res.success && Array.isArray(res.videos)) ? res.videos : [];
        appendUniqueSearchVideos(homeSubsFeedVideos, added);
        appendUniqueSearchVideos(homeSearchResults, added);
        const prevTok = window.__homeSubsNextToken;
        window.__homeSubsNextToken = (res && res.nextToken && res.nextToken !== prevTok) ? res.nextToken : null;
        renderHomeOverrideView();
        if (typeof onDone === 'function') onDone(added.length > 0 && !!window.__homeSubsNextToken);
      });
      return;
    }

    const isOnlyLive = !searchFilterVideoTypes.video && !searchFilterVideoTypes.short && searchFilterVideoTypes.live;
    const isOnlyShort = !searchFilterVideoTypes.video && searchFilterVideoTypes.short && !searchFilterVideoTypes.live;
    if ((isOnlyLive || isOnlyShort) && window.__homeSearchFallbackToken) {
      isSearchOverrideLoadingMore = true;
      chrome.runtime.sendMessage({
        action: 'SEARCH_YOUTUBE_VIDEOS',
        continuation: window.__homeSearchFallbackToken
      }, (res) => {
        isSearchOverrideLoadingMore = false;
        const added = (res && res.success && Array.isArray(res.videos)) ? res.videos : [];
        appendUniqueSearchVideos(homeSearchResults, added);
        const prevTok = window.__homeSearchFallbackToken;
        window.__homeSearchFallbackToken = (res && res.nextToken && res.nextToken !== prevTok) ? res.nextToken : null;
        renderHomeOverrideView();
        if (typeof onDone === 'function') onDone(added.length > 0 && !!window.__homeSearchFallbackToken);
      });
      return;
    }

    if (!homeContinuationToken) {
      if (typeof onDone === 'function') onDone(false);
      return;
    }
    isSearchOverrideLoadingMore = true;
    chrome.runtime.sendMessage({
      action: 'FETCH_MORE_YOUTUBE_FEED',
      token: homeContinuationToken,
      label: 'すべて'
    }, (res) => {
      isSearchOverrideLoadingMore = false;
      if (res && res.success && Array.isArray(res.videos) && res.videos.length > 0) {
        appendUniqueSearchVideos(currentRealVideos, res.videos);
        appendUniqueSearchVideos(homeSearchResults, res.videos);
        homeContinuationToken = res.continuation || null;
        renderHomeOverrideView();
        if (typeof onDone === 'function') onDone(!!homeContinuationToken);
      } else {
        homeContinuationToken = null;
        renderHomeOverrideView();
        if (typeof onDone === 'function') onDone(false);
      }
    });
  }

  function ensureMinSearchResults(minCount = 30, maxPages = 6) {
    if (homeFeedOverrideMode !== 'search' || currentSearchQuery || maxPages <= 0) return;
    const currentFilteredCount = filterVideosBySearchMenu(homeSearchResults).length;
    if (currentFilteredCount >= minCount) return;
    loadMoreSearchOverrideFeed((hasMore) => {
      if (hasMore && homeFeedOverrideMode === 'search' && !currentSearchQuery) {
        ensureMinSearchResults(minCount, maxPages - 1);
      }
    });
  }

  function executeToolbarSearch(options = {}) {
    const trigger = (options && options.trigger) || 'button';
    const q = toolbarSearchInput ? toolbarSearchInput.value.trim() : '';
    currentSearchQuery = q;

    if (isFolderPageActive && typeof showFolderPage === 'function') showFolderPage(false);
    if (typeof isPlaylistPageActive !== 'undefined' && isPlaylistPageActive && typeof showPlaylistPage === 'function') showPlaylistPage(false);

    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
      homeFeedOverrideMode = null;
      resetFeedPagination();
      renderAllViews();
      return;
    }

    const statusBar = document.getElementById('homeSearchStatusBar');
    const statusText = document.getElementById('homeSearchStatusText');
    const streamContainer = document.getElementById('gridFeedStream');
    if (statusBar) statusBar.classList.remove('hidden');

    // 検索ボタン（またはEnter）かつキーワード無し、またはキーワード無しで「登録チャンネル」を選択中の場合は日付別一覧
    if (!q && (trigger === 'button' || searchFilterScope === 'subscribed')) {
      if (trigger === 'button') {
        searchFilterScope = 'subscribed';
        searchFilterVideoTypes.video = true;
        searchFilterVideoTypes.short = false;
        searchFilterVideoTypes.live = false;
          updateSearchMenuUI();
      }

      homeFeedOverrideMode = 'subscriptions_by_date';
      const triggerSubscribedShortsFetch = () => {
        if (searchFilterVideoTypes.short && !window.__homeSubsShortsFetched && isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage && Array.isArray(subscribedChannels) && subscribedChannels.length > 0) {
          window.__homeSubsShortsFetched = true;
          chrome.runtime.sendMessage({
            action: 'FETCH_SUBSCRIBED_SHORTS',
            channels: subscribedChannels.map(c => ({ id: c.id, title: c.title || '' })),
            maxChannels: Math.min(Math.max(subscribedChannels.length, 40), 200)
          }, (sRes) => {
            if (sRes && sRes.success) {
              const tsMap = (sRes.publishedTimestampMap && typeof sRes.publishedTimestampMap === 'object') ? sRes.publishedTimestampMap : {};
              const byId = new Map();
              homeSubsFeedVideos.forEach(item => {
                if (!item || !item.id) return;
                byId.set(item.id, item);
                if (!item.publishedTimestamp && typeof tsMap[item.id] === 'number') {
                  item.publishedTimestamp = tsMap[item.id];
                }
              });
              if (Array.isArray(sRes.videos)) {
                sRes.videos.forEach(v => {
                  if (!v || !v.id) return;
                  const existing = byId.get(v.id);
                  if (existing) {
                    if (typeof v.publishedTimestamp === 'number' && Number.isFinite(v.publishedTimestamp)) {
                      existing.publishedTimestamp = v.publishedTimestamp;
                    }
                    if (!existing.channel && v.channel) existing.channel = v.channel;
                    if (!existing.channelId && v.channelId) existing.channelId = v.channelId;
                  } else {
                    homeSubsFeedVideos.push(v);
                    byId.set(v.id, v);
                  }
                });
              }
              if (homeFeedOverrideMode === 'subscriptions_by_date') renderHomeOverrideView();
            }
          });
        }
      };

      if (Array.isArray(homeSubsFeedVideos) && homeSubsFeedVideos.length > 0 && trigger !== 'button') {
        renderHomeOverrideView();
        triggerSubscribedShortsFetch();
        return;
      }
      if (statusText) statusText.textContent = '登録チャンネルの新着一覧を取得中...';
      if (streamContainer) streamContainer.innerHTML = '<div class="py-16 text-center text-xs text-lenval-muted">読み込み中...</div>';
      addAppLog('user', '登録チャンネル日付別一覧を表示');
      window.__homeSubsNextToken = null;
      window.__homeSubsShortsFetched = false;
      window.__homeSubsLoadingMore = false;
      const autoLoadMoreSubs = (remainingPages) => {
        if (remainingPages <= 0 || homeFeedOverrideMode !== 'subscriptions_by_date' || !window.__homeSubsNextToken || window.__homeSubsLoadingMore) return;
        chrome.runtime.sendMessage({
          action: 'FETCH_SUBSCRIPTIONS_FEED',
          continuation: window.__homeSubsNextToken
        }, (moreRes) => {
          if (homeFeedOverrideMode !== 'subscriptions_by_date') return;
          const added = (moreRes && moreRes.success && Array.isArray(moreRes.videos)) ? moreRes.videos : [];
          const existingIds = new Set(homeSubsFeedVideos.map(v => v && v.id).filter(Boolean));
          added.forEach(v => {
            if (v && v.id && !existingIds.has(v.id)) {
              existingIds.add(v.id);
              homeSubsFeedVideos.push(v);
            }
          });
          const prevTok = window.__homeSubsNextToken;
          window.__homeSubsNextToken = (moreRes && moreRes.nextToken && moreRes.nextToken !== prevTok) ? moreRes.nextToken : null;
          renderHomeOverrideView();
          if (window.__homeSubsNextToken && remainingPages > 1) {
            autoLoadMoreSubs(remainingPages - 1);
          }
        });
      };

      chrome.runtime.sendMessage({ action: 'FETCH_SUBSCRIPTIONS_FEED' }, (res) => {
        homeSubsFeedVideos = (res && res.success && Array.isArray(res.videos)) ? res.videos : [];
        window.__homeSubsNextToken = (res && res.nextToken) || null;
        renderHomeOverrideView();
        autoLoadMoreSubs(15);
        triggerSubscribedShortsFetch();
      });
      return;
    }

    // 検索ボタン + キーワード有りの場合は、検索対象:すべて / 動画対象:すべて に設定
    if (trigger === 'button' && q) {
      searchFilterScope = 'all';
      searchFilterVideoTypes.video = true;
      searchFilterVideoTypes.short = true;
      searchFilterVideoTypes.live = true;
        updateSearchMenuUI();
    }

    // 日付別検索表示中に「動画の対象」だけ切り替えた場合は、日付別表示のままフィルタを反映
    if (trigger === 'vtype' && homeFeedOverrideMode === 'subscriptions_by_date' && !q) {
      renderHomeOverrideView();
      return;
    }

    // 上記以外はすべて普通の検索
    homeFeedOverrideMode = 'search';
    if (q) {
      if (trigger !== 'tag' && lastFetchedSearchQuery === q && Array.isArray(homeSearchResults) && homeSearchResults.length > 0) {
        renderHomeOverrideView();
        return;
      }
      if (statusText) statusText.textContent = `「${q}」をYouTube全体から検索中...`;
      if (streamContainer) streamContainer.innerHTML = '<div class="py-16 text-center text-xs text-lenval-muted">検索中...</div>';
      addAppLog('user', 'YouTube全体検索', q);
      chrome.runtime.sendMessage({ action: 'SEARCH_YOUTUBE_VIDEOS', query: q }, (res) => {
        lastFetchedSearchQuery = q;
        homeSearchResults = (res && res.success && Array.isArray(res.videos)) ? res.videos : [];
        renderHomeOverrideView();
      });
    } else {
      // キーワード無しで検索対象・動画対象を切り替えた場合（普通の検索）
      if (searchFilterScope === 'subscribed' && (!Array.isArray(homeSubsFeedVideos) || homeSubsFeedVideos.length === 0)) {
        if (statusText) statusText.textContent = '登録チャンネルの動画を取得中...';
        if (streamContainer) streamContainer.innerHTML = '<div class="py-16 text-center text-xs text-lenval-muted">読み込み中...</div>';
        chrome.runtime.sendMessage({ action: 'FETCH_SUBSCRIPTIONS_FEED' }, (res) => {
          homeSubsFeedVideos = (res && res.success && Array.isArray(res.videos)) ? res.videos : [];
          window.__homeSubsNextToken = (res && res.nextToken) || null;
          homeSearchResults = collectLocalFeedVideosForSearch(true);
          renderHomeOverrideView();
          ensureMinSearchResults(30, 15);
        });
      } else {
        homeSearchResults = collectLocalFeedVideosForSearch(searchFilterScope !== 'unsubscribed');
        const isOnlyLive = !searchFilterVideoTypes.video && !searchFilterVideoTypes.short && searchFilterVideoTypes.live;
        const isOnlyShort = !searchFilterVideoTypes.video && searchFilterVideoTypes.short && !searchFilterVideoTypes.live;
        if (isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage && (isOnlyLive || isOnlyShort)) {
          const fallbackQuery = isOnlyLive ? 'ライブ' : '#shorts';
          const fallbackSp = isOnlyLive ? 'EgJAAQ%3D%3D' : '';
          chrome.runtime.sendMessage({ action: 'SEARCH_YOUTUBE_VIDEOS', query: fallbackQuery, sp: fallbackSp }, (res) => {
            if (res && res.success && Array.isArray(res.videos)) {
              appendUniqueSearchVideos(homeSearchResults, res.videos);
              window.__homeSearchFallbackToken = res.nextToken || null;
            }
            renderHomeOverrideView();
            ensureMinSearchResults(30, 15);
          });
        } else {
          renderHomeOverrideView();
          ensureMinSearchResults(30, 15);
        }
      }
    }
  }

  // ---- タグ検索タブ ----
  let cachedTagStore = { maxTags: 200, blockedTags: [], tags: {} };
  let selectedTagName = null;

  function renderTagSearchTab() {
    const listEl = document.getElementById('tagListContainer');
    const statsEl = document.getElementById('tagStatsLabel');
    const maxSel = document.getElementById('tagMaxCountSelect');
    const blockedEl = document.getElementById('tagBlockedList');
    const searchEl = document.getElementById('tagSearchInput');
    if (!listEl) return;

    if (maxSel) maxSel.value = String(cachedTagStore.maxTags || 200);
    const allTags = Object.values(cachedTagStore.tags || {});
    const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
    const filtered = allTags
      .filter(t => !q || t.tag.toLowerCase().includes(q))
      .sort((a, b) => {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        return (b.count || 0) - (a.count || 0);
      });

    if (statsEl) {
      statsEl.textContent = `${filtered.length} / 全 ${allTags.length} タグ (除外: ${(cachedTagStore.blockedTags || []).length})`;
    }

    if (blockedEl) {
      const blocked = cachedTagStore.blockedTags || [];
      blockedEl.innerHTML = blocked.length === 0
        ? '<span class="text-[11px] text-lenval-muted">手動削除（除外）されたタグはありません</span>'
        : blocked.map(bt => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-200 dark:bg-stone-800 text-[11px]"><span>${escapeHtml(bt)}</span><button type="button" data-unblock-tag="${escapeHtml(bt)}" class="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer ml-1">復元</button></span>`).join('');
    }

    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="py-10 text-center text-xs text-lenval-muted">収集されたタグがありません</div>';
    } else {
      listEl.innerHTML = filtered.map(t => {
        const isSel = selectedTagName === t.tag;
        return `<div data-tag-row="${escapeHtml(t.tag)}" class="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer transition-colors ${isSel ? 'bg-emerald-500/10 dark:bg-emerald-950/30' : 'hover:bg-white/60 dark:hover:bg-stone-900/60'}">
          <div class="min-w-0 flex-1 flex items-center gap-2">
            <span class="font-medium truncate text-xs">${escapeHtml(t.tag)}</span>
            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-stone-800 text-stone-600 dark:text-stone-300">${t.count || 0}本</span>
          </div>
          <div class="flex items-center gap-1 flex-shrink-0">
            <button type="button" data-tag-pin="${escapeHtml(t.tag)}" class="p-1 rounded hover:bg-amber-500/15 ${t.pinned ? 'text-amber-500' : 'text-stone-400'} cursor-pointer" title="${t.pinned ? '取り置き解除' : '取り置き（自動削除しない）'}"><i data-lucide="pin" class="w-3.5 h-3.5"></i></button>
            <button type="button" data-tag-del="${escapeHtml(t.tag)}" class="p-1 rounded hover:bg-red-500/15 text-stone-400 hover:text-red-500 cursor-pointer" title="削除（以後追加しない）"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </div>
        </div>`;
      }).join('');
    }

    const headerEl = document.getElementById('tagSelectedHeader');
    const videoListEl = document.getElementById('tagVideoListContainer');
    if (videoListEl && headerEl) {
      const rec = selectedTagName ? cachedTagStore.tags[selectedTagName] : null;
      if (!rec) {
        headerEl.textContent = 'タグをクリックすると使用動画を表示します';
        videoListEl.innerHTML = '';
      } else {
        const vids = Array.isArray(rec.videos) ? rec.videos : [];
        headerEl.textContent = `「${rec.tag}」の使用動画 (${vids.length} 本)`;
        videoListEl.innerHTML = vids.map(v => `
          <div data-tag-play-vid="${escapeHtml(v.id)}" class="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/70 dark:hover:bg-stone-900/70 cursor-pointer transition-colors">
            <img src="${escapeHtml(v.thumbnail || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}" alt="" class="w-20 h-11 rounded object-cover flex-shrink-0 bg-stone-800">
            <div class="min-w-0 flex-1">
              <p class="text-[11px] font-medium line-clamp-2 leading-snug">${escapeHtml(v.title || v.id)}</p>
              <p class="text-[10px] text-lenval-muted truncate">${escapeHtml(v.channel || '')}</p>
            </div>
          </div>
        `).join('');
      }
    }
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  function loadAndRenderTagSearchTab() {
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
    chrome.runtime.sendMessage({ action: 'GET_TAG_STORE' }, (res) => {
      if (res && res.success && res.store) {
        cachedTagStore = res.store;
        renderTagSearchTab();
      }
    });
  }

  const tagSearchInputEl = document.getElementById('tagSearchInput');
  if (tagSearchInputEl) tagSearchInputEl.addEventListener('input', renderTagSearchTab);
  const tagRefreshBtn = document.getElementById('tagRefreshBtn');
  if (tagRefreshBtn) tagRefreshBtn.addEventListener('click', loadAndRenderTagSearchTab);
  const tagBlockedToggleBtn = document.getElementById('tagBlockedToggleBtn');
  if (tagBlockedToggleBtn) {
    tagBlockedToggleBtn.addEventListener('click', () => {
      const el = document.getElementById('tagBlockedList');
      if (el) el.classList.toggle('hidden');
    });
  }
  const tagMaxCountSelect = document.getElementById('tagMaxCountSelect');
  if (tagMaxCountSelect) {
    tagMaxCountSelect.addEventListener('change', (e) => {
      chrome.runtime.sendMessage({ action: 'UPDATE_TAG_STORE', op: 'set_max', maxTags: Number(e.target.value) }, (res) => {
        if (res && res.success && res.store) {
          cachedTagStore = res.store;
          renderTagSearchTab();
          if (typeof scheduleDriveSync === 'function') scheduleDriveSync('tagStore');
        }
      });
    });
  }
  const tagClearUnpinnedBtn = document.getElementById('tagClearUnpinnedBtn');
  if (tagClearUnpinnedBtn) {
    tagClearUnpinnedBtn.addEventListener('click', () => {
      if (!window.confirm('取り置き以外のタグをすべて削除しますか？')) return;
      chrome.runtime.sendMessage({ action: 'UPDATE_TAG_STORE', op: 'clear_unpinned' }, (res) => {
        if (res && res.success && res.store) {
          cachedTagStore = res.store;
          selectedTagName = null;
          renderTagSearchTab();
          showToast('未取り置きのタグを削除しました');
          if (typeof scheduleDriveSync === 'function') scheduleDriveSync('tagStore');
        }
      });
    });
  }
  const tagListContainer = document.getElementById('tagListContainer');
  if (tagListContainer) {
    tagListContainer.addEventListener('click', (e) => {
      const pinBtn = e.target.closest('[data-tag-pin]');
      if (pinBtn) {
        e.stopPropagation();
        const t = pinBtn.getAttribute('data-tag-pin');
        chrome.runtime.sendMessage({ action: 'UPDATE_TAG_STORE', op: 'toggle_pin', tag: t }, (res) => {
          if (res && res.success && res.store) {
            cachedTagStore = res.store;
            renderTagSearchTab();
            if (typeof scheduleDriveSync === 'function') scheduleDriveSync('tagStore');
          }
        });
        return;
      }
      const delBtn = e.target.closest('[data-tag-del]');
      if (delBtn) {
        e.stopPropagation();
        const t = delBtn.getAttribute('data-tag-del');
        chrome.runtime.sendMessage({ action: 'UPDATE_TAG_STORE', op: 'delete', tag: t }, (res) => {
          if (res && res.success && res.store) {
            cachedTagStore = res.store;
            if (selectedTagName === t) selectedTagName = null;
            renderTagSearchTab();
            showToast(`タグ「${t}」を削除しました（以後追加されません）`);
          }
        });
        return;
      }
      const row = e.target.closest('[data-tag-row]');
      if (row) {
        selectedTagName = row.getAttribute('data-tag-row');
        renderTagSearchTab();
      }
    });
  }
  const tagBlockedList = document.getElementById('tagBlockedList');
  if (tagBlockedList) {
    tagBlockedList.addEventListener('click', (e) => {
      const ub = e.target.closest('[data-unblock-tag]');
      if (!ub) return;
      const t = ub.getAttribute('data-unblock-tag');
      chrome.runtime.sendMessage({ action: 'UPDATE_TAG_STORE', op: 'unblock', tag: t }, (res) => {
        if (res && res.success && res.store) { cachedTagStore = res.store; renderTagSearchTab(); }
      });
    });
  }
  const tagVideoListContainer = document.getElementById('tagVideoListContainer');
  if (tagVideoListContainer) {
    tagVideoListContainer.addEventListener('click', (e) => {
      const row = e.target.closest('[data-tag-play-vid]');
      if (!row) return;
      const vid = row.getAttribute('data-tag-play-vid');
      const rec = selectedTagName ? cachedTagStore.tags[selectedTagName] : null;
      const v = rec && Array.isArray(rec.videos) ? rec.videos.find(x => x.id === vid) : null;
      if (v) {
        closeSettingsModal();
        playVideo(v);
      }
    });
  }

  // ---- 登録補助機能（設定タブ + フォルダ管理スキャン） ----
  const ASSIST_SETTINGS_KEY = 'tubeFolio_assist_settings';
  const ASSIST_CHANNEL_FEATURES_KEY = 'tubeFolio_assist_channel_features';
  const ASSIST_SCAN_RESULTS_KEY = 'tubeFolio_assist_scan_results';
  const ASSIST_AI_RESULTS_KEY = 'tubeFolio_assist_ai_results';
  var assistSettings = {
    enabled: false,
    folderKeywords: {},
    lockedChannelIds: [],
    autoLockOnManualMove: true,
    defaultMode: 'move'
  };
  var assistChannelFeatures = {};
  var assistAiResults = {};
  const ASSIST_CLEARED_MAP_KEY = 'tubeFolio_assist_cleared_map';
  var assistAppliedScanMap = {};
  var assistClearedMap = {};
  try {
    const rawAssist = localStorage.getItem(ASSIST_SETTINGS_KEY);
    if (rawAssist) {
      const parsed = JSON.parse(rawAssist);
      assistSettings = {
        enabled: !!parsed.enabled,
        folderKeywords: parsed.folderKeywords && typeof parsed.folderKeywords === 'object' ? parsed.folderKeywords : {},
        lockedChannelIds: Array.isArray(parsed.lockedChannelIds) ? parsed.lockedChannelIds.filter(Boolean) : [],
        autoLockOnManualMove: parsed.autoLockOnManualMove !== false,
        defaultMode: parsed.defaultMode === 'add' ? 'add' : 'move'
      };
    }
    const rawFeat = localStorage.getItem(ASSIST_CHANNEL_FEATURES_KEY);
    if (rawFeat) {
      const pf = JSON.parse(rawFeat);
      if (pf && typeof pf === 'object') assistChannelFeatures = pf;
    }
    const rawCleared = localStorage.getItem(ASSIST_CLEARED_MAP_KEY);
    if (rawCleared) {
      const pc = JSON.parse(rawCleared);
      if (pc && typeof pc === 'object' && !Array.isArray(pc)) assistClearedMap = pc;
    }
    const rawAi = localStorage.getItem(ASSIST_AI_RESULTS_KEY);
    if (rawAi) {
      const pai = JSON.parse(rawAi);
      if (pai && typeof pai === 'object' && !Array.isArray(pai)) assistAiResults = pai;
    }
  } catch (_) {}

  function hydrateAssistScanByChannelFromObject(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    const folderMap = new Map((Array.isArray(folders) ? folders : []).map(f => [f.id, f]));
    assistScanByChannel.clear();
    const pendingEntries = [];
    Object.entries(obj).forEach(([chId, item]) => {
      if (!chId || !item || typeof item !== 'object') return;
      const itemTime = Number(item.updatedAt) || 0;
      if (item.applied === true) {
        const curApplied = assistAppliedScanMap[chId];
        if (!curApplied || itemTime >= (Number(curApplied.updatedAt) || 0)) {
          assistAppliedScanMap[chId] = {
            channelId: chId,
            folderId: item.folderId || '',
            applied: true,
            updatedAt: itemTime
          };
        }
        return;
      }
      pendingEntries.push([chId, item, itemTime]);
    });
    pendingEntries.forEach(([chId, item, itemTime]) => {
      const curApplied = assistAppliedScanMap[chId];
      if (curApplied && (Number(curApplied.updatedAt) || 0) >= itemTime) return;
      const targetFolder = item.folderId ? folderMap.get(item.folderId) : null;
      if (!targetFolder) return;
      if (Array.isArray(targetFolder.channelIds) && targetFolder.channelIds.includes(chId)) return;
      assistScanByChannel.set(chId, {
        ...item,
        channelId: chId,
        folderId: targetFolder.id,
        folderPath: getFolderFullPath(targetFolder.id),
        folderColor: targetFolder.color,
        updatedAt: itemTime
      });
    });
    if (typeof assistScanMatches !== 'undefined') {
      assistScanMatches = Array.from(assistScanByChannel.values()).filter(m => !m.skipped);
    }
  }

  try {
    const rawScan = localStorage.getItem(ASSIST_SCAN_RESULTS_KEY);
    if (rawScan) {
      const ps = JSON.parse(rawScan);
      hydrateAssistScanByChannelFromObject(ps);
    }
  } catch (_) {}

  if (isExtensionEnv && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get([
      'tubeFolio_assist_channel_features',
      'tubeFolio_assist_scan_results',
      'tubeFolio_assist_ai_results'
    ], (res) => {
      if (chrome.runtime.lastError || !res) return;
      if (res.tubeFolio_assist_channel_features && typeof res.tubeFolio_assist_channel_features === 'object') {
        Object.entries(res.tubeFolio_assist_channel_features).forEach(([cid, val]) => {
          if (!cid || !val || typeof val !== 'object') return;
          const cur = assistChannelFeatures[cid];
          const valTime = Number(val.updatedAt) || 0;
          const curTime = Number(cur && cur.updatedAt) || 0;
          if (!cur || valTime >= curTime) assistChannelFeatures[cid] = val;
        });
        try { localStorage.setItem(ASSIST_CHANNEL_FEATURES_KEY, JSON.stringify(assistChannelFeatures)); } catch (_) {}
      }
      if (res.tubeFolio_assist_ai_results && typeof res.tubeFolio_assist_ai_results === 'object') {
        Object.entries(res.tubeFolio_assist_ai_results).forEach(([cid, val]) => {
          if (!cid || !val || typeof val !== 'object') return;
          const cur = assistAiResults[cid];
          if (!cur || (Number(val.evaluatedAt) || 0) >= (Number(cur.evaluatedAt) || 0)) {
            assistAiResults[cid] = val;
          }
        });
        try { localStorage.setItem(ASSIST_AI_RESULTS_KEY, JSON.stringify(assistAiResults)); } catch (_) {}
      }
      if (res.tubeFolio_assist_scan_results && typeof res.tubeFolio_assist_scan_results === 'object') {
        const merged = serializeAssistScanResults();
        Object.entries(res.tubeFolio_assist_scan_results).forEach(([cid, val]) => {
          if (!cid || !val || typeof val !== 'object') return;
          const cur = merged[cid];
          if (!cur || (Number(val.updatedAt) || 0) >= (Number(cur.updatedAt) || 0)) {
            merged[cid] = val;
          }
        });
        hydrateAssistScanByChannelFromObject(merged);
        try { localStorage.setItem(ASSIST_SCAN_RESULTS_KEY, JSON.stringify(serializeAssistScanResults())); } catch (_) {}
      }
    });
  }

  function serializeAssistScanResults() {
    const out = {};
    if (assistAppliedScanMap && typeof assistAppliedScanMap === 'object') {
      Object.entries(assistAppliedScanMap).forEach(([chId, val]) => {
        if (!chId || !val || typeof val !== 'object') return;
        out[chId] = {
          channelId: chId,
          folderId: val.folderId || '',
          applied: true,
          updatedAt: Number(val.updatedAt) || Date.now()
        };
      });
    }
    assistScanByChannel.forEach((val, chId) => {
      if (!chId || !val || typeof val !== 'object') return;
      out[chId] = {
        ...val,
        updatedAt: Number(val.updatedAt) || Date.now()
      };
    });
    return out;
  }

  function markAssistScanApplied(chId, folderId) {
    if (!chId) return;
    assistAppliedScanMap[chId] = {
      channelId: chId,
      folderId: folderId || '',
      applied: true,
      updatedAt: Date.now()
    };
    assistScanByChannel.delete(chId);
  }

  function saveAssistSettings() {
    try { localStorage.setItem(ASSIST_SETTINGS_KEY, JSON.stringify(assistSettings)); } catch (_) {}
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('assistSettings');
  }

  function saveAssistChannelFeatures() {
    try { localStorage.setItem(ASSIST_CHANNEL_FEATURES_KEY, JSON.stringify(assistChannelFeatures)); } catch (_) {}
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ tubeFolio_assist_channel_features: assistChannelFeatures }).catch(() => {});
    }
    if (typeof scheduleDriveSync === 'function') scheduleDriveSync('assistChannelFeatures');
  }

  function saveAssistScanResults(skipDriveSync = false) {
    const serialized = serializeAssistScanResults();
    try { localStorage.setItem(ASSIST_SCAN_RESULTS_KEY, JSON.stringify(serialized)); } catch (_) {}
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ tubeFolio_assist_scan_results: serialized }).catch(() => {});
    }
    if (!skipDriveSync && typeof scheduleDriveSync === 'function') scheduleDriveSync('assistScanResults');
  }

  function saveAssistClearedMap(skipDriveSync = false) {
    try { localStorage.setItem(ASSIST_CLEARED_MAP_KEY, JSON.stringify(assistClearedMap)); } catch (_) {}
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ tubeFolio_assist_cleared_map: assistClearedMap }).catch(() => {});
    }
    if (!skipDriveSync && typeof scheduleDriveSync === 'function') scheduleDriveSync('assistClearedMap');
  }
  function saveAssistAiResults(skipDriveSync = false) {
    try { localStorage.setItem(ASSIST_AI_RESULTS_KEY, JSON.stringify(assistAiResults)); } catch (_) {}
    if (isExtensionEnv && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ tubeFolio_assist_ai_results: assistAiResults }).catch(() => {});
    }
    if (!skipDriveSync && typeof scheduleDriveSync === 'function') scheduleDriveSync('assistAiResults');
  }

  function isChannelFolderLocked(chId) {
    return Array.isArray(assistSettings.lockedChannelIds) && assistSettings.lockedChannelIds.includes(chId);
  }

  function setChannelFolderLocked(chId, locked, silentSave = false) {
    if (!chId) return;
    if (!Array.isArray(assistSettings.lockedChannelIds)) assistSettings.lockedChannelIds = [];
    const idx = assistSettings.lockedChannelIds.indexOf(chId);
    if (locked && idx === -1) {
      assistSettings.lockedChannelIds.push(chId);
    } else if (!locked && idx !== -1) {
      assistSettings.lockedChannelIds.splice(idx, 1);
    }
    if (!silentSave) saveAssistSettings();
  }

  function toggleChannelFolderLocked(chId) {
    const next = !isChannelFolderLocked(chId);
    setChannelFolderLocked(chId, next, false);
    if (typeof renderManageChannelTable === 'function') renderManageChannelTable();
    if (typeof renderAssistImportStatus === 'function') renderAssistImportStatus();
    showToast(next ? 'フォルダを固定しました（🔒）' : 'フォルダ固定を解除しました（🔓）');
  }

  function updateManageAssistVisibility() {
    const btn = document.getElementById('manageAssistScanBtn');
    const hasRules = Object.keys(assistSettings.folderKeywords || {}).length > 0 || Object.keys(assistChannelFeatures || {}).length > 0;
    if (btn) btn.classList.toggle('hidden', !assistSettings.enabled && !hasRules);
  }

  function renderAssistImportStatus() {
    const featCount = Object.keys(assistChannelFeatures || {}).length;
    const lockedCount = Array.isArray(assistSettings.lockedChannelIds) ? assistSettings.lockedChannelIds.length : 0;
    const kwFolderCount = Object.values(assistSettings.folderKeywords || {}).filter(a => Array.isArray(a) && a.length > 0).length;
    const statusText = `登録補助フォルダ: ${kwFolderCount}件 / 特徴語キャッシュ: ${featCount}ch / 固定中: ${lockedCount}ch`;
    ['settingsAssistImportStatus', 'manageAssistImportStatus'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = statusText;
    });
    ['settingsAssistAutoLockToggle', 'manageAssistAutoLockToggle'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.checked = assistSettings.autoLockOnManualMove !== false;
    });
  }

  function parseCsvRows(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') { cell += '"'; i++; }
          else { inQuotes = false; }
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(cell);
          cell = '';
        } else if (ch === '\r') {
          if (clean[i + 1] === '\n') i++;
          row.push(cell);
          rows.push(row);
          row = [];
          cell = '';
        } else if (ch === '\n') {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }

  function getFolderFullPath(folderId) {
    const parts = [];
    let cur = getFolder(folderId);
    const guard = new Set();
    while (cur && !guard.has(cur.id)) {
      guard.add(cur.id);
      parts.unshift(cur.name);
      cur = cur.parentId ? getFolder(cur.parentId) : null;
    }
    return parts.join('/');
  }

  function ensureFolderByPath(pathStr) {
    const parts = String(pathStr || '').split('/').map(s => s.trim()).filter(Boolean);
    if (parts.length === 0) return null;
    let parentId = null;
    let current = null;
    const palette = ['#059669', '#0d9488', '#0284c7', '#d97706', '#e11d48', '#7c3aed', '#4f46e5'];
    for (const seg of parts) {
      let found = folders.find(f => f.name === seg && (f.parentId || null) === parentId);
      if (!found) {
        found = {
          id: 'fld_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          name: seg,
          color: palette[folders.length % palette.length],
          parentId,
          channelIds: []
        };
        folders.push(found);
      }
      parentId = found.id;
      current = found;
    }
    return current;
  }

  function importClassifierData({ foldersJsonText = '', resultCsvText = '' } = {}) {
    let importedFolders = 0;
    let importedKeywords = 0;
    let importedFeatures = 0;

    if (foldersJsonText) {
      try {
        const parsed = JSON.parse(foldersJsonText);
        const list = Array.isArray(parsed && parsed.folders) ? parsed.folders : [];
        list.forEach((item) => {
          if (!item || !item.name) return;
          const f = ensureFolderByPath(item.name);
          if (!f) return;
          importedFolders++;
          if (!Array.isArray(assistSettings.folderKeywords[f.id])) assistSettings.folderKeywords[f.id] = [];
          const kws = Array.isArray(item.keywords) ? item.keywords : [];
          kws.forEach((kw) => {
            const k = String(kw || '').trim();
            if (k && !assistSettings.folderKeywords[f.id].includes(k)) {
              assistSettings.folderKeywords[f.id].push(k);
              importedKeywords++;
            }
          });
        });
      } catch (e) {
        showToast('folders.json の解析に失敗しました');
      }
    }

    if (resultCsvText) {
      const rows = parseCsvRows(resultCsvText);
      if (rows.length > 1) {
        const header = rows[0].map(h => String(h || '').trim());
        const idxId = header.indexOf('チャンネルID');
        const idxFolder = header.indexOf('判定フォルダ');
        const idxScore = header.indexOf('スコア');
        const idxMatched = header.indexOf('一致キーワード');
        const idxTop = header.indexOf('上位単語TOP15');
        for (let r = 1; r < rows.length; r++) {
          const cols = rows[r];
          const chId = idxId >= 0 ? String(cols[idxId] || '').trim() : '';
          if (!chId) continue;
          const csvFolder = idxFolder >= 0 ? String(cols[idxFolder] || '').trim() : '';
          const csvScore = idxScore >= 0 ? (Number(cols[idxScore]) || 0) : 0;
          const matchedRaw = idxMatched >= 0 ? String(cols[idxMatched] || '').trim() : '';
          const topRaw = idxTop >= 0 ? String(cols[idxTop] || '').trim() : '';

          const matchedKeywords = matchedRaw
            ? matchedRaw.split('/').map(s => s.trim()).filter(Boolean).map((tok) => {
                const m = tok.match(/^(.+?)\((\d+)\)$/);
                return m ? { kw: m[1].trim(), count: Number(m[2]) || 1 } : { kw: tok, count: 1 };
              })
            : [];
          const topWords = topRaw
            ? topRaw.split(',').map(s => s.trim()).filter(Boolean).slice(0, 15)
            : [];

          assistChannelFeatures[chId] = { topWords, matchedKeywords, csvFolder, csvScore };
          importedFeatures++;
        }
      }
    }

    if (importedFolders > 0) saveFolders();
    if (importedFolders > 0 || importedKeywords > 0) {
      assistSettings.enabled = true;
      saveAssistSettings();
    }
    if (importedFeatures > 0) saveAssistChannelFeatures();

    renderAssistSettingsUI();
    renderAssistImportStatus();
    updateManageAssistVisibility();
    if (typeof renderFolderSidebar === 'function') renderFolderSidebar();
    addAppLog('folder', 'classifier読込完了', `フォルダ:${importedFolders} / キーワード:+${importedKeywords} / 特徴語:${importedFeatures}ch`);
    showToast(`読込完了: フォルダ${importedFolders}件 / 特徴語${importedFeatures}ch`);
  }

  let assistCollapsedFolderIds = new Set();
  let assistBulkEditFolderId = null;

  function renderAssistSettingsUI() {
    const toggle = document.getElementById('settingsAssistEnabledToggle');
    const settingsListEl = document.getElementById('settingsAssistFolderList');
    const manageListEl = document.getElementById('manageAssistFolderList');
    const searchEl = document.getElementById('settingsAssistSearchInput');
    const manageSearchEl = document.getElementById('manageAssistKwSearchInput');
    if (toggle) toggle.checked = !!assistSettings.enabled;
    renderAssistImportStatus();
    const targets = [
      { el: settingsListEl, q: (searchEl ? searchEl.value : '').trim().toLowerCase() },
      { el: manageListEl, q: (manageSearchEl ? manageSearchEl.value : '').trim().toLowerCase() }
    ].filter(t => !!t.el);
    if (targets.length === 0) return;

    if (!Array.isArray(folders) || folders.length === 0) {
      targets.forEach(t => { t.el.innerHTML = '<div class="py-8 text-center text-xs text-lenval-muted">フォルダがまだ作成されていません</div>'; });
      return;
    }

    // フォルダ設定と同じ親子ツリー順（parentId に基づく深さ優先順）で並べる
    const folderIdSet = new Set(folders.map(f => f.id));
    const orderedFolders = [];
    const visitedIds = new Set();
    const walkFolderTree = (parentId, depth) => {
      folders
        .filter(f => (f.parentId && folderIdSet.has(f.parentId) ? f.parentId : null) === parentId)
        .forEach(f => {
          if (visitedIds.has(f.id)) return;
          visitedIds.add(f.id);
          orderedFolders.push({ folder: f, depth });
          walkFolderTree(f.id, depth + 1);
        });
    };
    walkFolderTree(null, 0);
    folders.forEach(f => {
      if (!visitedIds.has(f.id)) orderedFolders.push({ folder: f, depth: 0 });
    });

    targets.forEach(({ el, q: query }) => {
      const visibleFolders = query
        ? orderedFolders.filter(({ folder: f }) => {
            const kws = Array.isArray(assistSettings.folderKeywords[f.id]) ? assistSettings.folderKeywords[f.id] : [];
            return f.name.toLowerCase().includes(query) || kws.some(kw => kw.toLowerCase().includes(query));
          })
        : orderedFolders;

      if (visibleFolders.length === 0) {
        el.innerHTML = '<div class="py-8 text-center text-xs text-lenval-muted">一致するフォルダまたはキーワードがありません</div>';
        return;
      }

      el.innerHTML = visibleFolders.map(({ folder: f, depth }) => {
        const kws = Array.isArray(assistSettings.folderKeywords[f.id]) ? assistSettings.folderKeywords[f.id] : [];
        const indentPx = query ? 0 : Math.min(depth, 4) * 16;
        const isCollapsed = assistCollapsedFolderIds.has(f.id) && assistBulkEditFolderId !== f.id;
        const isBulkEditing = assistBulkEditFolderId === f.id;
        const previewText = kws.length > 0 ? kws.slice(0, 5).join(', ') + (kws.length > 5 ? ` …他${kws.length - 5}件` : '') : '未設定';

        return `<div class="p-2.5 rounded-xl border border-lenval-border dark:border-stone-800 bg-white dark:bg-stone-900/40 space-y-2" style="${indentPx > 0 ? `margin-left:${indentPx}px;` : ''}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <button type="button" data-assist-toggle="${escapeHtml(f.id)}" class="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group">
              <span class="text-[10px] text-lenval-muted group-hover:text-stone-200 w-3 text-center flex-shrink-0">${isCollapsed ? '▶' : '▼'}</span>
              <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background-color:${escapeHtml(f.color || '#78716C')}"></span>
              <span class="font-semibold text-xs truncate">${escapeHtml(f.name)}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-stone-200/70 dark:bg-stone-800 text-lenval-muted dark:text-stone-300 font-mono flex-shrink-0">${kws.length}件</span>
              ${isCollapsed ? `<span class="text-[11px] text-lenval-muted truncate ml-1">${escapeHtml(previewText)}</span>` : ''}
            </button>
            ${!isCollapsed ? `<div class="flex items-center gap-1.5 flex-shrink-0">
              ${!isBulkEditing ? `<input type="text" data-assist-kw-input="${escapeHtml(f.id)}" placeholder="キーワード（カンマ区切り可）" class="w-40 sm:w-48 px-2.5 py-1 rounded-lg border border-lenval-border dark:border-stone-700 bg-white dark:bg-stone-900 text-[11px] focus:outline-none focus:border-emerald-500">
              <button type="button" data-assist-kw-add="${escapeHtml(f.id)}" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer whitespace-nowrap">追加</button>` : ''}
              <button type="button" data-assist-bulk-toggle="${escapeHtml(f.id)}" class="px-2 py-1 rounded-lg border border-lenval-border dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-[11px] cursor-pointer whitespace-nowrap">${isBulkEditing ? '戻る' : '一括編集'}</button>
            </div>` : ''}
          </div>
          ${!isCollapsed ? (isBulkEditing
            ? `<div class="space-y-2 pt-1">
                <textarea data-assist-bulk-textarea="${escapeHtml(f.id)}" rows="3" placeholder="キーワードをカンマ（, / 、）または改行区切りで入力" class="w-full px-2.5 py-2 rounded-lg border border-emerald-500/60 bg-white dark:bg-stone-950 text-xs leading-relaxed focus:outline-none focus:border-emerald-500">${escapeHtml(kws.join(', '))}</textarea>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] text-lenval-muted">カンマ・読点・改行で区切ってまとめて編集できます</span>
                  <div class="flex items-center gap-1.5">
                    <button type="button" data-assist-bulk-cancel="${escapeHtml(f.id)}" class="px-2.5 py-1 rounded-lg border border-lenval-border dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-[11px] cursor-pointer">キャンセル</button>
                    <button type="button" data-assist-bulk-save="${escapeHtml(f.id)}" class="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer">保存</button>
                  </div>
                </div>
              </div>`
            : (kws.length > 0 ? `<div class="flex flex-wrap gap-1.5 pt-0.5">${kws.map((kw, idx) => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px]"><span>${escapeHtml(kw)}</span><button type="button" data-assist-kw-del="${escapeHtml(f.id)}" data-assist-kw-idx="${idx}" class="hover:text-red-500 cursor-pointer ml-0.5">×</button></span>`).join('')}</div>` : '<p class="text-[11px] text-lenval-muted">キーワードはまだありません</p>')
          ) : ''}
        </div>`;
      }).join('');
    });
  }

  const settingsAssistEnabledToggle = document.getElementById('settingsAssistEnabledToggle');
  if (settingsAssistEnabledToggle) {
    settingsAssistEnabledToggle.addEventListener('change', (e) => {
      assistSettings.enabled = !!e.target.checked;
      saveAssistSettings();
      updateManageAssistVisibility();
      addAppLog('folder', assistSettings.enabled ? '登録補助機能をON' : '登録補助機能をOFF');
      showToast(assistSettings.enabled ? '登録補助機能をONにしました' : '登録補助機能をOFFにしました');
    });
  }

  const settingsAssistSearchInput = document.getElementById('settingsAssistSearchInput');
  if (settingsAssistSearchInput) {
    settingsAssistSearchInput.addEventListener('input', renderAssistSettingsUI);
  }
  const settingsAssistExpandAllBtn = document.getElementById('settingsAssistExpandAllBtn');
  if (settingsAssistExpandAllBtn) {
    settingsAssistExpandAllBtn.addEventListener('click', () => {
      assistCollapsedFolderIds.clear();
      renderAssistSettingsUI();
    });
  }
  const settingsAssistCollapseAllBtn = document.getElementById('settingsAssistCollapseAllBtn');
  if (settingsAssistCollapseAllBtn) {
    settingsAssistCollapseAllBtn.addEventListener('click', () => {
      assistBulkEditFolderId = null;
      (Array.isArray(folders) ? folders : []).forEach(f => {
        if (f && f.id) assistCollapsedFolderIds.add(f.id);
      });
      renderAssistSettingsUI();
    });
  }

  function bindAssistFolderListEvents(containerEl) {
    if (!containerEl) return;
    const addAssistKw = (fid) => {
      const inp = containerEl.querySelector(`[data-assist-kw-input="${CSS.escape(fid)}"]`);
      if (!inp) return;
      const raw = inp.value.trim();
      if (!raw) return;
      const tokens = raw.split(/[,、\n]+/).map(s => s.trim()).filter(Boolean);
      if (tokens.length === 0) return;
      if (!Array.isArray(assistSettings.folderKeywords[fid])) assistSettings.folderKeywords[fid] = [];
      let addedCount = 0;
      tokens.forEach(kw => {
        if (!assistSettings.folderKeywords[fid].includes(kw)) {
          assistSettings.folderKeywords[fid].push(kw);
          addedCount++;
        }
      });
      if (addedCount > 0) {
        saveAssistSettings();
        renderAssistSettingsUI();
      } else {
        inp.value = '';
      }
      const nextInp = containerEl.querySelector(`[data-assist-kw-input="${CSS.escape(fid)}"]`);
      if (nextInp) nextInp.focus();
    };
    containerEl.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-assist-toggle]');
      if (toggleBtn) {
        const fid = toggleBtn.getAttribute('data-assist-toggle');
        if (assistCollapsedFolderIds.has(fid)) {
          assistCollapsedFolderIds.delete(fid);
        } else {
          assistCollapsedFolderIds.add(fid);
          if (assistBulkEditFolderId === fid) assistBulkEditFolderId = null;
        }
        renderAssistSettingsUI();
        return;
      }
      const bulkToggleBtn = e.target.closest('[data-assist-bulk-toggle]');
      if (bulkToggleBtn) {
        const fid = bulkToggleBtn.getAttribute('data-assist-bulk-toggle');
        assistCollapsedFolderIds.delete(fid);
        assistBulkEditFolderId = assistBulkEditFolderId === fid ? null : fid;
        renderAssistSettingsUI();
        if (assistBulkEditFolderId === fid) {
          const ta = containerEl.querySelector(`[data-assist-bulk-textarea="${CSS.escape(fid)}"]`);
          if (ta) ta.focus();
        }
        return;
      }
      const bulkCancelBtn = e.target.closest('[data-assist-bulk-cancel]');
      if (bulkCancelBtn) {
        assistBulkEditFolderId = null;
        renderAssistSettingsUI();
        return;
      }
      const bulkSaveBtn = e.target.closest('[data-assist-bulk-save]');
      if (bulkSaveBtn) {
        const fid = bulkSaveBtn.getAttribute('data-assist-bulk-save');
        const ta = containerEl.querySelector(`[data-assist-bulk-textarea="${CSS.escape(fid)}"]`);
        if (ta) {
          const tokens = ta.value.split(/[,、\n]+/).map(s => s.trim()).filter(Boolean);
          assistSettings.folderKeywords[fid] = Array.from(new Set(tokens));
          saveAssistSettings();
          showToast('キーワードを保存しました');
        }
        assistBulkEditFolderId = null;
        renderAssistSettingsUI();
        return;
      }
      const addBtn = e.target.closest('[data-assist-kw-add]');
      if (addBtn) { addAssistKw(addBtn.getAttribute('data-assist-kw-add')); return; }
      const delBtn = e.target.closest('[data-assist-kw-del]');
      if (delBtn) {
        const fid = delBtn.getAttribute('data-assist-kw-del');
        const idx = Number(delBtn.getAttribute('data-assist-kw-idx'));
        if (Array.isArray(assistSettings.folderKeywords[fid])) {
          assistSettings.folderKeywords[fid].splice(idx, 1);
          saveAssistSettings();
          renderAssistSettingsUI();
        }
      }
    });
    containerEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-assist-kw-input]')) {
        e.preventDefault();
        addAssistKw(e.target.getAttribute('data-assist-kw-input'));
      }
    });
  }

  bindAssistFolderListEvents(document.getElementById('settingsAssistFolderList'));
  bindAssistFolderListEvents(document.getElementById('manageAssistFolderList'));

  let activeManageWorkspaceTab = 'channels';
  function switchManageWorkspaceTab(tabName = 'channels') {
    const valid = ['channels', 'assist-config'].includes(tabName) ? tabName : 'channels';
    activeManageWorkspaceTab = valid;
    const panels = {
      channels: document.getElementById('manageWorkspacePanelChannels'),
      'assist-config': document.getElementById('manageWorkspacePanelAssistConfig')
    };
    Object.keys(panels).forEach((k) => {
      if (panels[k]) panels[k].classList.toggle('hidden', k !== valid);
    });
    document.querySelectorAll('[data-manage-workspace-tab]').forEach((btn) => {
      const active = btn.getAttribute('data-manage-workspace-tab') === valid;
      btn.className = active
        ? 'px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-medium cursor-pointer transition-colors'
        : 'px-3.5 py-1.5 rounded-lg text-lenval-muted dark:text-stone-400 hover:text-lenval-dark dark:hover:text-stone-100 font-medium cursor-pointer transition-colors';
    });
    if (valid === 'assist-config') {
      renderAssistSettingsUI();
    } else if (typeof renderManageChannelTable === 'function') {
      renderManageChannelTable();
    }
  }

  document.querySelectorAll('[data-manage-workspace-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchManageWorkspaceTab(btn.getAttribute('data-manage-workspace-tab') || 'channels');
    });
  });

  const manageAssistKwSearchInput = document.getElementById('manageAssistKwSearchInput');
  if (manageAssistKwSearchInput) manageAssistKwSearchInput.addEventListener('input', renderAssistSettingsUI);
  const manageAssistExpandAllBtn = document.getElementById('manageAssistExpandAllBtn');
  if (manageAssistExpandAllBtn) {
    manageAssistExpandAllBtn.addEventListener('click', () => {
      assistCollapsedFolderIds.clear();
      renderAssistSettingsUI();
    });
  }
  const manageAssistCollapseAllBtn = document.getElementById('manageAssistCollapseAllBtn');
  if (manageAssistCollapseAllBtn) {
    manageAssistCollapseAllBtn.addEventListener('click', () => {
      assistBulkEditFolderId = null;
      (Array.isArray(folders) ? folders : []).forEach(f => {
        if (f && f.id) assistCollapsedFolderIds.add(f.id);
      });
      renderAssistSettingsUI();
    });
  }
  const manageAssistAutoLockToggle = document.getElementById('manageAssistAutoLockToggle');
  if (manageAssistAutoLockToggle) {
    manageAssistAutoLockToggle.checked = assistSettings.autoLockOnManualMove !== false;
    manageAssistAutoLockToggle.addEventListener('change', (e) => {
      assistSettings.autoLockOnManualMove = !!e.target.checked;
      saveAssistSettings();
      renderAssistImportStatus();
      showToast(assistSettings.autoLockOnManualMove ? '手動移動時の自動固定をONにしました' : '手動移動時の自動固定をOFFにしました');
    });
  }
  const manageAssistUnlockAllBtn = document.getElementById('manageAssistUnlockAllBtn');
  if (manageAssistUnlockAllBtn) {
    manageAssistUnlockAllBtn.addEventListener('click', () => {
      const cnt = Array.isArray(assistSettings.lockedChannelIds) ? assistSettings.lockedChannelIds.length : 0;
      if (cnt === 0) { showToast('固定中のチャンネルはありません'); return; }
      assistSettings.lockedChannelIds = [];
      saveAssistSettings();
      renderAssistImportStatus();
      if (typeof renderManageChannelTable === 'function') renderManageChannelTable();
      showToast(`${cnt} チャンネルの固定を解除しました`);
    });
  }
  const manageAssistImportBundledBtn = document.getElementById('manageAssistImportBundledBtn');
  if (manageAssistImportBundledBtn) {
    manageAssistImportBundledBtn.addEventListener('click', async () => {
      if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.getURL) {
        showToast('拡張機能環境でのみ初期データを読み込めます');
        return;
      }
      try {
        const [fRes, cRes] = await Promise.all([
          fetch(chrome.runtime.getURL('data/classifier_folders.json')).catch(() => null),
          fetch(chrome.runtime.getURL('data/classifier_result.csv')).catch(() => null)
        ]);
        const foldersJsonText = fRes && fRes.ok ? await fRes.text() : '';
        const resultCsvText = cRes && cRes.ok ? await cRes.text() : '';
        if (!foldersJsonText && !resultCsvText) {
          showToast('初期データファイルが見つかりませんでした');
          return;
        }
        importClassifierData({ foldersJsonText, resultCsvText });
      } catch (err) {
        showToast('初期データの読み込みに失敗しました');
      }
    });
  }
  const manageAssistImportFilesBtn = document.getElementById('manageAssistImportFilesBtn');
  const manageAssistImportFileInput = document.getElementById('manageAssistImportFileInput');
  if (manageAssistImportFilesBtn && manageAssistImportFileInput) {
    manageAssistImportFilesBtn.addEventListener('click', () => manageAssistImportFileInput.click());
    manageAssistImportFileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      let foldersJsonText = '';
      let resultCsvText = '';
      for (const file of files) {
        const name = (file.name || '').toLowerCase();
        const txt = await file.text();
        if (name.endsWith('.json')) foldersJsonText = txt;
        else if (name.endsWith('.csv')) resultCsvText = txt;
      }
      if (foldersJsonText || resultCsvText) {
        importClassifierData({ foldersJsonText, resultCsvText });
      }
      e.target.value = '';
    });
  }

  let assistScanMatches = [];
  let assistScanUnassigned = [];
  let assistScanStats = { unchanged: 0, locked: 0, unassigned: 0, total: 0 };
  let assistScanRunning = false;
  let assistPreviewTab = 'all';
  let assistPreviewLimit = 50;

  function extractQuickTopWordsFromInsight(ch, ins) {
    const texts = [
      ch && ch.title ? ch.title : '',
      ins && ins.description ? ins.description : '',
      ...(ins && ins.items && Array.isArray(ins.items.video) ? ins.items.video.slice(0, 15).map(v => v.title || '') : []),
      ...(ins && ins.items && Array.isArray(ins.items.short) ? ins.items.short.slice(0, 15).map(v => v.title || '') : []),
      ...(ins && ins.items && Array.isArray(ins.items.live) ? ins.items.live.slice(0, 15).map(v => v.title || '') : [])
    ].join(' ').replace(/https?:\/\/\S+/g, ' ');
    const counts = new Map();
    const tokens = texts.match(/[A-Za-z0-9]{2,}|[ァ-ヶー]{2,}|[一-龥々]{2,}|[가-힣]{2,}/g) || [];
    const stop = new Set(['youtube', 'http', 'https', 'com', 'www', 'shorts', 'channel', 'video', 'live', 'チャンネル', '動画', '配信']);
    tokens.forEach((t) => {
      const low = t.toLowerCase();
      if (stop.has(low) || /^\d+$/.test(t)) return;
      counts.set(t, (counts.get(t) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(e => e[0]);
  }

  function scoreChannelAgainstFolders(ch, activeFolders) {
    const feat = assistChannelFeatures[ch.id] || null;
    const ins = channelInsightsCache[ch.id] || null;
    const topWords = (feat && Array.isArray(feat.topWords) && feat.topWords.length > 0)
      ? feat.topWords
      : (ins ? extractQuickTopWordsFromInsight(ch, ins) : []);
    const matchedMap = new Map();
    if (feat && Array.isArray(feat.matchedKeywords)) {
      feat.matchedKeywords.forEach(m => {
        if (m && m.kw) matchedMap.set(m.kw.toLowerCase(), (matchedMap.get(m.kw.toLowerCase()) || 0) + (Number(m.count) || 1));
      });
    }

    const titleLow = String(ch.title || '').toLowerCase();
    const descLow = String((ins && ins.description) || '').toLowerCase();
    const vTitlesLow = (ins && ins.items && Array.isArray(ins.items.video) ? ins.items.video.slice(0, 15).map(v => v.title || '') : []).join(' ').toLowerCase();
    const sTitlesLow = (ins && ins.items && Array.isArray(ins.items.short) ? ins.items.short.slice(0, 15).map(v => v.title || '') : []).join(' ').toLowerCase();
    const lTitlesLow = (ins && ins.items && Array.isArray(ins.items.live) ? ins.items.live.slice(0, 15).map(v => v.title || '') : []).join(' ').toLowerCase();
    const allTitlesLow = `${vTitlesLow} ${sTitlesLow} ${lTitlesLow}`;

    const scoredList = [];
    for (const f of activeFolders) {
      const kws = assistSettings.folderKeywords[f.id] || [];
      let score = 0;
      const hits = [];
      for (const kw of kws) {
        const low = String(kw || '').trim().toLowerCase();
        if (!low) continue;
        let kwScore = 0;
        if (titleLow.includes(low)) kwScore += 3;
        if (matchedMap.has(low)) kwScore += matchedMap.get(low);
        const topIdx = topWords.findIndex(w => w.toLowerCase() === low || w.toLowerCase().includes(low));
        if (topIdx !== -1) kwScore += Math.max(1, 5 - Math.floor(topIdx / 4));
        if (descLow && descLow.includes(low)) kwScore += 2;
        if (allTitlesLow && allTitlesLow.includes(low)) kwScore += 1;
        if (kwScore > 0) {
          score += kwScore;
          hits.push(`${kw}(${kwScore})`);
        }
      }
      if (score > 0) {
        const depth = getFolderFullPath(f.id).split('/').length;
        scoredList.push({ folder: f, score, hits: hits.slice(0, 4), depth });
      }
    }
    scoredList.sort((a, b) => b.score - a.score || b.depth - a.depth);
    const best = scoredList[0] || null;
    const keywordHints = scoredList.slice(0, 5).map((x) => ({
      folderPath: getFolderFullPath(x.folder.id),
      score: x.score,
      hits: x.hits,
      folderKeywords: (assistSettings && assistSettings.folderKeywords && Array.isArray(assistSettings.folderKeywords[x.folder.id]))
        ? assistSettings.folderKeywords[x.folder.id].slice(0, 6)
        : []
    }));
    return { best, topWords, keywordHints };
  }

  function populateAssistFolderSelects() {
    const filterSel = document.getElementById('manageAssistFolderFilterSelect');
    const targetSel = document.getElementById('manageAssistTargetFolderSelect');
    const sorted = (Array.isArray(folders) ? folders : []).slice().sort((a, b) => getFolderFullPath(a.id).localeCompare(getFolderFullPath(b.id), 'ja'));
    if (filterSel) {
      const prev = filterSel.value;
      filterSel.innerHTML = '<option value="">すべてのフォルダ</option>' + sorted.map(f => `<option value="${escapeHtml(f.id)}">${escapeHtml(getFolderFullPath(f.id))}</option>`).join('');
      if (prev) filterSel.value = prev;
    }
    if (targetSel) {
      const prev = targetSel.value;
      targetSel.innerHTML = sorted.map(f => `<option value="${escapeHtml(f.id)}">${escapeHtml(getFolderFullPath(f.id))}</option>`).join('');
      if (prev) targetSel.value = prev;
    }
  }

  function getFilteredAssistPreviewItems() {
    const q = (document.getElementById('manageAssistSearchInput')?.value || '').trim().toLowerCase();
    const fidFilter = document.getElementById('manageAssistFolderFilterSelect')?.value || '';
    if (assistPreviewTab === 'unassigned') {
      return assistScanUnassigned.filter(u => !q || u.channelTitle.toLowerCase().includes(q));
    }
    return assistScanMatches.filter((m) => {
      if (assistPreviewTab === 'new' && m.kind !== 'new') return false;
      if (assistPreviewTab === 'move' && m.kind !== 'move') return false;
      if (assistPreviewTab === 'low' && m.score >= 10) return false;
      if (fidFilter && m.folderId !== fidFilter) return false;
      if (q && !m.channelTitle.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function updateManageUnifiedFilterUI() {
    const assignedAny = new Set();
    folders.forEach(f => f.channelIds.forEach(id => assignedAny.add(id)));
    const allIds = new Set(subscribedChannels.map(c => c && c.id).filter(Boolean));
    assignedAny.forEach(id => allIds.add(id));

    let candCount = 0;
    let lowCount = 0;
    let unassignedCount = 0;
    let lockedCount = 0;
    allIds.forEach((id) => {
      if (!assignedAny.has(id)) unassignedCount++;
      if (typeof isChannelFolderLocked === 'function' && isChannelFolderLocked(id)) lockedCount++;
      const c = assistScanByChannel.get(id);
      if (c && !c.skipped) {
        candCount++;
        if (c.score < 10) lowCount++;
      }
    });
    const labels = {
      all: `すべて (${allIds.size})`,
      candidates: `候補 (${candCount})`,
      unassigned: `未分類 (${unassignedCount})`,
      low: `低スコア (${lowCount})`,
      locked: `🔒${lockedCount}`
    };

    document.querySelectorAll('[data-manage-unified-filter]').forEach((btn) => {
      const key = btn.getAttribute('data-manage-unified-filter');
      const active = key === manageUnifiedFilter;
      if (labels[key]) btn.textContent = labels[key];
      btn.className = active
        ? 'px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium cursor-pointer'
        : 'px-2 py-1 rounded-lg border border-lenval-border dark:border-stone-700 text-[11px] cursor-pointer hover:bg-lenval-surface dark:hover:bg-stone-800';
    });
    if (typeof updateLlmBatchBtnLabel === 'function') updateLlmBatchBtnLabel();
  }

  function renderAssistScanResults() {
    const sumEl = document.getElementById('manageAssistSummary');
    if (sumEl) {
      const activeCands = Array.from(assistScanByChannel.values()).filter(c => !c.skipped);
      const newCount = activeCands.filter(c => c.kind === 'new').length;
      const moveCount = activeCands.filter(c => c.kind === 'move').length;
      sumEl.textContent = activeCands.length > 0 || assistScanStats.total > 0
        ? `振り分け候補: ${activeCands.length}件（新規 ${newCount} / 移動 ${moveCount}） · 変更なし: ${assistScanStats.unchanged}件 · 🔒固定スキップ: ${assistScanStats.locked}件 · 未一致: ${assistScanUnassigned.length}件`
        : '';
    }
    updateManageUnifiedFilterUI();
    if (typeof renderManageChannelTable === 'function') renderManageChannelTable();
  }

  async function runManageAssistScan() {
    if (assistScanRunning) return;
    const activeFolders = folders.filter(f => Array.isArray(assistSettings.folderKeywords[f.id]) && assistSettings.folderKeywords[f.id].length > 0);
    if (activeFolders.length === 0) {
      showToast('設定 > 登録補助 でフォルダごとのキーワードを設定または読込してください');
      return;
    }

    const progEl = document.getElementById('manageAssistProgress');
    const scope = 'all';
    const mode = 'move';
    if (activeManageWorkspaceTab !== 'autosort') switchManageWorkspaceTab('autosort');

    await getSubscribedChannels(false);
    populateAssistFolderSelects();

    const assignedSet = new Set();
    folders.forEach(f => f.channelIds.forEach(id => assignedSet.add(id)));

    let lockedCount = 0;
    const targets = [];
    subscribedChannels.forEach((ch) => {
      if (!ch || !ch.id) return;
      if (isChannelFolderLocked(ch.id)) {
        lockedCount++;
        return;
      }
      if (scope === 'unassigned' && assignedSet.has(ch.id)) return;
      targets.push(ch);
    });

    assistScanRunning = true;
    assistScanMatches = [];
    assistScanUnassigned = [];
    assistPreviewLimit = 50;
    assistScanStats = { unchanged: 0, locked: lockedCount, unassigned: 0, total: targets.length };
    if (progEl) progEl.textContent = `0 / ${targets.length}`;

    const needFetch = targets.filter(ch => !assistChannelFeatures[ch.id] && !channelInsightsCache[ch.id]);
    const batchSize = 4;
    for (let i = 0; i < needFetch.length; i += batchSize) {
      const batch = needFetch.slice(i, i + batchSize);
      await Promise.all(batch.map(ch => new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'FETCH_CHANNEL_INSIGHTS', channelId: ch.id, channelTitle: ch.title, force: false }, (res) => {
          if (res && res.success && res.insight) channelInsightsCache[ch.id] = res.insight;
          resolve();
        });
      })));
      if (progEl) progEl.textContent = `新規ch取得中 ${Math.min(i + batchSize, needFetch.length)} / ${needFetch.length}`;
    }
    if (needFetch.length > 0 && typeof scheduleDriveSync === 'function') {
      scheduleDriveSync('channelInsights');
    }

    const scanNow = Date.now();
    let savedNewFeatures = false;
    targets.forEach((ch) => {
      const belong = folders.filter(f => f.channelIds.includes(ch.id));
      const { best, topWords } = scoreChannelAgainstFolders(ch, activeFolders);
      if (topWords.length > 0 && !assistChannelFeatures[ch.id]) {
        assistChannelFeatures[ch.id] = { topWords, matchedKeywords: [], csvFolder: '', csvScore: 0, updatedAt: scanNow };
        savedNewFeatures = true;
      }
      if (!best) {
        assistScanUnassigned.push({ channelId: ch.id, channelTitle: ch.title, topWords });
        return;
      }
      const alreadyInTarget = belong.some(f => f.id === best.folder.id);
      if ((mode === 'move' && belong.length === 1 && alreadyInTarget) || (mode === 'add' && alreadyInTarget)) {
        assistScanStats.unchanged++;
        return;
      }
      assistScanMatches.push({
        channelId: ch.id,
        channelTitle: ch.title,
        kind: belong.length === 0 ? 'new' : 'move',
        currentLabel: belong.length === 0 ? '未分類' : belong.map(f => getFolderFullPath(f.id)).join(', '),
        folderId: best.folder.id,
        folderPath: getFolderFullPath(best.folder.id),
        folderColor: best.folder.color,
        score: best.score,
        hits: best.hits,
        topWords,
        updatedAt: scanNow
      });
    });

    if (savedNewFeatures) saveAssistChannelFeatures();
    assistScanMatches.sort((a, b) => b.score - a.score);
    assistScanByChannel.clear();
    assistScanMatches.forEach(m => {
      if (assistAppliedScanMap && assistAppliedScanMap[m.channelId]) delete assistAppliedScanMap[m.channelId];
      assistScanByChannel.set(m.channelId, m);
    });

    // 既存のAI判定結果のうち、未ロックかつキーワード一致が無い（または低スコア）ものを候補へ引き継ぐ
    if (assistAiResults && typeof assistAiResults === 'object') {
      Object.entries(assistAiResults).forEach(([chId, ai]) => {
        if (!ai || (ai.status !== 'matched' && ai.status !== 'new_folder')) return;
        if (isChannelFolderLocked(chId)) return;
        const resolvedExisting = ai.folderId ? getFolder(ai.folderId) : (ai.folderPath && typeof resolveFolderByAiPath === 'function' ? resolveFolderByAiPath(ai.folderPath) : null);
        if (ai.status === 'matched' && !resolvedExisting) return;
        if (ai.status === 'new_folder' && !ai.folderPath && !resolvedExisting) return;
        const belong = folders.filter(f => f.channelIds.includes(chId));
        if (resolvedExisting && belong.length === 1 && belong[0].id === resolvedExisting.id) return;
        const existing = assistScanByChannel.get(chId);
        if (existing && existing.score >= 10) return;
        const ch = subscribedChannels.find(c => c.id === chId) || findChannelInfo(chId) || { id: chId, title: chId };
        const feat = assistChannelFeatures[chId] || null;
        const topWords = (feat && Array.isArray(feat.topWords)) ? feat.topWords : [];
        const isNewProp = !resolvedExisting;
        const mergedItem = {
          channelId: chId,
          channelTitle: ch.title,
          kind: belong.length === 0 ? 'new' : 'move',
          currentLabel: belong.length === 0 ? '未分類' : belong.map(f => getFolderFullPath(f.id)).join(', '),
          folderId: resolvedExisting ? resolvedExisting.id : '',
          folderPath: resolvedExisting ? getFolderFullPath(resolvedExisting.id) : String(ai.folderPath || ''),
          proposedFolderPath: isNewProp ? String(ai.folderPath || '') : '',
          newFolderSuggested: isNewProp,
          folderColor: resolvedExisting ? resolvedExisting.color : '#8B5CF6',
          score: existing ? existing.score : 0,
          hits: existing ? existing.hits : [],
          topWords,
          aiReason: ai.reason || '',
          aiSuggested: true,
          skipped: false,
          updatedAt: Number(ai.evaluatedAt) || scanNow
        };
        assistScanByChannel.set(chId, mergedItem);
      });
      assistScanMatches = Array.from(assistScanByChannel.values()).filter(m => !m.skipped);
      assistScanMatches.sort((a, b) => b.score - a.score);
    }

    saveAssistScanResults();
    assistScanRunning = false;
    if (progEl) progEl.textContent = '';
    if (assistScanMatches.length > 0) {
      manageUnifiedFilter = 'candidates';
      managePage = 1;
    }
    renderAssistScanResults();
    addAppLog('folder', '登録補助スキャン完了', `候補:${assistScanMatches.length}件 / 未分類:${assistScanUnassigned.length}件 / 固定:${lockedCount}件`);
  }

  function applyAssistMatchItem(m, mode, skipSave = false) {
    if (!m) return;
    if (m.newFolderSuggested && !m.folderId) {
      const created = ensureFolderByPath(m.proposedFolderPath || m.folderPath);
      if (!created) return;
      m.folderId = created.id;
      m.folderPath = getFolderFullPath(created.id);
      m.folderColor = created.color;
      m.newFolderSuggested = false;
      if (assistAiResults && assistAiResults[m.channelId]) {
        assistAiResults[m.channelId].folderId = created.id;
        assistAiResults[m.channelId].folderPath = m.folderPath;
        assistAiResults[m.channelId].status = 'matched';
        assistAiResults[m.channelId].newFolder = false;
        if (!skipSave) saveAssistAiResults(true);
      }
    }
    if (mode === 'move') {
      folders.forEach((f) => {
        const idx = f.channelIds.indexOf(m.channelId);
        if (idx !== -1 && f.id !== m.folderId) f.channelIds.splice(idx, 1);
      });
    }
    const target = getFolder(m.folderId);
    if (target && !target.channelIds.includes(m.channelId)) {
      target.channelIds.push(m.channelId);
    }
    if (m.manualChanged) {
      setChannelFolderLocked(m.channelId, true, true);
      if (!skipSave) saveAssistSettings();
    }
    if (!skipSave) {
      saveFolders();
      if (folderPageMode === 'manage') {
        updateFolderSidebarTree();
        renderManageChannelTable();
      } else {
        renderFolderPage();
        renderFolderManagePage();
      }
    }
  }

  const manageAssistScanBtn = document.getElementById('manageAssistScanBtn');
  if (manageAssistScanBtn) manageAssistScanBtn.addEventListener('click', runManageAssistScan);
  const manageAssistRescanBtn = document.getElementById('manageAssistRescanBtn');
  if (manageAssistRescanBtn) manageAssistRescanBtn.addEventListener('click', runManageAssistScan);
  const manageAssistCloseBtn = document.getElementById('manageAssistCloseBtn');
  if (manageAssistCloseBtn) {
    manageAssistCloseBtn.addEventListener('click', () => {
      const p = document.getElementById('manageAssistResultPanel');
      if (p) p.classList.add('hidden');
    });
  }
  const manageAssistModeSelect = document.getElementById('manageAssistModeSelect');
  if (manageAssistModeSelect) {
    manageAssistModeSelect.addEventListener('change', (e) => {
      assistSettings.defaultMode = e.target.value === 'add' ? 'add' : 'move';
      saveAssistSettings();
      runManageAssistScan();
    });
  }
  const manageAssistScopeSelect = document.getElementById('manageAssistScopeSelect');
  if (manageAssistScopeSelect) {
    manageAssistScopeSelect.addEventListener('change', runManageAssistScan);
  }
  document.querySelectorAll('[data-assist-preview-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      assistPreviewTab = btn.getAttribute('data-assist-preview-tab') || 'all';
      assistPreviewLimit = 50;
      renderAssistScanResults();
    });
  });
  const manageAssistFolderFilterSelect = document.getElementById('manageAssistFolderFilterSelect');
  if (manageAssistFolderFilterSelect) {
    manageAssistFolderFilterSelect.addEventListener('change', () => {
      assistPreviewLimit = 50;
      renderAssistScanResults();
    });
  }
  const manageAssistSearchInput = document.getElementById('manageAssistSearchInput');
  if (manageAssistSearchInput) {
    manageAssistSearchInput.addEventListener('input', () => {
      assistPreviewLimit = 50;
      renderAssistScanResults();
    });
  }
  const manageAssistLoadMoreBtn = document.getElementById('manageAssistLoadMoreBtn');
  if (manageAssistLoadMoreBtn) {
    manageAssistLoadMoreBtn.addEventListener('click', () => {
      assistPreviewLimit += 50;
      renderAssistScanResults();
    });
  }

  document.querySelectorAll('[data-manage-unified-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      manageUnifiedFilter = btn.getAttribute('data-manage-unified-filter') || 'all';
      managePage = 1;
      updateManageUnifiedFilterUI();
      if (typeof renderManageChannelTable === 'function') renderManageChannelTable();
    });
  });

  function updateManageSortUI() {
    const sel = document.getElementById('manageSortUnifiedSelect');
    if (sel) sel.value = manageSortKey || 'title';
    const dirBtn = document.getElementById('manageSortDirBtn');
    if (dirBtn) dirBtn.textContent = manageSortAsc ? '↑' : '↓';
  }

  const manageSortUnifiedSelect = document.getElementById('manageSortUnifiedSelect');
  if (manageSortUnifiedSelect) {
    manageSortUnifiedSelect.addEventListener('change', (e) => {
      manageSortKey = e.target.value || 'title';
      manageSortAsc = manageSortKey === 'title';
      managePage = 1;
      updateManageSortUI();
      if (typeof renderManageChannelTable === 'function') renderManageChannelTable();
    });
  }

  const manageSortDirBtn = document.getElementById('manageSortDirBtn');
  if (manageSortDirBtn) {
    manageSortDirBtn.addEventListener('click', () => {
      manageSortAsc = !manageSortAsc;
      managePage = 1;
      updateManageSortUI();
      if (typeof renderManageChannelTable === 'function') renderManageChannelTable();
    });
  }

  const manageAssistApplyAllBtn = document.getElementById('manageAssistApplyAllBtn');
  if (manageAssistApplyAllBtn) {
    manageAssistApplyAllBtn.addEventListener('click', () => {
      const visibleChIds = new Set(getFilteredManageChannels().map(c => c.id));
      const allVisibleCandidates = Array.from(assistScanByChannel.values()).filter(m => !m.skipped && visibleChIds.has(m.channelId));
      const targets = allVisibleCandidates.filter(m => !m.newFolderSuggested && !isChannelFolderLocked(m.channelId));
      const skippedNewCount = allVisibleCandidates.filter(m => m.newFolderSuggested).length;
      const skippedLockedCount = allVisibleCandidates.filter(m => !m.newFolderSuggested && isChannelFolderLocked(m.channelId)).length;
      if (targets.length === 0) {
        const reasons = [];
        if (skippedNewCount > 0) reasons.push(`新規提案 ${skippedNewCount}件`);
        if (skippedLockedCount > 0) reasons.push(`🔒固定 ${skippedLockedCount}件`);
        showToast(reasons.length > 0
          ? `適用できる既存候補がありません（${reasons.join('・')} は除外）`
          : '適用できる候補がありません');
        return;
      }
      const mode = 'move';
      const appliedIds = new Set();
      targets.forEach((m) => {
        applyAssistMatchItem(m, mode, true);
        appliedIds.add(m.channelId);
        markAssistScanApplied(m.channelId, m.folderId);
      });
      saveFolders();
      assistScanMatches = assistScanMatches.filter(m => !appliedIds.has(m.channelId));
      saveAssistScanResults();
      if (folderPageMode === 'manage') {
        updateFolderSidebarTree();
      } else {
        renderFolderPage();
        renderFolderManagePage();
      }
      renderAssistScanResults();
      addAppLog('folder', '自動振り分け一括適用', `${appliedIds.size}件を適用 (${mode})`);
      const excl = [];
      if (skippedNewCount > 0) excl.push(`新規提案 ${skippedNewCount}件`);
      if (skippedLockedCount > 0) excl.push(`🔒固定 ${skippedLockedCount}件`);
      showToast(excl.length > 0
        ? `${appliedIds.size} チャンネルを振り分けました（${excl.join('・')} は除外）`
        : `${appliedIds.size} チャンネルを振り分けました`);
    });
  }

  // スキャンタグ（上位単語ピル）のマウスオーバー日本語翻訳ツールチップ
  const ASSIST_TAG_TRANS_CACHE_KEY = 'tubeFolio_assist_tag_trans_cache';
  const assistTagTransCache = new Map();
  try {
    const rawTagTrans = JSON.parse(localStorage.getItem(ASSIST_TAG_TRANS_CACHE_KEY) || 'null');
    if (rawTagTrans && typeof rawTagTrans === 'object' && !Array.isArray(rawTagTrans)) {
      Object.entries(rawTagTrans).forEach(([k, v]) => {
        if (k && v && typeof v === 'object') assistTagTransCache.set(k, v);
      });
    }
  } catch (_) {}

  function saveAssistTagTransCache() {
    try {
      while (assistTagTransCache.size > 500) {
        const firstKey = assistTagTransCache.keys().next().value;
        if (firstKey === undefined) break;
        assistTagTransCache.delete(firstKey);
      }
      localStorage.setItem(ASSIST_TAG_TRANS_CACHE_KEY, JSON.stringify(Object.fromEntries(assistTagTransCache)));
    } catch (_) {}
  }

  function classifyTagLanguageCandidate(word) {
    const w = String(word || '').trim();
    if (!w) return 'none';
    if (/[\u3040-\u309F\u30A0-\u30FF]/.test(w)) return 'ja';
    if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(w)) return 'ko';
    if (/[A-Za-z]/.test(w)) return 'en';
    if (/^[\u4E00-\u9FFF\u3400-\u4DBF]+$/.test(w)) return 'cjk';
    return 'none';
  }

  function getTagLangBadgeLabel(lang, fallbackKind) {
    const l = String(lang || '').toLowerCase();
    if (l.startsWith('en')) return '英語';
    if (l.startsWith('ko')) return '韓国語';
    if (l.startsWith('zh')) return '中国語';
    if (fallbackKind === 'en') return '英語';
    if (fallbackKind === 'ko') return '韓国語';
    return l ? l.toUpperCase() : '翻訳';
  }

  let assistTagTransTooltipEl = null;
  function getAssistTagTransTooltip() {
    if (assistTagTransTooltipEl && document.body.contains(assistTagTransTooltipEl)) return assistTagTransTooltipEl;
    assistTagTransTooltipEl = document.createElement('div');
    assistTagTransTooltipEl.id = 'assistTagTransTooltip';
    assistTagTransTooltipEl.className = 'fixed z-[140] pointer-events-none hidden px-2.5 py-1.5 rounded-lg shadow-xl border border-stone-200 dark:border-stone-700 bg-white/95 dark:bg-stone-900/95 text-xs text-stone-800 dark:text-stone-100 backdrop-blur-sm max-w-[280px]';
    document.body.appendChild(assistTagTransTooltipEl);
    return assistTagTransTooltipEl;
  }

  function positionAssistTagTransTooltip(anchorEl) {
    const tip = getAssistTagTransTooltip();
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    tip.classList.remove('hidden');
    const tipRect = tip.getBoundingClientRect();
    const margin = 8;
    let top = rect.top - tipRect.height - 6;
    if (top < margin) top = rect.bottom + 6;
    let left = rect.left + (rect.width - tipRect.width) / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - tipRect.width - margin));
    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
  }

  function showAssistTagTransTooltip(anchorEl, badgeLabel, text, isLoading = false) {
    const tip = getAssistTagTransTooltip();
    tip.innerHTML = `<div class="flex items-center gap-1.5 leading-snug"><span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold flex-shrink-0">${escapeHtml(badgeLabel)}</span><span class="${isLoading ? 'text-stone-400 dark:text-stone-500' : 'font-medium'} break-words">${escapeHtml(text)}</span></div>`;
    positionAssistTagTransTooltip(anchorEl);
  }

  function hideAssistTagTransTooltip() {
    if (assistTagTransTooltipEl) assistTagTransTooltipEl.classList.add('hidden');
  }

  // チャンネル管理テーブルの統合イベント（🔒固定 / 提案フォルダ変更 / 適用 / スキップ / 上位単語トグル / 手動削除時自動固定）
  const manageTbodyLock = document.getElementById('manageChannelTableBody');
  if (manageTbodyLock) {
    let activeTagHoverEl = null;
    let tagHoverTimer = null;

    const clearTagHoverState = () => {
      if (tagHoverTimer) {
        clearTimeout(tagHoverTimer);
        tagHoverTimer = null;
      }
      activeTagHoverEl = null;
      hideAssistTagTransTooltip();
    };

    manageTbodyLock.addEventListener('mouseover', (e) => {
      const btn = e.target.closest('[data-assist-row-add-word]');
      if (!btn) return;
      if (activeTagHoverEl === btn) return;
      if (tagHoverTimer) {
        clearTimeout(tagHoverTimer);
        tagHoverTimer = null;
      }
      activeTagHoverEl = btn;
      const word = String(btn.getAttribute('data-assist-row-add-word') || '').trim();
      const kind = classifyTagLanguageCandidate(word);
      if (kind === 'ja' || kind === 'none') {
        hideAssistTagTransTooltip();
        return;
      }
      const cacheKey = word.toLowerCase();
      const cached = assistTagTransCache.get(cacheKey);
      tagHoverTimer = setTimeout(() => {
        tagHoverTimer = null;
        if (activeTagHoverEl !== btn || !document.body.contains(btn)) return;
        if (cached) {
          if (cached.isForeign && cached.translated && cached.translated.toLowerCase() !== cacheKey) {
            showAssistTagTransTooltip(btn, getTagLangBadgeLabel(cached.lang, kind), cached.translated, false);
          } else {
            hideAssistTagTransTooltip();
          }
          return;
        }
        if (kind === 'en' || kind === 'ko') {
          showAssistTagTransTooltip(btn, getTagLangBadgeLabel('', kind), '翻訳中...', true);
        }
        if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return;
        chrome.runtime.sendMessage({ action: 'TRANSLATE_TO_JA', text: word }, (res) => {
          if (chrome.runtime.lastError || !res || !res.success) {
            if (activeTagHoverEl === btn) hideAssistTagTransTooltip();
            return;
          }
          const lang = String(res.detectedLang || '').toLowerCase();
          const translated = String(res.translated || '').trim();
          const isSupportedForeign = lang.startsWith('en') || lang.startsWith('ko') || lang.startsWith('zh') || (kind === 'en' || kind === 'ko');
          const isForeign = !!(isSupportedForeign && lang !== 'ja' && translated && translated.toLowerCase() !== cacheKey);
          assistTagTransCache.set(cacheKey, { translated, lang, isForeign });
          saveAssistTagTransCache();
          if (activeTagHoverEl === btn && document.body.contains(btn)) {
            if (isForeign) {
              showAssistTagTransTooltip(btn, getTagLangBadgeLabel(lang, kind), translated, false);
            } else {
              hideAssistTagTransTooltip();
            }
          }
        });
      }, 150);
    });

    manageTbodyLock.addEventListener('mouseout', (e) => {
      const btn = e.target.closest('[data-assist-row-add-word]');
      if (!btn) return;
      if (e.relatedTarget && btn.contains(e.relatedTarget)) return;
      if (activeTagHoverEl === btn) clearTagHoverState();
    });

    window.addEventListener('scroll', clearTagHoverState, true);

    manageTbodyLock.addEventListener('change', (e) => {
      const rowSel = e.target.closest('[data-assist-row-folder]');
      if (rowSel) {
        const chId = rowSel.getAttribute('data-assist-row-folder');
        const newFid = rowSel.value;
        const m = assistScanByChannel.get(chId);
        const f = getFolder(newFid);
        if (m && f) {
          if (m.originalFolderId === undefined) m.originalFolderId = m.folderId;
          m.folderId = f.id;
          m.folderPath = getFolderFullPath(f.id);
          m.folderColor = f.color;
          m.manualChanged = (f.id !== m.originalFolderId);
          m.updatedAt = Date.now();
          saveAssistScanResults();
          renderManageChannelTable();
        }
      }
    });

    manageTbodyLock.addEventListener('click', (e) => {
      const lockBtn = e.target.closest('[data-manage-lock-ch]');
      if (lockBtn) {
        e.stopPropagation();
        toggleChannelFolderLocked(lockBtn.getAttribute('data-manage-lock-ch'));
        return;
      }
      const applyBtn = e.target.closest('[data-assist-apply-ch]');
      if (applyBtn) {
        e.stopPropagation();
        const chId = applyBtn.getAttribute('data-assist-apply-ch');
        const m = assistScanByChannel.get(chId);
        if (!m) return;
        if (m.newFolderSuggested && !m.folderId) {
          const inp = manageTbodyLock.querySelector(`[data-assist-newfolder-input="${CSS.escape(chId)}"]`);
          const editedPath = inp ? inp.value.trim().replace(/^\/+|\/+$/g, '') : (m.proposedFolderPath || m.folderPath || '');
          if (!editedPath) {
            showToast('作成するフォルダ名を入力してください');
            return;
          }
          m.proposedFolderPath = editedPath;
          m.folderPath = editedPath;
        }
        const wasNew = !!m.newFolderSuggested;
        const mode = 'move';
        applyAssistMatchItem(m, mode, false);
        markAssistScanApplied(chId, m.folderId);
        assistScanMatches = assistScanMatches.filter(x => x.channelId !== chId);
        saveAssistScanResults();
        renderAssistScanResults();
        showToast(wasNew
          ? `フォルダ「${m.folderPath}」を作成し、「${m.channelTitle}」を適用しました`
          : `「${m.channelTitle}」を「${m.folderPath}」へ適用しました`);
        return;
      }
      const skipBtn = e.target.closest('[data-assist-skip-ch]');
      if (skipBtn) {
        e.stopPropagation();
        const chId = skipBtn.getAttribute('data-assist-skip-ch');
        const m = assistScanByChannel.get(chId);
        if (m) {
          m.skipped = true;
          m.updatedAt = Date.now();
          saveAssistScanResults();
        }
        renderAssistScanResults();
        return;
      }
      const rowAddWordBtn = e.target.closest('[data-assist-row-add-word]');
      if (rowAddWordBtn) {
        e.stopPropagation();
        const kw = rowAddWordBtn.getAttribute('data-assist-row-add-word');
        const chId = rowAddWordBtn.getAttribute('data-assist-row-ch');
        const cand = assistScanByChannel.get(chId);
        const belong = folders.filter(f => f.channelIds.includes(chId));
        const targetFid = (cand && !cand.skipped ? cand.folderId : null) || (belong[0] ? belong[0].id : null);
        if (!targetFid || !kw) {
          showToast('先に所属フォルダを割り当てるかスキャンしてください');
          return;
        }
        if (!Array.isArray(assistSettings.folderKeywords[targetFid])) assistSettings.folderKeywords[targetFid] = [];
        const lowKw = kw.toLowerCase();
        const exists = assistSettings.folderKeywords[targetFid].some(k => String(k).toLowerCase() === lowKw);
        if (exists) {
          assistSettings.folderKeywords[targetFid] = assistSettings.folderKeywords[targetFid].filter(k => String(k).toLowerCase() !== lowKw);
          saveAssistSettings();
          renderAssistSettingsUI();
          renderManageChannelTable();
          showToast(`「${getFolderFullPath(targetFid)}」から「${kw}」を解除しました`);
        } else {
          assistSettings.folderKeywords[targetFid].push(kw);
          saveAssistSettings();
          renderAssistSettingsUI();
          renderManageChannelTable();
          showToast(`「${getFolderFullPath(targetFid)}」に「${kw}」を追加しました`);
        }
        return;
      }
      const aiBtn = e.target.closest('[data-assist-ai-ch]');
      if (aiBtn) {
        e.stopPropagation();
        const chId = aiBtn.getAttribute('data-assist-ai-ch');
        if (!chId) return;
        const origHtml = aiBtn.innerHTML;
        aiBtn.textContent = '…';
        aiBtn.disabled = true;
        manageLlmRecentLogs = [];
        classifySingleChannelWithLlm(chId, false, { index: 1, total: 1, isSingle: true }).finally(() => {
          aiBtn.innerHTML = origHtml;
          aiBtn.disabled = false;
        });
        return;
      }
      const clearBtn = e.target.closest('[data-assist-clear-ch]');
      if (clearBtn) {
        e.stopPropagation();
        const chId = clearBtn.getAttribute('data-assist-clear-ch');
        if (chId) clearChannelAssistData(chId);
        return;
      }
      const remBtn = e.target.closest('[data-manage-remove-ch]');
      if (remBtn) {
        const chId = remBtn.getAttribute('data-manage-remove-ch');
        if (chId) {
          setTimeout(() => {
            const stillInFolder = Array.isArray(folders) && folders.some(f => Array.isArray(f.channelIds) && f.channelIds.includes(chId));
            if (!stillInFolder && isChannelFolderLocked(chId)) {
              setChannelFolderLocked(chId, false, false);
            }
          }, 0);
        }
      }
    });
    manageTbodyLock.addEventListener('input', (e) => {
      const nfInp = e.target.closest('[data-assist-newfolder-input]');
      if (!nfInp) return;
      const chId = nfInp.getAttribute('data-assist-newfolder-input');
      const m = assistScanByChannel.get(chId);
      if (m && m.newFolderSuggested) {
        const val = nfInp.value.trim().replace(/^\/+|\/+$/g, '');
        m.proposedFolderPath = val;
        m.folderPath = val;
      }
    });
  }

  function clearChannelAssistData(chId) {
    if (!chId) return;
    assistScanByChannel.delete(chId);
    assistScanMatches = assistScanMatches.filter(x => x.channelId !== chId);
    if (assistAppliedScanMap && assistAppliedScanMap[chId]) delete assistAppliedScanMap[chId];
    if (assistAiResults && assistAiResults[chId]) delete assistAiResults[chId];
    if (assistChannelFeatures && assistChannelFeatures[chId]) delete assistChannelFeatures[chId];
    assistClearedMap[chId] = Date.now();
    saveAssistClearedMap(true);
    saveAssistScanResults();
    saveAssistAiResults();
    saveAssistChannelFeatures();
    renderAssistScanResults();
    const ch = subscribedChannels.find(c => c.id === chId) || findChannelInfo(chId);
    const chTitle = (ch && ch.title) || chId;
    showToast(`「${chTitle}」のAI判定・単語データをクリアしました（次回AI判定時に最新情報を再取得します）`);
  }

  // 設定 > 登録補助インポート & ロック設定イベント
  const settingsAssistAutoLockToggle = document.getElementById('settingsAssistAutoLockToggle');
  if (settingsAssistAutoLockToggle) {
    settingsAssistAutoLockToggle.checked = assistSettings.autoLockOnManualMove !== false;
    settingsAssistAutoLockToggle.addEventListener('change', (e) => {
      assistSettings.autoLockOnManualMove = !!e.target.checked;
      saveAssistSettings();
      showToast(assistSettings.autoLockOnManualMove ? '手動移動時の自動固定をONにしました' : '手動移動時の自動固定をOFFにしました');
    });
  }

  const settingsAssistUnlockAllBtn = document.getElementById('settingsAssistUnlockAllBtn');
  if (settingsAssistUnlockAllBtn) {
    settingsAssistUnlockAllBtn.addEventListener('click', () => {
      const cnt = Array.isArray(assistSettings.lockedChannelIds) ? assistSettings.lockedChannelIds.length : 0;
      if (cnt === 0) { showToast('固定中のチャンネルはありません'); return; }
      assistSettings.lockedChannelIds = [];
      saveAssistSettings();
      renderAssistImportStatus();
      if (typeof renderManageChannelTable === 'function') renderManageChannelTable();
      showToast(`${cnt} チャンネルの固定を解除しました`);
    });
  }

  const settingsAssistImportBundledBtn = document.getElementById('settingsAssistImportBundledBtn');
  if (settingsAssistImportBundledBtn) {
    settingsAssistImportBundledBtn.addEventListener('click', async () => {
      if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.getURL) {
        showToast('拡張機能環境でのみ同梱フォルダを読み込めます');
        return;
      }
      try {
        const [fRes, cRes] = await Promise.all([
          fetch(chrome.runtime.getURL('data/classifier_folders.json')).catch(() => null),
          fetch(chrome.runtime.getURL('data/classifier_result.csv')).catch(() => null)
        ]);
        const foldersJsonText = fRes && fRes.ok ? await fRes.text() : '';
        const resultCsvText = cRes && cRes.ok ? await cRes.text() : '';
        if (!foldersJsonText && !resultCsvText) {
          showToast('同梱ファイルが見つかりませんでした');
          return;
        }
        importClassifierData({ foldersJsonText, resultCsvText });
      } catch (err) {
        showToast('同梱ファイルの読み込みに失敗しました');
      }
    });
  }

  const settingsAssistImportFilesBtn = document.getElementById('settingsAssistImportFilesBtn');
  const settingsAssistImportFileInput = document.getElementById('settingsAssistImportFileInput');
  if (settingsAssistImportFilesBtn && settingsAssistImportFileInput) {
    settingsAssistImportFilesBtn.addEventListener('click', () => settingsAssistImportFileInput.click());
    settingsAssistImportFileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      let foldersJsonText = '';
      let resultCsvText = '';
      for (const file of files) {
        const name = (file.name || '').toLowerCase();
        const txt = await file.text();
        if (name.endsWith('.json')) foldersJsonText = txt;
        else if (name.endsWith('.csv')) resultCsvText = txt;
      }
      if (foldersJsonText || resultCsvText) {
        importClassifierData({ foldersJsonText, resultCsvText });
      }
      e.target.value = '';
    });
  }

  // =====================================================================
  // ローカル LLM (Ollama) 連携
  // =====================================================================
  const LOCAL_LLM_SETTINGS_KEY = 'tubeFolio_local_llm_settings';
  const LLM_SCORE_RANGE_OPTIONS = ['unassigned', '0-10', '11-20', '21-30', '31-40', '41-50', '51-60', '61-70', '71-80', '81-90', '91-100', 'all'];
  const LLM_LOCK_FILTER_OPTIONS = ['unlocked', 'locked', 'all'];
  let localLlmSettings = { endpoint: 'http://127.0.0.1:11434', model: '', scoreThreshold: 'unassigned', lockFilter: 'unlocked', includeJudged: false };
  let localLlmModelsLoaded = false;
  let localLlmBatchRunning = false;
  let localLlmBatchStopRequested = false;
  let manageLlmRecentLogs = [];
  let activeLlmStreamPort = null;
  let activeLlmElapsedTimer = null;

  function truncateLlmPreviewText(text, maxLen = 40) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.length > maxLen ? `${s.slice(0, maxLen)}…` : s;
  }

  function updateLlmLivePanel({
    visible = true,
    statusText = '',
    phaseText = '',
    phaseTone = 'running',
    model = '',
    current = 0,
    total = 0,
    channelTitle = '',
    payload = null
  } = {}) {
    const panel = document.getElementById('manageLlmLivePanel');
    if (!panel) return;
    if (!visible) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');

    const statusEl = document.getElementById('manageLlmLiveStatus');
    const modelEl = document.getElementById('manageLlmLiveModel');
    const phaseEl = document.getElementById('manageLlmLivePhase');
    const barEl = document.getElementById('manageLlmLiveProgressBar');
    const chEl = document.getElementById('manageLlmLiveChannel');
    const sentEl = document.getElementById('manageLlmLiveSentData');
    const recentEl = document.getElementById('manageLlmLiveRecent');

    if (statusEl && statusText) statusEl.textContent = statusText;
    if (modelEl) modelEl.textContent = model || localLlmSettings.model || '-';
    if (phaseEl) {
      phaseEl.textContent = phaseText || '';
      const toneClassMap = {
        info: 'px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-medium',
        running: 'px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-medium',
        done: 'px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium',
        error: 'px-1.5 py-0.5 rounded bg-red-500/15 text-red-700 dark:text-red-300 text-[10px] font-medium'
      };
      phaseEl.className = toneClassMap[phaseTone] || toneClassMap.running;
    }
    if (barEl && total > 0) {
      const pct = Math.min(100, Math.max(0, Math.round((current / total) * 100)));
      barEl.style.width = `${pct}%`;
    }
    if (chEl && channelTitle !== undefined) {
      chEl.textContent = channelTitle || '-';
    }
    if (sentEl) {
      if (payload) {
        const descLine = payload.descriptionLength > 0
          ? `${payload.descriptionLength}文字「${escapeHtml(truncateLlmPreviewText(payload.descriptionPreview, 44))}」`
          : 'なし';
        const wordsPreview = payload.topWords.length > 0
          ? `${payload.topWords.length}件（${payload.topWords.slice(0, 8).map(w => escapeHtml(w)).join(' / ')}${payload.topWords.length > 8 ? ' …' : ''}）`
          : 'なし';
        const titlesPreview = payload.titles.length > 0
          ? `計${payload.titles.length}件（動画${payload.videoCount} / Short${payload.shortCount} / LIVE${payload.liveCount}）: ${payload.titles.slice(0, 3).map(t => `「${escapeHtml(truncateLlmPreviewText(t, 24))}」`).join(' ')}${payload.titles.length > 3 ? ' …' : ''}`
          : 'なし';
        const hintsPreview = Array.isArray(payload.keywordHints) && payload.keywordHints.length > 0
          ? `${payload.keywordHints.length}件（${payload.keywordHints.map(h => `${escapeHtml(h.folderPath)}(${Number(h.score) || 0}pt)`).join(' / ')}）`
          : 'なし';
        sentEl.innerHTML = [
          `<div><span class="text-lenval-muted dark:text-stone-400">送信データ:</span> 候補フォルダ ${payload.folderCount}件（うちキーワード付き ${payload.folderWithKwCount || 0}件） ・ 説明欄 ${descLine}</div>`,
          `<div><span class="text-lenval-muted dark:text-stone-400">登録補助一致ヒント:</span> ${hintsPreview}</div>`,
          `<div><span class="text-lenval-muted dark:text-stone-400">頻出単語:</span> ${wordsPreview}</div>`,
          `<div><span class="text-lenval-muted dark:text-stone-400">動画タイトル:</span> ${titlesPreview}</div>`
        ].join('');
      } else {
        sentEl.innerHTML = '<div class="text-lenval-muted dark:text-stone-400">チャンネルの最新動画・説明欄・頻出単語を準備しています…</div>';
      }
    }
    if (recentEl) {
      if (manageLlmRecentLogs.length === 0) {
        recentEl.innerHTML = '';
      } else {
        recentEl.innerHTML = manageLlmRecentLogs.map((item) => {
          const badge = item.status === 'matched'
            ? '<span class="text-emerald-600 dark:text-emerald-400 font-semibold">✓</span>'
            : (item.status === 'new_folder'
              ? '<span class="text-violet-600 dark:text-violet-400 font-semibold">＋</span>'
              : (item.status === 'error'
                ? '<span class="text-red-600 dark:text-red-400 font-semibold">!</span>'
                : '<span class="text-stone-500 dark:text-stone-400 font-semibold">-</span>'));
          const reasonText = item.reason ? ` <span class="text-lenval-muted dark:text-stone-400">(${escapeHtml(item.reason)})</span>` : '';
          return `<div class="break-words leading-relaxed">${badge} <span class="font-medium text-lenval-dark dark:text-stone-200">${escapeHtml(item.channelTitle)}</span> → <span class="text-amber-700 dark:text-amber-300">${escapeHtml(item.folderLabel)}</span>${reasonText}</div>`;
        }).join('');
      }
    }
  }

  const manageLlmLiveCloseBtn = document.getElementById('manageLlmLiveCloseBtn');
  if (manageLlmLiveCloseBtn) {
    manageLlmLiveCloseBtn.addEventListener('click', () => updateLlmLivePanel({ visible: false }));
  }

  const manageLlmLivePromptToggleBtn = document.getElementById('manageLlmLivePromptToggleBtn');
  if (manageLlmLivePromptToggleBtn) {
    manageLlmLivePromptToggleBtn.addEventListener('click', () => {
      const box = document.getElementById('manageLlmLivePromptBox');
      if (!box) return;
      const willShow = box.classList.contains('hidden');
      box.classList.toggle('hidden', !willShow);
      manageLlmLivePromptToggleBtn.textContent = willShow ? '送信プロンプトを隠す' : '送信プロンプトを見る';
    });
  }

  function updateLlmStreamView({
    thinkingText = '',
    contentText = '',
    metaText,
    promptText,
    timerText,
    phaseText,
    phaseTone = 'running'
  } = {}) {
    if (timerText !== undefined) {
      const timerEl = document.getElementById('manageLlmLiveTimer');
      if (timerEl) timerEl.textContent = timerText;
    }
    if (phaseText) {
      const phaseEl = document.getElementById('manageLlmLivePhase');
      if (phaseEl) {
        phaseEl.textContent = phaseText;
        const toneClassMap = {
          info: 'px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-medium',
          running: 'px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-medium',
          done: 'px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium',
          error: 'px-1.5 py-0.5 rounded bg-red-500/15 text-red-700 dark:text-red-300 text-[10px] font-medium'
        };
        phaseEl.className = toneClassMap[phaseTone] || toneClassMap.running;
      }
    }
    if (metaText !== undefined) {
      const metaEl = document.getElementById('manageLlmLiveStreamMeta');
      if (metaEl) metaEl.textContent = metaText;
    }
    if (promptText !== undefined) {
      const promptEl = document.getElementById('manageLlmLivePromptBox');
      if (promptEl) promptEl.textContent = promptText;
    }
    const streamEl = document.getElementById('manageLlmLiveStreamText');
    if (streamEl) {
      if (thinkingText && contentText) {
        streamEl.textContent = `[思考]\n${thinkingText}\n\n[回答JSON]\n${contentText}`;
      } else if (thinkingText) {
        streamEl.textContent = `[思考]\n${thinkingText}`;
      } else if (contentText) {
        streamEl.textContent = `[回答JSON]\n${contentText}`;
      } else {
        streamEl.textContent = 'モデル応答待機中…';
      }
      streamEl.scrollTop = streamEl.scrollHeight;
    }
  }

  try {
    const rawLlm = JSON.parse(localStorage.getItem(LOCAL_LLM_SETTINGS_KEY) || 'null');
    if (rawLlm && typeof rawLlm === 'object') {
      if (typeof rawLlm.endpoint === 'string' && rawLlm.endpoint.trim()) localLlmSettings.endpoint = rawLlm.endpoint.trim();
      if (typeof rawLlm.model === 'string') localLlmSettings.model = rawLlm.model;
      if (typeof rawLlm.scoreThreshold === 'string' && LLM_SCORE_RANGE_OPTIONS.includes(rawLlm.scoreThreshold)) {
        localLlmSettings.scoreThreshold = rawLlm.scoreThreshold;
      }
      if (typeof rawLlm.lockFilter === 'string' && LLM_LOCK_FILTER_OPTIONS.includes(rawLlm.lockFilter)) {
        localLlmSettings.lockFilter = rawLlm.lockFilter;
      }
      if (typeof rawLlm.includeJudged === 'boolean') {
        localLlmSettings.includeJudged = rawLlm.includeJudged;
      }
    }
  } catch (_) {}

  function saveLocalLlmSettings(shouldSync = true) {
    try { localStorage.setItem(LOCAL_LLM_SETTINGS_KEY, JSON.stringify(localLlmSettings)); } catch (_) {}
    if (shouldSync && typeof scheduleDriveSync === 'function') scheduleDriveSync('generalSettings');
  }

  function loadOllamaModels(showFeedback = false) {
    const sel = document.getElementById('manageLlmModelSelect');
    const epInp = document.getElementById('manageLlmEndpointInput');
    if (epInp && epInp.value !== localLlmSettings.endpoint) epInp.value = localLlmSettings.endpoint;
    if (!sel || !isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) return Promise.resolve([]);
    if (!showFeedback && localLlmModelsLoaded && sel.options.length > 0 && sel.value) {
      return Promise.resolve(Array.from(sel.options).map(o => o.value));
    }
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: 'OLLAMA_LIST_MODELS', endpoint: localLlmSettings.endpoint }, (res) => {
        if (chrome.runtime.lastError || !res || !res.success || !Array.isArray(res.models) || res.models.length === 0) {
          sel.innerHTML = '<option value="">Ollama未接続</option>';
          localLlmModelsLoaded = false;
          if (showFeedback) showToast('Ollama に接続できませんでした（起動確認してください）');
          resolve([]);
          return;
        }
        localLlmModelsLoaded = true;
        if (!localLlmSettings.model || !res.models.includes(localLlmSettings.model)) {
          const preferred = res.models.find(m => /e2b|mini|3b|4b|7b|8b/i.test(m)) || res.models[0];
          localLlmSettings.model = preferred;
          saveLocalLlmSettings(false);
        }
        sel.innerHTML = res.models.map(m => `<option value="${escapeHtml(m)}"${m === localLlmSettings.model ? ' selected' : ''}>${escapeHtml(m)}</option>`).join('');
        if (showFeedback) showToast(`Ollama モデルを ${res.models.length} 件読み込みました`);
        resolve(res.models);
      });
    });
  }

  function resolveFolderByAiPath(aiFolderStr) {
    const raw = String(aiFolderStr || '').trim();
    if (!raw || raw === '未分類') return null;
    const exact = folders.find(f => getFolderFullPath(f.id) === raw);
    if (exact) return exact;
    const lastSeg = raw.split('/').pop().trim();
    return folders.find(f => f.name === raw || f.name === lastSeg) || null;
  }

  function ensureFolderByPath(rawPath) {
    const segs = String(rawPath || '')
      .split('/')
      .map(s => s.trim())
      .filter(Boolean);
    if (segs.length === 0) return null;
    let parentId = null;
    let targetFolder = null;
    for (const seg of segs) {
      let existing = folders.find(f => (f.parentId || null) === parentId && f.name === seg);
      if (!existing) {
        existing = {
          id: genFolderId(),
          name: seg,
          parentId,
          color: '#10B981',
          icon: 'folder',
          iconImage: null,
          channelIds: [],
          createdAt: new Date().toISOString()
        };
        folders.push(existing);
      }
      parentId = existing.id;
      targetFolder = existing;
    }
    return targetFolder;
  }

  async function classifySingleChannelWithLlm(chId, silent = false, batchCtx = null) {
    if (!chId) return false;
    if (!isExtensionEnv || !chrome.runtime || !chrome.runtime.sendMessage) {
      if (!silent) showToast('Chrome拡張機能環境でのみ利用できます');
      return false;
    }
    if (!localLlmSettings.model) {
      await loadOllamaModels(false);
    }
    if (!localLlmSettings.model) {
      if (!silent) showToast('Ollama モデルが見つかりません');
      return false;
    }
    const curIdx = batchCtx ? batchCtx.index : 1;
    const totalCnt = batchCtx ? batchCtx.total : 1;
    const isSingle = !batchCtx || !!batchCtx.isSingle;
    const statusBase = !isSingle ? `✨ AI判定中 ${curIdx} / ${totalCnt}` : '✨ AI判定中';

    const ch = subscribedChannels.find(c => c.id === chId) || findChannelInfo(chId) || { id: chId, title: chId };
    const clearedAtForAi = (typeof assistClearedMap === 'object' && assistClearedMap) ? (Number(assistClearedMap[chId]) || 0) : 0;
    const cachedInsForAi = channelInsightsCache[chId] || null;
    const needRefreshForAi = !cachedInsForAi || !assistChannelFeatures[chId] || (clearedAtForAi > 0 && (Number(cachedInsForAi.fetchedAt) || 0) <= clearedAtForAi);
    if (needRefreshForAi && !(batchCtx && batchCtx.skipInsightFetch)) {
      updateLlmLivePanel({
        visible: true,
        statusText: statusBase,
        phaseText: 'チャンネル情報取得中...',
        phaseTone: 'info',
        model: localLlmSettings.model,
        current: curIdx,
        total: totalCnt,
        channelTitle: ch.title,
        payload: null
      });
      await new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'FETCH_CHANNEL_INSIGHTS', channelId: chId, channelTitle: ch.title, force: false }, (res) => {
          if (res && res.success && res.insight) { channelInsightsCache[chId] = res.insight; clearedInsightSkipHoverIds.delete(chId); }
          resolve();
        });
      });
    }
    const ins = channelInsightsCache[chId] || null;
    const videoTitles = (ins && ins.items && Array.isArray(ins.items.video) ? ins.items.video.slice(0, 6).map(v => v.title) : []).filter(Boolean);
    const shortTitles = (ins && ins.items && Array.isArray(ins.items.short) ? ins.items.short.slice(0, 4).map(v => v.title) : []).filter(Boolean);
    const liveTitles = (ins && ins.items && Array.isArray(ins.items.live) ? ins.items.live.slice(0, 4).map(v => v.title) : []).filter(Boolean);
    const titles = [...videoTitles, ...shortTitles, ...liveTitles];
    const activeKwFolders = folders.filter(f => assistSettings && assistSettings.folderKeywords && Array.isArray(assistSettings.folderKeywords[f.id]) && assistSettings.folderKeywords[f.id].length > 0);
    const scanScored = typeof scoreChannelAgainstFolders === 'function'
      ? scoreChannelAgainstFolders(ch, activeKwFolders)
      : { best: null, topWords: [], keywordHints: [] };
    const feat = assistChannelFeatures[chId] || null;
    const topWords = (Array.isArray(scanScored.topWords) && scanScored.topWords.length > 0)
      ? scanScored.topWords
      : ((feat && Array.isArray(feat.topWords) && feat.topWords.length > 0)
        ? feat.topWords
        : (ins ? extractQuickTopWordsFromInsight(ch, ins) : []));
    if (topWords.length > 0) {
      assistChannelFeatures[chId] = { topWords, matchedKeywords: [], csvFolder: '', csvScore: 0, updatedAt: Date.now() };
      if (!silent && typeof saveAssistChannelFeatures === 'function') saveAssistChannelFeatures();
    }
    const keywordHints = Array.isArray(scanScored.keywordHints) ? scanScored.keywordHints : [];
    const desc = (ins && ins.description) || '';
    const orderedFolders = getOrderedFolderTreeList();
    const folderPaths = orderedFolders.map(({ folder: f }) => getFolderFullPath(f.id));
    const folderDefs = orderedFolders.map(({ folder: f }) => ({
      path: getFolderFullPath(f.id),
      keywords: (assistSettings && assistSettings.folderKeywords && Array.isArray(assistSettings.folderKeywords[f.id]))
        ? assistSettings.folderKeywords[f.id].slice(0, 20)
        : []
    }));
    const folderWithKwCount = folderDefs.filter(d => d.keywords.length > 0).length;

    const payloadInfo = {
      folderCount: folderPaths.length,
      folderWithKwCount,
      keywordHints,
      descriptionLength: String(desc).length,
      descriptionPreview: String(desc).slice(0, 80),
      topWords: Array.isArray(topWords) ? topWords : [],
      titles,
      videoCount: videoTitles.length,
      shortCount: shortTitles.length,
      liveCount: liveTitles.length
    };
    updateLlmLivePanel({
      visible: true,
      statusText: statusBase,
      phaseText: 'AIへ送信・推論中...',
      phaseTone: 'running',
      model: localLlmSettings.model,
      current: curIdx,
      total: totalCnt,
      channelTitle: ch.title,
      payload: payloadInfo
    });

    updateLlmStreamView({
      thinkingText: '',
      contentText: '',
      metaText: '',
      promptText: '',
      timerText: '0.0秒'
    });

    const res = await new Promise((resolve) => {
      let settled = false;
      let thinkingBuf = '';
      let contentBuf = '';
      const startedAt = Date.now();

      if (activeLlmElapsedTimer) {
        clearInterval(activeLlmElapsedTimer);
        activeLlmElapsedTimer = null;
      }
      activeLlmElapsedTimer = setInterval(() => {
        const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
        const timerEl = document.getElementById('manageLlmLiveTimer');
        if (timerEl) timerEl.textContent = `${sec}秒`;
      }, 100);

      const finish = (result) => {
        if (settled) return;
        settled = true;
        if (activeLlmElapsedTimer) {
          clearInterval(activeLlmElapsedTimer);
          activeLlmElapsedTimer = null;
        }
        if (activeLlmStreamPort === port) activeLlmStreamPort = null;
        try { port.disconnect(); } catch (_) {}
        resolve(result);
      };

      let port = null;
      try {
        port = chrome.runtime.connect({ name: 'ollama_classify_stream' });
        activeLlmStreamPort = port;
      } catch (err) {
        finish({ success: false, error: err?.message || 'Port接続エラー' });
        return;
      }

      port.onDisconnect.addListener(() => {
        if (localLlmBatchStopRequested) {
          finish({ success: false, aborted: true, error: '中断されました' });
        } else {
          finish({ success: false, aborted: false, error: '推論中に接続が切断されました（モデル応答タイムアウト）' });
        }
      });

      port.onMessage.addListener((msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'ping') return;
        if (msg.type === 'prompt') {
          updateLlmStreamView({
            thinkingText: thinkingBuf,
            contentText: contentBuf,
            promptText: `【System】\n${msg.systemPrompt || ''}\n\n【User】\n${msg.userPrompt || ''}`
          });
        } else if (msg.type === 'delta') {
          thinkingBuf += msg.thinkingDelta || '';
          contentBuf += msg.contentDelta || '';
          const phaseText = msg.contentDelta
            ? 'JSON回答を生成中...'
            : (thinkingBuf ? 'AI思考中...' : 'AIへ送信・推論中...');
          const metaText = `思考 ${thinkingBuf.length}文字 / 出力 ${contentBuf.length}文字`;
          updateLlmStreamView({
            thinkingText: thinkingBuf,
            contentText: contentBuf,
            metaText,
            phaseText,
            phaseTone: 'running'
          });
        } else if (msg.type === 'result') {
          const sec = ((Date.now() - startedAt) / 1000).toFixed(1);
          const tps = msg.stats && msg.stats.tokensPerSec ? ` ・ ${msg.stats.tokensPerSec} tok/s` : '';
          updateLlmStreamView({
            thinkingText: thinkingBuf || msg.thinking || '',
            contentText: contentBuf || msg.rawContent || '',
            timerText: `${sec}秒${tps}`
          });
          finish(msg);
        }
      });

      try {
        port.postMessage({
          action: 'START',
          endpoint: localLlmSettings.endpoint,
          model: localLlmSettings.model,
          channel: { title: ch.title, description: desc, titles, topWords },
          folderPaths,
          folderDefs,
          keywordHints
        });
      } catch (err) {
        finish({ success: false, error: err?.message || '送信エラー' });
      }
    });

    if (!res || !res.success) {
      if (res && res.aborted) return false;
      const errMsg = (res && res.error) || 'エラー';
      manageLlmRecentLogs.unshift({ channelTitle: ch.title, status: 'error', folderLabel: '失敗', reason: errMsg });
      if (manageLlmRecentLogs.length > 3) manageLlmRecentLogs.length = 3;
      if (isSingle) {
        updateLlmLivePanel({
          visible: true,
          statusText: '⚠ AI判定失敗',
          phaseText: 'エラー',
          phaseTone: 'error',
          model: localLlmSettings.model,
          current: 1,
          total: 1,
          channelTitle: ch.title,
          payload: payloadInfo
        });
      }
      if (!silent) showToast(`AI判定失敗: ${errMsg}`);
      return false;
    }

    const matchedFolder = resolveFolderByAiPath(res.folder);
    const aiScore = Math.min(100, Math.max(0, Math.round(Number(res.score) || 0)));
    const scanHits = (scanScored && scanScored.best && Array.isArray(scanScored.best.hits)) ? scanScored.best.hits : [];
    const now = Date.now();
    if (!matchedFolder) {
      const proposedPath = String(res.folder || '').trim().replace(/^\/+|\/+$/g, '');
      if (proposedPath && proposedPath !== '未分類') {
        const proposedName = proposedPath.split('/').pop().trim();
        assistAiResults[chId] = {
          folderId: '',
          folderName: proposedName,
          folderPath: proposedPath,
          newFolder: true,
          score: aiScore,
          reason: res.reason || '',
          status: 'new_folder',
          model: localLlmSettings.model,
          evaluatedAt: now
        };
        saveAssistAiResults(silent);

        manageLlmRecentLogs.unshift({
          channelTitle: ch.title,
          status: 'new_folder',
          folderLabel: `＋ 新規提案: ${proposedPath} [${aiScore}pt]`,
          reason: res.reason || ''
        });
        if (manageLlmRecentLogs.length > 3) manageLlmRecentLogs.length = 3;
        if (isSingle) {
          updateLlmLivePanel({
            visible: true,
            statusText: '✅ AI判定完了',
            phaseText: '新規フォルダ提案',
            phaseTone: 'done',
            model: localLlmSettings.model,
            current: 1,
            total: 1,
            channelTitle: ch.title,
            payload: payloadInfo
          });
        }

        const belong = folders.filter(f => f.channelIds.includes(chId));
        if (assistAppliedScanMap && assistAppliedScanMap[chId]) delete assistAppliedScanMap[chId];
        assistScanByChannel.set(chId, {
          channelId: chId,
          channelTitle: ch.title,
          kind: belong.length === 0 ? 'new' : 'move',
          currentLabel: belong.length === 0 ? '未分類' : belong.map(f => getFolderFullPath(f.id)).join(', '),
          folderId: '',
          folderPath: proposedPath,
          proposedFolderPath: proposedPath,
          newFolderSuggested: true,
          folderColor: '#8B5CF6',
          score: aiScore,
          hits: scanHits,
          topWords,
          aiReason: res.reason || '',
          aiSuggested: true,
          skipped: false,
          updatedAt: now
        });
        saveAssistScanResults(silent);
        if (!silent) {
          renderAssistScanResults();
          showToast(`✨ AI新規フォルダ提案: 「${proposedPath}」（${aiScore}pt）`);
        }
        return true;
      }

      assistAiResults[chId] = {
        folderId: '',
        folderName: res.folder || '未分類',
        folderPath: '',
        reason: res.reason || '',
        status: 'unassigned',
        model: localLlmSettings.model,
        evaluatedAt: now
      };
      saveAssistAiResults(silent);
      manageLlmRecentLogs.unshift({
        channelTitle: ch.title,
        status: 'unassigned',
        folderLabel: res.folder || '未分類',
        reason: res.reason || '該当フォルダなし'
      });
      if (manageLlmRecentLogs.length > 3) manageLlmRecentLogs.length = 3;
      if (isSingle) {
        updateLlmLivePanel({
          visible: true,
          statusText: '✅ AI判定完了',
          phaseText: '判定完了',
          phaseTone: 'done',
          model: localLlmSettings.model,
          current: 1,
          total: 1,
          channelTitle: ch.title,
          payload: payloadInfo
        });
      }
      if (!silent) showToast(`AI判定: 「${res.folder || '未分類'}」（該当フォルダなし）`);
      return false;
    }

    const matchedPath = getFolderFullPath(matchedFolder.id);
    assistAiResults[chId] = {
      folderId: matchedFolder.id,
      folderName: matchedFolder.name,
      folderPath: matchedPath,
      score: aiScore,
      reason: res.reason || '',
      status: 'matched',
      model: localLlmSettings.model,
      evaluatedAt: now
    };
    saveAssistAiResults(silent);

    manageLlmRecentLogs.unshift({
      channelTitle: ch.title,
      status: 'matched',
      folderLabel: `${matchedPath} [${aiScore}pt]`,
      reason: res.reason || ''
    });
    if (manageLlmRecentLogs.length > 3) manageLlmRecentLogs.length = 3;
    if (isSingle) {
      updateLlmLivePanel({
        visible: true,
        statusText: '✅ AI判定完了',
        phaseText: '判定完了',
        phaseTone: 'done',
        model: localLlmSettings.model,
        current: 1,
        total: 1,
        channelTitle: ch.title,
        payload: payloadInfo
      });
    }

    const belong = folders.filter(f => f.channelIds.includes(chId));
    if (assistAppliedScanMap && assistAppliedScanMap[chId]) delete assistAppliedScanMap[chId];
    assistScanByChannel.set(chId, {
      channelId: chId,
      channelTitle: ch.title,
      kind: belong.length === 0 ? 'new' : 'move',
      currentLabel: belong.length === 0 ? '未分類' : belong.map(f => getFolderFullPath(f.id)).join(', '),
      folderId: matchedFolder.id,
      folderPath: getFolderFullPath(matchedFolder.id),
      folderColor: matchedFolder.color,
      score: aiScore,
      hits: scanHits,
      topWords,
      aiReason: res.reason || '',
      aiSuggested: true,
      skipped: false,
      updatedAt: now
    });
    saveAssistScanResults(silent);
    if (!silent) {
      renderAssistScanResults();
      showToast(`✨ AI提案: 「${getFolderFullPath(matchedFolder.id)}」`);
    }
    return true;
  }

  const manageLlmModelSelect = document.getElementById('manageLlmModelSelect');
  if (manageLlmModelSelect) {
    manageLlmModelSelect.addEventListener('change', (e) => {
      localLlmSettings.model = e.target.value || '';
      saveLocalLlmSettings();
    });
  }
  const manageLlmScoreThresholdSelect = document.getElementById('manageLlmScoreThresholdSelect');
  if (manageLlmScoreThresholdSelect) {
    manageLlmScoreThresholdSelect.value = localLlmSettings.scoreThreshold || 'unassigned';
    manageLlmScoreThresholdSelect.addEventListener('change', (e) => {
      localLlmSettings.scoreThreshold = e.target.value || 'unassigned';
      saveLocalLlmSettings();
      updateLlmBatchBtnLabel();
    });
  }
  const manageLlmLockFilterSelect = document.getElementById('manageLlmLockFilterSelect');
  if (manageLlmLockFilterSelect) {
    manageLlmLockFilterSelect.value = localLlmSettings.lockFilter || 'unlocked';
    manageLlmLockFilterSelect.addEventListener('change', (e) => {
      localLlmSettings.lockFilter = e.target.value || 'unlocked';
      saveLocalLlmSettings();
      updateLlmBatchBtnLabel();
    });
  }
  const manageLlmRejudgeCb = document.getElementById('manageLlmRejudgeCb');
  if (manageLlmRejudgeCb) {
    manageLlmRejudgeCb.checked = !!localLlmSettings.includeJudged;
    manageLlmRejudgeCb.addEventListener('change', (e) => {
      localLlmSettings.includeJudged = !!e.target.checked;
      saveLocalLlmSettings();
      updateLlmBatchBtnLabel();
    });
  }
  const manageLlmEndpointInput = document.getElementById('manageLlmEndpointInput');
  if (manageLlmEndpointInput) {
    manageLlmEndpointInput.value = localLlmSettings.endpoint;
    manageLlmEndpointInput.addEventListener('change', (e) => {
      localLlmSettings.endpoint = (e.target.value || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
      saveLocalLlmSettings();
      loadOllamaModels(true);
    });
  }
  const manageLlmRefreshBtn = document.getElementById('manageLlmRefreshBtn');
  if (manageLlmRefreshBtn) {
    manageLlmRefreshBtn.addEventListener('click', () => loadOllamaModels(true));
  }

  function getLlmBatchTargets() {
    const thresholdSel = document.getElementById('manageLlmScoreThresholdSelect');
    const lockSel = document.getElementById('manageLlmLockFilterSelect');
    const rejudgeCb = document.getElementById('manageLlmRejudgeCb');
    const thresholdVal = (thresholdSel && thresholdSel.value) || localLlmSettings.scoreThreshold || 'unassigned';
    const lockVal = (lockSel && lockSel.value) || localLlmSettings.lockFilter || 'unlocked';
    const includeJudged = rejudgeCb ? !!rejudgeCb.checked : !!localLlmSettings.includeJudged;

    const assignedSet = new Set();
    (Array.isArray(folders) ? folders : []).forEach((f) => {
      if (f && Array.isArray(f.channelIds)) {
        f.channelIds.forEach(id => assignedSet.add(id));
      }
    });

    const isUnassignedMode = thresholdVal === 'unassigned';
    const isAll = thresholdVal === 'all';
    const [minS, maxS] = (!isUnassignedMode && !isAll && thresholdVal.includes('-'))
      ? thresholdVal.split('-').map(Number)
      : [0, Infinity];

    const filtered = getFilteredManageChannels().filter((ch) => {
      if (!ch || !ch.id) return false;
      const locked = isChannelFolderLocked(ch.id);
      if (lockVal === 'unlocked' && locked) return false;
      if (lockVal === 'locked' && !locked) return false;

      if (!includeJudged) {
        if (assistAiResults && assistAiResults[ch.id]) return false;
        const cand = assistScanByChannel.get(ch.id);
        if (cand && (cand.aiSuggested || cand.skipped)) return false;
      }

      if (isUnassignedMode) return !assignedSet.has(ch.id);
      if (isAll) return true;
      const cand = assistScanByChannel.get(ch.id);
      if (!cand) return minS === 0;
      const sc = Number(cand.score) || 0;
      return sc >= minS && sc <= maxS;
    });

    // 未分類（未所属）チャンネルを常に先頭へ優先配置する
    return filtered.sort((a, b) => {
      const aUn = assignedSet.has(a.id) ? 1 : 0;
      const bUn = assignedSet.has(b.id) ? 1 : 0;
      return aUn - bUn;
    });
  }

  function updateLlmBatchBtnLabel() {
    const btn = document.getElementById('manageLlmBatchBtn');
    if (!btn || localLlmBatchRunning) return;
    const cnt = getLlmBatchTargets().length;
    btn.textContent = `✨ AI判定 (${cnt}件)`;
  }

  const manageLlmBatchBtn = document.getElementById('manageLlmBatchBtn');
  if (manageLlmBatchBtn) {
    manageLlmBatchBtn.addEventListener('click', async () => {
      if (localLlmBatchRunning) {
        localLlmBatchStopRequested = true;
        if (activeLlmStreamPort) {
          try { activeLlmStreamPort.disconnect(); } catch (_) {}
          activeLlmStreamPort = null;
        }
        return;
      }
      await loadOllamaModels(false);
      if (!localLlmSettings.model) {
        showToast('Ollama に接続できませんでした（起動確認してください）');
        return;
      }
      const targets = getLlmBatchTargets();
      if (targets.length === 0) {
        const thresholdSel = document.getElementById('manageLlmScoreThresholdSelect');
        const condLabel = (thresholdSel && thresholdSel.selectedOptions && thresholdSel.selectedOptions[0])
          ? thresholdSel.selectedOptions[0].textContent
          : (localLlmSettings.scoreThreshold || '未分類');
        showToast(`AI判定の対象（${condLabel}）がありません`);
        return;
      }
      localLlmBatchRunning = true;
      localLlmBatchStopRequested = false;
      manageLlmRecentLogs = [];
      manageLlmBatchBtn.textContent = '停止';
      const progEl = document.getElementById('manageAssistProgress');

      // 10チャンネル毎に「情報取得 → AI判定 → 保存・画面反映」を繰り返す
      const CHUNK_SIZE = 10;
      let okCount = 0;
      let processedCount = 0;
      let consecutiveErrorCount = 0;
      let stoppedByError = false;

      for (let chunkStart = 0; chunkStart < targets.length; chunkStart += CHUNK_SIZE) {
        if (localLlmBatchStopRequested || stoppedByError) break;
        const chunk = targets.slice(chunkStart, chunkStart + CHUNK_SIZE);
        const chunkEnd = chunkStart + chunk.length;

        // チャンク内フェーズ1: 未取得・クリア済みチャンネルの情報取得
        const needFetch = chunk.filter((ch) => {
          const ins = channelInsightsCache[ch.id];
          const clearedAt = (typeof assistClearedMap === 'object' && assistClearedMap) ? (Number(assistClearedMap[ch.id]) || 0) : 0;
          return !ins || !assistChannelFeatures[ch.id] || (clearedAt > 0 && (Number(ins.fetchedAt) || 0) <= clearedAt);
        });
        if (needFetch.length > 0 && isExtensionEnv && chrome.runtime && chrome.runtime.sendMessage) {
          const batchSize = 4;
          let fetchedDone = 0;
          for (let i = 0; i < needFetch.length; i += batchSize) {
            if (localLlmBatchStopRequested) break;
            const batch = needFetch.slice(i, i + batchSize);
            const reqStartedAt = Date.now();
            await Promise.all(batch.map(ch => new Promise((resolve) => {
              chrome.runtime.sendMessage({ action: 'FETCH_CHANNEL_INSIGHTS', channelId: ch.id, channelTitle: ch.title, force: true }, (res) => {
                const clearedAt = (typeof assistClearedMap === 'object' && assistClearedMap) ? (Number(assistClearedMap[ch.id]) || 0) : 0;
                if (clearedAt <= reqStartedAt && res && res.success && res.insight) {
                  channelInsightsCache[ch.id] = res.insight;
                  clearedInsightSkipHoverIds.delete(ch.id);
                }
                resolve();
              });
            })));
            fetchedDone = Math.min(i + batchSize, needFetch.length);
            if (progEl) progEl.textContent = `情報取得中（${chunkStart + 1}〜${chunkEnd} / ${targets.length}件）`;
            updateLlmLivePanel({
              visible: true,
              statusText: `📡 情報取得中 ${fetchedDone} / ${needFetch.length}（全体 ${chunkStart + 1}〜${chunkEnd} / ${targets.length}件）`,
              phaseText: '動画・説明欄を取得中...',
              phaseTone: 'info',
              model: localLlmSettings.model,
              current: fetchedDone,
              total: needFetch.length,
              channelTitle: batch.map(b => b.title).join(', '),
              payload: null
            });
          }
          if (fetchedDone > 0 && typeof scheduleDriveSync === 'function') {
            scheduleDriveSync('channelInsights');
          }
        }

        // チャンク内フェーズ2: 取得済み10件を順次AI判定
        for (let i = 0; i < chunk.length; i++) {
          if (localLlmBatchStopRequested) break;
          const globalIdx = chunkStart + i + 1;
          if (progEl) progEl.textContent = `✨ AI判定中 ${globalIdx} / ${targets.length}`;
          const ok = await classifySingleChannelWithLlm(chunk[i].id, true, { index: globalIdx, total: targets.length, isSingle: false, skipInsightFetch: true });
          processedCount++;
          if (ok) {
            okCount++;
            consecutiveErrorCount = 0;
          } else if (manageLlmRecentLogs[0] && manageLlmRecentLogs[0].status === 'error') {
            consecutiveErrorCount++;
            if (consecutiveErrorCount >= 3) {
              stoppedByError = true;
              break;
            }
          } else {
            consecutiveErrorCount = 0;
          }
          if (globalIdx % 3 === 0) renderAssistScanResults();
        }

        // チャンク単位で保存・画面反映（途中停止してもここまでの結果が残る）
        if (typeof saveAssistChannelFeatures === 'function') saveAssistChannelFeatures();
        saveAssistAiResults(false);
        saveAssistScanResults(false);
        renderAssistScanResults();
      }
      localLlmBatchRunning = false;
      updateLlmBatchBtnLabel();
      if (progEl) progEl.textContent = '';
      updateLlmLivePanel({
        visible: true,
        statusText: stoppedByError
          ? `⚠ エラーが3回連続したため停止しました（${processedCount} / ${targets.length} 件処理）`
          : (localLlmBatchStopRequested
            ? `⏹ AI判定を停止しました（${processedCount} / ${targets.length} 件処理・${okCount} 件提案）`
            : `✅ AI判定完了: ${okCount} / ${targets.length} 件を提案`),
        phaseText: stoppedByError ? 'エラー停止' : (localLlmBatchStopRequested ? '停止' : '完了'),
        phaseTone: stoppedByError ? 'error' : (localLlmBatchStopRequested ? 'info' : 'done'),
        model: localLlmSettings.model,
        current: processedCount,
        total: targets.length
      });
      if (typeof saveAssistChannelFeatures === 'function') saveAssistChannelFeatures();
      saveAssistAiResults(false);
      saveAssistScanResults(false);
      renderAssistScanResults();
      showToast(stoppedByError
        ? 'Ollama エラーが連続したためAI判定を停止しました'
        : `✨ AI判定完了: ${okCount} / ${targets.length} 件を提案しました`);
    });
  }

  updateLlmBatchBtnLabel();

  const manageLlmClearAllBtn = document.getElementById('manageLlmClearAllBtn');
  if (manageLlmClearAllBtn) {
    manageLlmClearAllBtn.addEventListener('click', () => {
      if (localLlmBatchRunning) {
        showToast('AI判定の実行中は一括クリアできません（先に停止してください）');
        return;
      }
      const targets = getFilteredManageChannels().filter((ch) => {
        if (!ch || !ch.id) return false;
        return Boolean(
          assistScanByChannel.has(ch.id) ||
          (assistAiResults && assistAiResults[ch.id]) ||
          (assistChannelFeatures && assistChannelFeatures[ch.id]) ||
          (assistAppliedScanMap && assistAppliedScanMap[ch.id])
        );
      });
      if (targets.length === 0) {
        showToast('クリア対象のAI判定・単語データがありません');
        return;
      }
      if (!confirm(`表示中の ${targets.length} チャンネルのAI判定・単語データを一括クリアしますか？\n（ホバー・最新日キャッシュやフォルダ所属は維持されます）`)) {
        return;
      }
      const now = Date.now();
      const targetIdSet = new Set();
      targets.forEach((ch) => {
        const chId = ch.id;
        targetIdSet.add(chId);
        assistClearedMap[chId] = now;
        assistScanByChannel.delete(chId);
        if (assistAppliedScanMap && assistAppliedScanMap[chId]) delete assistAppliedScanMap[chId];
        if (assistAiResults && assistAiResults[chId]) delete assistAiResults[chId];
        if (assistChannelFeatures && assistChannelFeatures[chId]) delete assistChannelFeatures[chId];
      });
      assistScanMatches = assistScanMatches.filter(x => !targetIdSet.has(x.channelId));
      saveAssistClearedMap(true);
      saveAssistScanResults();
      saveAssistAiResults();
      saveAssistChannelFeatures();
      renderAssistScanResults();
      showToast(`${targets.length} チャンネルのAI判定・単語データを一括クリアしました`);
    });
  }

  updateSearchMenuUI();
  updateManageAssistVisibility();
  loadAndRenderTagSearchTab();
});
