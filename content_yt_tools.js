// =================================================================
// TubeFolio - YouTube 視聴ページ拡張ツール
// ・チャプター＆コメントタイムスタンプ一覧（スクロール不要で自動取得＆ジャンプ）
// ・コメント画面内透明フロートオーバーレイ（左右配置・ドラッグ・チャンネル名解決・翻訳）
// ・字幕の自動操作＆言語判定表示（「日」／「外」）
// ・再生リスト追加（ライブラリ無し一覧）／フォルダ追加（階層ツリー一覧）
// ・SponsorBlock（シークバー色分け・自動スキップ・元に戻す通知）
// ・広告16倍速早送り＆自動閉じ
// =================================================================

(() => {
  if (!window.location.hostname.includes('youtube.com')) return;

  let settings = { adFastForward: true, sponsorBlock: true, autoSubtitle: true, closeChapterOnSelect: false, pipEnabled: true, pipPosition: 'bottom-right', endScreenEnabled: true, endScreenBeforeSec: 0, ytThumbQuickSave: true, bedtimeEnabled: false, bedtimeStart: '23:30', bedtimeEnd: '06:00', breakEnabled: false, breakMinutes: 60 };
  let uiSettings = {
    commentVisible: true,
    commentPosition: 'right',
    commentManualLeft: null,
    commentManualTop: null,
    commentFontSize: 12,
    commentScrollSpeed: 1,
    commentEndBehavior: 'loop',
    pipManualLeft: null,
    pipManualTop: null,
    bedtimeSnoozeUntil: 0,
    bedtimeStayUpKey: '',
    breakWatchedSec: 0,
    channelHideMembersOnly: false,
    channelHideWatched: false
  };
  let breakSaveCounter = 0;
  let pipDismissedForVideo = '';
  let pipDragging = false;
  let pipRafId = 0;
  let endScreenShownForVideo = '';
  let watched90RecordedForVideo = '';
  let lastSavedProgressByVideo = {};
  let currentVideoId = '';
  let currentChannelId = '';
  let sbSegments = [];
  let sbSkippedIds = new Set();
  let subtitleAppliedForVideo = '';
  let subtitleRetryCount = 0;
  let currentLangIsJa = null;
  let commentOverlayOpen = false;
  let commentOverlaySide = 'right';
  let commentScrollAccum = 0;
  let commentFinishedForVideo = '';
  let tsItemsCache = [];
  let apiChaptersCache = [];
  let apiCommentsCache = [];
  let lastOverlayRenderSig = '';
  let adSavedState = null;

  const SB_COLORS = {
    sponsor: '#00d400',
    selfpromo: '#ffff00',
    interaction: '#cc00ff',
    intro: '#00ffff',
    outro: '#0202ed',
    preview: '#008fd6',
    music_offtopic: '#ff9900',
    filler: '#7300ff'
  };
  const SB_LABELS = {
    sponsor: 'スポンサー',
    selfpromo: '自己宣伝',
    interaction: '登録/高評価促し',
    intro: 'イントロ',
    outro: 'アウトロ',
    preview: '予告',
    music_offtopic: '本編外音楽',
    filler: 'つなぎ'
  };

  function saveUiSettings() {
    try {
      chrome.storage.local.set({ tubeFolio_yt_tools_ui_settings: uiSettings }).catch(() => {});
    } catch (_) {}
  }

  function loadSettings() {
    try {
      chrome.storage.local.get(['tubeFolio_yt_tools_settings', 'tubeFolio_yt_tools_ui_settings'], (res) => {
        if (res && res.tubeFolio_yt_tools_settings) {
          settings = {
            adFastForward: res.tubeFolio_yt_tools_settings.adFastForward !== false,
            sponsorBlock: res.tubeFolio_yt_tools_settings.sponsorBlock !== false,
            autoSubtitle: res.tubeFolio_yt_tools_settings.autoSubtitle !== false,
            closeChapterOnSelect: !!res.tubeFolio_yt_tools_settings.closeChapterOnSelect,
            pipEnabled: res.tubeFolio_yt_tools_settings.pipEnabled !== false,
            pipPosition: ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'manual'].includes(res.tubeFolio_yt_tools_settings.pipPosition) ? res.tubeFolio_yt_tools_settings.pipPosition : 'bottom-right',
            endScreenEnabled: res.tubeFolio_yt_tools_settings.endScreenEnabled !== false,
            endScreenBeforeSec: Math.max(0, Number(res.tubeFolio_yt_tools_settings.endScreenBeforeSec) || 0),
            ytThumbQuickSave: res.tubeFolio_yt_tools_settings.ytThumbQuickSave !== false,
            bedtimeEnabled: !!res.tubeFolio_yt_tools_settings.bedtimeEnabled,
            bedtimeStart: typeof res.tubeFolio_yt_tools_settings.bedtimeStart === 'string' ? res.tubeFolio_yt_tools_settings.bedtimeStart : '23:30',
            bedtimeEnd: typeof res.tubeFolio_yt_tools_settings.bedtimeEnd === 'string' ? res.tubeFolio_yt_tools_settings.bedtimeEnd : '06:00',
            breakEnabled: !!res.tubeFolio_yt_tools_settings.breakEnabled,
            breakMinutes: Math.max(5, Number(res.tubeFolio_yt_tools_settings.breakMinutes) || 60)
          };
        }
        if (res && res.tubeFolio_yt_tools_ui_settings) {
          const u = res.tubeFolio_yt_tools_ui_settings;
          uiSettings = {
            commentVisible: u.commentVisible !== false,
            commentPosition: (u.commentPosition === 'left' || u.commentPosition === 'manual') ? u.commentPosition : 'right',
            commentManualLeft: typeof u.commentManualLeft === 'number' ? u.commentManualLeft : null,
            commentManualTop: typeof u.commentManualTop === 'number' ? u.commentManualTop : null,
            commentFontSize: Math.min(24, Math.max(10, Number(u.commentFontSize) || 12)),
            commentScrollSpeed: typeof u.commentScrollSpeed === 'number' ? u.commentScrollSpeed : 1,
            commentEndBehavior: u.commentEndBehavior === 'hide' ? 'hide' : 'loop',
            pipManualLeft: typeof u.pipManualLeft === 'number' ? u.pipManualLeft : null,
            pipManualTop: typeof u.pipManualTop === 'number' ? u.pipManualTop : null,
            bedtimeSnoozeUntil: Number(u.bedtimeSnoozeUntil) || 0,
            bedtimeStayUpKey: typeof u.bedtimeStayUpKey === 'string' ? u.bedtimeStayUpKey : '',
            breakWatchedSec: Number(u.breakWatchedSec) || 0,
            channelHideMembersOnly: !!u.channelHideMembersOnly,
            channelHideWatched: !!u.channelHideWatched
          };
          commentOverlaySide = uiSettings.commentPosition === 'left' ? 'left' : 'right';
          if (window.location.pathname === '/watch') {
            toggleCommentOverlay(uiSettings.commentVisible);
          }
          if (typeof applyChannelPageFilters === 'function') applyChannelPageFilters();
          if (typeof updateChannelBtnActiveState === 'function') updateChannelBtnActiveState();
        }
      });
    } catch (_) {}
  }
  loadSettings();
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.tubeFolio_yt_tools_settings && changes.tubeFolio_yt_tools_settings.newValue) {
        const nv = changes.tubeFolio_yt_tools_settings.newValue;
        settings = {
          adFastForward: nv.adFastForward !== false,
          sponsorBlock: nv.sponsorBlock !== false,
          autoSubtitle: nv.autoSubtitle !== false,
          closeChapterOnSelect: !!nv.closeChapterOnSelect,
          pipEnabled: nv.pipEnabled !== false,
          pipPosition: ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'manual'].includes(nv.pipPosition) ? nv.pipPosition : 'bottom-right',
          endScreenEnabled: nv.endScreenEnabled !== false,
          endScreenBeforeSec: Math.max(0, Number(nv.endScreenBeforeSec) || 0),
          ytThumbQuickSave: nv.ytThumbQuickSave !== false,
          bedtimeEnabled: !!nv.bedtimeEnabled,
          bedtimeStart: typeof nv.bedtimeStart === 'string' ? nv.bedtimeStart : '23:30',
          bedtimeEnd: typeof nv.bedtimeEnd === 'string' ? nv.bedtimeEnd : '06:00',
          breakEnabled: !!nv.breakEnabled,
          breakMinutes: Math.max(5, Number(nv.breakMinutes) || 60)
        };
        renderSponsorBar();
        updatePipState();
        injectThumbQuickSaveButtons();
      } else if (area === 'local' && changes.tubeFolio_yt_tools_ui_settings && changes.tubeFolio_yt_tools_ui_settings.newValue) {
        const nu = changes.tubeFolio_yt_tools_ui_settings.newValue;
        uiSettings.channelHideMembersOnly = !!nu.channelHideMembersOnly;
        uiSettings.channelHideWatched = !!nu.channelHideWatched;
        if (typeof applyChannelPageFilters === 'function') applyChannelPageFilters();
        if (typeof updateChannelBtnActiveState === 'function') updateChannelBtnActiveState();
      }
    });
  } catch (_) {}

  function injectStyles() {
    if (document.getElementById('tubefolio-yt-tools-style')) return;
    const style = document.createElement('style');
    style.id = 'tubefolio-yt-tools-style';
    style.textContent = `
      .tf-yt-btn {
        position: relative !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 38px !important;
        height: 100% !important;
        color: #fff !important;
        opacity: 0.92;
        cursor: pointer;
        vertical-align: top;
      }
      .tf-yt-btn:hover { opacity: 1; }
      .tf-yt-btn.tf-yt-hidden { display: none !important; }
      .tf-yt-badge {
        position: absolute;
        top: 6px;
        right: 2px;
        min-width: 14px;
        height: 14px;
        padding: 0 3px;
        border-radius: 9999px;
        background: #2563eb;
        color: #fff;
        font-size: 9px;
        font-weight: 700;
        line-height: 14px;
        text-align: center;
        pointer-events: none;
      }
      .tf-yt-lang-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        border-radius: 5px;
        font-size: 11px;
        font-weight: 700;
        border: 1px solid rgba(255,255,255,0.45);
        background: rgba(0,0,0,0.45);
        color: #fff;
      }
      .tf-yt-popup {
        position: fixed;
        z-index: 99999;
        width: 300px;
        max-height: 440px;
        background: #1C1C1E;
        color: #f4f4f5;
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 16px;
        box-shadow: 0 12px 40px rgba(0,0,0,0.65);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: "YouTube Sans", Roboto, Arial, sans-serif;
        font-size: 12px;
      }
      .tf-yt-popup-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        border-bottom: 1px solid rgba(255,255,255,0.08);
        font-weight: 600;
        font-size: 11px;
        color: #a1a1aa;
      }
      .tf-yt-popup-body {
        overflow-y: auto;
        padding: 6px;
        flex: 1;
        scrollbar-width: thin;
        scrollbar-color: rgba(161,161,170,0.35) transparent;
      }
      .tf-yt-popup-body::-webkit-scrollbar { width: 5px; }
      .tf-yt-popup-body::-webkit-scrollbar-track { background: transparent; }
      .tf-yt-popup-body::-webkit-scrollbar-thumb { background: rgba(161,161,170,0.35); border-radius: 9999px; }
      .tf-yt-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 10px;
        border-radius: 10px;
        cursor: pointer;
        transition: background 0.15s;
      }
      .tf-yt-row:hover { background: rgba(255,255,255,0.09); }
      .tf-yt-time {
        flex-shrink: 0;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(59, 130, 246, 0.25);
        color: #93c5fd;
        font-family: monospace;
        font-size: 11px;
        font-weight: 600;
      }
      #tf-comment-overlay {
        position: absolute;
        top: 12px;
        bottom: 64px;
        width: 340px;
        z-index: 60;
        background: transparent;
        border: none;
        box-shadow: none;
        color: #ffffff;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-size: 12px;
        pointer-events: none;
      }
      #tf-comment-overlay.tf-side-right { right: 14px; left: auto; }
      #tf-comment-overlay.tf-side-left { left: 14px; right: auto; }
      .tf-co-head {
        pointer-events: auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 4px 8px;
        cursor: move;
        user-select: none;
        font-weight: 700;
        font-size: 11px;
        text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.9);
      }
      .tf-co-btn {
        background: rgba(0,0,0,0.45);
        border: 1px solid rgba(255,255,255,0.22);
        color: #fff;
        border-radius: 6px;
        padding: 2px 7px;
        font-size: 10px;
        cursor: pointer;
      }
      .tf-co-btn:hover { background: rgba(0,0,0,0.75); }
      .tf-co-list {
        pointer-events: auto;
        flex: 1;
        overflow-y: auto;
        padding: 4px 6px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        scrollbar-width: none;
      }
      .tf-co-list::-webkit-scrollbar { display: none; }
      .tf-co-item {
        display: flex;
        gap: 8px;
        padding: 2px 4px;
        background: transparent;
        text-shadow: 0 1px 3px rgba(0,0,0,0.98), 0 0 8px rgba(0,0,0,0.95), 1px 0 2px rgba(0,0,0,0.9);
      }
      .tf-co-avatar {
        width: 24px;
        height: 24px;
        border-radius: 9999px;
        object-fit: cover;
        flex-shrink: 0;
        background: #3f3f46;
        box-shadow: 0 1px 4px rgba(0,0,0,0.8);
      }
      .tf-sb-bar-wrap {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 35;
      }
      .tf-sb-seg {
        position: absolute;
        top: 0;
        bottom: 0;
        opacity: 0.85;
      }
      #tf-sb-notice {
        position: absolute;
        bottom: 70px;
        right: 16px;
        z-index: 65;
        background: rgba(24, 24, 27, 0.94);
        color: #fff;
        border: 1px solid rgba(255,255,255,0.18);
        border-radius: 10px;
        padding: 8px 12px;
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 12px;
        box-shadow: 0 6px 20px rgba(0,0,0,0.45);
      }
      #tf-toast {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 100000;
        background: rgba(24, 24, 27, 0.95);
        color: #fff;
        padding: 8px 16px;
        border-radius: 9999px;
        font-size: 12px;
        box-shadow: 0 6px 20px rgba(0,0,0,0.4);
      }
      #tf-pip-box {
        position: fixed;
        width: 380px;
        height: 214px;
        z-index: 999999;
        background: #000;
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 12px 36px rgba(0,0,0,0.7);
        border: 1px solid rgba(255,255,255,0.18);
      }
      #tf-pip-canvas {
        width: 100%;
        height: 100%;
        display: block;
        cursor: pointer;
        background: #000;
      }
      #tf-pip-bar {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 28px;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 8px;
        background: linear-gradient(to bottom, rgba(0,0,0,0.82), transparent);
        color: #fff;
        font-size: 11px;
        cursor: move;
        opacity: 0;
        transition: opacity 0.15s;
      }
      #tf-pip-box:hover #tf-pip-bar {
        opacity: 1;
      }
      #tf-pip-progress {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 5px;
        background: rgba(255,255,255,0.22);
        cursor: pointer;
        z-index: 10;
      }
      #tf-pip-progress-fill {
        height: 100%;
        width: 0%;
        background: #ef4444;
        pointer-events: none;
      }
      #tf-endscreen-overlay {
        position: absolute;
        inset: 0;
        z-index: 85;
        background: rgba(12, 12, 14, 0.9);
        backdrop-filter: blur(8px);
        display: flex;
        flex-direction: column;
        padding: 18px 22px;
        color: #fff;
        font-family: "YouTube Sans", Roboto, Arial, sans-serif;
      }
      .tf-es-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 14px;
      }
      .tf-es-grid {
        flex: 1;
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        align-content: center;
        gap: 12px;
        min-height: 0;
        width: 100%;
        max-width: none;
        margin: 0;
      }
      .tf-es-card {
        display: flex;
        flex-direction: column;
        background: rgba(255,255,255,0.06);
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 12px;
        overflow: hidden;
        cursor: pointer;
        text-decoration: none;
        color: #fff;
        transition: transform 0.15s, background 0.15s;
      }
      .tf-es-card:hover {
        transform: translateY(-2px);
        background: rgba(255,255,255,0.12);
      }
      .tf-yt-thumb-qs-btn {
        position: absolute !important;
        bottom: 8px !important;
        left: 8px !important;
        z-index: 40 !important;
        width: 28px !important;
        height: 28px !important;
        border-radius: 8px !important;
        border: 1px solid rgba(255,255,255,0.22) !important;
        background: rgba(0,0,0,0.78) !important;
        color: #fff !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: pointer !important;
        opacity: 0.85;
        transition: opacity 0.15s, background 0.15s;
        padding: 0 !important;
      }
      .tf-yt-thumb-qs-btn:hover {
        opacity: 1 !important;
        background: rgba(0,0,0,0.95) !important;
      }
      .tf-yt-thumb-qs-btn.tf-qs-saved {
        background: #2563eb !important;
        opacity: 1 !important;
      }
      #tf-channel-folder-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 36px;
        padding: 0 16px;
        margin-left: 8px;
        box-sizing: border-box;
        border-radius: 9999px;
        border: 1px solid rgba(255,255,255,0.18);
        background: rgba(255,255,255,0.1);
        color: #f1f1f1;
        font-size: 14px;
        font-weight: 500;
        line-height: 1;
        white-space: nowrap;
        flex-shrink: 0;
        align-self: center;
        cursor: pointer;
        transition: background 0.15s;
        vertical-align: middle;
      }
      #tf-channel-folder-btn:hover {
        background: rgba(255,255,255,0.2);
      }
      #tf-channel-folder-btn.tf-ch-filter-active {
        border-color: rgba(59, 130, 246, 0.85);
        background: rgba(37, 99, 235, 0.25);
        color: #93c5fd;
      }
      .tf-ch-filtered-hide {
        display: none !important;
      }
      .tf-ch-menu-btn {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        padding: 8px 10px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: #f4f4f5;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        text-align: left;
      }
      .tf-ch-menu-btn:hover {
        background: rgba(255,255,255,0.1);
      }
      .tf-ch-menu-pill {
        font-size: 10px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 9999px;
        background: rgba(255,255,255,0.12);
        color: #a1a1aa;
      }
      .tf-ch-menu-pill.tf-on {
        background: #2563eb;
        color: #fff;
      }
      .tf-ch-folder-list {
        border-top: 1px solid rgba(255,255,255,0.1);
        margin-top: 4px;
        padding-top: 4px;
        max-height: 240px;
        overflow-y: auto;
      }
      #tf-yt-notify-container {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 100001;
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: 340px;
        max-width: calc(100vw - 32px);
        pointer-events: none;
        font-family: "YouTube Sans", Roboto, Arial, sans-serif;
      }
      .tf-yt-notify-card {
        pointer-events: auto;
        background: rgba(24, 24, 27, 0.96);
        backdrop-filter: blur(10px);
        color: #f4f4f5;
        border: 1px solid rgba(255,255,255,0.16);
        border-radius: 14px;
        box-shadow: 0 12px 36px rgba(0,0,0,0.65);
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
    `;
    document.head.appendChild(style);
  }

  function showYtToast(msg) {
    let el = document.getElementById('tf-toast');
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'tf-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => { if (el && el.parentNode) el.remove(); }, 2500);
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
  }

  function parseTimeStrToSec(str) {
    const parts = String(str || '').trim().split(':').map(Number);
    if (parts.some(isNaN)) return -1;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return -1;
  }

  function formatSecToTimeStr(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
      : `${m}:${String(r).padStart(2, '0')}`;
  }

  function getWatchVideoId() {
    if (window.location.pathname !== '/watch') return '';
    const m = (window.location.search || '').match(/[?&]v=([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : '';
  }

  function getWatchChannelId() {
    const ownerLink = document.querySelector('ytd-video-owner-renderer a[href*="/channel/"]');
    if (ownerLink) {
      const m = (ownerLink.getAttribute('href') || '').match(/\/channel\/(UC[a-zA-Z0-9_-]+)/);
      if (m) return m[1];
    }
    const scripts = document.querySelectorAll('script');
    for (const sc of scripts) {
      const txt = sc.textContent || '';
      if (!txt.includes('"channelId":"UC')) continue;
      const cm = txt.match(/"channelId":"(UC[a-zA-Z0-9_-]+)"/);
      if (cm) return cm[1];
    }
    return currentChannelId || '';
  }

  function closeAllPopups() {
    document.querySelectorAll('.tf-yt-popup').forEach(el => el.remove());
  }

  function isPopupOpenFor(btn) {
    if (!btn || !btn.id) return false;
    return !!document.querySelector(`.tf-yt-popup[data-popup-owner="${btn.id}"]`);
  }

  function createPopupNearBtn(btn, titleText, options = {}) {
    closeAllPopups();
    const pop = document.createElement('div');
    pop.className = 'tf-yt-popup';
    if (btn && btn.id) pop.setAttribute('data-popup-owner', btn.id);
    if (options.placement === 'right') {
      pop.style.right = '16px';
      pop.style.top = '72px';
      pop.style.bottom = 'auto';
      pop.style.maxHeight = 'calc(100vh - 144px)';
    } else if (options.placement === 'below') {
      const rect = btn.getBoundingClientRect();
      pop.style.left = `${Math.max(12, Math.min(window.innerWidth - 316, rect.left))}px`;
      pop.style.top = `${Math.min(window.innerHeight - 120, rect.bottom + 8)}px`;
      pop.style.bottom = 'auto';
    } else {
      const rect = btn.getBoundingClientRect();
      pop.style.right = `${Math.max(12, window.innerWidth - rect.right)}px`;
      pop.style.bottom = `${Math.max(60, window.innerHeight - rect.top + 8)}px`;
    }
    pop.innerHTML = `
      <div class="tf-yt-popup-head">
        <span>${escapeHtml(titleText)}</span>
        <button type="button" class="tf-co-btn tf-pop-close">✕</button>
      </div>
      <div class="tf-yt-popup-body"></div>
    `;
    pop.querySelector('.tf-pop-close').addEventListener('click', () => pop.remove());
    document.body.appendChild(pop);
    return pop;
  }

  // 1. チャプター＆コメントタイムスタンプ収集（API＋DOM統合）
  function collectTimestamps() {
    const items = [];
    const seenKey = new Set();
    const addItem = (sec, label, source) => {
      if (sec < 0 || !label) return;
      const key = `${sec}:${source}`;
      if (seenKey.has(key)) return;
      seenKey.add(key);
      items.push({ sec, timeStr: formatSecToTimeStr(sec), label: label.slice(0, 80), source });
    };

    apiChaptersCache.forEach(c => addItem(c.sec, c.label, 'chapter'));

    document.querySelectorAll('ytd-macro-markers-list-item-renderer').forEach(el => {
      const tEl = el.querySelector('#time');
      const nEl = el.querySelector('h4, #details h4');
      if (tEl && nEl) {
        addItem(parseTimeStrToSec(tEl.textContent), nEl.textContent.trim(), 'chapter');
      }
    });

    const descEl = document.querySelector('#description-inline-expander, ytd-text-inline-expander');
    if (descEl) {
      descEl.querySelectorAll('a[href*="&t="], a[href*="?t="]').forEach(a => {
        const sec = parseTimeStrToSec(a.textContent);
        const line = (a.parentElement && a.parentElement.textContent ? a.parentElement.textContent : '').replace(a.textContent, '').trim();
        if (sec >= 0 && line) addItem(sec, line, 'chapter');
      });
    }

    const extractCommentTs = (txt) => {
      const re = /\b((?:\d{1,2}:)?\d{1,2}:\d{2})\b/g;
      let m;
      while ((m = re.exec(txt)) !== null) {
        const sec = parseTimeStrToSec(m[1]);
        if (sec >= 0) addItem(sec, txt.replace(/\s+/g, ' '), 'comment');
      }
    };

    apiCommentsCache.forEach(c => { if (c && c.text) extractCommentTs(c.text); });
    document.querySelectorAll('ytd-comment-thread-renderer #content-text').forEach(el => {
      const txt = (el.textContent || '').trim();
      if (txt) extractCommentTs(txt);
    });

    items.sort((a, b) => a.sec - b.sec);
    tsItemsCache = items;
    const btn = document.getElementById('tf-btn-timestamps');
    if (btn) {
      btn.classList.toggle('tf-yt-hidden', items.length === 0);
      const badge = btn.querySelector('.tf-yt-badge');
      if (badge) badge.textContent = String(items.length);
    }
  }

  function seekVideoTo(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const player = document.getElementById('movie_player');
    if (player && typeof player.seekTo === 'function') {
      try {
        player.seekTo(s, true);
        if (typeof player.playVideo === 'function') player.playVideo();
        return;
      } catch (_) {}
    }
    const v = document.querySelector('video.html5-main-video');
    if (v) {
      v.currentTime = s;
      v.play().catch(() => {});
    }
  }

  function fetchWatchDetails(vid, retry = 0) {
    if (retry === 0) {
      apiChaptersCache = [];
      apiCommentsCache = [];
    }
    chrome.runtime.sendMessage({ action: 'FETCH_VIDEO_WATCH_DETAILS', videoId: vid }, (res) => {
      if (vid !== currentVideoId) return;
      if (!res || !res.success) {
        if (retry < 2) setTimeout(() => fetchWatchDetails(vid, retry + 1), 2000);
        return;
      }
      apiChaptersCache = Array.isArray(res.chapters) ? res.chapters : [];
      apiCommentsCache = Array.isArray(res.comments) ? res.comments : [];
      collectTimestamps();
      if (commentOverlayOpen) renderCommentOverlayContent();
      if (apiChaptersCache.length === 0 && apiCommentsCache.length === 0 && retry < 2) {
        setTimeout(() => fetchWatchDetails(vid, retry + 1), 2000);
      }
    });
  }

  // 2. コメントオーバーレイ（透明フロート）
  function renderCommentOverlayContent() {
    const overlay = document.getElementById('tf-comment-overlay');
    if (!overlay) return;
    const listEl = overlay.querySelector('.tf-co-list');
    if (!listEl) return;

    const domComments = [];
    document.querySelectorAll('ytd-comment-thread-renderer').forEach(th => {
      const avatarEl = th.querySelector('#author-thumbnail img');
      const authorEl = th.querySelector('#author-text');
      const textEl = th.querySelector('#content-text');
      if (!textEl) return;
      const rawAuthor = authorEl ? (authorEl.textContent || '').trim() : 'ユーザー';
      const authorHref = authorEl ? (authorEl.getAttribute('href') || '') : '';
      const rawText = (textEl.textContent || '').trim();
      if (rawText) domComments.push({ author: rawAuthor, authorHref, avatar: avatarEl ? avatarEl.src : '', text: rawText });
    });

    const sourceList = domComments.length > 0 ? domComments : apiCommentsCache;
    if (sourceList.length === 0) {
      if (lastOverlayRenderSig !== 'empty') {
        lastOverlayRenderSig = 'empty';
        listEl.innerHTML = '<div style="text-align:center;padding:24px;color:#e4e4e7;text-shadow:0 1px 3px #000;">コメントを読み込み中...</div>';
      }
      return;
    }

    const sig = `${currentVideoId}:${sourceList.length}:${sourceList[0].text.slice(0, 20)}:${uiSettings.commentFontSize}`;
    if (sig === lastOverlayRenderSig) return;
    lastOverlayRenderSig = sig;

    const fs = uiSettings.commentFontSize || 12;
    listEl.innerHTML = '';
    const topSpacer = document.createElement('div');
    topSpacer.style.cssText = 'height:100%;flex-shrink:0;pointer-events:none;';
    listEl.appendChild(topSpacer);
    sourceList.slice(0, 60).forEach((item) => {
      const row = document.createElement('div');
      row.className = 'tf-co-item';
      row.innerHTML = `
        <img class="tf-co-avatar" src="${escapeHtml(item.avatar || '')}" alt="">
        <div style="min-width:0;flex:1;">
          <div class="tf-co-author" style="font-weight:700;font-size:${Math.max(10, fs - 1)}px;color:#e4e4e7;margin-bottom:1px;">${escapeHtml(item.author)}</div>
          <div class="tf-co-body" style="font-size:${fs}px;line-height:1.45;color:#ffffff;word-break:break-word;">${escapeHtml(item.text)}</div>
        </div>
      `;
      listEl.appendChild(row);

      if (item.author && item.author.startsWith('@') && item.authorHref) {
        chrome.runtime.sendMessage({ action: 'RESOLVE_YT_CHANNEL_NAME', handleOrUrl: item.authorHref }, (res) => {
          if (res && res.success && res.name) {
            const aNode = row.querySelector('.tf-co-author');
            if (aNode) aNode.textContent = res.name;
          }
        });
      }

      if (!/[\u3040-\u309F\u30A0-\u30FF]/.test(item.text)) {
        chrome.runtime.sendMessage({ action: 'TRANSLATE_TO_JA', text: item.text }, (res) => {
          if (res && res.success && res.translated && res.translated !== item.text) {
            const bNode = row.querySelector('.tf-co-body');
            if (bNode) {
              bNode.innerHTML = `<span title="原文: ${escapeHtml(item.text)}" style="display:inline-flex;align-items:center;gap:2px;margin-right:4px;padding:0 4px;border-radius:4px;background:rgba(37,99,235,0.75);color:#fff;font-size:10px;">🌐 翻訳</span>${escapeHtml(res.translated)}`;
            }
          }
        });
      }
    });
    const bottomSpacer = document.createElement('div');
    bottomSpacer.style.cssText = 'height:100%;flex-shrink:0;pointer-events:none;';
    listEl.appendChild(bottomSpacer);
    listEl.scrollTop = 0;
  }

  function applyCommentOverlayPosition(overlay) {
    if (!overlay) return;
    if (uiSettings.commentPosition === 'manual' && typeof uiSettings.commentManualLeft === 'number' && typeof uiSettings.commentManualTop === 'number') {
      overlay.className = '';
      overlay.style.right = 'auto';
      overlay.style.left = `${uiSettings.commentManualLeft}px`;
      overlay.style.top = `${uiSettings.commentManualTop}px`;
    } else if (uiSettings.commentPosition === 'left') {
      overlay.style.left = '';
      overlay.style.right = '';
      overlay.style.top = '12px';
      overlay.className = 'tf-side-left';
    } else {
      overlay.style.left = '';
      overlay.style.right = '';
      overlay.style.top = '12px';
      overlay.className = 'tf-side-right';
    }
  }

  function toggleCommentOverlay(force) {
    const player = document.getElementById('movie_player');
    if (!player) return;
    commentOverlayOpen = typeof force === 'boolean' ? force : !commentOverlayOpen;
    let overlay = document.getElementById('tf-comment-overlay');
    if (!commentOverlayOpen) {
      if (overlay) overlay.remove();
      return;
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'tf-comment-overlay';
      applyCommentOverlayPosition(overlay);
      overlay.innerHTML = `<div class="tf-co-list"></div>`;

      let dragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
      overlay.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        dragging = true;
        moved = false;
        const pRect = player.getBoundingClientRect();
        const oRect = overlay.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        origLeft = oRect.left - pRect.left;
        origTop = oRect.top - pRect.top;
      });
      window.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
        moved = true;
        overlay.className = '';
        overlay.style.right = 'auto';
        const nextLeft = Math.max(0, origLeft + dx);
        const nextTop = Math.max(0, origTop + dy);
        overlay.style.left = `${nextLeft}px`;
        overlay.style.top = `${nextTop}px`;
        uiSettings.commentPosition = 'manual';
        uiSettings.commentManualLeft = nextLeft;
        uiSettings.commentManualTop = nextTop;
      });
      window.addEventListener('mouseup', () => {
        if (dragging) {
          dragging = false;
          if (moved) saveUiSettings();
        }
      });

      player.appendChild(overlay);
    }
    renderCommentOverlayContent();
  }

  // 3. 字幕の自動操作＆言語バッジ更新
  function updateLangBadgeUI(isJa) {
    const pill = document.querySelector('#tf-btn-lang .tf-yt-lang-pill');
    if (!pill) return;
    pill.textContent = isJa ? '日' : '外';
    pill.style.borderColor = isJa ? 'rgba(52,211,153,0.8)' : 'rgba(96,165,250,0.9)';
    pill.title = isJa ? '判定言語: 日本語（字幕OFF）' : '判定言語: 外国語（字幕ON）';
  }

  const captionTracksCache = {};

  async function ensureCaptionTracksForVideo(vid) {
    if (!vid || captionTracksCache[vid] !== undefined) return captionTracksCache[vid];
    // まず現在のページ内scriptにこの動画IDのcaptionTracksがあるか確認
    const scripts = document.querySelectorAll('script');
    for (const sc of scripts) {
      const txt = sc.textContent || '';
      if (txt.includes('"captionTracks":') && txt.includes(`"videoId":"${vid}"`)) {
        captionTracksCache[vid] = txt;
        return txt;
      }
    }
    // SPA遷移時はscriptが更新されないためwatchページから取得
    try {
      const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`, { credentials: 'include' });
      const html = await res.text();
      const idx = html.indexOf('"captionTracks":');
      if (idx !== -1) {
        captionTracksCache[vid] = html.slice(Math.max(0, idx - 100), idx + 4000);
        return captionTracksCache[vid];
      }
    } catch (e) {}
    captionTracksCache[vid] = '';
    return '';
  }

  function detectVideoIsJapanese(vid) {
    // 1. キャッシュまたはページ内の自動字幕トラック(a.ja / a.en等)からオリジナル音声言語を判定
    const cachedTxt = vid ? captionTracksCache[vid] : '';
    if (cachedTxt) {
      if (/"vssId"\s*:\s*"a\.ja"/.test(cachedTxt)) return true;
      if (/"vssId"\s*:\s*"a\.(en|ko|zh|es|fr|de|ru|pt|it|id|th|vi)[^"]*"/i.test(cachedTxt)) return false;
    }
    const scripts = document.querySelectorAll('script');
    for (const sc of scripts) {
      const txt = sc.textContent || '';
      if (!txt.includes('"captionTracks":')) continue;
      if (vid && !txt.includes(`"videoId":"${vid}"`)) continue;
      if (/"vssId"\s*:\s*"a\.ja"/.test(txt)) return true;
      if (/"vssId"\s*:\s*"a\.(en|ko|zh|es|fr|de|ru|pt|it|id|th|vi)[^"]*"/i.test(txt)) return false;
    }
    // 2. コメント欄が取得済みなら日本語コメントの割合で判定
    if (apiCommentsCache.length >= 3) {
      const jaCount = apiCommentsCache.filter(c => /[\u3040-\u309F\u30A0-\u30FF]/.test(c.text || '')).length;
      return jaCount >= apiCommentsCache.length * 0.4;
    }
    // 3. フォールバック: タイトル
    const titleEl = document.querySelector('h1.ytd-watch-metadata, #title h1');
    const titleTxt = titleEl ? titleEl.textContent.trim() : '';
    return /[\u3040-\u309F\u30A0-\u30FF]/.test(titleTxt);
  }

  function selectJapaneseSubtitle() {
    const settingsBtn = document.querySelector('.ytp-settings-button');
    if (!settingsBtn) return;

    const closeMenu = () => {
      if (settingsBtn.getAttribute('aria-expanded') === 'true') {
        settingsBtn.click();
      }
    };

    if (settingsBtn.getAttribute('aria-expanded') !== 'true') {
      settingsBtn.click();
    }

    setTimeout(() => {
      const items = Array.from(document.querySelectorAll('.ytp-panel-menu .ytp-menuitem'));
      const subMenuItem = items.find(el => {
        const label = el.querySelector('.ytp-menuitem-label')?.textContent || '';
        return /字幕|Subtitles|CC/i.test(label);
      });
      if (!subMenuItem) {
        closeMenu();
        return;
      }
      subMenuItem.click();

      setTimeout(() => {
        const trackItems = Array.from(document.querySelectorAll('.ytp-panel-menu .ytp-menuitem'));
        const jaItem = trackItems.find(el => {
          const label = el.querySelector('.ytp-menuitem-label')?.textContent || '';
          return /^日本語(?:\s|$|\(|（)|^Japanese(?:\s|$|\()/i.test(label.trim());
        });
        if (jaItem) {
          if (jaItem.getAttribute('aria-checked') !== 'true') {
            jaItem.click();
          }
          setTimeout(closeMenu, 100);
          return;
        }

        const autoTransItem = trackItems.find(el => {
          const label = el.querySelector('.ytp-menuitem-label')?.textContent || '';
          return /自動翻訳|Auto-translate/i.test(label);
        });
        if (!autoTransItem) {
          closeMenu();
          return;
        }
        autoTransItem.click();

        setTimeout(() => {
          const langItems = Array.from(document.querySelectorAll('.ytp-panel-menu .ytp-menuitem'));
          const jaLang = langItems.find(el => {
            const label = el.querySelector('.ytp-menuitem-label')?.textContent || '';
            return /^日本語$|^Japanese$/i.test(label.trim());
          });
          if (jaLang) {
            jaLang.click();
          }
          setTimeout(closeMenu, 100);
        }, 180);
      }, 180);
    }, 180);
  }

  async function applyAutoSubtitle(vid) {
    if (!vid) return;
    if (!settings.autoSubtitle || subtitleAppliedForVideo === vid) return;
    const titleEl = document.querySelector('h1.ytd-watch-metadata, #title h1');
    const titleTxt = titleEl ? titleEl.textContent.trim() : '';
    const subBtn = document.querySelector('.ytp-subtitles-button');
    if ((!titleTxt || !subBtn) && subtitleRetryCount < 15) {
      subtitleRetryCount++;
      setTimeout(() => applyAutoSubtitle(vid), 500);
      return;
    }
    if (!titleTxt || !subBtn) return;

    await ensureCaptionTracksForVideo(vid);
    if (currentVideoId && currentVideoId !== vid) return;

    const isJapanese = detectVideoIsJapanese(vid);
    currentLangIsJa = isJapanese;
    updateLangBadgeUI(isJapanese);

    const pressedAttr = subBtn.getAttribute('aria-pressed');
    if (pressedAttr === null && subtitleRetryCount < 15) {
      subtitleRetryCount++;
      setTimeout(() => applyAutoSubtitle(vid), 500);
      return;
    }
    const isPressed = pressedAttr === 'true';
    if (isJapanese) {
      if (isPressed) subBtn.click();
    } else {
      if (!isPressed) subBtn.click();
      setTimeout(selectJapaneseSubtitle, 250);
    }
    subtitleAppliedForVideo = vid;
  }

  // 4. SponsorBlock
  function renderSponsorBar() {
    const progList = document.querySelector('.ytp-progress-list');
    if (progList) {
      const old = progList.querySelector('.tf-sb-bar-wrap');
      if (old) old.remove();
    }
    const btn = document.getElementById('tf-btn-sb');
    if (btn) {
      const badge = btn.querySelector('.tf-yt-badge');
      if (badge) {
        badge.textContent = sbSegments.length > 0 ? String(sbSegments.length) : '';
        badge.style.display = sbSegments.length > 0 ? 'block' : 'none';
      }
    }
    if (!settings.sponsorBlock || !progList || sbSegments.length === 0) return;
    const video = document.querySelector('video.html5-main-video');
    const dur = video && video.duration ? video.duration : 0;
    if (!dur) return;
    const wrap = document.createElement('div');
    wrap.className = 'tf-sb-bar-wrap';
    sbSegments.forEach(seg => {
      const [s, e] = seg.segment || [0, 0];
      const left = Math.max(0, Math.min(100, (s / dur) * 100));
      const width = Math.max(0.3, Math.min(100 - left, ((e - s) / dur) * 100));
      const bar = document.createElement('div');
      bar.className = 'tf-sb-seg';
      bar.style.left = `${left}%`;
      bar.style.width = `${width}%`;
      bar.style.backgroundColor = SB_COLORS[seg.category] || '#00d400';
      wrap.appendChild(bar);
    });
    progList.appendChild(wrap);
  }

  function showSponsorNotice(label, prevTime, segUuid) {
    const player = document.getElementById('movie_player');
    if (!player) return;
    const old = document.getElementById('tf-sb-notice');
    if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'tf-sb-notice';
    box.innerHTML = `<span>🛡 ${escapeHtml(label)}をスキップしました</span><button type="button" class="tf-co-btn">元に戻す</button>`;
    box.querySelector('button').addEventListener('click', () => {
      const v = document.querySelector('video.html5-main-video');
      if (v) v.currentTime = prevTime;
      sbSkippedIds.add(segUuid);
      box.remove();
    });
    player.appendChild(box);
    setTimeout(() => { if (box && box.parentNode) box.remove(); }, 4000);
  }

  function fetchSponsorSegments(vid) {
    sbSegments = [];
    sbSkippedIds = new Set();
    if (!settings.sponsorBlock || !vid) { renderSponsorBar(); return; }
    chrome.runtime.sendMessage({ action: 'FETCH_SPONSORBLOCK_SEGMENTS', videoId: vid }, (res) => {
      if (vid !== currentVideoId) return;
      sbSegments = (res && res.success && Array.isArray(res.segments)) ? res.segments : [];
      renderSponsorBar();
    });
  }

  // 5. 広告16倍速早送り＆自動閉じ
  function tickAdFastForward() {
    const player = document.getElementById('movie_player');
    const video = document.querySelector('video.html5-main-video');
    if (!player || !video) return;

    if (document.getElementById('tf-endscreen-overlay')) {
      const cancelAutoNav = document.querySelector('.ytp-autonav-endscreen-upnext-cancel-button, .ytp-upnext-cancel-button');
      if (cancelAutoNav) cancelAutoNav.click();
    }

    const overlayClose = document.querySelector('.ytp-ad-overlay-close-button');
    if (overlayClose && settings.adFastForward) overlayClose.click();

    const isAd = settings.adFastForward && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'));
    if (isAd) {
      if (!adSavedState) {
        adSavedState = { muted: video.muted, rate: video.playbackRate };
      }
      video.muted = true;
      if (video.playbackRate !== 16) {
        try { video.playbackRate = 16; } catch (_) {}
      }
      const skipBtn = document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern');
      if (skipBtn) skipBtn.click();
    } else if (adSavedState) {
      video.muted = adSavedState.muted;
      try { video.playbackRate = adSavedState.rate || 1; } catch (_) {}
      adSavedState = null;
    }
  }

  const FOLDER_ICON_SVGS = {
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    'gamepad-2': '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>',
    'graduation-cap': '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    briefcase: '<rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'
  };

  function renderFolderIconMarkup(folder) {
    if (folder && folder.iconImage && String(folder.iconImage).startsWith('data:image/')) {
      return `<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex-shrink:0;overflow:hidden;"><img src="${escapeHtml(folder.iconImage)}" alt="" style="width:100%;height:100%;object-fit:contain;"></span>`;
    }
    const color = (folder && folder.color) || '#3b82f6';
    const iconPath = FOLDER_ICON_SVGS[(folder && folder.icon) || 'folder'] || FOLDER_ICON_SVGS.folder;
    return `<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:5px;background:${escapeHtml(color)};color:#fff;flex-shrink:0;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${iconPath}</svg></span>`;
  }

  function renderFolderPickerInto(bodyEl, chId, { closeOnSelect = true, onDone } = {}) {
    if (!chId) {
      bodyEl.innerHTML = '<div style="padding:12px;text-align:center;color:#a1a1aa;font-size:11px;">チャンネルIDを取得できませんでした</div>';
      return;
    }
    bodyEl.innerHTML = '<div style="padding:12px;text-align:center;color:#a1a1aa;font-size:11px;">読み込み中...</div>';
    chrome.runtime.sendMessage({ action: 'GET_TUBEFOLIO_FOLDERS' }, (res) => {
      const list = (res && res.success && Array.isArray(res.folders)) ? res.folders : [];
      bodyEl.innerHTML = '';
      if (list.length === 0) {
        bodyEl.innerHTML = '<div style="padding:16px;text-align:center;color:#a1a1aa;">フォルダがありません</div>';
        return;
      }
      const idSet = new Set(list.map(f => f.id));
      const ordered = [];
      const visited = new Set();
      const walkTree = (pid, depth) => {
        list.filter(f => (f.parentId && idSet.has(f.parentId) ? f.parentId : null) === pid).forEach(f => {
          if (visited.has(f.id)) return;
          visited.add(f.id);
          ordered.push({ f, depth });
          walkTree(f.id, depth + 1);
        });
      };
      walkTree(null, 0);
      list.forEach(f => { if (!visited.has(f.id)) ordered.push({ f, depth: 0 }); });

      ordered.forEach(({ f, depth }) => {
        const hasCh = Array.isArray(f.channelIds) && f.channelIds.includes(chId);
        const chCount = Array.isArray(f.channelIds) ? f.channelIds.length : 0;
        const row = document.createElement('div');
        row.className = 'tf-yt-row';
        row.style.paddingLeft = `${10 + Math.min(depth, 4) * 14}px`;
        row.innerHTML = `
          ${renderFolderIconMarkup(f)}
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(f.name)}</span>
          <span style="font-size:10px;color:#a1a1aa;font-family:monospace;">${hasCh ? '✓ ' : ''}${chCount}</span>
        `;
        row.addEventListener('click', (ev) => {
          ev.stopPropagation();
          chrome.runtime.sendMessage({ action: 'TOGGLE_CHANNEL_IN_FOLDER', folderId: f.id, channelId: chId }, (r2) => {
            if (r2 && r2.success) {
              showYtToast(r2.added ? `「${f.name}」に追加しました` : `「${f.name}」から削除しました`);
              if (!closeOnSelect) {
                renderFolderPickerInto(bodyEl, chId, { closeOnSelect, onDone });
              }
            }
          });
          if (closeOnSelect && typeof onDone === 'function') onDone();
        });
        bodyEl.appendChild(row);
      });
    });
  }

  function openFolderPickerPopup(anchorBtn, chId, placement = 'default') {
    if (!chId) { showYtToast('チャンネルIDを取得できませんでした'); return; }
    const pop = createPopupNearBtn(anchorBtn, 'フォルダ', placement === 'below' ? { placement: 'below' } : {});
    const body = pop.querySelector('.tf-yt-popup-body');
    renderFolderPickerInto(body, chId, { closeOnSelect: true, onDone: () => pop.remove() });
  }
  window.__tfOpenFolderPickerPopup = openFolderPickerPopup;

  // 6. プレイヤー右ツールバーへのアイコン注入
  function ensureToolbarButtons() {
    const rightControls = document.querySelector('.ytp-right-controls');
    if (!rightControls || document.getElementById('tf-btn-comments')) return;

    const makeBtn = (id, title, svgHtml, hasBadge = false) => {
      const btn = document.createElement('button');
      btn.id = id;
      btn.type = 'button';
      btn.className = 'ytp-button tf-yt-btn';
      btn.title = title;
      btn.innerHTML = svgHtml + (hasBadge ? '<span class="tf-yt-badge">0</span>' : '');
      return btn;
    };

    const langBtn = makeBtn('tf-btn-lang', '言語判定（クリックで字幕ON/OFF）', '<span class="tf-yt-lang-pill">日</span>');
    langBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const subBtn = document.querySelector('.ytp-subtitles-button');
      if (subBtn) subBtn.click();
    });
    if (currentLangIsJa !== null) updateLangBadgeUI(currentLangIsJa);

    const tsBtn = makeBtn('tf-btn-timestamps', 'タイムスタンプ一覧', '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>', true);
    tsBtn.classList.toggle('tf-yt-hidden', tsItemsCache.length === 0);
    tsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isPopupOpenFor(tsBtn)) { closeAllPopups(); return; }
      const pop = createPopupNearBtn(tsBtn, `タイムスタンプ / チャプター (${tsItemsCache.length}件)`, { placement: 'right' });
      const body = pop.querySelector('.tf-yt-popup-body');
      const commentItems = tsItemsCache.filter(it => it.source === 'comment');
      const chapterItems = tsItemsCache.filter(it => it.source === 'chapter');

      const appendGroup = (heading, list) => {
        if (list.length === 0) return;
        const h = document.createElement('div');
        h.style.cssText = 'padding:6px 10px 4px;font-size:10px;font-weight:700;color:#a1a1aa;letter-spacing:0.04em;';
        h.textContent = `${heading} (${list.length}件)`;
        body.appendChild(h);
        list.forEach(item => {
          const row = document.createElement('div');
          row.className = 'tf-yt-row';
          row.innerHTML = `<span class="tf-yt-time">${escapeHtml(item.timeStr)}</span><span class="tf-ts-label" style="flex:1;line-height:1.4;">${escapeHtml(item.label)}</span>`;
          row.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            seekVideoTo(item.sec);
            if (settings.closeChapterOnSelect) pop.remove();
          });
          body.appendChild(row);
          if (!/[\u3040-\u309F\u30A0-\u30FF]/.test(item.label)) {
            chrome.runtime.sendMessage({ action: 'TRANSLATE_TO_JA', text: item.label }, (res) => {
              if (res && res.success && res.translated && res.translated !== item.label) {
                const lblEl = row.querySelector('.tf-ts-label');
                if (lblEl) lblEl.textContent = res.translated;
              }
            });
          }
        });
      };
      appendGroup('タイムスタンプ', commentItems);
      if (commentItems.length > 0 && chapterItems.length > 0) {
        const div = document.createElement('div');
        div.style.cssText = 'margin:6px 8px;border-top:1px solid rgba(255,255,255,0.1);';
        body.appendChild(div);
      }
      appendGroup('チャプター', chapterItems);
    });

    const coBtn = makeBtn('tf-btn-comments', 'コメント設定', '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>');
    coBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isPopupOpenFor(coBtn)) { closeAllPopups(); return; }
      const pop = createPopupNearBtn(coBtn, 'コメント設定');
      const body = pop.querySelector('.tf-yt-popup-body');
      body.style.padding = '10px 12px';

      const renderMenu = () => {
        const pos = uiSettings.commentPosition || 'right';
        const fs = uiSettings.commentFontSize || 12;
        const spd = uiSettings.commentScrollSpeed;
        const speedOptions = [
          { val: 0, label: '停止' },
          { val: 0.5, label: '0.5x' },
          { val: 1, label: '1x' },
          { val: 1.5, label: '1.5x' },
          { val: 2, label: '2x' },
          { val: 3, label: '3x' }
        ];
        body.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-weight:600;">コメント表示</span>
              <button type="button" id="tf-cs-vis" style="padding:4px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:${uiSettings.commentVisible ? '#2563eb' : 'rgba(255,255,255,0.08)'};color:#fff;cursor:pointer;font-size:11px;font-weight:600;">${uiSettings.commentVisible ? '表示中 (ON)' : '非表示 (OFF)'}</button>
            </div>
            <div>
              <div style="font-weight:600;margin-bottom:6px;">コメント位置</div>
              <div style="display:flex;gap:6px;">
                ${['left', 'right', 'manual'].map(p => {
                  const lbl = p === 'left' ? '左' : p === 'right' ? '右' : '手動';
                  const active = pos === p;
                  return `<button type="button" data-cs-pos="${p}" style="flex:1;padding:5px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:${active ? '#2563eb' : 'rgba(255,255,255,0.06)'};color:#fff;cursor:pointer;font-size:11px;">${lbl}</button>`;
                }).join('')}
              </div>
              <div style="font-size:10px;color:#a1a1aa;margin-top:4px;">※「手動」は画面上のコメント欄をドラッグして移動</div>
            </div>
            <div>
              <div style="font-weight:600;margin-bottom:6px;">コメント終了時</div>
              <div style="display:flex;gap:6px;">
                ${[
                  { val: 'loop', lbl: 'ループ' },
                  { val: 'hide', lbl: 'コメントを消す' }
                ].map(o => {
                  const active = (uiSettings.commentEndBehavior || 'loop') === o.val;
                  return `<button type="button" data-cs-end="${o.val}" style="flex:1;padding:5px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:${active ? '#2563eb' : 'rgba(255,255,255,0.06)'};color:#fff;cursor:pointer;font-size:11px;">${o.lbl}</button>`;
                }).join('')}
              </div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;font-weight:600;margin-bottom:6px;">
                <span>文字サイズ</span>
                <span style="font-family:monospace;color:#93c5fd;">${fs}px</span>
              </div>
              <input id="tf-cs-fs" type="range" min="10" max="24" step="1" value="${fs}" style="width:100%;cursor:pointer;">
            </div>
            <div>
              <div style="font-weight:600;margin-bottom:6px;">スクロール速度</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${speedOptions.map(o => {
                  const active = Number(spd) === o.val;
                  return `<button type="button" data-cs-spd="${o.val}" style="flex:1;min-width:40px;padding:4px 6px;border-radius:7px;border:1px solid rgba(255,255,255,0.16);background:${active ? '#2563eb' : 'rgba(255,255,255,0.06)'};color:#fff;cursor:pointer;font-size:10px;">${o.label}</button>`;
                }).join('')}
              </div>
            </div>
          </div>
        `;
        body.querySelector('#tf-cs-vis').addEventListener('click', () => {
          uiSettings.commentVisible = !uiSettings.commentVisible;
          if (uiSettings.commentVisible) commentFinishedForVideo = '';
          saveUiSettings();
          toggleCommentOverlay(uiSettings.commentVisible);
          renderMenu();
        });
        body.querySelectorAll('[data-cs-end]').forEach(b => {
          b.addEventListener('click', () => {
            uiSettings.commentEndBehavior = b.getAttribute('data-cs-end') === 'hide' ? 'hide' : 'loop';
            saveUiSettings();
            renderMenu();
          });
        });
        body.querySelectorAll('[data-cs-pos]').forEach(b => {
          b.addEventListener('click', () => {
            const p = b.getAttribute('data-cs-pos');
            uiSettings.commentPosition = p;
            if (p === 'left' || p === 'right') commentOverlaySide = p;
            saveUiSettings();
            const ov = document.getElementById('tf-comment-overlay');
            if (ov) applyCommentOverlayPosition(ov);
            renderMenu();
          });
        });
        body.querySelector('#tf-cs-fs').addEventListener('input', (ev) => {
          uiSettings.commentFontSize = Math.min(24, Math.max(10, Number(ev.target.value) || 12));
          saveUiSettings();
          lastOverlayRenderSig = '';
          if (commentOverlayOpen) renderCommentOverlayContent();
          const lbl = body.querySelector('#tf-cs-fs').previousElementSibling.querySelector('span:last-child');
          if (lbl) lbl.textContent = `${uiSettings.commentFontSize}px`;
        });
        body.querySelectorAll('[data-cs-spd]').forEach(b => {
          b.addEventListener('click', () => {
            uiSettings.commentScrollSpeed = Number(b.getAttribute('data-cs-spd'));
            saveUiSettings();
            renderMenu();
          });
        });
      };
      renderMenu();
    });

    const sbBtn = makeBtn('tf-btn-sb', 'SponsorBlock区間一覧', '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>', true);
    sbBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isPopupOpenFor(sbBtn)) { closeAllPopups(); return; }
      const pop = createPopupNearBtn(sbBtn, `SponsorBlock (${sbSegments.length}件)`);
      const body = pop.querySelector('.tf-yt-popup-body');
      if (sbSegments.length === 0) {
        body.innerHTML = '<div style="padding:16px;text-align:center;color:#a1a1aa;">スキップ区間はありません</div>';
        return;
      }
      sbSegments.forEach(seg => {
        const [s, en] = seg.segment || [0, 0];
        const row = document.createElement('div');
        row.className = 'tf-yt-row';
        row.innerHTML = `<span class="tf-yt-time">${formatSecToTimeStr(s)} - ${formatSecToTimeStr(en)}</span><span>${escapeHtml(SB_LABELS[seg.category] || seg.category)}</span>`;
        row.addEventListener('click', () => {
          const v = document.querySelector('video.html5-main-video');
          if (v) v.currentTime = s;
          pop.remove();
        });
        body.appendChild(row);
      });
    });

    const plBtn = makeBtn('tf-btn-playlist', '再生リストに追加', '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="M18 9v6"/><path d="M21 12h-6"/></svg>');
    plBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isPopupOpenFor(plBtn)) { closeAllPopups(); return; }
      const pop = createPopupNearBtn(plBtn, '再生リスト（ドラッグ/矢印で並び替え）');
      const body = pop.querySelector('.tf-yt-popup-body');
      body.innerHTML = '<div style="padding:16px;text-align:center;color:#a1a1aa;">読み込み中...</div>';
      chrome.runtime.sendMessage({ action: 'GET_VIDEO_PLAYLIST_STATUS', videoId: currentVideoId }, (res) => {
        let list = (res && res.success && Array.isArray(res.options)) ? res.options : [];
        if (list.length === 0) {
          body.innerHTML = '<div style="padding:16px;text-align:center;color:#a1a1aa;">再生リストがありません</div>';
          return;
        }
        let dragIdx = -1;
        let justDragged = false;
        const saveOrder = () => {
          const order = list.map(item => item.id).filter(Boolean);
          chrome.runtime.sendMessage({ action: 'SAVE_PLAYLIST_ORDER', order }, () => {});
        };
        const renderList = () => {
          body.innerHTML = '';
          list.forEach((pl, idx) => {
            const isSel = !!pl.isSelected;
            const row = document.createElement('div');
            row.className = 'tf-yt-row';
            row.draggable = true;
            row.innerHTML = `
              <span style="width:14px;color:#3b82f6;font-weight:700;">${isSel ? '✓' : ''}</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;color:#a1a1aa;"><path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="m16 12 5 3-5 3v-6Z"/></svg>
              <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${isSel ? 'color:#60a5fa;font-weight:600;' : ''}">${escapeHtml(pl.title)}</span>
              <span style="display:inline-flex;gap:2px;flex-shrink:0;">
                <button type="button" data-pl-up="${idx}" class="tf-co-btn" style="padding:1px 5px;font-size:10px;" title="上へ">↑</button>
                <button type="button" data-pl-down="${idx}" class="tf-co-btn" style="padding:1px 5px;font-size:10px;" title="下へ">↓</button>
              </span>
            `;
            row.addEventListener('dragstart', (ev) => {
              dragIdx = idx;
              justDragged = true;
              row.style.opacity = '0.45';
              if (ev.dataTransfer) {
                ev.dataTransfer.effectAllowed = 'move';
                ev.dataTransfer.setData('text/plain', String(idx));
              }
            });
            row.addEventListener('dragend', () => {
              row.style.opacity = '';
              setTimeout(() => { justDragged = false; }, 120);
            });
            row.addEventListener('dragover', (ev) => { ev.preventDefault(); });
            row.addEventListener('drop', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              if (dragIdx < 0 || dragIdx === idx) return;
              const moved = list.splice(dragIdx, 1)[0];
              list.splice(idx, 0, moved);
              dragIdx = -1;
              saveOrder();
              renderList();
            });
            row.querySelector('[data-pl-up]').addEventListener('click', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              if (idx <= 0) return;
              [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
              saveOrder();
              renderList();
            });
            row.querySelector('[data-pl-down]').addEventListener('click', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              if (idx >= list.length - 1) return;
              [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
              saveOrder();
              renderList();
            });
            row.addEventListener('click', (ev) => {
              if (justDragged || (ev.target && ev.target.closest && ev.target.closest('button'))) return;
              const nextAdd = !isSel;
              chrome.runtime.sendMessage({ action: 'TOGGLE_VIDEO_IN_PLAYLIST', playlistId: pl.id, videoId: currentVideoId, add: nextAdd }, (r2) => {
                showYtToast(r2 && r2.success ? (nextAdd ? `「${pl.title}」に追加しました` : `「${pl.title}」から削除しました`) : '操作に失敗しました');
              });
              pop.remove();
            });
            body.appendChild(row);
          });
        };
        renderList();
      });
    });

    const fdBtn = makeBtn('tf-btn-folder', 'フォルダに追加', '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>');
    fdBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isPopupOpenFor(fdBtn)) { closeAllPopups(); return; }
      openFolderPickerPopup(fdBtn, getWatchChannelId(), 'default');
    });

    const firstChild = rightControls.firstChild;
    [langBtn, tsBtn, coBtn, sbBtn, plBtn, fdBtn].forEach(b => rightControls.insertBefore(b, firstChild));
  }

  function onVideoTick() {
    const vid = getWatchVideoId();
    if (!vid) return;
    if (vid !== currentVideoId) {
      currentVideoId = vid;
      currentChannelId = '';
      subtitleAppliedForVideo = '';
      subtitleRetryCount = 0;
      currentLangIsJa = null;
      commentFinishedForVideo = '';
      pipDismissedForVideo = '';
      endScreenShownForVideo = '';
      watched90RecordedForVideo = '';
      removeEndScreenOverlay();
      tsItemsCache = [];
      const tsBtnEl = document.getElementById('tf-btn-timestamps');
      if (tsBtnEl) tsBtnEl.classList.add('tf-yt-hidden');
      fetchSponsorSegments(vid);
      fetchWatchDetails(vid);
      setTimeout(() => applyAutoSubtitle(vid), 1000);
    }
    injectStyles();
    ensureToolbarButtons();
    bindVideoEvents();
    updatePipState();
    if (uiSettings.commentVisible && commentFinishedForVideo !== vid && !commentOverlayOpen && document.getElementById('movie_player')) {
      toggleCommentOverlay(true);
    }

    const video = document.querySelector('video.html5-main-video');
    if (video && video.duration > 10 && video.currentTime > 1) {
      const pct = Math.min(100, Math.round((video.currentTime / video.duration) * 100));
      const prevPct = Number(lastSavedProgressByVideo[vid]) || 0;
      if (Math.abs(pct - prevPct) >= 5 || (pct > 90 && prevPct <= 90)) {
        lastSavedProgressByVideo[vid] = pct;
        try {
          chrome.storage.local.get(['tubeFolio_video_progress_map'], (res) => {
            const map = (res && res.tubeFolio_video_progress_map && typeof res.tubeFolio_video_progress_map === 'object') ? { ...res.tubeFolio_video_progress_map } : {};
            map[vid] = pct;
            const keys = Object.keys(map);
            if (keys.length > 1000) {
              keys.slice(0, keys.length - 1000).forEach(k => delete map[k]);
            }
            chrome.storage.local.set({ tubeFolio_video_progress_map: map }).catch(() => {});
          });
        } catch (_) {}
      }
    }
    if (video && video.duration > 0 && (video.currentTime / video.duration) > 0.9 && watched90RecordedForVideo !== vid) {
      watched90RecordedForVideo = vid;
      try {
        chrome.storage.local.get(['tubeFolio_watched_90_ids'], (res) => {
          const prev = (res && Array.isArray(res.tubeFolio_watched_90_ids)) ? res.tubeFolio_watched_90_ids : [];
          if (!prev.includes(vid)) {
            const next = [...prev, vid].slice(-2000);
            chrome.storage.local.set({ tubeFolio_watched_90_ids: next }).catch(() => {});
          }
        });
      } catch (_) {}
    }
    if (video && video.ended && settings.endScreenEnabled && endScreenShownForVideo !== vid) {
      endScreenShownForVideo = vid;
      showEndScreenOverlay();
    }
    if (video && settings.sponsorBlock && sbSegments.length > 0 && !video.paused) {
      const t = video.currentTime;
      for (const seg of sbSegments) {
        const [s, e] = seg.segment || [0, 0];
        if (t >= s && t < e - 0.3 && !sbSkippedIds.has(seg.UUID)) {
          sbSkippedIds.add(seg.UUID);
          video.currentTime = e;
          showSponsorNotice(SB_LABELS[seg.category] || seg.category, t, seg.UUID);
          break;
        }
      }
    }
  }

  document.addEventListener('click', (e) => {
    const link = e.target && e.target.closest ? e.target.closest('a[href*="/watch"]') : null;
    if (link && window.location.pathname === '/watch') {
      const href = link.getAttribute('href') || '';
      const vm = href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
      const tm = href.match(/[?&]t=(\d+)/);
      if (vm && tm && vm[1] === getWatchVideoId()) {
        e.preventDefault();
        e.stopPropagation();
        seekVideoTo(Number(tm[1]));
        return;
      }
    }
    if (!e.target.closest('.tf-yt-popup') && !e.target.closest('.tf-yt-btn') && !e.target.closest('#tf-channel-folder-btn')) {
      closeAllPopups();
    }
  }, true);

  function applyPipPosition(box) {
    if (!box) return;
    box.style.left = '';
    box.style.right = '';
    box.style.top = '';
    box.style.bottom = '';
    const pos = settings.pipPosition || 'bottom-right';
    if (pos === 'manual' && typeof uiSettings.pipManualLeft === 'number' && typeof uiSettings.pipManualTop === 'number') {
      box.style.left = `${Math.max(8, Math.min(window.innerWidth - 388, uiSettings.pipManualLeft))}px`;
      box.style.top = `${Math.max(8, Math.min(window.innerHeight - 222, uiSettings.pipManualTop))}px`;
    } else if (pos === 'top-left') {
      box.style.left = '16px';
      box.style.top = '72px';
    } else if (pos === 'top-right') {
      box.style.right = '16px';
      box.style.top = '72px';
    } else if (pos === 'bottom-left') {
      box.style.left = '16px';
      box.style.bottom = '16px';
    } else {
      box.style.right = '16px';
      box.style.bottom = '16px';
    }
  }

  function destroyPipBox() {
    if (pipRafId) {
      cancelAnimationFrame(pipRafId);
      pipRafId = 0;
    }
    const box = document.getElementById('tf-pip-box');
    if (box) box.remove();
  }

  function updatePipState() {
    const player = document.getElementById('movie_player');
    if (!player) return;
    const isFullscreen = !!document.fullscreenElement || player.classList.contains('ytp-fullscreen');
    const vid = getWatchVideoId();

    if (!settings.pipEnabled || isFullscreen || !vid || pipDismissedForVideo === vid || window.location.pathname !== '/watch') {
      destroyPipBox();
      return;
    }

    const candidates = ['#player-full-bleed-container', '#full-bleed-container', '#player-container-outer', '#player-container-inner', '#player'];
    let visibleContainer = null;
    let visibleRect = null;
    for (const sel of candidates) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.height > 100 && r.width > 100) {
        visibleContainer = el;
        visibleRect = r;
        break;
      }
    }
    const shouldPip = window.scrollY > 250 && !!visibleContainer && visibleRect.bottom < 60;
    if (!shouldPip) {
      destroyPipBox();
      return;
    }

    let box = document.getElementById('tf-pip-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'tf-pip-box';
      box.innerHTML = `
        <canvas id="tf-pip-canvas" width="760" height="428"></canvas>
        <div id="tf-pip-bar">
          <span style="font-weight:600;opacity:0.9;">ミニプレイヤー (ドラッグで移動)</span>
          <div style="display:flex;gap:4px;">
            <button type="button" data-pip-corner="top-left" class="tf-co-btn" title="左上">↖</button>
            <button type="button" data-pip-corner="top-right" class="tf-co-btn" title="右上">↗</button>
            <button type="button" data-pip-corner="bottom-left" class="tf-co-btn" title="左下">↙</button>
            <button type="button" data-pip-corner="bottom-right" class="tf-co-btn" title="右下">↘</button>
            <button type="button" data-pip-close class="tf-co-btn" title="閉じる">✕</button>
          </div>
        </div>
        <div id="tf-pip-progress"><div id="tf-pip-progress-fill"></div></div>
      `;
      applyPipPosition(box);

      const canvas = box.querySelector('#tf-pip-canvas');
      const fill = box.querySelector('#tf-pip-progress-fill');
      const bar = box.querySelector('#tf-pip-bar');

      canvas.addEventListener('click', () => {
        const v = document.querySelector('video.html5-main-video');
        if (!v) return;
        if (v.paused) v.play().catch(() => {});
        else v.pause();
      });

      box.querySelector('#tf-pip-progress').addEventListener('click', (ev) => {
        ev.stopPropagation();
        const v = document.querySelector('video.html5-main-video');
        if (!v || !v.duration) return;
        const r = ev.currentTarget.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
        seekVideoTo(ratio * v.duration);
      });

      bar.querySelector('[data-pip-close]').addEventListener('click', (ev) => {
        ev.stopPropagation();
        pipDismissedForVideo = getWatchVideoId();
        destroyPipBox();
      });

      bar.querySelectorAll('[data-pip-corner]').forEach(b => {
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const c = b.getAttribute('data-pip-corner');
          settings.pipPosition = c;
          chrome.storage.local.get(['tubeFolio_yt_tools_settings'], (r) => {
            const cur = (r && r.tubeFolio_yt_tools_settings) || {};
            chrome.storage.local.set({ tubeFolio_yt_tools_settings: { ...cur, pipPosition: c } }).catch(() => {});
          });
          applyPipPosition(box);
        });
      });

      let startX = 0, startY = 0, origL = 0, origT = 0;
      bar.addEventListener('mousedown', (ev) => {
        if (ev.target.closest('button')) return;
        pipDragging = true;
        const bRect = box.getBoundingClientRect();
        startX = ev.clientX;
        startY = ev.clientY;
        origL = bRect.left;
        origT = bRect.top;
        ev.preventDefault();
      });
      window.addEventListener('mousemove', (ev) => {
        if (!pipDragging) return;
        const nl = Math.max(8, Math.min(window.innerWidth - 388, origL + (ev.clientX - startX)));
        const nt = Math.max(8, Math.min(window.innerHeight - 222, origT + (ev.clientY - startY)));
        box.style.right = 'auto';
        box.style.bottom = 'auto';
        box.style.left = `${nl}px`;
        box.style.top = `${nt}px`;
        uiSettings.pipManualLeft = nl;
        uiSettings.pipManualTop = nt;
        settings.pipPosition = 'manual';
      });
      window.addEventListener('mouseup', () => {
        if (!pipDragging) return;
        pipDragging = false;
        saveUiSettings();
        chrome.storage.local.get(['tubeFolio_yt_tools_settings'], (r) => {
          const cur = (r && r.tubeFolio_yt_tools_settings) || {};
          chrome.storage.local.set({ tubeFolio_yt_tools_settings: { ...cur, pipPosition: 'manual' } }).catch(() => {});
        });
      });

      document.body.appendChild(box);

      const ctx = canvas.getContext('2d');
      const drawLoop = () => {
        if (!document.getElementById('tf-pip-box')) return;
        const v = document.querySelector('video.html5-main-video');
        if (v && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0 && ctx) {
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const scale = Math.min(canvas.width / v.videoWidth, canvas.height / v.videoHeight);
          const dw = v.videoWidth * scale;
          const dh = v.videoHeight * scale;
          const dx = (canvas.width - dw) / 2;
          const dy = (canvas.height - dh) / 2;
          ctx.drawImage(v, dx, dy, dw, dh);
        }
        if (v && v.duration && fill) {
          fill.style.width = `${Math.min(100, (v.currentTime / v.duration) * 100)}%`;
        }
        pipRafId = requestAnimationFrame(drawLoop);
      };
      pipRafId = requestAnimationFrame(drawLoop);
    } else if (!pipDragging) {
      applyPipPosition(box);
    }
  }

  function removeEndScreenOverlay() {
    const el = document.getElementById('tf-endscreen-overlay');
    if (el) el.remove();
  }

  function showEndScreenOverlay() {
    if (!settings.endScreenEnabled) return;
    const player = document.getElementById('movie_player');
    if (!player) return;
    removeEndScreenOverlay();

    const overlay = document.createElement('div');
    overlay.id = 'tf-endscreen-overlay';
    try {
      const chime = new Audio(chrome.runtime.getURL('sounds/endscreen_chime.mp3'));
      chime.volume = 0.8;
      chime.play().catch(() => {});
    } catch (_) {}
    overlay.innerHTML = `
      <div class="tf-es-head">
        <span style="font-size:14px;font-weight:700;">次におすすめの動画</span>
        <div style="display:flex;gap:8px;">
          <button type="button" id="tf-es-reroll" class="tf-co-btn" style="padding:4px 10px;font-size:11px;">選び直し</button>
          <button type="button" id="tf-es-close" class="tf-co-btn" style="padding:4px 10px;font-size:11px;">閉じる ✕</button>
        </div>
      </div>
      <div class="tf-es-grid" id="tf-es-grid">
        <div style="grid-column:1 / -1;display:flex;align-items:center;justify-content:center;color:#a1a1aa;font-size:12px;">おすすめ動画を取得中...</div>
      </div>
    `;
    overlay.querySelector('#tf-es-close').addEventListener('click', (e) => {
      e.stopPropagation();
      removeEndScreenOverlay();
    });

    const loadRecommendations = () => {
      const grid = overlay.querySelector('#tf-es-grid');
      if (grid) grid.innerHTML = '<div style="grid-column:1 / -1;display:flex;align-items:center;justify-content:center;color:#a1a1aa;font-size:12px;">おすすめ動画を選出中...</div>';
      const listMatch = (window.location.search || '').match(/[?&]list=([^&]+)/);
      const currentListId = listMatch ? decodeURIComponent(listMatch[1]) : '';
      chrome.runtime.sendMessage({
        action: 'GET_END_SCREEN_RECOMMENDATIONS',
        currentVideoId: getWatchVideoId(),
        currentListId
      }, (res) => {
        if (!document.getElementById('tf-endscreen-overlay')) return;
        const videos = (res && res.success && Array.isArray(res.videos)) ? res.videos : [];
        if (videos.length === 0) {
          grid.innerHTML = '<div style="grid-column:1 / -1;display:flex;align-items:center;justify-content:center;color:#a1a1aa;font-size:12px;">再生リストにおすすめ可能な動画が見つかりませんでした</div>';
          return;
        }
        grid.innerHTML = videos.slice(0, 4).map(v => `
          <a class="tf-es-card" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}">
            <div style="position:relative;aspect-ratio:16/9;width:100%;background:#000;overflow:hidden;">
              <img src="${escapeHtml(v.thumbnail || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}" alt="" style="width:100%;height:100%;object-fit:contain;">
              ${v.isNextInPlaylist ? '<span style="position:absolute;top:6px;left:6px;padding:2px 6px;border-radius:4px;background:rgba(37,99,235,0.9);color:#fff;font-size:10px;font-weight:700;">次の動画</span>' : ''}
            </div>
            <div style="padding:7px 9px;">
              <div style="font-size:11px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(v.title || v.id)}</div>
            </div>
          </a>
        `).join('');
      });
    };

    overlay.querySelector('#tf-es-reroll').addEventListener('click', (e) => {
      e.stopPropagation();
      loadRecommendations();
    });

    player.appendChild(overlay);
    loadRecommendations();
  }

  function bindVideoEvents() {
    const video = document.querySelector('video.html5-main-video');
    if (!video || video.dataset.tfBound === '1') return;
    video.dataset.tfBound = '1';
    video.addEventListener('ended', () => {
      const vid = getWatchVideoId();
      if (settings.endScreenEnabled && vid && endScreenShownForVideo !== vid) {
        endScreenShownForVideo = vid;
        showEndScreenOverlay();
      }
      const cancelAutoNav = document.querySelector('.ytp-autonav-endscreen-upnext-cancel-button, .ytp-upnext-cancel-button');
      if (cancelAutoNav) cancelAutoNav.click();
    });
    video.addEventListener('timeupdate', () => {
      const beforeSec = Math.max(0, Number(settings.endScreenBeforeSec) || 0);
      const vid = getWatchVideoId();
      if (settings.endScreenEnabled && beforeSec > 0 && vid && video.duration > beforeSec + 2 && !video.paused) {
        if ((video.duration - video.currentTime) <= beforeSec && endScreenShownForVideo !== vid) {
          endScreenShownForVideo = vid;
          showEndScreenOverlay();
        }
      }
      if (document.getElementById('tf-endscreen-overlay') && video.duration > 1 && (video.duration - video.currentTime) <= 0.35 && !video.paused) {
        video.pause();
      }
    });
    video.addEventListener('play', () => {
      const beforeSec = Math.max(0, Number(settings.endScreenBeforeSec) || 0);
      if (!video.duration || video.currentTime < video.duration - beforeSec - 2) {
        removeEndScreenOverlay();
      }
    });
  }

  window.addEventListener('scroll', () => {
    if (window.location.pathname === '/watch') updatePipState();
  }, { passive: true });
  document.addEventListener('fullscreenchange', updatePipState);

  function injectThumbQuickSaveButtons() {
    if (!settings.ytThumbQuickSave) {
      document.querySelectorAll('.tf-yt-thumb-qs-btn').forEach(el => el.remove());
      return;
    }
    const selector = [
      'a#thumbnail[href*="/watch?v="]',
      'a#thumbnail[href*="/shorts/"]',
      'a.yt-lockup-view-model__content-image[href*="/watch?v="]',
      'a.yt-lockup-view-model__content-image[href*="/shorts/"]',
      'a.yt-lockup-view-model-wiz__content-image[href*="/watch?v="]',
      'a.yt-lockup-view-model-wiz__content-image[href*="/shorts/"]',
      'ytd-thumbnail a[href*="/watch?v="]',
      'ytd-thumbnail a[href*="/shorts/"]',
      'yt-lockup-view-model a[href*="/watch?v="]',
      'yt-lockup-view-model a[href*="/shorts/"]',
      'ytm-shorts-lockup-view-model a[href*="/shorts/"]',
      'ytm-shorts-lockup-view-model-v2 a[href*="/shorts/"]',
      'ytd-grid-video-renderer a[href*="/watch?v="]',
      'ytd-channel-featured-content-renderer a[href*="/watch?v="]'
    ].join(', ');
    const links = document.querySelectorAll(selector);
    links.forEach(a => {
      const href = a.getAttribute('href') || '';
      const m = href.match(/[?&]v=([a-zA-Z0-9_-]{11})/) || href.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
      if (!m) return;
      const hasThumbVisual = a.id === 'thumbnail'
        || !!a.querySelector('img, yt-img-shadow, yt-thumbnail-view-model')
        || !!a.closest('ytd-thumbnail, yt-thumbnail-view-model, .shortsLockupViewModelHostThumbnailContainer');
      if (!hasThumbVisual) return;
      const vid = m[1];
      const host = a.closest('ytd-thumbnail, yt-thumbnail-view-model, .shortsLockupViewModelHostThumbnailContainer') || a.querySelector('yt-thumbnail-view-model') || a;
      if (host.querySelector('.tf-yt-thumb-qs-btn')) return;
      if (getComputedStyle(host).position === 'static') {
        host.style.position = 'relative';
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tf-yt-thumb-qs-btn';
      btn.title = '後で見る（設定した再生リスト）に保存';
      btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const isSaved = btn.classList.contains('tf-qs-saved');
        chrome.storage.local.get(['tubeFolio_quick_save_playlist_id', 'tubeFolio_quick_save_playlist_title'], (st) => {
          const plId = (st && st.tubeFolio_quick_save_playlist_id) ? st.tubeFolio_quick_save_playlist_id : 'WL';
          const plTitle = (st && st.tubeFolio_quick_save_playlist_title) ? st.tubeFolio_quick_save_playlist_title : '後で見る';
          const nextAdd = !isSaved;
          chrome.runtime.sendMessage({ action: 'TOGGLE_VIDEO_IN_PLAYLIST', playlistId: plId, videoId: vid, add: nextAdd }, (r2) => {
            if (r2 && r2.success) {
              btn.classList.toggle('tf-qs-saved', nextAdd);
              btn.innerHTML = nextAdd
                ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>'
                : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
              showYtToast(nextAdd ? `「${plTitle}」に追加しました` : `「${plTitle}」から削除しました`);
            } else {
              showYtToast('再生リストへの保存に失敗しました');
            }
          });
        });
      });
      host.appendChild(btn);
    });
  }

  function isChannelPage() {
    return /^\/(@[^/]+|channel\/UC[^/]+|c\/[^/]+|user\/[^/]+)/.test(window.location.pathname || '');
  }

  function getChannelPageId() {
    const m = (window.location.pathname || '').match(/\/channel\/(UC[a-zA-Z0-9_-]+)/);
    if (m) return m[1];
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) {
      const cm = (canon.getAttribute('href') || '').match(/\/channel\/(UC[a-zA-Z0-9_-]+)/);
      if (cm) return cm[1];
    }
    const metaId = document.querySelector('meta[itemprop="identifier"]');
    if (metaId && /^UC[a-zA-Z0-9_-]+$/.test(metaId.getAttribute('content') || '')) {
      return metaId.getAttribute('content');
    }
    const scripts = document.querySelectorAll('script');
    for (const sc of scripts) {
      const txt = sc.textContent || '';
      if (!txt.includes('"externalId":"UC') && !txt.includes('"browseId":"UC')) continue;
      const sm = txt.match(/"(?:externalId|browseId)":"(UC[a-zA-Z0-9_-]+)"/);
      if (sm) return sm[1];
    }
    return '';
  }

  function isChannelVideoTab() {
    return /^\/(@[^/]+|channel\/UC[^/]+|c\/[^/]+|user\/[^/]+)(\/(featured|videos|shorts))?\/?$/i.test(window.location.pathname || '');
  }

  function updateChannelBtnActiveState() {
    const btn = document.getElementById('tf-channel-folder-btn');
    if (!btn) return;
    btn.classList.toggle('tf-ch-filter-active', Boolean(uiSettings.channelHideMembersOnly || uiSettings.channelHideWatched));
  }

  function getWatchedProgressPercent(card) {
    if (!card) return 0;
    if (card.querySelector('ytd-thumbnail-overlay-playback-status-renderer')) return 100;
    const prog = card.querySelector('ytd-thumbnail-overlay-resume-playback-renderer #progress, .ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment, yt-thumbnail-overlay-progress-bar-view-model [style*="width"]');
    if (!prog) return 0;
    const w = prog.style && prog.style.width ? String(prog.style.width).trim() : '';
    if (w.endsWith('%')) {
      const pct = parseFloat(w);
      return Number.isFinite(pct) ? pct : 0;
    }
    const rect = prog.getBoundingClientRect();
    const pRect = prog.parentElement ? prog.parentElement.getBoundingClientRect() : null;
    if (pRect && pRect.width > 0) {
      return (rect.width / pRect.width) * 100;
    }
    return 0;
  }

  function applyChannelPageFilters() {
    const cardSelector = 'ytd-rich-item-renderer, ytd-grid-video-renderer, ytd-video-renderer, ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, yt-lockup-view-model';
    if (!isChannelVideoTab() || (!uiSettings.channelHideMembersOnly && !uiSettings.channelHideWatched)) {
      document.querySelectorAll('.tf-ch-filtered-hide').forEach(el => el.classList.remove('tf-ch-filtered-hide'));
      return;
    }
    const cards = document.querySelectorAll(cardSelector);
    cards.forEach(card => {
      if (card.parentElement && card.parentElement.closest(cardSelector)) return;
      let shouldHide = false;
      if (uiSettings.channelHideMembersOnly) {
        if (card.querySelector('.badge-style-type-members-only, [aria-label*="メンバー限定"], [aria-label*="Members only"], [aria-label*="メンバーのみ"]')) {
          shouldHide = true;
        } else {
          const badges = card.querySelectorAll('ytd-badge-supported-renderer, .badge, badge-shape, .yt-badge-shape__text, yt-badge-view-model');
          for (const b of badges) {
            if (/メンバー限定|メンバーのみ|Members only/i.test(b.textContent || '')) {
              shouldHide = true;
              break;
            }
          }
        }
      }
      if (!shouldHide && uiSettings.channelHideWatched) {
        if (getWatchedProgressPercent(card) > 90) {
          shouldHide = true;
        }
      }
      card.classList.toggle('tf-ch-filtered-hide', shouldHide);
    });
  }

  function openChannelToolsPopup(anchorBtn) {
    const pop = createPopupNearBtn(anchorBtn, 'TubeFolio', { placement: 'below' });
    const body = pop.querySelector('.tf-yt-popup-body');
    body.innerHTML = '';

    const folderBtn = document.createElement('button');
    folderBtn.type = 'button';
    folderBtn.className = 'tf-ch-menu-btn';
    folderBtn.innerHTML = '<span>📁 フォルダ</span><span style="font-size:11px;color:#a1a1aa;">▾</span>';

    const folderListEl = document.createElement('div');
    folderListEl.className = 'tf-ch-folder-list';
    folderListEl.style.display = 'none';
    let folderLoaded = false;

    folderBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const isOpen = folderListEl.style.display !== 'none';
      folderListEl.style.display = isOpen ? 'none' : 'block';
      if (!isOpen && !folderLoaded) {
        folderLoaded = true;
        renderFolderPickerInto(folderListEl, getChannelPageId(), { closeOnSelect: false });
      }
    });

    const mkToggleBtn = (label, key) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tf-ch-menu-btn';
      const renderState = () => {
        const on = !!uiSettings[key];
        b.innerHTML = `<span>${escapeHtml(label)}</span><span class="tf-ch-menu-pill ${on ? 'tf-on' : ''}">${on ? 'ON' : 'OFF'}</span>`;
      };
      renderState();
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        uiSettings[key] = !uiSettings[key];
        saveUiSettings();
        renderState();
        updateChannelBtnActiveState();
        applyChannelPageFilters();
      });
      return b;
    };

    body.appendChild(folderBtn);
    body.appendChild(folderListEl);
    body.appendChild(mkToggleBtn('メン限を非表示', 'channelHideMembersOnly'));
    body.appendChild(mkToggleBtn('視聴済みを非表示', 'channelHideWatched'));
  }

  function syncChannelBtnSize(btn, container) {
    if (!btn || !container) return;
    const refBtn = container.querySelector('button:not(#tf-channel-folder-btn)');
    if (!refBtn) return;
    const rect = refBtn.getBoundingClientRect();
    if (rect.height >= 30 && rect.height <= 52) {
      btn.style.height = `${Math.round(rect.height)}px`;
    }
    const fs = getComputedStyle(refBtn).fontSize;
    if (fs) btn.style.fontSize = fs;
  }

  function ensureChannelPageFolderButton() {
    if (!isChannelPage()) {
      const old = document.getElementById('tf-channel-folder-btn');
      if (old) old.remove();
      return;
    }
    const existing = document.getElementById('tf-channel-folder-btn');
    if (existing) {
      syncChannelBtnSize(existing, existing.parentElement);
      updateChannelBtnActiveState();
      return;
    }
    const actionsRow = document.querySelector('yt-flexible-actions-view-model, ytd-c4-tabbed-header-renderer #buttons, #page-header yt-subscribe-button-view-model');
    if (!actionsRow) return;
    const targetParent = actionsRow.tagName === 'YT-SUBSCRIBE-BUTTON-VIEW-MODEL' ? actionsRow.parentElement : actionsRow;
    if (!targetParent) return;

    const btn = document.createElement('button');
    btn.id = 'tf-channel-folder-btn';
    btn.type = 'button';
    btn.title = 'TubeFolio メニュー';
    btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg><span>TubeFolio</span>';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isPopupOpenFor(btn)) { closeAllPopups(); return; }
      openChannelToolsPopup(btn);
    });
    targetParent.appendChild(btn);
    syncChannelBtnSize(btn, targetParent);
    updateChannelBtnActiveState();
  }

  const shownNotifyBannerIds = new Set();

  function showCustomNotifyBanner(item) {
    if (!item || !item.videoId) return;
    if (!item.isTest) {
      if (shownNotifyBannerIds.has(item.videoId)) return;
      shownNotifyBannerIds.add(item.videoId);
    }
    injectStyles();
    let container = document.getElementById('tf-yt-notify-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'tf-yt-notify-container';
      document.body.appendChild(container);
    }
    while (container.children.length >= 4) {
      container.firstElementChild.remove();
    }
    const badgeHtml = item.isTest
      ? '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:9999px;background:rgba(245,158,11,0.16);color:#fcd34d;font-size:10px;font-weight:600;">🧪 通知テスト</span>'
      : item.reason === 'keyword'
        ? `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:9999px;background:rgba(59,130,246,0.16);color:#93c5fd;font-size:10px;font-weight:600;">✨ キーワード: ${escapeHtml(item.matchedKeyword || '')}</span>`
        : '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:9999px;background:rgba(16,185,129,0.16);color:#6ee7b7;font-size:10px;font-weight:600;">🔔 新着動画</span>';

    chrome.storage.local.get(['tubeFolio_quick_save_playlist_id', 'tubeFolio_quick_save_playlist_title'], (st) => {
      const plId = (st && st.tubeFolio_quick_save_playlist_id) ? st.tubeFolio_quick_save_playlist_id : 'WL';
      const plTitle = (st && st.tubeFolio_quick_save_playlist_title) ? st.tubeFolio_quick_save_playlist_title : '後で見る';

      const card = document.createElement('div');
      card.className = 'tf-yt-notify-card';
      card.style.cssText = 'pointer-events:auto;background:rgba(28,28,30,0.95);backdrop-filter:blur(12px);border-radius:16px;border:1px solid rgba(63,63,70,0.85);box-shadow:0 20px 40px rgba(0,0,0,0.6);padding:12px;display:flex;flex-direction:column;gap:10px;color:#f5f5f4;';
      card.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          ${badgeHtml}
        </div>
        <div data-tf-n-open style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;">
          <img src="${escapeHtml(item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`)}" alt="" style="width:96px;height:56px;border-radius:8px;object-fit:cover;flex-shrink:0;background:#1c1917;border:1px solid rgba(63,63,70,0.6);">
          <div style="min-width:0;flex:1;">
            <div style="font-size:12px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:#f5f5f4;">${escapeHtml(item.title || item.videoId)}</div>
            <div style="font-size:11px;color:#a8a29e;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.channel || '')}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:2px;">
          <button type="button" data-tf-n-wl style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:8px;border:none;background:#292524;color:#f5f5f4;font-size:11px;font-weight:500;cursor:pointer;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            <span>${escapeHtml(plTitle)}</span>
          </button>
          <button type="button" data-tf-n-close style="background:transparent;border:none;color:#a8a29e;font-size:11px;cursor:pointer;padding:2px 6px;">閉じる</button>
        </div>
      `;
      let timer = setTimeout(() => { if (card.parentNode) card.remove(); }, 12000);
      card.addEventListener('mouseenter', () => { clearTimeout(timer); });
      card.addEventListener('mouseleave', () => { timer = setTimeout(() => { if (card.parentNode) card.remove(); }, 6000); });
      card.querySelector('[data-tf-n-close]').addEventListener('click', () => card.remove());
      card.querySelector('[data-tf-n-open]').addEventListener('click', () => {
        window.open(`https://www.youtube.com/watch?v=${encodeURIComponent(item.videoId)}`, '_blank', 'noopener,noreferrer');
        card.remove();
      });
      card.querySelector('[data-tf-n-wl]').addEventListener('click', (ev) => {
        ev.stopPropagation();
        const wlBtn = ev.currentTarget;
        chrome.runtime.sendMessage({ action: 'TOGGLE_VIDEO_IN_PLAYLIST', playlistId: plId, videoId: item.videoId, add: true }, (r2) => {
          if (r2 && r2.success) {
            wlBtn.innerHTML = '<span>✓ 保存済み</span>';
            wlBtn.style.background = '#2563eb';
            wlBtn.style.color = '#fff';
          }
        });
      });
      container.appendChild(card);
    });
  }

  try {
    chrome.runtime.onMessage.addListener((req) => {
      if (req && req.action === 'SHOW_CUSTOM_NOTIFY_BANNER' && req.item) {
        showCustomNotifyBanner(req.item);
      }
    });
  } catch (_) {}

  window.addEventListener('yt-navigate-finish', () => {
    setTimeout(() => {
      injectStyles();
      injectThumbQuickSaveButtons();
      ensureChannelPageFolderButton();
      applyChannelPageFilters();
      onVideoTick();
    }, 500);
  });

  setInterval(tickAdFastForward, 250);
  // コメントオーバーレイの下から上への自動スクロール
  setInterval(() => {
    if (!commentOverlayOpen) return;
    const spd = Number(uiSettings.commentScrollSpeed);
    if (!spd || spd <= 0) return;
    const listEl = document.querySelector('#tf-comment-overlay .tf-co-list');
    if (!listEl || listEl.matches(':hover')) return;
    if (listEl.scrollHeight > listEl.clientHeight) {
      commentScrollAccum += spd;
      if (commentScrollAccum >= 1) {
        const step = Math.floor(commentScrollAccum);
        commentScrollAccum -= step;
        if (listEl.scrollTop + listEl.clientHeight >= listEl.scrollHeight - 2) {
          if (uiSettings.commentEndBehavior === 'hide') {
            commentFinishedForVideo = currentVideoId;
            toggleCommentOverlay(false);
          } else {
            listEl.scrollTop = 0;
          }
        } else {
          listEl.scrollTop += step;
        }
      }
    }
  }, 50);
  function getBedtimeSessionKey(now, startStr, endStr) {
    const parseHm = (s) => {
      const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/);
      return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
    };
    const startMin = parseHm(startStr);
    const endMin = parseHm(endStr);
    if (startMin < 0 || endMin < 0 || startMin === endMin) return '';
    const curMin = now.getHours() * 60 + now.getMinutes();
    const fmtDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (startMin < endMin) {
      if (curMin >= startMin && curMin < endMin) return `${fmtDate(now)}_${startStr}_${endStr}`;
      return '';
    }
    if (curMin >= startMin) {
      return `${fmtDate(now)}_${startStr}_${endStr}`;
    }
    if (curMin < endMin) {
      const prev = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      return `${fmtDate(prev)}_${startStr}_${endStr}`;
    }
    return '';
  }

  function showBedtimeOverlay(sessionKey) {
    if (document.getElementById('tf-bedtime-overlay')) return;
    const video = document.querySelector('video.html5-main-video');
    if (video && !video.paused) video.pause();

    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const startStr = settings.bedtimeStart || '23:30';
    const endStr = settings.bedtimeEnd || '06:00';

    const ov = document.createElement('div');
    ov.id = 'tf-bedtime-overlay';
    ov.innerHTML = `
      <style>
        @keyframes tfBtProdFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes tfBtProdCardIn { from { opacity: 0; transform: translateY(10px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
        #tf-bedtime-overlay, #tf-bedtime-overlay * { box-sizing: border-box; }
        #tf-bedtime-overlay {
          position: fixed;
          inset: 0;
          z-index: 2147483640;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(7, 8, 12, 0.88);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          color: #f4f4f5;
          font-family: "YouTube Sans", Roboto, Arial, sans-serif;
          animation: tfBtProdFadeIn 0.2s ease-out;
        }
        #tf-bedtime-overlay .tf-bt-card {
          position: relative;
          width: 100%;
          max-width: 430px;
          border-radius: 22px;
          padding: 22px 22px 18px;
          text-align: left;
          overflow: hidden;
          background: linear-gradient(180deg, rgba(14, 24, 21, 0.96) 0%, rgba(9, 15, 13, 0.98) 100%);
          border: 1px solid rgba(110, 231, 183, 0.22);
          box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(167, 243, 208, 0.14);
          animation: tfBtProdCardIn 0.24s cubic-bezier(0.16, 1, 0.3, 1);
        }
        #tf-bedtime-overlay .tf-bt-card::before {
          content: "";
          position: absolute;
          top: -90px;
          left: 50%;
          transform: translateX(-50%);
          width: 280px;
          height: 180px;
          background: radial-gradient(circle, rgba(52, 211, 153, 0.22) 0%, rgba(52, 211, 153, 0) 70%);
          pointer-events: none;
        }
        #tf-bedtime-overlay .tf-bt-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          margin-bottom: 18px;
        }
        #tf-bedtime-overlay .tf-bt-head-left {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }
        #tf-bedtime-overlay .tf-bt-icon-wrap {
          width: 44px;
          height: 44px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 9999px;
          background: rgba(52, 211, 153, 0.14);
          border: 1px solid rgba(110, 231, 183, 0.30);
          color: #6ee7b7;
          box-shadow: 0 0 24px rgba(52, 211, 153, 0.22);
        }
        #tf-bedtime-overlay .tf-bt-head-meta {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }
        #tf-bedtime-overlay .tf-bt-title {
          font-size: 16px;
          font-weight: 600;
          line-height: 1.25;
          margin: 0;
          color: #f4f4f5;
        }
        #tf-bedtime-overlay .tf-bt-range {
          display: inline-flex;
          align-items: center;
          width: fit-content;
          padding: 2px 8px;
          border-radius: 9999px;
          font-size: 11px;
          background: rgba(255, 255, 255, 0.06);
          color: #a1a1aa;
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        #tf-bedtime-overlay .tf-bt-time {
          font-size: 26px;
          font-weight: 700;
          letter-spacing: -0.02em;
          font-variant-numeric: tabular-nums;
          line-height: 1;
          flex-shrink: 0;
          background: linear-gradient(180deg, #ffffff 0%, #6ee7b7 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        #tf-bedtime-overlay .tf-bt-primary {
          width: 100%;
          padding: 11px 16px;
          border-radius: 12px;
          border: 1px solid rgba(167, 243, 208, 0.38);
          background: linear-gradient(180deg, #10b981 0%, #059669 100%);
          color: #ffffff;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          box-shadow: 0 8px 20px rgba(16, 185, 129, 0.32);
          transition: filter 0.16s ease;
        }
        #tf-bedtime-overlay .tf-bt-primary:hover { filter: brightness(1.08); }
        #tf-bedtime-overlay .tf-bt-divider {
          height: 1px;
          margin: 14px 0;
          background: rgba(255, 255, 255, 0.08);
        }
        #tf-bedtime-overlay .tf-bt-ext-label {
          font-size: 11px;
          color: #a1a1aa;
          margin: 0 0 8px;
        }
        #tf-bedtime-overlay .tf-bt-seg-row {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 6px;
        }
        #tf-bedtime-overlay .tf-bt-seg {
          padding: 8px 4px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: rgba(255, 255, 255, 0.05);
          color: #e4e4e7;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        #tf-bedtime-overlay .tf-bt-seg:hover {
          border-color: rgba(110, 231, 183, 0.45);
          background: rgba(16, 185, 129, 0.22);
          color: #ffffff;
        }
        #tf-bedtime-overlay .tf-bt-ghost {
          display: block;
          margin: 14px auto 0;
          padding: 6px 10px;
          border: none;
          background: transparent;
          color: #71717a;
          font-size: 11px;
          cursor: pointer;
          transition: color 0.15s ease;
        }
        #tf-bedtime-overlay .tf-bt-ghost:hover { color: #d4d4d8; }
      </style>
      <div class="tf-bt-card" role="dialog" aria-modal="true" aria-label="就寝時間です">
        <div class="tf-bt-header">
          <div class="tf-bt-head-left">
            <div class="tf-bt-icon-wrap">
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
        <button type="button" class="tf-bt-primary" id="tf-bt-sleep">就寝する</button>
        <div class="tf-bt-divider"></div>
        <div class="tf-bt-ext-label">延長する</div>
        <div class="tf-bt-seg-row" role="group" aria-label="延長時間">
          <button type="button" class="tf-bt-seg" data-bt-min="10">+10分</button>
          <button type="button" class="tf-bt-seg" data-bt-min="15">+15分</button>
          <button type="button" class="tf-bt-seg" data-bt-min="30">+30分</button>
          <button type="button" class="tf-bt-seg" data-bt-min="60">+60分</button>
        </div>
        <button type="button" class="tf-bt-ghost" id="tf-bt-stayup">夜更かし（今日は表示しない）</button>
      </div>
    `;
    ov.querySelector('#tf-bt-sleep').addEventListener('click', () => {
      const v = document.querySelector('video.html5-main-video');
      if (v) v.pause();
      chrome.runtime.sendMessage({ action: 'CLOSE_CURRENT_TAB' }, () => { void chrome.runtime.lastError; });
      ov.remove();
    });
    ov.querySelectorAll('[data-bt-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mins = Math.max(1, Number(btn.getAttribute('data-bt-min')) || 15);
        uiSettings.bedtimeSnoozeUntil = Date.now() + mins * 60 * 1000;
        saveUiSettings();
        ov.remove();
        const v = document.querySelector('video.html5-main-video');
        if (v) v.play().catch(() => {});
        showYtToast(`就寝時間を ${mins} 分延長しました`);
      });
    });
    ov.querySelector('#tf-bt-stayup').addEventListener('click', () => {
      uiSettings.bedtimeStayUpKey = sessionKey;
      saveUiSettings();
      ov.remove();
      const v = document.querySelector('video.html5-main-video');
      if (v) v.play().catch(() => {});
    });
    document.body.appendChild(ov);
  }

  function showBreakOverlay() {
    if (document.getElementById('tf-break-overlay')) return;
    const video = document.querySelector('video.html5-main-video');
    if (video && !video.paused) video.pause();
    const ov = document.createElement('div');
    ov.id = 'tf-break-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483639;background:rgba(10,10,14,0.88);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;color:#fff;font-family:"YouTube Sans",Roboto,Arial,sans-serif;padding:20px;';
    ov.innerHTML = `
      <div style="max-width:400px;width:100%;background:#18181b;border:1px solid rgba(255,255,255,0.16);border-radius:18px;padding:24px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.75);">
        <div style="font-size:32px;margin-bottom:8px;">☕</div>
        <h2 style="font-size:20px;font-weight:700;margin:0 0 6px;">休憩時間です</h2>
        <p style="font-size:12px;color:#a1a1aa;margin:0 0 18px;">${Math.max(5, Number(settings.breakMinutes) || 60)} 分間動画を再生しました</p>
        <div style="display:flex;gap:10px;">
          <button type="button" id="tf-brk-rest" style="flex:1;padding:10px 12px;border-radius:10px;border:none;background:#059669;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">休憩する</button>
          <button type="button" id="tf-brk-cont" style="flex:1;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.1);color:#fff;font-size:13px;font-weight:600;cursor:pointer;">そのまま再生する</button>
        </div>
      </div>
    `;
    ov.querySelector('#tf-brk-rest').addEventListener('click', () => {
      uiSettings.breakWatchedSec = 0;
      saveUiSettings();
      const v = document.querySelector('video.html5-main-video');
      if (v) v.pause();
      ov.remove();
    });
    ov.querySelector('#tf-brk-cont').addEventListener('click', () => {
      uiSettings.breakWatchedSec = 0;
      saveUiSettings();
      ov.remove();
      const v = document.querySelector('video.html5-main-video');
      if (v) v.play().catch(() => {});
    });
    document.body.appendChild(ov);
  }

  function checkBedtimeAndBreak() {
    if (window.location.pathname !== '/watch') return;
    const video = document.querySelector('video.html5-main-video');
    if (settings.bedtimeEnabled) {
      const sk = getBedtimeSessionKey(new Date(), settings.bedtimeStart, settings.bedtimeEnd);
      if (sk && Date.now() >= (uiSettings.bedtimeSnoozeUntil || 0) && uiSettings.bedtimeStayUpKey !== sk) {
        showBedtimeOverlay(sk);
        return;
      }
    }
    if (settings.breakEnabled && video && !video.paused && !video.ended && !document.getElementById('tf-break-overlay')) {
      uiSettings.breakWatchedSec = (Number(uiSettings.breakWatchedSec) || 0) + 2;
      breakSaveCounter++;
      if (breakSaveCounter >= 5) {
        breakSaveCounter = 0;
        saveUiSettings();
      }
      const limitSec = Math.max(5, Number(settings.breakMinutes) || 60) * 60;
      if (uiSettings.breakWatchedSec >= limitSec) {
        showBreakOverlay();
      }
    }
  }

  setInterval(() => {
    injectStyles();
    injectThumbQuickSaveButtons();
    ensureChannelPageFolderButton();
    applyChannelPageFilters();
    if (window.location.pathname === '/watch') {
      onVideoTick();
      collectTimestamps();
      renderSponsorBar();
      checkBedtimeAndBreak();
      if (commentOverlayOpen) renderCommentOverlayContent();
    }
  }, 2000);
})();
