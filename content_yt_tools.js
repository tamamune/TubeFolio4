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

  let settings = { adFastForward: true, sponsorBlock: true, autoSubtitle: true, closeChapterOnSelect: false };
  let uiSettings = {
    commentVisible: true,
    commentPosition: 'right',
    commentManualLeft: null,
    commentManualTop: null,
    commentFontSize: 12,
    commentScrollSpeed: 1,
    commentEndBehavior: 'loop'
  };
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
            closeChapterOnSelect: !!res.tubeFolio_yt_tools_settings.closeChapterOnSelect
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
            commentEndBehavior: u.commentEndBehavior === 'hide' ? 'hide' : 'loop'
          };
          commentOverlaySide = uiSettings.commentPosition === 'left' ? 'left' : 'right';
          if (window.location.pathname === '/watch') {
            toggleCommentOverlay(uiSettings.commentVisible);
          }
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
          closeChapterOnSelect: !!nv.closeChapterOnSelect
        };
        renderSponsorBar();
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
      btn.style.display = items.length > 0 ? 'inline-flex' : 'none';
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
    tsBtn.style.display = tsItemsCache.length > 0 ? 'inline-flex' : 'none';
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
    const renderFolderIconMarkup = (folder) => {
      if (folder && folder.iconImage && String(folder.iconImage).startsWith('data:image/')) {
        return `<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex-shrink:0;overflow:hidden;"><img src="${escapeHtml(folder.iconImage)}" alt="" style="width:100%;height:100%;object-fit:contain;"></span>`;
      }
      const color = (folder && folder.color) || '#3b82f6';
      const iconPath = FOLDER_ICON_SVGS[(folder && folder.icon) || 'folder'] || FOLDER_ICON_SVGS.folder;
      return `<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:5px;background:${escapeHtml(color)};color:#fff;flex-shrink:0;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${iconPath}</svg></span>`;
    };

    const fdBtn = makeBtn('tf-btn-folder', 'フォルダに追加', '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>');
    fdBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isPopupOpenFor(fdBtn)) { closeAllPopups(); return; }
      const chId = getWatchChannelId();
      if (!chId) { showYtToast('チャンネルIDを取得できませんでした'); return; }
      const pop = createPopupNearBtn(fdBtn, 'フォルダ');
      const body = pop.querySelector('.tf-yt-popup-body');
      chrome.runtime.sendMessage({ action: 'GET_TUBEFOLIO_FOLDERS' }, (res) => {
        const list = (res && res.success && Array.isArray(res.folders)) ? res.folders : [];
        body.innerHTML = '';
        if (list.length === 0) {
          body.innerHTML = '<div style="padding:16px;text-align:center;color:#a1a1aa;">フォルダがありません</div>';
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
          row.addEventListener('click', () => {
            chrome.runtime.sendMessage({ action: 'TOGGLE_CHANNEL_IN_FOLDER', folderId: f.id, channelId: chId }, (r2) => {
              if (r2 && r2.success) {
                showYtToast(r2.added ? `「${f.name}」に追加しました` : `「${f.name}」から削除しました`);
              }
            });
            pop.remove();
          });
          body.appendChild(row);
        });
      });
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
      fetchSponsorSegments(vid);
      fetchWatchDetails(vid);
      setTimeout(() => applyAutoSubtitle(vid), 1000);
    }
    injectStyles();
    ensureToolbarButtons();
    if (uiSettings.commentVisible && commentFinishedForVideo !== vid && !commentOverlayOpen && document.getElementById('movie_player')) {
      toggleCommentOverlay(true);
    }

    const video = document.querySelector('video.html5-main-video');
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
    if (!e.target.closest('.tf-yt-popup') && !e.target.closest('.tf-yt-btn')) {
      closeAllPopups();
    }
  }, true);

  window.addEventListener('yt-navigate-finish', () => {
    setTimeout(onVideoTick, 500);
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
  setInterval(() => {
    if (window.location.pathname === '/watch') {
      onVideoTick();
      collectTimestamps();
      renderSponsorBar();
      if (commentOverlayOpen) renderCommentOverlayContent();
    }
  }, 2000);
})();
