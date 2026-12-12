// =================================================================
// TubeFolio - Background Service Worker (Manifest V3 - Real Data & Hot Reload)
// =================================================================

// 0. YouTube用ヘッダー書き換えルールを動的登録 (_metadata フォルダ生成回避のため)
function setupYouTubeHeaderRules() {
  try {
    if (!chrome.declarativeNetRequest || !chrome.declarativeNetRequest.updateDynamicRules) {
      return;
    }
    const extId = (chrome.runtime && chrome.runtime.id) ? chrome.runtime.id : '';
    const embedInitiators = extId ? { initiatorDomains: [extId] } : {};
    const rules = [
      {
        id: 1,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Referer', operation: 'set', value: 'https://tubefolio.app/' }
          ]
        },
        condition: {
          urlFilter: '||youtube.com/embed/',
          resourceTypes: ['sub_frame'],
          ...embedInitiators
        }
      },
      {
        id: 2,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Referer', operation: 'set', value: 'https://tubefolio.app/' }
          ]
        },
        condition: {
          urlFilter: '||youtube-nocookie.com/embed/',
          resourceTypes: ['sub_frame'],
          ...embedInitiators
        }
      },
      {
        id: 3,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Referer', operation: 'set', value: 'https://www.youtube.com/' },
            { header: 'Origin', operation: 'set', value: 'https://www.youtube.com' }
          ]
        },
        condition: {
          urlFilter: '||www.youtube.com/youtubei/',
          resourceTypes: ['xmlhttprequest'],
          excludedInitiatorDomains: ['youtube.com']
        }
      },
      {
        id: 4,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            {
              header: 'User-Agent',
              operation: 'set',
              value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
            },
            { header: 'Sec-CH-UA-Mobile', operation: 'set', value: '?0' },
            { header: 'Sec-CH-UA-Platform', operation: 'set', value: '"Windows"' }
          ]
        },
        condition: {
          urlFilter: '||www.youtube.com/',
          resourceTypes: ['xmlhttprequest'],
          excludedInitiatorDomains: ['youtube.com']
        }
      },
      {
        id: 5,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Origin', operation: 'remove' }
          ]
        },
        condition: {
          urlFilter: ':11434/',
          resourceTypes: ['xmlhttprequest', 'other']
        }
      }
    ];
    const res = chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [1, 2, 3, 4, 5],
      addRules: rules
    });
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch (e) {}
}

setupYouTubeHeaderRules();

// 1. 拡張機能再起動時の自動タブオープン処理
chrome.storage.local.get(['tubeFolio_open_after_reload'], (result) => {
  if (result && result.tubeFolio_open_after_reload) {
    chrome.storage.local.remove(['tubeFolio_open_after_reload']).catch(() => {});
    openOrRefreshTubeFolioTab();
  }
});

// 2. 拡張機能インストール / 更新時の初期化
chrome.runtime.onInstalled.addListener(() => {
  setupYouTubeHeaderRules();
  try {
    chrome.contextMenus.removeAll(() => {
      if (chrome.runtime.lastError) return;
      chrome.contextMenus.create({
        id: 'add-to-tubefolio',
        title: 'TubeFolio にこのYouTube動画を保存',
        contexts: ['link', 'page']
      }, () => {
        if (chrome.runtime.lastError) {}
      });
    });
  } catch (e) {}

  chrome.storage.local.get(['tubeFolio_real_videos', 'tubeFolio_yt_chips', 'tubeFolio_cache_version'], (res) => {
    const hasVideos = res && Array.isArray(res.tubeFolio_real_videos) && res.tubeFolio_real_videos.length > 0;
    const hasChips = res && Array.isArray(res.tubeFolio_yt_chips) && res.tubeFolio_yt_chips.some(c => !!c.token);
    const isCurrent = res && res.tubeFolio_cache_version === 3;
    if (!hasVideos || !hasChips || !isCurrent) {
      syncYouTubeSession().catch(() => {});
    }
  });
  console.log('TubeFolio extension reloaded & ready.');
  setupDrivePeriodicSyncAlarm();
});

if (chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    setupYouTubeHeaderRules();
    setupDrivePeriodicSyncAlarm();
  });
}

function setupDrivePeriodicSyncAlarm() {
  try {
    if (!chrome.alarms || !chrome.alarms.create) return;
    chrome.alarms.get('tubefolio_drive_periodic_sync', (existing) => {
      if (chrome.runtime.lastError || !existing || existing.periodInMinutes !== 10) {
        chrome.alarms.create('tubefolio_drive_periodic_sync', { periodInMinutes: 10 });
      }
    });
  } catch (e) {}
}

function setupNotifyCheckAlarm() {
  try {
    if (!chrome.alarms || !chrome.alarms.create) return;
    chrome.storage.local.get(['tubeFolio_notify_state'], (res) => {
      const state = (res && res.tubeFolio_notify_state) || {};
      const mins = Math.max(1, Math.min(120, Number(state.intervalMinutes) || 10));
      chrome.alarms.get('tubefolio_notify_check', (existing) => {
        if (chrome.runtime.lastError || !existing || existing.periodInMinutes !== mins) {
          chrome.alarms.create('tubefolio_notify_check', { periodInMinutes: mins });
        }
      });
    });
  } catch (e) {}
}

let __notifyCheckInFlight = false;
const NOTIFIED_VIDEO_IDS_KEY = 'tubeFolio_notified_video_ids';

async function getNotifiedVideoIdsSet() {
  const res = await chrome.storage.local.get([NOTIFIED_VIDEO_IDS_KEY]).catch(() => ({}));
  const arr = res && Array.isArray(res[NOTIFIED_VIDEO_IDS_KEY]) ? res[NOTIFIED_VIDEO_IDS_KEY] : [];
  return new Set(arr.filter(Boolean));
}

async function addNotifiedVideoIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  const set = await getNotifiedVideoIdsSet();
  ids.forEach(id => { if (id) set.add(id); });
  const arr = Array.from(set).slice(-2000);
  await chrome.storage.local.set({ [NOTIFIED_VIDEO_IDS_KEY]: arr }).catch(() => {});
}

async function runBackgroundNewVideoCheck() {
  if (__notifyCheckInFlight) return;
  __notifyCheckInFlight = true;
  try {
    const res = await chrome.storage.local.get(['tubeFolio_notify_state']).catch(() => ({}));
    const state = (res && res.tubeFolio_notify_state) || {};
    if (!state.enabled) return;
    const bellIds = Array.isArray(state.bellChannelIds) ? state.bellChannelIds : [];
    const keywords = Array.isArray(state.keywords) ? state.keywords : [];
    if (bellIds.length === 0 && keywords.length === 0) return;

    const isBaseline = !state.baselineReady;
    const notifiedSet = await getNotifiedVideoIdsSet();
    const combinedKnown = Array.from(new Set([...(Array.isArray(state.knownVideoIds) ? state.knownVideoIds : []), ...notifiedSet]));
    const checkRes = await checkNewVideosForNotification({
      bellChannelIds: bellIds,
      allChannelIds: Array.isArray(state.allChannelIds) ? state.allChannelIds : [],
      keywords,
      knownVideoIds: combinedKnown,
      baselineOnly: false
    });
    if (!checkRes || !checkRes.success) return;

    const knownSet = new Set(combinedKnown);
    if (Array.isArray(checkRes.discoveredIds)) {
      checkRes.discoveredIds.forEach(id => knownSet.add(id));
    }
    const nextState = {
      ...state,
      knownVideoIds: Array.from(knownSet).slice(-500),
      baselineReady: true
    };
    await chrome.storage.local.set({ tubeFolio_notify_state: nextState }).catch(() => {});

    const rawList = Array.isArray(checkRes.notifications) ? checkRes.notifications : [];
    const filtered = rawList.filter(n => n && n.videoId && !notifiedSet.has(n.videoId));
    const list = isBaseline ? filtered.slice(0, 3) : filtered;
    if (list.length > 0) {
      await addNotifiedVideoIds(list.map(n => n.videoId));
      const prevRes = await chrome.storage.local.get(['tubeFolio_notify_bg_events']).catch(() => ({}));
      const prevEvents = Array.isArray(prevRes && prevRes.tubeFolio_notify_bg_events) ? prevRes.tubeFolio_notify_bg_events : [];
      const seenEvt = new Set();
      const mergedEvents = [];
      [...prevEvents, ...list].forEach((evt) => {
        if (!evt || !evt.videoId || seenEvt.has(evt.videoId)) return;
        seenEvt.add(evt.videoId);
        mergedEvents.push(evt);
      });
      await chrome.storage.local.set({ tubeFolio_notify_bg_events: mergedEvents.slice(-50) }).catch(() => {});
      list.slice(0, 3).forEach((n) => broadcastCustomNotifyBanner(n));
    }
  } catch (e) {} finally {
    __notifyCheckInFlight = false;
  }
}

function broadcastCustomNotifyBanner(item) {
  try {
    if (!chrome.tabs || !chrome.tabs.query || !chrome.tabs.sendMessage || !item) return;
    chrome.tabs.query({ url: ['https://*.youtube.com/*'] }, (tabs) => {
      if (chrome.runtime.lastError || !Array.isArray(tabs)) return;
      tabs.forEach((t) => {
        if (t && t.id) {
          chrome.tabs.sendMessage(t.id, { action: 'SHOW_CUSTOM_NOTIFY_BANNER', item }, () => { void chrome.runtime.lastError; });
        }
      });
    });
  } catch (_) {}
}

if (chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.tubeFolio_notify_state) {
      setupNotifyCheckAlarm();
    }
  });
}

if (chrome.alarms && chrome.alarms.onAlarm) {
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm && alarm.name === 'tubefolio_drive_periodic_sync') {
      performDriveSync({ mode: 'auto', interactive: false }).catch(() => {});
    } else if (alarm && alarm.name === 'tubefolio_notify_check') {
      runBackgroundNewVideoCheck().catch(() => {});
    }
  });
}

setupDrivePeriodicSyncAlarm();
setupNotifyCheckAlarm();
setTimeout(() => runBackgroundNewVideoCheck().catch(() => {}), 5000);

const __endScreenPlCache = new Map();
async function fetchPlaylistVideosCached(playlistId) {
  const pid = String(playlistId || '').trim();
  if (!pid) return [];
  const cached = __endScreenPlCache.get(pid);
  if (cached && Date.now() - cached.ts < 5 * 60 * 1000) {
    return cached.videos;
  }
  const res = await fetchPlaylistVideos(pid).catch(() => null);
  const videos = (res && Array.isArray(res.videos)) ? res.videos : [];
  if (videos.length > 0) {
    __endScreenPlCache.set(pid, { ts: Date.now(), videos });
  }
  return videos;
}

async function getEndScreenRecommendations({ currentVideoId = '', currentListId = '' } = {}) {
  const store = await chrome.storage.local.get(['tubeFolio_quick_save_playlist_id']).catch(() => ({}));
  const targetPlaylistId = (store && store.tubeFolio_quick_save_playlist_id) ? String(store.tubeFolio_quick_save_playlist_id).trim() : 'WL';

  const quickVideos = await fetchPlaylistVideosCached(targetPlaylistId);
  let contextVideos = quickVideos;
  if (currentListId && currentListId !== targetPlaylistId) {
    const ctx = await fetchPlaylistVideosCached(currentListId);
    if (ctx.length > 0) contextVideos = ctx;
  }

  const result = [];
  const usedIds = new Set();
  if (currentVideoId) usedIds.add(currentVideoId);

  // ルール1: 再生中の動画が再生リスト内にあり次の動画がある場合は、次の動画を1番目に選ぶ
  if (currentVideoId && contextVideos.length > 0) {
    const idx = contextVideos.findIndex(v => v && v.id === currentVideoId);
    if (idx >= 0 && idx + 1 < contextVideos.length) {
      const nextVid = contextVideos[idx + 1];
      if (nextVid && nextVid.id && !usedIds.has(nextVid.id)) {
        usedIds.add(nextVid.id);
        result.push({ ...nextVid, isNextInPlaylist: true });
      }
    }
  }

  const pickRandom = (pool) => {
    const candidates = pool.filter(v => v && v.id && !usedIds.has(v.id));
    if (candidates.length === 0) return null;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    usedIds.add(picked.id);
    return picked;
  };

  while (result.length < 4) {
    const picked = pickRandom(quickVideos);
    if (!picked) break;
    result.push({ ...picked, isNextInPlaylist: false });
  }

  return { success: true, videos: result, playlistId: targetPlaylistId };
}

// =================================================================
// 3. ツールバーアイコンクリック時: 拡張機能を更新してからタブを開く
// =================================================================
chrome.action.onClicked.addListener(async () => {
  try {
    await chrome.storage.local.set({ tubeFolio_open_after_reload: true });
    chrome.runtime.reload();
  } catch (err) {
    openOrRefreshTubeFolioTab();
  }
});

function openOrRefreshTubeFolioTab() {
  const targetUrl = chrome.runtime.getURL('index.html');

  chrome.tabs.query({}, (tabs) => {
    if (chrome.runtime.lastError || !tabs) {
      chrome.tabs.create({ url: 'index.html' });
      return;
    }

    const existingTab = tabs.find(tab => tab.url && tab.url.startsWith(targetUrl));

    if (existingTab && existingTab.id) {
      chrome.tabs.reload(existingTab.id, { bypassCache: true }, () => {
        if (chrome.runtime.lastError) {}
        chrome.tabs.update(existingTab.id, { active: true }, () => {
          if (chrome.runtime.lastError) {}
        });
        if (existingTab.windowId && chrome.windows && chrome.windows.update) {
          chrome.windows.update(existingTab.windowId, { focused: true }, () => {
            if (chrome.runtime.lastError) {}
          });
        }
      });
    } else {
      chrome.tabs.create({ url: 'index.html' }, () => {
        if (chrome.runtime.lastError) {}
      });
    }
  });
}

// =================================================================
// 4. YouTube データ抽出 & Innertube API 共通ヘルパー
// =================================================================
function extractPublishedFromParts(parts) {
  if (!Array.isArray(parts)) return '';
  const timeRegex = /(?:\d+\s*(?:秒|分|時間|日|週間|か月|ヶ月|年)前|\d+\s*(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s*ago|\d{4}[/.-]\d{1,2}[/.-]\d{1,2}|ライブ|LIVE|配信中|視聴中|watching|ストリーム配信|Streamed|公開予定|プレミア公開|Scheduled|Premieres|今日|昨日|today|yesterday)/i;
  for (const p of parts) {
    if (typeof p !== 'string') continue;
    const cleaned = p.replace(/\s+/g, ' ').trim();
    if (cleaned && timeRegex.test(cleaned)) {
      return cleaned;
    }
  }
  return '';
}

function extractViewsFromParts(parts) {
  if (!Array.isArray(parts)) return '';
  const viewsRegex = /(?:\d[\d.,]*\s*(?:万|億)?\s*回視聴|\d[\d.,]*\s*[KMB]?\s*views?|人が視聴中|watching)/i;
  for (const p of parts) {
    if (typeof p !== 'string') continue;
    const cleaned = p.replace(/\s+/g, ' ').trim();
    if (cleaned && viewsRegex.test(cleaned)) {
      return cleaned;
    }
  }
  return '';
}

function extractContinuationTokenFromYtData(rootObj) {
  if (!rootObj || typeof rootObj !== 'object') return null;

  function findTokenInItems(items) {
    if (!Array.isArray(items)) return null;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (!it || typeof it !== 'object') continue;
      if (it.continuationItemRenderer) {
        const ep = it.continuationItemRenderer.continuationEndpoint;
        const tok =
          (ep && ep.continuationCommand && ep.continuationCommand.token) ||
          (ep && ep.commandExecutorCommand && Array.isArray(ep.commandExecutorCommand.commands) &&
            ep.commandExecutorCommand.commands.map(c => c.continuationCommand && c.continuationCommand.token).find(Boolean)) ||
          null;
        if (tok) return tok;
      }
    }
    return null;
  }

  // 1. 続き取得レスポンス (onResponseReceivedActions -> appendContinuationItemsAction / reloadContinuationItemsCommand)
  if (Array.isArray(rootObj.onResponseReceivedActions)) {
    for (const act of rootObj.onResponseReceivedActions) {
      const items =
        (act.appendContinuationItemsAction && act.appendContinuationItemsAction.continuationItems) ||
        (act.reloadContinuationItemsCommand && act.reloadContinuationItemsCommand.continuationItems);
      const tok = findTokenInItems(items);
      if (tok) return tok;
    }
  }

  // 2. ホーム初回レスポンス (richGridRenderer.contents)
  let found = null;
  function walk(node, depth = 0) {
    if (!node || typeof node !== 'object' || found || depth > 30) return;
    if (node.richGridRenderer && Array.isArray(node.richGridRenderer.contents)) {
      const tok = findTokenInItems(node.richGridRenderer.contents);
      if (tok) {
        found = tok;
        return;
      }
    }
    if (node.continuationItemRenderer) {
      const ep = node.continuationItemRenderer.continuationEndpoint;
      const tok =
        (ep && ep.continuationCommand && ep.continuationCommand.token) ||
        (ep && ep.commandExecutorCommand && Array.isArray(ep.commandExecutorCommand.commands) &&
          ep.commandExecutorCommand.commands.map(c => c.continuationCommand && c.continuationCommand.token).find(Boolean)) ||
        null;
      if (tok) {
        found = tok;
        return;
      }
    }
    if (node.nextContinuationData && node.nextContinuationData.continuation) {
      found = node.nextContinuationData.continuation;
      return;
    }
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        if (found) break;
        walk(node[i], depth + 1);
      }
    } else {
      for (const k of Object.keys(node)) {
        if (found) break;
        // チップバーやトップバー内のトークンは除外してメインフィードを優先
        if (k === 'header' || k === 'topbar' || k === 'feedFilterChipBarRenderer') continue;
        walk(node[k], depth + 1);
      }
    }
  }
  walk(rootObj, 0);
  return found;
}

function extractChipsFromYtData(rootObj) {
  let result = [];

  function readText(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj.trim();
    if (obj.simpleText) return String(obj.simpleText).trim();
    if (obj.content) return String(obj.content).trim();
    if (Array.isArray(obj.runs)) return obj.runs.map(r => r.text || '').join('').trim();
    return '';
  }

  function walk(node) {
    if (!node || typeof node !== 'object' || result.length > 0) return;

    if (node.feedFilterChipBarRenderer && Array.isArray(node.feedFilterChipBarRenderer.contents)) {
      const items = [];
      const seenLabels = new Set();
      node.feedFilterChipBarRenderer.contents.forEach((item, idx) => {
        const r = item && item.chipCloudChipRenderer;
        if (!r) return;
        const label = readText(r.text);
        if (!label || seenLabels.has(label)) return;
        seenLabels.add(label);
        const nav = r.navigationEndpoint || {};
        const token =
          (nav.continuationCommand && nav.continuationCommand.token) ||
          (nav.reloadContinuationData && nav.reloadContinuationData.continuation) ||
          null;
        const browseId = (nav.browseEndpoint && nav.browseEndpoint.browseId) || null;
        const params = (nav.browseEndpoint && nav.browseEndpoint.params) || null;
        items.push({
          label,
          isSelected: !!r.isSelected,
          token,
          browseId,
          params,
          isAll: idx === 0 || label === 'すべて' || label.toLowerCase() === 'all'
        });
      });
      if (items.length > 0) {
        result = items;
        return;
      }
    }

    if (node.chipBarViewModel && Array.isArray(node.chipBarViewModel.chips)) {
      const items = [];
      const seenLabels = new Set();
      node.chipBarViewModel.chips.forEach((item, idx) => {
        const vm = (item && item.chipViewModel) || item;
        if (!vm) return;
        const label = readText(vm.text);
        if (!label || seenLabels.has(label)) return;
        seenLabels.add(label);
        const cmd =
          (vm.tapCommand && vm.tapCommand.innertubeCommand) ||
          (vm.onTap && vm.onTap.innertubeCommand) ||
          (vm.tapCommand) ||
          (vm.onTap) ||
          {};
        const token =
          (cmd.continuationCommand && cmd.continuationCommand.token) ||
          (cmd.reloadContinuationData && cmd.reloadContinuationData.continuation) ||
          null;
        const browseId = (cmd.browseEndpoint && cmd.browseEndpoint.browseId) || null;
        const params = (cmd.browseEndpoint && cmd.browseEndpoint.params) || null;
        items.push({
          label,
          isSelected: !!vm.selected,
          token,
          browseId,
          params,
          isAll: idx === 0 || label === 'すべて' || label.toLowerCase() === 'all'
        });
      });
      if (items.length > 0) {
        result = items;
        return;
      }
    }

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        if (result.length > 0) break;
        walk(node[i]);
      }
    } else {
      for (const k of Object.keys(node)) {
        if (result.length > 0) break;
        walk(node[k]);
      }
    }
  }

  walk(rootObj);
  return result;
}

function extractVideosFromYtData(rootObj, limit = 48, defaultCategory = 'recommended', options = {}) {
  const normalVideos = [];
  const shortVideos = [];
  const seenIds = new Set();
  const isShortsFeed = /ショート|shorts/i.test(defaultCategory || '');
  const maxNormal = typeof options.maxNormal === 'number'
    ? options.maxNormal
    : (isShortsFeed ? 0 : (limit > 48 ? limit : Math.min(32, limit)));
  const maxShorts = typeof options.maxShorts === 'number'
    ? options.maxShorts
    : (isShortsFeed ? limit : (limit > 48 ? Math.min(60, Math.ceil(limit / 2)) : 15));

  function isDone() {
    return normalVideos.length >= maxNormal && shortVideos.length >= maxShorts;
  }

  function findReelVideoIdShallow(obj, depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 4) return '';
    if (obj.reelWatchEndpoint && typeof obj.reelWatchEndpoint.videoId === 'string') {
      return obj.reelWatchEndpoint.videoId;
    }
    if (obj.webCommandMetadata && typeof obj.webCommandMetadata.url === 'string') {
      const m = obj.webCommandMetadata.url.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
      if (m) return m[1];
    }
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) {
        const res = findReelVideoIdShallow(obj[i], depth + 1);
        if (res) return res;
      }
    } else {
      for (const k of Object.keys(obj)) {
        const res = findReelVideoIdShallow(obj[k], depth + 1);
        if (res) return res;
      }
    }
    return '';
  }

  function findChannelIdShallow(obj, depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 8) return '';
    if (obj.browseEndpoint && typeof obj.browseEndpoint.browseId === 'string' && obj.browseEndpoint.browseId.startsWith('UC')) {
      return obj.browseEndpoint.browseId;
    }
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) {
        const r = findChannelIdShallow(obj[i], depth + 1);
        if (r) return r;
      }
    } else {
      for (const k of Object.keys(obj)) {
        const r = findChannelIdShallow(obj[k], depth + 1);
        if (r) return r;
      }
    }
    return '';
  }

  function walk(obj) {
    if (!obj || typeof obj !== 'object' || isDone()) return;

    // 新UI: lockupViewModel (通常動画 & ショート両対応)
    if (obj.lockupViewModel && obj.lockupViewModel.contentId) {
      const lv = obj.lockupViewModel;
      const vid = lv.contentId;
      const ctype = lv.contentType || '';
      const isShort = ctype === 'LOCKUP_CONTENT_TYPE_SHORT';
      const allowType = !ctype || ctype === 'LOCKUP_CONTENT_TYPE_VIDEO' || isShort;
      const canAdd = isShort ? (shortVideos.length < maxShorts) : (normalVideos.length < maxNormal);

      if (/^[a-zA-Z0-9_-]{11}$/.test(vid) && allowType && !seenIds.has(vid) && canAdd) {
        const meta = lv.metadata && lv.metadata.lockupMetadataViewModel;
        const title = meta && meta.title && meta.title.content ? meta.title.content.trim() : '';
        let channel = '';
        const allParts = [];
        const rows = meta && meta.metadata && meta.metadata.contentMetadataViewModel && meta.metadata.contentMetadataViewModel.metadataRows;
        if (Array.isArray(rows)) {
          rows.forEach((row, rIdx) => {
            if (row && Array.isArray(row.metadataParts)) {
              row.metadataParts.forEach((part, pIdx) => {
                const txt = part && part.text && part.text.content ? String(part.text.content).trim() : '';
                if (txt) {
                  allParts.push(txt);
                  if (rIdx === 0 && pIdx === 0 && !channel) {
                    channel = txt;
                  }
                }
              });
            }
          });
        }
        const publishedText = extractPublishedFromParts(allParts);
        const viewsText = extractViewsFromParts(allParts);
        const channelId = findChannelIdShallow(meta, 0);
        const channelAvatar =
          (meta && meta.image && meta.image.decoratedAvatarViewModel && meta.image.decoratedAvatarViewModel.avatar &&
            meta.image.decoratedAvatarViewModel.avatar.avatarViewModel && meta.image.decoratedAvatarViewModel.avatar.avatarViewModel.image &&
            Array.isArray(meta.image.decoratedAvatarViewModel.avatar.avatarViewModel.image.sources) &&
            meta.image.decoratedAvatarViewModel.avatar.avatarViewModel.image.sources[0] &&
            meta.image.decoratedAvatarViewModel.avatar.avatarViewModel.image.sources[0].url) ||
          '';

        let dur = '';
        let watchedPercent = 0;
        const overlays = lv.contentImage && lv.contentImage.thumbnailViewModel && lv.contentImage.thumbnailViewModel.overlays;
        if (Array.isArray(overlays)) {
          for (const ov of overlays) {
            if (ov && ov.thumbnailOverlayProgressBarViewModel && typeof ov.thumbnailOverlayProgressBarViewModel.startPercent === 'number') {
              watchedPercent = Math.max(watchedPercent, Math.min(100, Math.max(0, ov.thumbnailOverlayProgressBarViewModel.startPercent)));
            }
            const badges = ov.thumbnailBottomOverlayViewModel && ov.thumbnailBottomOverlayViewModel.badges;
            if (Array.isArray(badges) && badges[0] && badges[0].thumbnailBadgeViewModel && badges[0].thumbnailBadgeViewModel.text) {
              if (!dur) dur = badges[0].thumbnailBadgeViewModel.text;
            }
          }
        }
        const isWatched = watchedPercent > 90;
        const metaJoined = `${dur} ${allParts.join(' ')}`;
        const isUpcoming = /予定|プレミア|Upcoming|Premiere/i.test(metaJoined);
        const isLiveNow = !isUpcoming && /ライブ|LIVE|配信中|視聴中|watching/i.test(metaJoined) && !/配信済み|Streamed/i.test(metaJoined);
        const isLive = isLiveNow || isUpcoming || /ライブ|LIVE|配信中|視聴中|watching|配信済み|Streamed/i.test(metaJoined);
        const isMembersOnly = /メンバー限定|メンバーのみ|Members only/i.test(metaJoined);
        if (title) {
          seenIds.add(vid);
          const item = {
            id: vid,
            title,
            channel: channel || (isShort ? 'YouTube Shorts' : 'YouTube'),
            channelId: channelId || '',
            channelAvatar,
            duration: dur || (isShort ? 'ショート' : ''),
            publishedText: publishedText || '',
            viewsText: viewsText || '',
            thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
            category: defaultCategory,
            isRecommended: true,
            isShort,
            isLive,
            isLiveNow,
            isUpcoming,
            isMembersOnly,
            isWatched,
            watchedPercent
          };
          if (isShort) shortVideos.push(item);
          else normalVideos.push(item);
        }
      }
    }

    // 新UI: shortsLockupViewModel (ショート棚アイテム)
    if (obj.shortsLockupViewModel && shortVideos.length < maxShorts) {
      const sl = obj.shortsLockupViewModel;
      let vid =
        (sl.onTap && sl.onTap.innertubeCommand && sl.onTap.innertubeCommand.reelWatchEndpoint && sl.onTap.innertubeCommand.reelWatchEndpoint.videoId) ||
        (sl.navigationEndpoint && sl.navigationEndpoint.reelWatchEndpoint && sl.navigationEndpoint.reelWatchEndpoint.videoId) ||
        '';
      if (!vid && sl.onTap && sl.onTap.innertubeCommand && sl.onTap.innertubeCommand.commandMetadata && sl.onTap.innertubeCommand.commandMetadata.webCommandMetadata && typeof sl.onTap.innertubeCommand.commandMetadata.webCommandMetadata.url === 'string') {
        const um = sl.onTap.innertubeCommand.commandMetadata.webCommandMetadata.url.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
        if (um) vid = um[1];
      }
      if (!vid && typeof sl.entityId === 'string') {
        const em = sl.entityId.match(/([a-zA-Z0-9_-]{11})$/);
        if (em) vid = em[1];
      }
      if (!vid) {
        vid = findReelVideoIdShallow(sl, 0);
      }

      if (/^[a-zA-Z0-9_-]{11}$/.test(vid) && !seenIds.has(vid)) {
        const primary = sl.overlayMetadata && sl.overlayMetadata.primaryText && sl.overlayMetadata.primaryText.content;
        const secondary = sl.overlayMetadata && sl.overlayMetadata.secondaryText && sl.overlayMetadata.secondaryText.content;
        const acc = sl.accessibilityText || '';
        const title = (primary ? String(primary).trim() : '') || (acc ? acc.split(',')[0].trim() : '');
        const viewsText = secondary ? String(secondary).trim() : '';
        const thumb =
          (sl.thumbnail && Array.isArray(sl.thumbnail.sources) && sl.thumbnail.sources[0] && sl.thumbnail.sources[0].url) ||
          (sl.thumbnailViewModel && sl.thumbnailViewModel.thumbnailViewModel && sl.thumbnailViewModel.thumbnailViewModel.image && Array.isArray(sl.thumbnailViewModel.thumbnailViewModel.image.sources) && sl.thumbnailViewModel.thumbnailViewModel.image.sources[0] && sl.thumbnailViewModel.thumbnailViewModel.image.sources[0].url) ||
          (sl.onTap && sl.onTap.innertubeCommand && sl.onTap.innertubeCommand.reelWatchEndpoint && sl.onTap.innertubeCommand.reelWatchEndpoint.thumbnail && Array.isArray(sl.onTap.innertubeCommand.reelWatchEndpoint.thumbnail.thumbnails) && sl.onTap.innertubeCommand.reelWatchEndpoint.thumbnail.thumbnails[0] && sl.onTap.innertubeCommand.reelWatchEndpoint.thumbnail.thumbnails[0].url) ||
          `https://i.ytimg.com/vi/${vid}/oardefault.jpg`;
        const publishedText = extractPublishedFromParts([secondary, acc]);

        if (title) {
          seenIds.add(vid);
          shortVideos.push({
            id: vid,
            title,
            channel: 'YouTube Shorts',
            duration: 'ショート',
            publishedText,
            viewsText,
            thumbnail: thumb,
            category: defaultCategory,
            isRecommended: true,
            isShort: true
          });
        }
      }
    }

    // 旧UI: reelItemRenderer (ショート棚アイテム)
    if (obj.reelItemRenderer && obj.reelItemRenderer.videoId && shortVideos.length < maxShorts) {
      const rr = obj.reelItemRenderer;
      const vid = rr.videoId;
      if (/^[a-zA-Z0-9_-]{11}$/.test(vid) && !seenIds.has(vid)) {
        let title = '';
        if (rr.headline) {
          if (rr.headline.simpleText) title = rr.headline.simpleText.trim();
          else if (Array.isArray(rr.headline.runs)) title = rr.headline.runs.map(r => r.text || '').join('').trim();
        }
        const viewsText =
          (rr.viewCountText && rr.viewCountText.simpleText) ||
          (rr.viewCountText && Array.isArray(rr.viewCountText.runs)
            ? rr.viewCountText.runs.map(r => r.text || '').join('').trim()
            : '') ||
          '';
        const thumb =
          (rr.thumbnail && Array.isArray(rr.thumbnail.thumbnails) && rr.thumbnail.thumbnails[0] && rr.thumbnail.thumbnails[0].url) ||
          `https://i.ytimg.com/vi/${vid}/oardefault.jpg`;
        if (title) {
          seenIds.add(vid);
          shortVideos.push({
            id: vid,
            title,
            channel: 'YouTube Shorts',
            duration: 'ショート',
            publishedText: '',
            viewsText,
            thumbnail: thumb,
            category: defaultCategory,
            isRecommended: true,
            isShort: true
          });
        }
      }
    }

    // 旧UI: videoRenderer / gridVideoRenderer
    const vr = obj.videoRenderer || obj.gridVideoRenderer;
    if (vr && vr.videoId && normalVideos.length < maxNormal) {
      const vid = vr.videoId;
      let title = '';
      if (vr.title) {
        if (Array.isArray(vr.title.runs) && vr.title.runs[0]) title = vr.title.runs.map(r => r.text || '').join('').trim();
        else if (vr.title.simpleText) title = vr.title.simpleText.trim();
      }
      let channel = '';
      const chObj = vr.ownerText || vr.shortBylineText;
      if (chObj && Array.isArray(chObj.runs) && chObj.runs[0]) {
        channel = chObj.runs[0].text;
      }
      const dur = (vr.lengthText && vr.lengthText.simpleText) || '';
      const publishedText =
        (vr.publishedTimeText && vr.publishedTimeText.simpleText) ||
        (vr.publishedTimeText && Array.isArray(vr.publishedTimeText.runs)
          ? vr.publishedTimeText.runs.map(r => r.text || '').join('').trim()
          : '') ||
        '';
      const viewsText =
        (vr.shortViewCountText && vr.shortViewCountText.simpleText) ||
        (vr.shortViewCountText && Array.isArray(vr.shortViewCountText.runs)
          ? vr.shortViewCountText.runs.map(r => r.text || '').join('').trim()
          : '') ||
        (vr.viewCountText && vr.viewCountText.simpleText) ||
        '';
      const channelAvatar =
        (vr.channelThumbnailSupportedRenderers &&
          vr.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer &&
          vr.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer.thumbnail &&
          Array.isArray(vr.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer.thumbnail.thumbnails) &&
          vr.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer.thumbnail.thumbnails[0] &&
          vr.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer.thumbnail.thumbnails[0].url) ||
        '';

      const hasLiveBadge = Array.isArray(vr.badges) && vr.badges.some(b => {
        const m = b && b.metadataBadgeRenderer;
        return m && (m.style === 'BADGE_STYLE_TYPE_LIVE_NOW' || /ライブ|LIVE/i.test(m.label || ''));
      });
      const hasUpcomingBadge = Array.isArray(vr.badges) && vr.badges.some(b => {
        const m = b && b.metadataBadgeRenderer;
        return m && (m.style === 'BADGE_STYLE_TYPE_UPCOMING' || /予定|プレミア|Upcoming|Premiere/i.test(m.label || ''));
      });
      const isMembersOnly = Array.isArray(vr.badges) && vr.badges.some(b => {
        const m = b && b.metadataBadgeRenderer;
        return m && (m.style === 'BADGE_STYLE_TYPE_MEMBERS_ONLY' || /メンバー限定|メンバーのみ|Members only/i.test(m.label || ''));
      });
      let watchedPercent = 0;
      if (Array.isArray(vr.thumbnailOverlays)) {
        for (const o of vr.thumbnailOverlays) {
          const p = o && o.thumbnailOverlayResumePlaybackRenderer && o.thumbnailOverlayResumePlaybackRenderer.percentDurationWatched;
          if (typeof p === 'number' && p > watchedPercent) watchedPercent = Math.min(100, Math.max(0, p));
        }
      }
      const isWatched = watchedPercent > 90;
      const rawStart = vr.upcomingEventData && vr.upcomingEventData.startTime ? Number(vr.upcomingEventData.startTime) * 1000 : null;
      const upcomingStartTime = rawStart && !isNaN(rawStart) ? rawStart : null;
      const metaText = `${dur} ${publishedText} ${viewsText}`;
      const isUpcoming = !!vr.upcomingEventData || hasUpcomingBadge || /予定|プレミア|Upcoming|Premiere/i.test(metaText);
      const isLiveNow = !isUpcoming && (hasLiveBadge || (/ライブ|LIVE|配信中|視聴中|watching/i.test(metaText) && !/配信済み|Streamed/i.test(metaText)));
      const isLive = isLiveNow || isUpcoming || /ライブ|LIVE|配信中|視聴中|watching|配信済み|Streamed/i.test(metaText);

      if (vid && title && !seenIds.has(vid)) {
        seenIds.add(vid);
        normalVideos.push({
          id: vid,
          title,
          channel: channel || 'YouTube',
          channelAvatar,
          duration: dur,
          publishedText,
          viewsText,
          thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          category: defaultCategory,
          isRecommended: true,
          isShort: false,
          isLive,
          isLiveNow,
          isUpcoming,
          isMembersOnly,
          isWatched,
          watchedPercent,
          upcomingStartTime
        });
      }
    }

    // 通常フィード・ショート動画棚ともに巡回
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) {
        if (isDone()) break;
        walk(obj[i]);
      }
    } else {
      for (const key of Object.keys(obj)) {
        if (isDone()) break;
        walk(obj[key]);
      }
    }
  }

  walk(rootObj);
  return [...normalVideos, ...shortVideos];
}

function extractInnertubeConfigFromHtml(html) {
  if (!html || typeof html !== 'string') return {};
  const apiKeyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
  const clientVerMatch = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/);
  const visitorMatch = html.match(/"VISITOR_DATA":"([^"]+)"/);
  const sessionIdxMatch = html.match(/"SESSION_INDEX":"?(\d+)"?/);
  return {
    apiKey: (apiKeyMatch && apiKeyMatch[1]) || '',
    clientVersion: (clientVerMatch && clientVerMatch[1]) || '2.20261128.00.00',
    visitorData: (visitorMatch && visitorMatch[1]) || '',
    sessionIndex: (sessionIdxMatch && sessionIdxMatch[1]) || '0'
  };
}

async function buildSapisidAuthHeaderFromCookies() {
  try {
    const origin = 'https://www.youtube.com';
    const ts = Math.floor(Date.now() / 1000);
    async function sha1(str) {
      const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    const cSapisid = await chrome.cookies.get({ url: origin, name: 'SAPISID' }).catch(() => null);
    const c1p = await chrome.cookies.get({ url: origin, name: '__Secure-1PAPISID' }).catch(() => null);
    const c3p = await chrome.cookies.get({ url: origin, name: '__Secure-3PAPISID' }).catch(() => null);

    const parts = [];
    const s0 = (cSapisid && cSapisid.value) || (c3p && c3p.value);
    if (s0) parts.push(`SAPISIDHASH ${ts}_${await sha1(`${ts} ${s0} ${origin}`)}`);
    if (c1p && c1p.value) parts.push(`SAPISID1PHASH ${ts}_${await sha1(`${ts} ${c1p.value} ${origin}`)}`);
    if (c3p && c3p.value) parts.push(`SAPISID3PHASH ${ts}_${await sha1(`${ts} ${c3p.value} ${origin}`)}`);
    return parts.join(' ');
  } catch (e) {
    return '';
  }
}

// =================================================================
// 5. YouTube ログインセッション & 本物動画・チップデータ自動同期
// =================================================================
let activeSyncPromise = null;

function syncYouTubeSession() {
  if (activeSyncPromise) return activeSyncPromise;
  activeSyncPromise = syncYouTubeSessionInternal().finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

async function syncYouTubeSessionInternal() {
  try {
    const cookies = await chrome.cookies.getAll({ domain: '.youtube.com' }).catch(() => []);
    const hasLoginCookie = cookies.some(c => c.name === 'LOGIN_INFO' || c.name === 'SAPISID' || c.name === 'SSID');

    let userName = '';
    let userEmail = '';
    let userAvatar = '';
    let channelsCount = 0;
    let realVideos = [];
    let realChips = [];
    let homeContinuation = null;
    let innertubeConfig = {};
    const tabVideos = [];
    let tabChips = [];
    const seenIds = new Set();

    // 1. 開いているYouTubeタブからの直接リアルタイム抽出 (ホームタブを最優先)
    try {
      const ytTabs = await chrome.tabs.query({ url: "*://*.youtube.com/*" }).catch(() => []);
      if (ytTabs && ytTabs.length > 0) {
        const targetTab = ytTabs.find(t => t.url && /^https?:\/\/(www\.)?youtube\.com\/?(\?.*)?$/.test(t.url)) || ytTabs[0];
        if (targetTab && targetTab.id) {
          const results = await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            world: 'MAIN',
            func: async () => {
              try {
                let name = '';
                let email = '';
                let avatar = '';

                const avatarBtn = document.querySelector('#avatar-btn, button#avatar-btn');
                const label = avatarBtn ? (avatarBtn.getAttribute('aria-label') || '') : '';

                const googleMatch = label.match(/Google\s*(?:アカウント|Account)[:：]\s*([^(]+)(?:\(([^)]+)\))?/i);
                if (googleMatch) {
                  name = googleMatch[1].trim();
                  if (googleMatch[2]) email = googleMatch[2].trim();
                } else {
                  const loginMatch = label.match(/(.+?)\s*(?:としてログイン中|as\s+login)/i);
                  if (loginMatch) {
                    name = loginMatch[1].replace(/^.*?アバター[。、\s]*/i, '').trim();
                  }
                }

                if (window.ytcfg && typeof window.ytcfg.get === 'function') {
                  if (!name) name = window.ytcfg.get('USER_NAME') || '';
                  const handle = window.ytcfg.get('USER_HANDLE') || '';
                  if (handle && !email) email = handle;
                }

                const avatarImg = document.querySelector('#avatar-btn img, ytd-topbar-menu-button-renderer #img');
                if (avatarImg && avatarImg.src) {
                  avatar = avatarImg.src;
                }

                // 「登録チャンネル」総数を YouTube 同一オリジンから全ページ取得
                let count = 0;
                try {
                  const chRes = await fetch('/feed/channels', { credentials: 'include' });
                  const chHtml = await chRes.text();
                  const chPos = chHtml.indexOf('var ytInitialData = ');
                  if (chPos !== -1) {
                    const chEnd = chHtml.indexOf(';</script>', chPos);
                    if (chEnd !== -1) {
                      const chData = JSON.parse(chHtml.substring(chPos + 'var ytInitialData = '.length, chEnd));
                      const apiKey = (window.ytcfg && window.ytcfg.get && window.ytcfg.get('INNERTUBE_API_KEY')) || (chHtml.match(/"INNERTUBE_API_KEY":"([^"]+)"/) || [])[1];
                      const innertubeCtx = (window.ytcfg && window.ytcfg.get && window.ytcfg.get('INNERTUBE_CONTEXT')) || {
                        client: { clientName: 'WEB', clientVersion: (chHtml.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/) || [])[1] || '2.20261128.00.00' }
                      };

                      async function buildAuthHeader() {
                        const ts = Math.floor(Date.now() / 1000);
                        const origin = 'https://www.youtube.com';
                        async function sha1(str) {
                          const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
                          return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
                        }
                        const parts = [];
                        const m0 = document.cookie.match(/(?:^|;\s*)SAPISID=([^;]+)/);
                        const m1 = document.cookie.match(/(?:^|;\s*)__Secure-1PAPISID=([^;]+)/);
                        const m3 = document.cookie.match(/(?:^|;\s*)__Secure-3PAPISID=([^;]+)/);
                        const s0 = (m0 && m0[1]) || (m3 && m3[1]);
                        if (s0) parts.push(`SAPISIDHASH ${ts}_${await sha1(`${ts} ${s0} ${origin}`)}`);
                        if (m1 && m1[1]) parts.push(`SAPISID1PHASH ${ts}_${await sha1(`${ts} ${m1[1]} ${origin}`)}`);
                        if (m3 && m3[1]) parts.push(`SAPISID3PHASH ${ts}_${await sha1(`${ts} ${m3[1]} ${origin}`)}`);
                        return parts.join(' ');
                      }
                      const authHeader = await buildAuthHeader();
                      const sessionIndex = (window.ytcfg && window.ytcfg.get && window.ytcfg.get('SESSION_INDEX')) || '0';
                      const visitorData = (window.ytcfg && window.ytcfg.get && window.ytcfg.get('VISITOR_DATA')) || '';

                      const chIds = new Set();
                      function collectPage(rootObj) {
                        let nextToken = null;
                        function walk(node) {
                          if (!node || typeof node !== 'object') return;
                          const r = node.channelRenderer || node.gridChannelRenderer;
                          if (r && r.channelId) {
                            const sb = r.subscribeButton;
                            const explicitlyUnsub =
                              (sb && sb.subscribeButtonRenderer && sb.subscribeButtonRenderer.subscribed === false) ||
                              (sb && sb.subscribeButtonViewModel && sb.subscribeButtonViewModel.isSubscribed === false);
                            if (!explicitlyUnsub) chIds.add(r.channelId);
                          }
                          if (!nextToken) {
                            if (node.continuationItemRenderer) {
                              const ep = node.continuationItemRenderer.continuationEndpoint;
                              const tk = ep && ep.continuationCommand && ep.continuationCommand.token;
                              if (tk) nextToken = tk;
                            } else if (node.nextContinuationData && node.nextContinuationData.continuation) {
                              nextToken = node.nextContinuationData.continuation;
                            }
                          }
                          if (Array.isArray(node)) {
                            for (let i = 0; i < node.length; i++) walk(node[i]);
                          } else {
                            for (const k of Object.keys(node)) walk(node[k]);
                          }
                        }
                        walk(rootObj);
                        return nextToken;
                      }

                      let mainSection = chData;
                      try {
                        const tabs = chData.contents && chData.contents.twoColumnBrowseResultsRenderer && chData.contents.twoColumnBrowseResultsRenderer.tabs;
                        const activeTab = Array.isArray(tabs) ? (tabs.find(t => t.tabRenderer && t.tabRenderer.selected) || tabs[0]) : null;
                        if (activeTab && activeTab.tabRenderer && activeTab.tabRenderer.content) {
                          mainSection = activeTab.tabRenderer.content;
                        }
                      } catch (e) {}

                      let token = collectPage(mainSection);
                      let pageCount = 0;
                      const seenTokens = new Set();
                      while (token && !seenTokens.has(token) && apiKey && pageCount < 80) {
                        seenTokens.add(token);
                        pageCount++;
                        const headers = {
                          'Content-Type': 'application/json',
                          'X-Origin': 'https://www.youtube.com',
                          'X-Goog-AuthUser': String(sessionIndex)
                        };
                        if (visitorData) headers['X-Goog-Visitor-Id'] = visitorData;
                        if (authHeader) headers['Authorization'] = authHeader;
                        const nextRes = await fetch(`/youtubei/v1/browse?key=${apiKey}`, {
                          method: 'POST',
                          credentials: 'include',
                          headers,
                          body: JSON.stringify({ context: innertubeCtx, continuation: token })
                        }).catch(() => null);
                        if (!nextRes || !nextRes.ok) break;
                        const nextJson = await nextRes.json().catch(() => null);
                        if (!nextJson) break;
                        token = collectPage(nextJson);
                      }
                      count = chIds.size;
                    }
                  }
                } catch (subErr) {}

                // YouTubeタブのDOMから本物のおすすめ動画カードを抽出 (新旧UI両対応・ショート除外)
                const cards = document.querySelectorAll('ytd-rich-item-renderer:not(ytd-rich-section-renderer ytd-rich-item-renderer)');
                const videos = [];
                const tabSeen = new Set();
                const timeRegex = /(?:\d+\s*(?:秒|分|時間|日|週間|か月|ヶ月|年)前|\d+\s*(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s*ago|ライブ|LIVE|配信中|視聴中|watching|ストリーム配信|Streamed)/i;

                cards.forEach(card => {
                  if (videos.length >= 24) return;
                  const linkEl = card.querySelector('a[href*="/watch?v="]');
                  if (!linkEl) return;
                  const href = linkEl.getAttribute('href') || '';
                  const m = href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
                  if (!m || tabSeen.has(m[1])) return;

                  const titleEl = card.querySelector('h3 a, a.yt-lockup-metadata-view-model-wiz__title, a.yt-lockup-metadata-view-model__title, #video-title, #video-title-link, yt-formatted-string#video-title');
                  const title = titleEl ? (titleEl.textContent || titleEl.getAttribute('title') || '').trim() : '';
                  if (!title) return;

                  let channel = '';
                  const chEl = card.querySelector('ytd-channel-name #text, #channel-name, ytd-channel-name a, .yt-content-metadata-view-model__metadata-row a, .yt-content-metadata-view-model-wiz__metadata-row a, a[href^="/@"], a[href^="/channel/"], a[href^="/c/"], a[href^="/user/"]');
                  if (chEl && chEl !== linkEl && chEl !== titleEl) {
                    channel = (chEl.textContent || '').trim();
                  }
                  if (!channel) {
                    const metaRow = card.querySelector('.yt-content-metadata-view-model__metadata-row, .yt-content-metadata-view-model-wiz__metadata-row, #byline-container, #byline');
                    if (metaRow) channel = (metaRow.textContent || '').split(/[•·\n]/)[0].trim();
                  }

                  let duration = '';
                  const timeCandidates = card.querySelectorAll('badge-shape, yt-thumbnail-badge-view-model, ytd-thumbnail-overlay-time-status-renderer, #time-status, [class*="badge-shape"], span.yt-core-attributed-string');
                  for (const el of timeCandidates) {
                    const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
                    if (/^(?:\d{1,2}:)?\d{1,2}:\d{2}$/.test(txt) || /^(?:ライブ|LIVE|配信中)$/i.test(txt)) {
                      duration = txt;
                      break;
                    }
                  }
                  if (!duration && titleEl) {
                    const aria = titleEl.getAttribute('aria-label') || linkEl.getAttribute('aria-label') || '';
                    const hmsMatch = aria.match(/(?:(\d+)\s*時間\s*)?(\d+)\s*分\s*(\d+)\s*秒/);
                    if (hmsMatch) {
                      const h = hmsMatch[1] ? `${hmsMatch[1]}:` : '';
                      const min = hmsMatch[1] ? hmsMatch[2].padStart(2, '0') : hmsMatch[2];
                      const sec = hmsMatch[3].padStart(2, '0');
                      duration = `${h}${min}:${sec}`;
                    }
                  }

                  let publishedText = '';
                  const metaSpans = card.querySelectorAll('#metadata-line span, .yt-content-metadata-view-model__metadata-text, .yt-content-metadata-view-model-wiz__metadata-text, span.inline-metadata-item');
                  for (const sp of metaSpans) {
                    const txt = (sp.textContent || '').replace(/\s+/g, ' ').trim();
                    if (txt && timeRegex.test(txt)) {
                      publishedText = txt;
                      break;
                    }
                  }

                  tabSeen.add(m[1]);
                  videos.push({
                    id: m[1],
                    title,
                    channel: channel || 'YouTube',
                    duration,
                    publishedText,
                    thumbnail: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`,
                    category: 'recommended',
                    isRecommended: true
                  });
                });

                // ショート動画カードも抽出 (最大12本)
                let shortDomCount = 0;
                const shortCards = document.querySelectorAll('ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytd-reel-item-renderer, ytd-rich-section-renderer a[href*="/shorts/"]');
                shortCards.forEach(node => {
                  if (shortDomCount >= 12) return;
                  const linkEl = node.tagName === 'A' ? node : node.querySelector('a[href*="/shorts/"]');
                  if (!linkEl) return;
                  const href = linkEl.getAttribute('href') || '';
                  const sm = href.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
                  if (!sm || tabSeen.has(sm[1])) return;

                  const container = node.closest('ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytd-reel-item-renderer, ytd-rich-item-renderer') || node;
                  const titleEl = container.querySelector('.shortsLockupViewModelHostMetadataTitle span, .shortsLockupViewModelHostOutsideMetadataTitle span, #video-title, h3');
                  const title = ((titleEl && titleEl.textContent) || linkEl.getAttribute('title') || linkEl.getAttribute('aria-label') || '').split(',')[0].trim();
                  if (!title) return;

                  const subEl = container.querySelector('.shortsLockupViewModelHostMetadataSubhead span, .shortsLockupViewModelHostOutsideMetadataSubhead span, #metadata-line span');
                  const viewsText = subEl ? (subEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
                  const imgEl = container.querySelector('img.yt-core-image, img');
                  let thumb = imgEl ? (imgEl.src || '') : '';
                  if (!thumb || thumb.startsWith('data:')) {
                    thumb = `https://i.ytimg.com/vi/${sm[1]}/oardefault.jpg`;
                  }

                  tabSeen.add(sm[1]);
                  shortDomCount++;
                  videos.push({
                    id: sm[1],
                    title,
                    channel: 'YouTube Shorts',
                    duration: 'ショート',
                    publishedText: '',
                    viewsText,
                    thumbnail: thumb,
                    category: 'recommended',
                    isRecommended: true,
                    isShort: true
                  });
                });

                // タブ内のフィルターチップフォールバック抽出
                const chips = [];
                const seenChipLabels = new Set();
                const chipEls = document.querySelectorAll('ytd-feed-filter-chip-bar-renderer yt-chip-cloud-chip-renderer, ytd-feed-filter-chip-bar-renderer chip-shape');
                chipEls.forEach((el, idx) => {
                  const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
                  if (!txt || seenChipLabels.has(txt)) return;
                  seenChipLabels.add(txt);
                  const isSel = el.hasAttribute('selected') || el.getAttribute('aria-selected') === 'true' || el.classList.contains('iron-selected');
                  chips.push({
                    label: txt,
                    isSelected: isSel,
                    token: null,
                    browseId: null,
                    params: null,
                    isAll: idx === 0 || txt === 'すべて' || txt.toLowerCase() === 'all'
                  });
                });

                return { name, email, avatar, count, videos, chips };
              } catch (e) {
                return null;
              }
            }
          }).catch(() => null);

          if (results && results[0] && results[0].result) {
            const res = results[0].result;
            if (res.name) userName = res.name;
            if (res.email) userEmail = res.email;
            if (res.avatar) userAvatar = res.avatar;
            if (res.count > 0) channelsCount = res.count;
            if (res.videos && res.videos.length > 0) {
              res.videos.forEach(v => tabVideos.push(v));
            }
            if (res.chips && res.chips.length > 0) {
              tabChips = res.chips;
            }
          }
        }
      }
    } catch (tabErr) {}

    // 2. 常に最新のYouTubeホーム (https://www.youtube.com/) をキャッシュ無効で直接fetchし、最新のおすすめ動画＆チップを取得
    try {
      const fetchUrl = 'https://www.youtube.com/';
      const response = await fetch(fetchUrl, {
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
      });
      const html = await response.text();

      innertubeConfig = extractInnertubeConfigFromHtml(html);

      if (!userAvatar) {
        const altAvatarMatch = html.match(/https:\/\/yt3\.ggpht\.com\/[a-zA-Z0-9_\-\/=]+/);
        if (altAvatarMatch) userAvatar = altAvatarMatch[0];
      }
      if (!userName) {
        const ariaMatch = html.match(/"accessibilityData":\s*\{\s*"label":\s*"Google\s*(?:アカウント|Account)[:：]\s*([^(]+)(?:\(([^)]+)\))?"/i);
        if (ariaMatch) {
          userName = ariaMatch[1].trim();
          if (ariaMatch[2] && !userEmail) userEmail = ariaMatch[2].trim();
        }
      }

      const pos = html.indexOf('var ytInitialData = ');
      if (pos !== -1) {
        const endScript = html.indexOf(';</script>', pos);
        if (endScript !== -1) {
          const jsonStr = html.substring(pos + 'var ytInitialData = '.length, endScript);
          const data = JSON.parse(jsonStr);

          realVideos = extractVideosFromYtData(data, 48, 'recommended');
          realVideos.forEach(v => seenIds.add(v.id));
          realChips = extractChipsFromYtData(data);
          homeContinuation = extractContinuationTokenFromYtData(data);
        }
      }
    } catch (fetchErr) {
      console.warn('YouTubeホームおすすめ取得エラー:', fetchErr);
    }

    // 直接fetchで1本も取れなかった場合のみ、開いているYouTubeタブのDOMをフォールバックとして使用
    if (realVideos.length === 0 && tabVideos.length > 0) {
      tabVideos.forEach(v => {
        if (!seenIds.has(v.id)) {
          seenIds.add(v.id);
          realVideos.push(v);
        }
      });
    }
    if (realChips.length === 0 && tabChips.length > 0) {
      realChips = tabChips;
    }

    // 3. 登録チャンネル全件数を fetchSubscribedChannels() (/youtubei/v1/guide) で正確に集計
    if (hasLoginCookie) {
      try {
        const subs = await fetchSubscribedChannels();
        if (Array.isArray(subs) && subs.length > 0) {
          channelsCount = subs.length;
        }
      } catch (chErr) {}
    }

    if (false && hasLoginCookie && channelsCount === 0) {
      try {
        const chRes = await fetch('https://www.youtube.com/feed/channels', {
          credentials: 'include',
          headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
        });
        const chHtml = await chRes.text();
        const chPos = chHtml.indexOf('var ytInitialData = ');
        if (chPos !== -1) {
          const chEnd = chHtml.indexOf(';</script>', chPos);
          if (chEnd !== -1) {
            const chData = JSON.parse(chHtml.substring(chPos + 'var ytInitialData = '.length, chEnd));
            const apiKeyMatch = chHtml.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
            const clientVerMatch = chHtml.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/);
            const chIds = new Set();

            const authHeader = await buildSapisidAuthHeaderFromCookies();

            function isStrictlySubscribed(renderer) {
              if (!renderer || typeof renderer !== 'object') return false;
              const sb = renderer.subscribeButton;
              const explicitlyUnsub =
                (sb && sb.subscribeButtonRenderer && sb.subscribeButtonRenderer.subscribed === false) ||
                (sb && sb.subscribeButtonViewModel && sb.subscribeButtonViewModel.isSubscribed === false);
              return !explicitlyUnsub;
            }

            function collectChannelsAndToken(rootObj) {
              let nextToken = null;
              function walk(node) {
                if (!node || typeof node !== 'object') return;
                if (node.channelRenderer && node.channelRenderer.channelId) {
                  if (isStrictlySubscribed(node.channelRenderer)) chIds.add(node.channelRenderer.channelId);
                } else if (node.gridChannelRenderer && node.gridChannelRenderer.channelId) {
                  if (isStrictlySubscribed(node.gridChannelRenderer)) chIds.add(node.gridChannelRenderer.channelId);
                } else if (!nextToken) {
                  if (node.continuationItemRenderer) {
                    const token = node.continuationItemRenderer.continuationEndpoint &&
                      node.continuationItemRenderer.continuationEndpoint.continuationCommand &&
                      node.continuationItemRenderer.continuationEndpoint.continuationCommand.token;
                    if (token) nextToken = token;
                  } else if (node.nextContinuationData && node.nextContinuationData.continuation) {
                    nextToken = node.nextContinuationData.continuation;
                  }
                }
                if (Array.isArray(node)) {
                  for (let i = 0; i < node.length; i++) walk(node[i]);
                } else {
                  for (const k of Object.keys(node)) walk(node[k]);
                }
              }
              walk(rootObj);
              return nextToken;
            }

            let mainSection = chData;
            try {
              const tabs = chData.contents && chData.contents.twoColumnBrowseResultsRenderer && chData.contents.twoColumnBrowseResultsRenderer.tabs;
              const activeTab = Array.isArray(tabs) ? (tabs.find(t => t.tabRenderer && t.tabRenderer.selected) || tabs[0]) : null;
              if (activeTab && activeTab.tabRenderer && activeTab.tabRenderer.content) {
                mainSection = activeTab.tabRenderer.content;
              }
            } catch (e) {}

            let token = collectChannelsAndToken(mainSection);
            let pageCount = 0;
            while (token && apiKeyMatch && pageCount < 80) {
              pageCount++;
              const reqHeaders = {
                'Content-Type': 'application/json',
                'X-Origin': 'https://www.youtube.com'
              };
              if (authHeader) reqHeaders['Authorization'] = authHeader;

              const nextRes = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${apiKeyMatch[1]}`, {
                method: 'POST',
                credentials: 'include',
                headers: reqHeaders,
                body: JSON.stringify({
                  context: {
                    client: {
                      clientName: 'WEB',
                      clientVersion: (clientVerMatch && clientVerMatch[1]) || '2.20261128.00.00'
                    }
                  },
                  continuation: token
                })
              }).catch(() => null);
              if (!nextRes || !nextRes.ok) break;
              const nextJson = await nextRes.json().catch(() => null);
              if (!nextJson) break;
              token = collectChannelsAndToken(nextJson);
            }

            if (chIds.size > 0) {
              channelsCount = chIds.size;
            }
            console.log(`登録チャンネル数集計: 初回+ページ送り${pageCount}回 -> 計 ${channelsCount} チャンネル`);
          }
        }
      } catch (chErr) {
        console.warn('登録チャンネル数取得エラー:', chErr);
      }
    }

    if (hasLoginCookie && (!userName || !userEmail || !userAvatar)) {
      try {
        const accJson = await callInnertubePost('account/account_menu', {});
        const pickAccText = (obj) => {
          if (!obj) return '';
          if (typeof obj === 'string') return obj.trim();
          if (typeof obj.simpleText === 'string') return obj.simpleText.trim();
          if (Array.isArray(obj.runs)) return obj.runs.map(r => r.text || '').join('').trim();
          return '';
        };
        const findHeader = (node) => {
          if (!node || typeof node !== 'object') return null;
          if (node.activeAccountHeaderRenderer) return node.activeAccountHeaderRenderer;
          if (Array.isArray(node)) {
            for (const item of node) {
              const found = findHeader(item);
              if (found) return found;
            }
          } else {
            for (const k of Object.keys(node)) {
              const found = findHeader(node[k]);
              if (found) return found;
            }
          }
          return null;
        };
        const hdr = findHeader(accJson);
        if (hdr) {
          if (!userName) userName = pickAccText(hdr.accountName);
          if (!userEmail) userEmail = pickAccText(hdr.email) || pickAccText(hdr.channelHandle);
          const thumbs = hdr.accountPhoto?.thumbnails || [];
          if (thumbs.length && thumbs[thumbs.length - 1].url) {
            userAvatar = thumbs[thumbs.length - 1].url;
          }
        }
      } catch (accErr) {
        console.warn('アカウント情報取得エラー:', accErr);
      }
    }

    const finalName = userName || (hasLoginCookie ? 'YouTube連携ユーザー' : null);
    const finalEmail = userEmail || (hasLoginCookie ? 'Vivaldiブラウザ同期中' : null);

    const accountData = {
      isLoggedIn: !!hasLoginCookie,
      userName: finalName,
      userEmail: finalEmail,
      userAvatar: userAvatar || (hasLoginCookie ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80' : null),
      channelsCount: channelsCount,
      syncedAt: new Date().toISOString()
    };

    const storagePayload = {
      tubeFolio_youtube_account: accountData,
      tubeFolio_cache_version: 3
    };
    if (realVideos.length > 0) {
      storagePayload.tubeFolio_real_videos = realVideos;
    }
    if (realChips.length > 0) {
      storagePayload.tubeFolio_yt_chips = realChips;
    }
    if (homeContinuation) {
      storagePayload.tubeFolio_home_continuation = homeContinuation;
    }
    if (innertubeConfig.apiKey) {
      storagePayload.tubeFolio_yt_innertube = innertubeConfig;
    }
    await chrome.storage.local.set(storagePayload).catch(() => {});

    console.log(`YouTube同期完了: アカウント=${accountData.userName}, 本物おすすめ動画数=${realVideos.length}, チップ数=${realChips.length}, continuation=${!!homeContinuation}`);
    return { account: accountData, videos: realVideos, chips: realChips, continuation: homeContinuation };
  } catch (err) {
    return { isLoggedIn: false, error: err.message, videos: [], chips: [], continuation: null };
  }
}

// =================================================================
// 6. トピックチップ別 YouTube フィード取得 (/youtubei/v1/browse)
// =================================================================
async function fetchYouTubeChipFeed({ token, label, isAll, browseId, params }) {
  try {
    if (isAll && !token) {
      const synced = await syncYouTubeSession();
      return { success: true, videos: synced.videos || [], label: label || 'すべて', continuation: synced.continuation || null };
    }

    if (!token && !browseId) {
      return { success: false, videos: [], label: label || '', continuation: null, error: 'NO_TOKEN' };
    }

    const stored = await chrome.storage.local.get(['tubeFolio_yt_innertube']).catch(() => ({}));
    let cfg = (stored && stored.tubeFolio_yt_innertube) || {};

    if (!cfg.apiKey) {
      try {
        const res = await fetch('https://www.youtube.com/', {
          credentials: 'include',
          cache: 'no-store',
          headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
        });
        const html = await res.text();
        cfg = extractInnertubeConfigFromHtml(html);
        if (cfg.apiKey) {
          await chrome.storage.local.set({ tubeFolio_yt_innertube: cfg }).catch(() => {});
        }
      } catch (e) {}
    }

    let videos = [];
    let nextContinuation = null;
    if (cfg.apiKey) {
      const authHeader = await buildSapisidAuthHeaderFromCookies();
      const headers = {
        'Content-Type': 'application/json',
        'X-Origin': 'https://www.youtube.com',
        'X-Goog-AuthUser': String(cfg.sessionIndex || '0'),
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8'
      };
      if (cfg.visitorData) headers['X-Goog-Visitor-Id'] = cfg.visitorData;
      if (authHeader) headers['Authorization'] = authHeader;

      const bodyPayload = {
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: cfg.clientVersion || '2.20261128.00.00',
            hl: 'ja',
            gl: 'JP'
          }
        }
      };
      if (token) {
        bodyPayload.continuation = token;
      } else if (browseId) {
        bodyPayload.browseId = browseId;
        if (params) bodyPayload.params = params;
      }

      const browseRes = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${cfg.apiKey}`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify(bodyPayload)
      }).catch(() => null);

      if (browseRes && browseRes.ok) {
        const browseJson = await browseRes.json().catch(() => null);
        if (browseJson) {
          videos = extractVideosFromYtData(browseJson, 48, label || 'recommended');
          nextContinuation = extractContinuationTokenFromYtData(browseJson);
        }
      }
    }

    // タブフォールバック: Service Worker からの取得が0件の場合、開いているYouTubeタブ内で実行
    if (videos.length === 0) {
      try {
        const ytTabs = await chrome.tabs.query({ url: '*://*.youtube.com/*' }).catch(() => []);
        const targetTab = (ytTabs && (ytTabs.find(t => t.url && /^https?:\/\/(www\.)?youtube\.com\/?(\?.*)?$/.test(t.url)) || ytTabs[0])) || null;
        if (targetTab && targetTab.id) {
          const tabRes = await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            world: 'MAIN',
            args: [token || null, browseId || null, params || null],
            func: async (argToken, argBrowseId, argParams) => {
              try {
                const apiKey = window.ytcfg && window.ytcfg.get && window.ytcfg.get('INNERTUBE_API_KEY');
                const ctx = window.ytcfg && window.ytcfg.get && window.ytcfg.get('INNERTUBE_CONTEXT');
                if (!apiKey || !ctx) return null;

                const ts = Math.floor(Date.now() / 1000);
                const origin = 'https://www.youtube.com';
                async function sha1(str) {
                  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
                  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
                }
                const parts = [];
                const m0 = document.cookie.match(/(?:^|;\s*)SAPISID=([^;]+)/);
                const m1 = document.cookie.match(/(?:^|;\s*)__Secure-1PAPISID=([^;]+)/);
                const m3 = document.cookie.match(/(?:^|;\s*)__Secure-3PAPISID=([^;]+)/);
                const s0 = (m0 && m0[1]) || (m3 && m3[1]);
                if (s0) parts.push(`SAPISIDHASH ${ts}_${await sha1(`${ts} ${s0} ${origin}`)}`);
                if (m1 && m1[1]) parts.push(`SAPISID1PHASH ${ts}_${await sha1(`${ts} ${m1[1]} ${origin}`)}`);
                if (m3 && m3[1]) parts.push(`SAPISID3PHASH ${ts}_${await sha1(`${ts} ${m3[1]} ${origin}`)}`);

                const headers = {
                  'Content-Type': 'application/json',
                  'X-Origin': origin,
                  'X-Goog-AuthUser': String((window.ytcfg.get && window.ytcfg.get('SESSION_INDEX')) || '0')
                };
                const vd = window.ytcfg.get && window.ytcfg.get('VISITOR_DATA');
                if (vd) headers['X-Goog-Visitor-Id'] = vd;
                if (parts.length > 0) headers['Authorization'] = parts.join(' ');

                const body = { context: ctx };
                if (argToken) body.continuation = argToken;
                else if (argBrowseId) {
                  body.browseId = argBrowseId;
                  if (argParams) body.params = argParams;
                }

                const res = await fetch(`/youtubei/v1/browse?key=${apiKey}`, {
                  method: 'POST',
                  credentials: 'include',
                  headers,
                  body: JSON.stringify(body)
                });
                if (!res.ok) return null;
                return await res.json();
              } catch (e) {
                return null;
              }
            }
          }).catch(() => null);

          if (tabRes && tabRes[0] && tabRes[0].result) {
            videos = extractVideosFromYtData(tabRes[0].result, 48, label || 'recommended');
            nextContinuation = extractContinuationTokenFromYtData(tabRes[0].result);
          }
        }
      } catch (fbErr) {}
    }

    return { success: true, videos, label: label || '', continuation: nextContinuation };
  } catch (err) {
    return { success: false, videos: [], label: label || '', continuation: null, error: err.message };
  }
}

// =================================================================
// 7. フォルダ機能: 登録チャンネル一覧 & チャンネル別動画取得
// =================================================================
async function fetchSubscribedChannels() {
  const channels = [];
  const seen = new Set();
  function pickText(t) {
    if (!t) return '';
    if (typeof t === 'string') return t;
    if (t.simpleText) return t.simpleText;
    if (Array.isArray(t.runs)) return t.runs.map(r => r.text || '').join('');
    return '';
  }
  function pickAvatar(r) {
    let list = null;
    if (r.thumbnail && Array.isArray(r.thumbnail.thumbnails)) list = r.thumbnail.thumbnails;
    else if (r.avatar && Array.isArray(r.avatar.thumbnails)) list = r.avatar.thumbnails;
    else if (r.decoratedAvatarViewModel && r.decoratedAvatarViewModel.avatar && r.decoratedAvatarViewModel.avatar.avatarViewModel && r.decoratedAvatarViewModel.avatar.avatarViewModel.image && Array.isArray(r.decoratedAvatarViewModel.avatar.avatarViewModel.image.sources)) {
      list = r.decoratedAvatarViewModel.avatar.avatarViewModel.image.sources;
    }
    if (!list || list.length === 0) return '';
    let u = list[list.length - 1].url || '';
    if (u.startsWith('//')) u = 'https:' + u;
    return u;
  }
  function isSub(renderer) {
    const sb = renderer.subscribeButton;
    const unsub =
      (sb && sb.subscribeButtonRenderer && sb.subscribeButtonRenderer.subscribed === false) ||
      (sb && sb.subscribeButtonViewModel && sb.subscribeButtonViewModel.isSubscribed === false);
    return !unsub;
  }
  const channelById = new Map();
  const guideFallback = [];
  function upsertChannel(id, title, avatar) {
    if (!id) return;
    const existing = channelById.get(id);
    if (!existing) {
      const obj = { id, title: title || id, avatar: avatar || '' };
      channelById.set(id, obj);
      channels.push(obj);
    } else {
      if ((!existing.avatar || existing.avatar === '') && avatar) existing.avatar = avatar;
      if ((!existing.title || existing.title === id) && title && title !== id) existing.title = title;
    }
  }
  function collect(root) {
    const tokens = [];
    (function walk(node) {
      if (!node || typeof node !== 'object') return;
      const r = node.channelRenderer || node.gridChannelRenderer || node.channelListItemRenderer;
      if (r && r.channelId) {
        if (isSub(r)) {
          upsertChannel(r.channelId, pickText(r.title) || r.channelId, pickAvatar(r));
        }
      } else if (node.guideEntryRenderer) {
        const g = node.guideEntryRenderer;
        const bid = g.navigationEndpoint && g.navigationEndpoint.browseEndpoint && g.navigationEndpoint.browseEndpoint.browseId;
        if (bid && typeof bid === 'string' && bid.startsWith('UC')) {
          guideFallback.push({ id: bid, title: pickText(g.formattedTitle) || bid, avatar: pickAvatar(g) });
        }
      } else if (node.continuationItemRenderer) {
        const ep = node.continuationItemRenderer.continuationEndpoint;
        const tk =
          (ep && ep.continuationCommand && ep.continuationCommand.token) ||
          (ep && ep.commandExecutorCommand && Array.isArray(ep.commandExecutorCommand.commands) &&
            ep.commandExecutorCommand.commands.map(c => c.continuationCommand && c.continuationCommand.token).find(Boolean)) ||
          null;
        if (tk) tokens.push(tk);
      }
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) walk(node[i]);
      } else {
        for (const k of Object.keys(node)) walk(node[k]);
      }
    })(root);
    return tokens.length > 0 ? tokens[tokens.length - 1] : null;
  }

  function collectFromGuide(root) {
    let count = 0;
    (function walkGuide(node) {
      if (!node || typeof node !== 'object') return;
      if (node.guideSubscriptionsSectionRenderer && Array.isArray(node.guideSubscriptionsSectionRenderer.items)) {
        const extractEntry = (item) => {
          if (!item || typeof item !== 'object') return;
          if (item.guideEntryRenderer) {
            const g = item.guideEntryRenderer;
            const bid = g.navigationEndpoint && g.navigationEndpoint.browseEndpoint && g.navigationEndpoint.browseEndpoint.browseId;
            if (bid && typeof bid === 'string' && bid.startsWith('UC')) {
              upsertChannel(bid, pickText(g.formattedTitle) || pickText(g.title) || bid, pickAvatar(g));
              count++;
            }
          } else if (item.guideCollapsibleEntryRenderer && Array.isArray(item.guideCollapsibleEntryRenderer.expandableItems)) {
            item.guideCollapsibleEntryRenderer.expandableItems.forEach(extractEntry);
          }
        };
        node.guideSubscriptionsSectionRenderer.items.forEach(extractEntry);
        return;
      }
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) walkGuide(node[i]);
      } else {
        for (const k of Object.keys(node)) walkGuide(node[k]);
      }
    })(root);
    return count;
  }

  let guideLoadedCount = 0;
  // ステップ1: /youtubei/v1/guide で全登録チャンネルを一括取得
  try {
    const guideData = await callInnertubePost('guide', {}).catch(() => null);
    if (guideData) guideLoadedCount = collectFromGuide(guideData);
  } catch (_) {}

  // ステップ2: guide が 0 件の場合、開いている YouTube タブ内で /youtubei/v1/guide を実行
  if (channels.length === 0) {
    try {
      const ytTabs = await chrome.tabs.query({ url: '*://*.youtube.com/*' }).catch(() => []);
      const targetTab = (ytTabs && (ytTabs.find(t => t.url && /^https?:\/\/(www\.)?youtube\.com/.test(t.url)) || ytTabs[0])) || null;
      if (targetTab && targetTab.id) {
        const tabRes = await chrome.scripting.executeScript({
          target: { tabId: targetTab.id },
          world: 'MAIN',
          func: async () => {
            try {
              const apiKey = window.ytcfg && window.ytcfg.get && window.ytcfg.get('INNERTUBE_API_KEY');
              const ctx = window.ytcfg && window.ytcfg.get && window.ytcfg.get('INNERTUBE_CONTEXT');
              if (!apiKey || !ctx) return null;
              const ts = Math.floor(Date.now() / 1000);
              const origin = 'https://www.youtube.com';
              async function sha1(str) {
                const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
                return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
              }
              const parts = [];
              const m0 = document.cookie.match(/(?:^|;\s*)SAPISID=([^;]+)/);
              const m1 = document.cookie.match(/(?:^|;\s*)__Secure-1PAPISID=([^;]+)/);
              const m3 = document.cookie.match(/(?:^|;\s*)__Secure-3PAPISID=([^;]+)/);
              const s0 = (m0 && m0[1]) || (m3 && m3[1]);
              if (s0) parts.push(`SAPISIDHASH ${ts}_${await sha1(`${ts} ${s0} ${origin}`)}`);
              if (m1 && m1[1]) parts.push(`SAPISID1PHASH ${ts}_${await sha1(`${ts} ${m1[1]} ${origin}`)}`);
              if (m3 && m3[1]) parts.push(`SAPISID3PHASH ${ts}_${await sha1(`${ts} ${m3[1]} ${origin}`)}`);
              const headers = {
                'Content-Type': 'application/json',
                'X-Origin': origin,
                'X-Goog-AuthUser': String((window.ytcfg.get && window.ytcfg.get('SESSION_INDEX')) || '0')
              };
              if (parts.length > 0) headers['Authorization'] = parts.join(' ');
              const r = await fetch(`/youtubei/v1/guide?key=${apiKey}`, {
                method: 'POST',
                credentials: 'include',
                headers,
                body: JSON.stringify({ context: ctx })
              });
              return r.ok ? await r.json() : null;
            } catch (_) { return null; }
          }
        }).catch(() => null);
        const guideTabData = tabRes && tabRes[0] && tabRes[0].result;
        if (guideTabData) guideLoadedCount = collectFromGuide(guideTabData);
      }
    } catch (_) {}
  }

  // ステップ3: /feed/channels からも取得してマージ・アバター補完
  try {
    const res = await fetch('https://www.youtube.com/feed/channels', {
      credentials: 'include',
      headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
    });
    if (res.ok) {
      const html = await res.text();
      const pos = html.indexOf('var ytInitialData = ');
      if (pos !== -1) {
        const end = html.indexOf(';</script>', pos);
        if (end !== -1) {
          const data = JSON.parse(html.substring(pos + 'var ytInitialData = '.length, end));
          const cfg = extractInnertubeConfigFromHtml(html);
          let token = collect(data);
          const authHeader = await buildSapisidAuthHeaderFromCookies();
          let pages = 0;
          while (token && cfg.apiKey && pages < 80) {
            pages++;
            const headers = {
              'Content-Type': 'application/json',
              'X-Origin': 'https://www.youtube.com',
              'X-Goog-AuthUser': cfg.sessionIndex || '0'
            };
            if (cfg.visitorData) headers['X-Goog-Visitor-Id'] = cfg.visitorData;
            if (authHeader) headers['Authorization'] = authHeader;
            const r2 = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${cfg.apiKey}`, {
              method: 'POST',
              credentials: 'include',
              headers,
              body: JSON.stringify({
                context: {
                  client: {
                    clientName: 'WEB',
                    clientVersion: cfg.clientVersion || '2.20261128.00.00',
                    hl: 'ja',
                    gl: 'JP',
                    ...(cfg.visitorData ? { visitorData: cfg.visitorData } : {})
                  }
                },
                continuation: token
              })
            }).catch(() => null);
            let j = (r2 && r2.ok) ? await r2.json().catch(() => null) : null;
            if (!j) {
              j = await callInnertubePost('browse', { continuation: token }).catch(() => null);
            }
            if (!j) break;
            token = collect(j);
          }
        }
      }
    }
  } catch (_) {}

  // ステップ4: FEchannels (A〜Z順) を継続トークンで全ページ辿ってマージ（guide上限超え対策）
  try {
    let azData = await callInnertubePost('browse', { browseId: 'FEchannels', params: 'EgNhLXo%3D' }).catch(() => null);
    let azToken = azData ? collect(azData) : null;
    let azPages = 0;
    while (azToken && azPages < 80) {
      azPages++;
      const nextAz = await callInnertubePost('browse', { continuation: azToken }).catch(() => null);
      if (!nextAz) break;
      azToken = collect(nextAz);
    }
  } catch (_) {}

  // フォールバック1: Innertube browse (FEchannels デフォルト)
  if (channels.length === 0) {
    try {
      let bData = await callInnertubePost('browse', { browseId: 'FEchannels' }).catch(() => null);
      let bToken = bData ? collect(bData) : null;
      let bPages = 0;
      while (bToken && bPages < 80) {
        bPages++;
        const nextB = await callInnertubePost('browse', { continuation: bToken }).catch(() => null);
        if (!nextB) break;
        bToken = collect(nextB);
      }
    } catch (_) {}
  }

  // フォールバック2: 開いているYouTubeタブ内で /feed/channels を取得
  if (channels.length === 0) {
    try {
      const ytTabs = await chrome.tabs.query({ url: '*://*.youtube.com/*' }).catch(() => []);
      const targetTab = (ytTabs && (ytTabs.find(t => t.url && /^https?:\/\/(www\.)?youtube\.com/.test(t.url)) || ytTabs[0])) || null;
      if (targetTab && targetTab.id) {
        const tabRes = await chrome.scripting.executeScript({
          target: { tabId: targetTab.id },
          world: 'MAIN',
          func: async () => {
            try {
              const r = await fetch('/feed/channels', { credentials: 'include' });
              if (!r.ok) return null;
              const h = await r.text();
              const p = h.indexOf('var ytInitialData = ');
              if (p === -1) return null;
              const e = h.indexOf(';</script>', p);
              return e !== -1 ? JSON.parse(h.substring(p + 20, e)) : null;
            } catch (_) { return null; }
          }
        }).catch(() => null);
        const tabData = tabRes && tabRes[0] && tabRes[0].result;
        if (tabData) collect(tabData);
      }
    } catch (_) {}
  }
  if (channels.length === 0 && guideFallback.length > 0) {
    guideFallback.forEach(c => upsertChannel(c.id, c.title, c.avatar));
  }
  if (channels.length > 0) {
    const prevStore = await chrome.storage.local.get(['tubeFolio_subscribed_channels']).catch(() => ({}));
    const prevList = (prevStore && Array.isArray(prevStore.tubeFolio_subscribed_channels)) ? prevStore.tubeFolio_subscribed_channels : [];
    const isComplete = guideLoadedCount > 0 || prevList.length === 0 || channels.length >= prevList.length * 0.7;
    if (isComplete) {
      await chrome.storage.local.set({ tubeFolio_subscribed_channels: channels }).catch(() => {});
    } else {
      prevList.forEach(c => { if (c && c.id) upsertChannel(c.id, c.title, c.avatar); });
      await chrome.storage.local.set({ tubeFolio_subscribed_channels: channels }).catch(() => {});
    }
  }
  return channels;
}

async function fetchChannelVideos(channelId, channelTitle) {
  const out = [];
  const seenIds = new Set();
  const targets = [
    { params: 'EgZ2aWRlb3PyBgQKAjoA', short: false },
    { params: 'EgZzaG9ydHPyBgUKA5oBAA==', short: true }
  ];
  for (const t of targets) {
    try {
      const r = await fetchYouTubeChipFeed({ browseId: channelId, params: t.params, label: 'folder' });
      if (r && Array.isArray(r.videos)) {
        r.videos.forEach(v => {
          if (!v || !v.id || seenIds.has(v.id)) return;
          seenIds.add(v.id);
          const item = Object.assign({}, v, { channelId });
          if (channelTitle) item.channel = channelTitle;
          if (t.short) item.isShort = true;
          out.push(item);
        });
      }
    } catch (e) {}
  }
  return out;
}

// 相対日時文字列や絶対日付文字列を推定タイムスタンプ（ms）に変換
function parsePublishedTextToTimestamp(publishedText, nowMs = Date.now()) {
  if (!publishedText || typeof publishedText !== 'string') return null;
  const txt = publishedText.replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)).trim();
  if (!txt) return null;
  if (/(?:ライブ|LIVE|配信中|視聴中|watching)/i.test(txt) && !/(?:前|ago)/i.test(txt)) {
    return nowMs;
  }
  if (/(?:今日|today)/i.test(txt)) return nowMs;
  if (/(?:昨日|yesterday)/i.test(txt)) return nowMs - 86400000;
  const secM = txt.match(/(\d+)\s*(?:秒前|seconds?\s*ago)/i);
  if (secM) return nowMs - parseInt(secM[1], 10) * 1000;
  const minM = txt.match(/(\d+)\s*(?:分前|minutes?\s*ago)/i);
  if (minM) return nowMs - parseInt(minM[1], 10) * 60000;
  const hrM = txt.match(/(\d+)\s*(?:時間前|hours?\s*ago)/i);
  if (hrM) return nowMs - parseInt(hrM[1], 10) * 3600000;
  const dayM = txt.match(/(\d+)\s*(?:日前|days?\s*ago)/i);
  if (dayM) return nowMs - parseInt(dayM[1], 10) * 86400000;
  const wkM = txt.match(/(\d+)\s*(?:週間前|weeks?\s*ago)/i);
  if (wkM) return nowMs - parseInt(wkM[1], 10) * 604800000;
  const moM = txt.match(/(\d+)\s*(?:か月前|ヶ月前|カ月前|months?\s*ago)/i);
  if (moM) return nowMs - parseInt(moM[1], 10) * 2592000000;
  const yrM = txt.match(/(\d+)\s*(?:年前|years?\s*ago)/i);
  if (yrM) return nowMs - parseInt(yrM[1], 10) * 31536000000;

  const absM = txt.match(/(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})/);
  if (absM) {
    const t = new Date(parseInt(absM[1], 10), parseInt(absM[2], 10) - 1, parseInt(absM[3], 10)).getTime();
    if (!isNaN(t)) return t;
  }
  return null;
}

// YouTube RSSフィードから動画IDごとの正確な公開日時（ms）を取得
async function fetchChannelRssPublishedMap(channelId) {
  const map = new Map();
  if (!channelId || !channelId.startsWith('UC')) return map;
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
      cache: 'no-store',
      headers: { Accept: 'application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8' }
    });
    if (!res.ok) return map;
    const xml = await res.text();
    const entryRe = /<entry>([\s\S]*?)<\/entry>/g;
    let m;
    while ((m = entryRe.exec(xml)) !== null) {
      const block = m[1];
      const idM = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
      const pubM = block.match(/<published>([^<]+)<\/published>/);
      if (idM && pubM) {
        const ts = Date.parse(pubM[1].trim());
        if (!isNaN(ts)) map.set(idM[1].trim(), ts);
      }
    }
  } catch (e) {}
  return map;
}

// XMLエンティティをデコードするヘルパー
function decodeXmlEntities(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

// YouTube RSSフィードからチャンネルの最新動画一覧を取得
async function fetchChannelLatestRssVideos(channelId, channelTitle = '') {
  const videos = [];
  if (!channelId || !channelId.startsWith('UC')) return videos;
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
      cache: 'no-store',
      headers: { Accept: 'application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8' }
    });
    if (!res.ok) return videos;
    const xml = await res.text();
    const entryRe = /<entry>([\s\S]*?)<\/entry>/g;
    let m;
    while ((m = entryRe.exec(xml)) !== null && videos.length < 10) {
      const block = m[1];
      const idM = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
      const titleM = block.match(/<title>([\s\S]*?)<\/title>/);
      const authorM = block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/);
      const pubM = block.match(/<published>([^<]+)<\/published>/);
      if (idM) {
        const id = idM[1].trim();
        const title = titleM ? decodeXmlEntities(titleM[1].trim()) : '';
        const chName = authorM ? decodeXmlEntities(authorM[1].trim()) : (channelTitle || '');
        const pubIso = pubM ? pubM[1].trim() : '';
        const publishedAt = pubIso ? Date.parse(pubIso) : NaN;
        if (id && title) {
          videos.push({
            id,
            title,
            channel: chName,
            channelId,
            publishedAt: isNaN(publishedAt) ? 0 : publishedAt,
            publishedText: pubIso,
            thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
          });
        }
      }
    }
  } catch (e) {}
  return videos;
}

// 新着動画通知チェック（ベルONチャンネル + 例外キーワード一致）
async function checkNewVideosForNotification({
  bellChannelIds = [],
  allChannelIds = [],
  keywords = [],
  knownVideoIds = [],
  baselineOnly = false
} = {}) {
  const bellSet = new Set((Array.isArray(bellChannelIds) ? bellChannelIds : []).filter(Boolean));
  const kwList = (Array.isArray(keywords) ? keywords : [])
    .map(k => String(k || '').trim())
    .filter(Boolean);

  // キーワードがある場合は全登録チャンネル、ない場合はベルONチャンネルのみを対象にする
  const targetSet = new Set();
  bellSet.forEach(id => targetSet.add(id));
  if (kwList.length > 0 && Array.isArray(allChannelIds)) {
    allChannelIds.forEach(id => {
      if (id) targetSet.add(id);
    });
  }

  const targetIds = Array.from(targetSet).filter(id => typeof id === 'string' && id.startsWith('UC'));
  const notifiedSet = await getNotifiedVideoIdsSet();
  const knownSet = new Set([...(Array.isArray(knownVideoIds) ? knownVideoIds : []), ...notifiedSet]);
  const discoveredIds = [];
  const notifications = [];
  const nowMs = Date.now();
  const maxAgeMs = 48 * 60 * 60 * 1000; // 48時間以上前の古い動画は誤通知防止のためスキップ
  let errorCount = 0;

  const batchSize = 6;
  for (let i = 0; i < targetIds.length; i += batchSize) {
    const batch = targetIds.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (chId) => {
        try {
          return await fetchChannelLatestRssVideos(chId);
        } catch (e) {
          errorCount++;
          return [];
        }
      })
    );

    for (const list of results) {
      for (const v of list) {
        if (!v || !v.id) continue;
        discoveredIds.push(v.id);
        if (baselineOnly) continue;
        if (knownSet.has(v.id)) continue;
        knownSet.add(v.id);

        if (v.publishedAt && (nowMs - v.publishedAt > maxAgeMs)) {
          continue;
        }

        const lowerTitle = v.title.toLowerCase();
        const matchedKeyword = kwList.find(kw => lowerTitle.includes(kw.toLowerCase())) || '';
        if (bellSet.has(v.channelId) || matchedKeyword) {
          notifications.push({
            videoId: v.id,
            title: v.title,
            channel: v.channel || '',
            channelId: v.channelId,
            publishedAt: v.publishedAt || nowMs,
            publishedText: v.publishedText || '',
            thumbnail: v.thumbnail,
            reason: matchedKeyword ? 'keyword' : 'bell',
            matchedKeyword
          });
        }
      }
    }
  }

  if (!baselineOnly && notifications.length > 0) {
    await addNotifiedVideoIds(notifications.map(n => n.videoId));
  }

  return {
    success: true,
    notifications,
    discoveredIds: Array.from(new Set(discoveredIds)),
    checkedChannelsCount: targetIds.length,
    errorCount
  };
}

// browse JSONからチャンネル説明欄を抽出
function extractChannelDescriptionFromBrowse(browseJson) {
  if (!browseJson || typeof browseJson !== 'object') return '';
  const d1 = browseJson?.metadata?.channelMetadataRenderer?.description;
  if (typeof d1 === 'string' && d1.trim()) return d1.trim();
  const d2 = browseJson?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel?.description?.descriptionPreviewViewModel?.description?.content;
  if (typeof d2 === 'string' && d2.trim()) return d2.trim();
  const d3 = browseJson?.microformat?.microformatDataRenderer?.description;
  if (typeof d3 === 'string' && d3.trim()) return d3.trim();
  return '';
}

// browse JSONから動画・ショート・LIVEタブのparamsを抽出
function extractChannelTabParams(browseJson) {
  const result = {
    video: 'EgZ2aWRlb3PyBgQKAjoA',
    short: 'EgZzaG9ydHPyBgUKA5oBAA==',
    live: 'EgdzdHJlYW1z8gYECgJ6AA=='
  };
  const tabs = browseJson?.contents?.twoColumnBrowseResultsRenderer?.tabs;
  if (!Array.isArray(tabs)) return result;
  for (const t of tabs) {
    const tr = t && t.tabRenderer;
    if (!tr) continue;
    const p = tr?.endpoint?.browseEndpoint?.params;
    if (!p) continue;
    const title = String(tr.title || '').toLowerCase();
    const url = String(tr?.endpoint?.commandMetadata?.webCommandMetadata?.url || '').toLowerCase();
    if (url.endsWith('/videos') || title === 'videos' || title === '動画') {
      result.video = p;
    } else if (url.endsWith('/shorts') || title === 'shorts' || title === 'ショート') {
      result.short = p;
    } else if (url.endsWith('/streams') || title === 'live' || title === 'ライブ') {
      result.live = p;
    }
  }
  return result;
}

// Innertube browse APIを直接叩いて生JSONを取得
async function fetchRawChannelBrowse(channelId, params) {
  try {
    const stored = await chrome.storage.local.get(['tubeFolio_yt_innertube']).catch(() => ({}));
    let cfg = (stored && stored.tubeFolio_yt_innertube) || {};
    if (!cfg.apiKey) {
      const res = await fetch('https://www.youtube.com/', {
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
      }).catch(() => null);
      if (res && res.ok) {
        const html = await res.text();
        cfg = extractInnertubeConfigFromHtml(html);
        if (cfg.apiKey) {
          await chrome.storage.local.set({ tubeFolio_yt_innertube: cfg }).catch(() => {});
        }
      }
    }
    if (!cfg.apiKey) return null;
    const authHeader = await buildSapisidAuthHeaderFromCookies();
    const headers = {
      'Content-Type': 'application/json',
      'X-Origin': 'https://www.youtube.com',
      'X-Goog-AuthUser': String(cfg.sessionIndex || '0'),
      'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8'
    };
    if (cfg.visitorData) headers['X-Goog-Visitor-Id'] = cfg.visitorData;
    if (authHeader) headers['Authorization'] = authHeader;
    const bodyPayload = {
      context: {
        client: {
          clientName: 'WEB',
          clientVersion: cfg.clientVersion || '2.20261128.00.00',
          hl: 'ja',
          gl: 'JP'
        }
      },
      browseId: channelId
    };
    if (params) bodyPayload.params = params;
    const browseRes = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${cfg.apiKey}`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(bodyPayload)
    }).catch(() => null);
    if (!browseRes || !browseRes.ok) return null;
    return await browseRes.json().catch(() => null);
  } catch (e) {
    return null;
  }
}

// YouTube ページ HTML から ytInitialData と Innertube 設定を抽出する共通ヘルパー
async function fetchYouTubePageInitialData(url) {
  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
  });
  if (!res.ok) throw new Error(`YouTube ページ取得エラー (${res.status})`);
  const html = await res.text();
  const cfg = extractInnertubeConfigFromHtml(html);
  if (cfg && cfg.apiKey) {
    await chrome.storage.local.set({ tubeFolio_yt_innertube: cfg }).catch(() => {});
  }
  const marker = 'var ytInitialData = ';
  const pos = html.indexOf(marker);
  if (pos === -1) throw new Error('YouTube データの解析に失敗しました（ログイン状態を確認してください）');
  const end = html.indexOf(';</script>', pos);
  if (end === -1) throw new Error('YouTube データの終端が見つかりませんでした');
  const data = JSON.parse(html.substring(pos + marker.length, end));
  return { data, cfg };
}

// Innertube POST 共通ヘルパー
async function callInnertubePost(endpointPath, payload = {}) {
  const stored = await chrome.storage.local.get(['tubeFolio_yt_innertube']).catch(() => ({}));
  let cfg = (stored && stored.tubeFolio_yt_innertube) || {};
  const refreshCfg = async () => {
    const res = await fetch('https://www.youtube.com/', {
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
    }).catch(() => null);
    if (res && res.ok) {
      const html = await res.text();
      const next = extractInnertubeConfigFromHtml(html);
      if (next && next.apiKey) {
        cfg = next;
        await chrome.storage.local.set({ tubeFolio_yt_innertube: cfg }).catch(() => {});
      }
    }
  };
  if (!cfg.apiKey) await refreshCfg();
  if (!cfg.apiKey) throw new Error('YouTube Innertube API キーを取得できませんでした');

  const doPost = async () => {
    const authHeader = await buildSapisidAuthHeaderFromCookies();
    const headers = {
      'Content-Type': 'application/json',
      'X-Origin': 'https://www.youtube.com',
      'X-Goog-AuthUser': String(cfg.sessionIndex || '0'),
      'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8'
    };
    if (cfg.visitorData) headers['X-Goog-Visitor-Id'] = cfg.visitorData;
    if (authHeader) headers['Authorization'] = authHeader;

    const clientCtx = {
      clientName: 'WEB',
      clientVersion: cfg.clientVersion || '2.20261128.00.00',
      hl: 'ja',
      gl: 'JP'
    };
    if (cfg.visitorData) clientCtx.visitorData = cfg.visitorData;

    const bodyPayload = {
      context: { client: clientCtx },
      ...payload
    };
    return await fetch(`https://www.youtube.com/youtubei/v1/${endpointPath}?key=${cfg.apiKey}`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(bodyPayload)
    });
  };

  let r = await doPost();
  if (r.status === 400 || r.status === 401 || r.status === 403) {
    await refreshCfg();
    r = await doPost();
  }
  if (!r.ok) throw new Error(`YouTube API エラー (${r.status})`);
  return await r.json();
}

// YouTube の登録済み・保存済み再生リスト一覧を取得
async function fetchYouTubePlaylists(force = false) {
  const store = await chrome.storage.local.get(['tubeFolio_yt_playlists_cache']).catch(() => ({}));
  const cached = store && store.tubeFolio_yt_playlists_cache;
  if (!force && cached && Array.isArray(cached.playlists) && cached.fetchedAt && (Date.now() - cached.fetchedAt < 5 * 60 * 1000)) {
    return cached.playlists;
  }

  const { data: initialData } = await fetchYouTubePageInitialData('https://www.youtube.com/feed/playlists');
  const playlists = [];
  const seen = new Set();

  const pickText = (obj) => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj.trim();
    if (typeof obj.simpleText === 'string') return obj.simpleText.trim();
    if (typeof obj.content === 'string') return obj.content.trim();
    if (Array.isArray(obj.runs)) return obj.runs.map(r => r.text || '').join('').trim();
    return '';
  };

  const collect = (root) => {
    let nextToken = null;
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(walk); return; }

      if (node.gridPlaylistRenderer) {
        const r = node.gridPlaylistRenderer;
        const id = r.playlistId;
        if (id && !seen.has(id)) {
          seen.add(id);
          const ownerText = pickText(r.shortBylineText) || pickText(r.ownerText) || '';
          const isSaved = !!ownerText && id !== 'WL' && id !== 'LL';
          const thumbs = r.thumbnail?.thumbnails || [];
          playlists.push({
            id,
            title: pickText(r.title) || id,
            thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : '',
            videoCountText: pickText(r.videoCountText) || pickText(r.videoCountShortText) || '',
            ownerText,
            isSaved
          });
        }
      }

      if (node.lockupViewModel) {
        const vm = node.lockupViewModel;
        const id = vm.contentId;
        if (id && (vm.contentType === 'LOCKUP_CONTENT_TYPE_PLAYLIST' || vm.contentType === 'LOCKUP_CONTENT_TYPE_PODCAST') && !seen.has(id)) {
          seen.add(id);
          const title = pickText(vm.metadata?.lockupMetadataViewModel?.title) || id;
          const rows = vm.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows || [];
          let ownerText = '';
          let videoCountText = '';
          let hasCreatorLink = false;
          for (const row of rows) {
            for (const part of (row.metadataParts || [])) {
              const t = pickText(part.text);
              if (!t) continue;
              if (part.text?.commandRuns?.some(cr => cr.onTap?.innertubeCommand?.browseEndpoint?.browseId?.startsWith('UC') || cr.onTap?.innertubeCommand?.commandMetadata?.webCommandMetadata?.url?.includes('/@'))) {
                hasCreatorLink = true;
                if (!ownerText) ownerText = t;
              } else if (/本|videos?/i.test(t)) {
                videoCountText = t;
              }
            }
          }
          const thumbs = vm.contentImage?.collectionThumbnailViewModel?.primaryThumbnail?.thumbnailViewModel?.image?.sources
            || vm.contentImage?.thumbnailViewModel?.image?.sources
            || [];
          const isSaved = hasCreatorLink && id !== 'WL' && id !== 'LL';
          playlists.push({
            id,
            title,
            thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : '',
            videoCountText,
            ownerText,
            isSaved
          });
        }
      }

      if (!nextToken && node.continuationItemRenderer) {
        const tk = node.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
        if (tk) nextToken = tk;
      }

      for (const k of Object.keys(node)) walk(node[k]);
    };
    walk(root);
    return nextToken;
  };

  let token = collect(initialData);
  let pages = 0;
  while (token && pages < 10) {
    pages++;
    try {
      const moreJson = await callInnertubePost('browse', { continuation: token });
      token = collect(moreJson);
    } catch (e) {
      break;
    }
  }

  if (!seen.has('WL')) {
    playlists.unshift({
      id: 'WL',
      title: '後で見る',
      thumbnail: '',
      videoCountText: '',
      ownerText: '',
      isSaved: false,
      isSystem: true
    });
  }

  await chrome.storage.local.set({ tubeFolio_yt_playlists_cache: { fetchedAt: Date.now(), playlists } }).catch(() => {});
  return playlists;
}

// ショート動画判定結果キャッシュ（videoId -> boolean）
const SHORTS_DETECT_CACHE_KEY = 'tubeFolio_shorts_detect_cache';
const SHORTS_DETECT_CACHE_MAX = 4000;
let shortsDetectCache = null;

async function loadShortsDetectCache() {
  if (shortsDetectCache) return shortsDetectCache;
  try {
    const store = await chrome.storage.local.get([SHORTS_DETECT_CACHE_KEY]);
    const raw = store && store[SHORTS_DETECT_CACHE_KEY];
    shortsDetectCache = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? { ...raw } : {};
  } catch (e) {
    shortsDetectCache = {};
  }
  return shortsDetectCache;
}

async function saveShortsDetectCache(cache) {
  if (!cache || typeof cache !== 'object') return;
  const keys = Object.keys(cache);
  if (keys.length > SHORTS_DETECT_CACHE_MAX) {
    const removeCount = keys.length - SHORTS_DETECT_CACHE_MAX;
    for (let i = 0; i < removeCount; i++) {
      delete cache[keys[i]];
    }
  }
  try {
    await chrome.storage.local.set({ [SHORTS_DETECT_CACHE_KEY]: cache });
  } catch (e) {}
}

async function detectSingleVideoIsShort(videoId) {
  if (!videoId) return null;
  try {
    const res = await fetch(`https://www.youtube.com/shorts/${encodeURIComponent(videoId)}`, {
      method: 'HEAD',
      redirect: 'manual'
    });
    if (res.status === 200) return true;
    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) return false;
    return null;
  } catch (e) {
    return null;
  }
}

async function checkVideosIsShortBatch(videoIds, { concurrency = 8, timeoutMs = 0 } = {}) {
  const cache = await loadShortsDetectCache();
  const results = {};
  const pending = [];

  for (const rawId of (Array.isArray(videoIds) ? videoIds : [])) {
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    if (!id) continue;
    if (typeof cache[id] === 'boolean') {
      results[id] = cache[id];
    } else if (!pending.includes(id)) {
      pending.push(id);
    }
  }

  if (pending.length === 0) {
    return { results, remainingIds: [] };
  }

  let cursor = 0;
  let timedOut = false;
  let cacheDirty = false;
  const startedAt = Date.now();
  const workerCount = Math.max(1, Math.min(concurrency, pending.length));

  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < pending.length) {
      if (timeoutMs > 0 && (Date.now() - startedAt) >= timeoutMs) {
        timedOut = true;
        break;
      }
      const idx = cursor++;
      if (idx >= pending.length) break;
      const id = pending[idx];
      const detected = await detectSingleVideoIsShort(id);
      if (typeof detected === 'boolean') {
        results[id] = detected;
        cache[id] = detected;
        cacheDirty = true;
      }
    }
  });

  if (timeoutMs > 0) {
    await Promise.race([
      Promise.all(workers),
      new Promise((resolve) => setTimeout(() => { timedOut = true; resolve(); }, timeoutMs))
    ]);
  } else {
    await Promise.all(workers);
  }

  if (cacheDirty) {
    await saveShortsDetectCache(cache);
  }

  const remainingIds = timedOut
    ? pending.filter((id) => typeof results[id] !== 'boolean')
    : [];

  return { results, remainingIds };
}

// 再生リスト内の動画一覧を取得
async function fetchPlaylistVideos(playlistId) {
  if (!playlistId) throw new Error('playlistId が必要です');
  const cleanId = playlistId.startsWith('VL') ? playlistId.slice(2) : playlistId;
  const { data: json } = await fetchYouTubePageInitialData(`https://www.youtube.com/playlist?list=${encodeURIComponent(cleanId)}`);

  const pickText = (obj) => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj.trim();
    if (typeof obj.simpleText === 'string') return obj.simpleText.trim();
    if (Array.isArray(obj.runs)) return obj.runs.map(r => r.text || '').join('').trim();
    return '';
  };

  let title = pickText(json?.header?.playlistHeaderRenderer?.title)
    || pickText(json?.metadata?.playlistMetadataRenderer?.title)
    || '';

  const videos = [];
  const seen = new Set();
  const collectPage = (root) => {
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(walk); return; }
      if (node.playlistVideoRenderer) {
        const r = node.playlistVideoRenderer;
        const id = r.videoId;
        if (id && !seen.has(id)) {
          seen.add(id);
          const thumbs = r.thumbnail?.thumbnails || [];
          const chRun = Array.isArray(r.shortBylineText?.runs) ? r.shortBylineText.runs[0] : null;
          const infoRuns = Array.isArray(r.videoInfo?.runs) ? r.videoInfo.runs : [];
          const viewsText = infoRuns[0]?.text || '';
          const publishedText = infoRuns[2]?.text || '';
          const navUrl = r.navigationEndpoint?.commandMetadata?.webCommandMetadata?.url || '';
          const hasReelEndpoint = !!r.navigationEndpoint?.reelWatchEndpoint || /\/shorts\//i.test(navUrl);
          const hasShortsOverlay = Array.isArray(r.thumbnailOverlays) && r.thumbnailOverlays.some(o =>
            o?.thumbnailOverlayTimeStatusRenderer?.style === 'SHORTS' ||
            /^(?:ショート|SHORTS?)$/i.test(pickText(o?.thumbnailOverlayTimeStatusRenderer?.text) || '')
          );
          const isShortInitial = hasReelEndpoint || hasShortsOverlay;
          let watchedPercent = 0;
          if (Array.isArray(r.thumbnailOverlays)) {
            for (const o of r.thumbnailOverlays) {
              const p = o && o.thumbnailOverlayResumePlaybackRenderer && o.thumbnailOverlayResumePlaybackRenderer.percentDurationWatched;
              if (typeof p === 'number' && p > watchedPercent) watchedPercent = Math.min(100, Math.max(0, p));
            }
          }
          const parsedSec = parseInt(r.lengthSeconds, 10);
          videos.push({
            id,
            title: pickText(r.title) || id,
            channel: chRun?.text || pickText(r.shortBylineText) || 'YouTube',
            channelId: chRun?.navigationEndpoint?.browseEndpoint?.browseId || '',
            thumbnail: isShortInitial
              ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/oar2.jpg`
              : (thumbs.length ? thumbs[thumbs.length - 1].url : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`),
            duration: pickText(r.lengthText) || '',
            durationSec: Number.isFinite(parsedSec) && parsedSec > 0 ? parsedSec : 0,
            viewsText,
            publishedText,
            isShort: isShortInitial,
            watchedPercent,
            isWatched: watchedPercent > 90
          });
        }
      }
      for (const k of Object.keys(node)) walk(node[k]);
    };
    walk(root);
    return extractContinuationTokenFromYtData(root);
  };

  let token = collectPage(json);
  let prevToken = null;
  for (let page = 0; page < 10 && token && token !== prevToken; page++) {
    prevToken = token;
    try {
      const moreJson = await callInnertubePost('browse', { continuation: token });
      if (!moreJson) break;
      token = collectPage(moreJson);
    } catch (e) {
      break;
    }
  }

  if (videos.length === 0) {
    const fallback = extractVideosFromYtData(json, 100, 'playlist');
    return { title, videos: fallback };
  }

  // 3分以下の未判定動画は /shorts/{id} のリダイレクト有無でショート動画か判定（キャッシュ活用＋2.5秒で初期返却し残りは追加判定）
  const parseDurSec = (d) => {
    if (!d) return 0;
    const parts = String(d).trim().split(':').map(n => parseInt(n, 10));
    if (parts.some(isNaN)) return 0;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return 0;
  };
  const candidateIds = videos
    .filter(v => !v.isShort && (() => {
      const s = v.durationSec || parseDurSec(v.duration);
      return s > 0 && s <= 185;
    })())
    .map(v => v.id);

  let pendingShortCheckIds = [];
  if (candidateIds.length > 0) {
    const { results, remainingIds } = await checkVideosIsShortBatch(candidateIds, {
      concurrency: 8,
      timeoutMs: 2500
    });
    pendingShortCheckIds = remainingIds;
    for (const v of videos) {
      if (results[v.id] === true) {
        v.isShort = true;
        v.thumbnail = `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/oar2.jpg`;
      }
    }
  }

  return { title, videos, pendingShortCheckIds };
}

// 動画がどの再生リストに含まれているか取得
async function getVideoPlaylistStatus(videoId) {
  if (!videoId) throw new Error('videoId が必要です');
  const json = await callInnertubePost('playlist/get_add_to_playlist', { videoIds: [videoId] });
  const options = [];
  const seen = new Set();
  const pickText = (obj) => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj.trim();
    if (typeof obj.simpleText === 'string') return obj.simpleText.trim();
    if (Array.isArray(obj.runs)) return obj.runs.map(r => r.text || '').join('').trim();
    return '';
  };
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.playlistAddToOptionRenderer) {
      const r = node.playlistAddToOptionRenderer;
      const id = r.playlistId;
      if (id && !seen.has(id)) {
        seen.add(id);
        options.push({
          id,
          title: pickText(r.title) || id,
          contains: r.containsSelectedVideos === 'ALL'
        });
      }
    }
    for (const k of Object.keys(node)) walk(node[k]);
  };
  walk(json);
  return options;
}

// 再生リストへ動画を追加・削除
async function toggleVideoInPlaylist(playlistId, videoId, add) {
  if (!playlistId || !videoId) throw new Error('playlistId と videoId が必要です');
  const actions = add
    ? [{ addedVideoId: videoId, action: 'ACTION_ADD_VIDEO' }]
    : [{ removedVideoId: videoId, action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID' }];
  const res = await callInnertubePost('browse/edit_playlist', { playlistId, actions });
  return { success: !!(res && res.status === 'STATUS_SUCCEEDED'), status: res?.status || '' };
}

// チャンネルの説明欄・カテゴリ別最新日時・直近動画一覧を取得してキャッシュ
async function fetchChannelInsights(channelId, channelTitle, force = false) {
  if (!channelId) throw new Error('channelId が必要です');
  const store = await chrome.storage.local.get(['tubeFolio_channel_insights']).catch(() => ({}));
  const allInsights = (store && store.tubeFolio_channel_insights && typeof store.tubeFolio_channel_insights === 'object')
    ? store.tubeFolio_channel_insights
    : {};
  const existing = allInsights[channelId];
  const SIX_HOURS = 6 * 60 * 60 * 1000;
  if (!force && existing && existing.fetchedAt && (Date.now() - existing.fetchedAt < SIX_HOURS)) {
    return existing;
  }

  const nowMs = Date.now();
  const [homeJson, rssMap] = await Promise.all([
    fetchRawChannelBrowse(channelId, null),
    fetchChannelRssPublishedMap(channelId)
  ]);

  const description = extractChannelDescriptionFromBrowse(homeJson);
  const tabParams = extractChannelTabParams(homeJson);
  const featuredRaw = homeJson ? extractVideosFromYtData(homeJson, 12, 'featured') : [];

  const [videoJson, shortJson, liveJson] = await Promise.all([
    fetchRawChannelBrowse(channelId, tabParams.video),
    fetchRawChannelBrowse(channelId, tabParams.short),
    fetchRawChannelBrowse(channelId, tabParams.live)
  ]);

  const formatItems = (rawList, type) => {
    const seen = new Set();
    const out = [];
    for (const v of (rawList || [])) {
      if (!v || !v.id || seen.has(v.id)) continue;
      seen.add(v.id);
      const rssTs = rssMap.get(v.id) || null;
      const parsedTs = parsePublishedTextToTimestamp(v.publishedText, nowMs);
      const ts = rssTs || parsedTs || null;
      out.push({
        id: v.id,
        title: v.title || '',
        thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
        publishedText: v.publishedText || '',
        timestamp: ts,
        isShort: type === 'short' || !!v.isShort,
        isLive: type === 'live' || !!v.isLive
      });
      if (out.length >= 10) break;
    }
    return out;
  };

  const videoItems = formatItems(videoJson ? extractVideosFromYtData(videoJson, 12, 'video') : [], 'video');
  const shortItems = formatItems(shortJson ? extractVideosFromYtData(shortJson, 12, 'short') : [], 'short');
  const liveItems = formatItems(liveJson ? extractVideosFromYtData(liveJson, 12, 'live') : [], 'live');
  const featuredItems = formatItems(featuredRaw, 'featured');

  const pickLatest = (items) => {
    if (!items || items.length === 0) return null;
    let best = null;
    for (const it of items) {
      if (it.timestamp) {
        if (!best || !best.timestamp || it.timestamp > best.timestamp) {
          best = { timestamp: it.timestamp, publishedText: it.publishedText || '' };
        }
      } else if (!best) {
        best = { timestamp: null, publishedText: it.publishedText || '' };
      }
    }
    return best;
  };

  const latestVideo = pickLatest(videoItems);
  const latestShort = pickLatest(shortItems);
  const latestLive = pickLatest(liveItems);
  const candidates = [latestVideo, latestShort, latestLive].filter(x => x && x.timestamp);
  let latestOverall = null;
  if (candidates.length > 0) {
    candidates.sort((a, b) => b.timestamp - a.timestamp);
    latestOverall = candidates[0];
  }

  const insight = {
    channelId,
    channelTitle: channelTitle || '',
    fetchedAt: nowMs,
    description,
    latest: {
      video: latestVideo,
      short: latestShort,
      live: latestLive,
      overall: latestOverall
    },
    items: {
      video: videoItems,
      short: shortItems,
      live: liveItems,
      featured: featuredItems
    }
  };

  await enqueueInsightsWrite(channelId, insight);
  return insight;
}

let __insightsWriteChain = Promise.resolve();
function enqueueInsightsWrite(channelId, insight) {
  __insightsWriteChain = __insightsWriteChain.then(async () => {
    const latestStore = await chrome.storage.local.get(['tubeFolio_channel_insights']).catch(() => ({}));
    const latestMap = (latestStore && latestStore.tubeFolio_channel_insights && typeof latestStore.tubeFolio_channel_insights === 'object')
      ? latestStore.tubeFolio_channel_insights
      : {};
    latestMap[channelId] = insight;
    await chrome.storage.local.set({ tubeFolio_channel_insights: latestMap }).catch(() => {});
  }).catch(() => {});
  return __insightsWriteChain;
}

function enqueueInsightsDelete(channelId) {
  if (!channelId) return Promise.resolve();
  __insightsWriteChain = __insightsWriteChain.then(async () => {
    const latestStore = await chrome.storage.local.get(['tubeFolio_channel_insights']).catch(() => ({}));
    const latestMap = (latestStore && latestStore.tubeFolio_channel_insights && typeof latestStore.tubeFolio_channel_insights === 'object')
      ? latestStore.tubeFolio_channel_insights
      : {};
    if (Object.prototype.hasOwnProperty.call(latestMap, channelId)) {
      delete latestMap[channelId];
      await chrome.storage.local.set({ tubeFolio_channel_insights: latestMap }).catch(() => {});
    }
  }).catch(() => {});
  return __insightsWriteChain;
}

// =====================================================================
// 8. YouTube 全体検索 / 登録チャンネル新着フィード / タグストア管理
// =====================================================================
async function searchYouTubeVideos({ query = '', sp = '', continuation = null } = {}) {
  let rootData = null;
  if (continuation) {
    rootData = await callInnertubePost('search', { continuation });
  } else {
    const q = String(query || '').trim();
    if (!q) return { videos: [], nextToken: null };
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}${sp ? `&sp=${sp}` : ''}`;
    const initial = await fetchYouTubePageInitialData(url);
    rootData = (initial && initial.data) || initial;
  }
  if (!rootData) return { videos: [], nextToken: null };
  const videos = extractVideosFromYtData(rootData, 60, 'search');
  const nextToken = extractContinuationTokenFromYtData(rootData) || null;
  const liveRe = /ライブ|LIVE|配信中|視聴中|watching/i;
  return {
    videos: videos.map(v => ({
      ...v,
      isLive: !!v.isLive || liveRe.test(v.duration || '') || liveRe.test(v.publishedText || '') || liveRe.test(v.viewsText || '')
    })),
    nextToken
  };
}

let subsFeedCache = { fetchedAt: 0, videos: [], nextToken: null };

async function fetchSubscriptionsFeed({ continuation = null, force = false } = {}) {
  const nowMs = Date.now();
  const liveRe = /ライブ|LIVE|配信中|視聴中|watching/i;

  if (!continuation && !force && subsFeedCache.videos.length > 0 && (nowMs - subsFeedCache.fetchedAt < 3 * 60 * 1000)) {
    return { videos: subsFeedCache.videos, nextToken: subsFeedCache.nextToken };
  }

  let pageData = null;
  if (continuation) {
    pageData = await callInnertubePost('browse', { continuation });
  } else {
    const url = 'https://www.youtube.com/feed/subscriptions';
    const initial = await fetchYouTubePageInitialData(url);
    pageData = (initial && initial.data) || initial;
  }
  if (!pageData) return { videos: [], nextToken: null };

  const extracted = extractVideosFromYtData(pageData, 200, 'subscriptions', {
    maxNormal: 200,
    maxShorts: 80
  });
  const videos = [];
  const seenIds = new Set();

  for (const v of extracted) {
    if (!v || !v.id || seenIds.has(v.id)) continue;
    seenIds.add(v.id);
    const isUpcoming = !!v.isUpcoming || !!v.upcomingStartTime || /予定|プレミア|Upcoming|Premiere/i.test(`${v.duration || ''} ${v.publishedText || ''} ${v.viewsText || ''}`);
    const isLiveNow = !isUpcoming && (!!v.isLiveNow || (liveRe.test(`${v.duration || ''} ${v.publishedText || ''} ${v.viewsText || ''}`) && !/配信済み|Streamed/i.test(`${v.duration || ''} ${v.publishedText || ''} ${v.viewsText || ''}`)));
    const isLive = !!v.isLive || isLiveNow || isUpcoming;
    const publishedTimestamp =
      parsePublishedTextToTimestamp(v.publishedText, nowMs) ||
      (v.upcomingStartTime && !isNaN(v.upcomingStartTime) ? v.upcomingStartTime : null) ||
      (isLiveNow ? nowMs : null);
    videos.push({
      ...v,
      publishedTimestamp,
      isLive,
      isLiveNow,
      isUpcoming,
      isMembersOnly: !!v.isMembersOnly,
      isWatched: !!v.isWatched,
      watchedPercent: Number(v.watchedPercent) || 0,
      fromSubscriptions: true
    });
  }

  const nextToken = extractContinuationTokenFromYtData(pageData) || null;
  if (!continuation) {
    subsFeedCache = { fetchedAt: nowMs, videos, nextToken };
  }
  return { videos, nextToken };
}

function decodeXmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    });
}

function formatRssViewsText(viewsNum) {
  const n = Number(viewsNum);
  if (!Number.isFinite(n) || n < 0) return '';
  return `${n.toLocaleString('ja-JP')} 回視聴`;
}

async function fetchChannelRssEntries(channelId) {
  if (!channelId) return [];
  try {
    const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const xml = await res.text();
    if (!xml) return [];

    const entries = [];
    const parts = xml.split('<entry>');
    for (let i = 1; i < parts.length; i++) {
      const block = parts[i].split('</entry>')[0] || '';
      const idMatch = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
      const id = idMatch ? idMatch[1].trim() : '';
      if (!id) continue;

      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const title = titleMatch ? decodeXmlEntities(titleMatch[1].trim()) : id;

      const authorMatch = block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/);
      const channel = authorMatch ? decodeXmlEntities(authorMatch[1].trim()) : '';

      const pubMatch = block.match(/<published>([^<]+)<\/published>/);
      const parsedPub = pubMatch ? Date.parse(pubMatch[1].trim()) : NaN;
      const publishedTimestamp = Number.isFinite(parsedPub) ? parsedPub : null;

      const linkMatch = block.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i)
        || block.match(/<link[^>]*href="([^"]+)"[^>]*rel="alternate"/i);
      const isShort = !!(linkMatch && /\/shorts\//i.test(linkMatch[1]));

      const viewsMatch = block.match(/<media:statistics[^>]*views="(\d+)"/i);
      const viewsText = viewsMatch ? formatRssViewsText(viewsMatch[1]) : '';

      entries.push({
        id,
        title,
        channel,
        publishedTimestamp,
        isShort,
        viewsText
      });
    }
    return entries;
  } catch (_) {
    return [];
  }
}

async function fetchSubscribedChannelsShorts({ channels = [], maxChannels = 150 } = {}) {
  const list = Array.isArray(channels) ? channels.filter(c => c && c.id).slice(0, maxChannels) : [];
  if (list.length === 0) return { videos: [], publishedTimestampMap: {} };
  const nowMs = Date.now();
  const results = [];
  const seenIds = new Set();
  const publishedTimestampMap = {};

  // 第1フェーズ: RSS フィードから直近の公開日時付き動画・ショートを高速取得
  let rssCursor = 0;
  const rssWorker = async () => {
    while (rssCursor < list.length) {
      const ch = list[rssCursor++];
      const entries = await fetchChannelRssEntries(ch.id);
      for (const entry of entries) {
        if (entry.publishedTimestamp) {
          publishedTimestampMap[entry.id] = entry.publishedTimestamp;
        }
        if (entry.isShort && !seenIds.has(entry.id)) {
          seenIds.add(entry.id);
          results.push({
            id: entry.id,
            title: entry.title || entry.id,
            channel: ch.title || entry.channel || 'YouTube Shorts',
            channelId: ch.id,
            duration: 'ショート',
            viewsText: entry.viewsText || '',
            publishedText: '',
            thumbnail: `https://i.ytimg.com/vi/${encodeURIComponent(entry.id)}/oar2.jpg`,
            isShort: true,
            fromSubscriptions: true,
            publishedTimestamp: entry.publishedTimestamp
          });
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(10, list.length) }, () => rssWorker()));

  // 第2フェーズ: 過去分の補完として上位40チャンネルの /shorts ページを取得
  const htmlList = list.slice(0, 40);
  let cursor = 0;
  const worker = async () => {
    while (cursor < htmlList.length) {
      const ch = htmlList[cursor++];
      try {
        const url = `https://www.youtube.com/channel/${encodeURIComponent(ch.id)}/shorts`;
        const initial = await fetchYouTubePageInitialData(url);
        const rootData = (initial && initial.data) || initial;
        if (!rootData) continue;
        const extracted = extractVideosFromYtData(rootData, 15, 'shorts', { maxNormal: 0, maxShorts: 15 });
        for (const v of extracted) {
          if (!v || !v.id || seenIds.has(v.id)) continue;
          seenIds.add(v.id);
          results.push({
            ...v,
            channelId: ch.id,
            channel: ch.title || v.channel || 'YouTube Shorts',
            isShort: true,
            fromSubscriptions: true,
            publishedTimestamp: publishedTimestampMap[v.id] || parsePublishedTextToTimestamp(v.publishedText, nowMs) || null
          });
        }
      } catch (_) {}
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, htmlList.length) }, () => worker()));

  results.sort((a, b) => {
    const ta = typeof a.publishedTimestamp === 'number' ? a.publishedTimestamp : -1;
    const tb = typeof b.publishedTimestamp === 'number' ? b.publishedTimestamp : -1;
    return tb - ta;
  });

  return { videos: results, publishedTimestampMap };
}

const TAG_STORE_KEY = 'tubeFolio_tag_store';

function normalizeTagStore(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const maxTags = Number(src.maxTags);
  return {
    maxTags: !isNaN(maxTags) && maxTags >= 20 ? maxTags : 200,
    maxTagsUpdatedAt: Number(src.maxTagsUpdatedAt) || 0,
    blockedTags: Array.isArray(src.blockedTags) ? src.blockedTags.map(t => String(t || '').trim()).filter(Boolean) : [],
    tags: src.tags && typeof src.tags === 'object' && !Array.isArray(src.tags) ? src.tags : {}
  };
}

function pruneTagStore(store) {
  const keys = Object.keys(store.tags);
  if (keys.length <= store.maxTags) return store;
  const unpinned = keys
    .filter(k => !store.tags[k]?.pinned)
    .sort((a, b) => (store.tags[a]?.updatedAt || 0) - (store.tags[b]?.updatedAt || 0));
  let excess = keys.length - store.maxTags;
  for (const k of unpinned) {
    if (excess <= 0) break;
    delete store.tags[k];
    excess--;
  }
  return store;
}

async function getTagStore() {
  const res = await chrome.storage.local.get([TAG_STORE_KEY]).catch(() => ({}));
  return normalizeTagStore(res && res[TAG_STORE_KEY]);
}

async function saveCollectedVideoTags({ videoId, title, channel, thumbnail, metaTags = [], commentTags = [] } = {}) {
  if (!videoId) return { success: false, error: 'videoId が必要です' };
  const store = await getTagStore();
  const blockedSet = new Set(store.blockedTags.map(t => t.toLowerCase()));
  const now = Date.now();
  const videoEntry = {
    id: videoId,
    title: title || videoId,
    channel: channel || 'YouTube',
    thumbnail: thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    collectedAt: now
  };

  const addTag = (rawTag, source) => {
    const tag = String(rawTag || '').trim();
    if (!tag || tag.length > 50) return;
    if (blockedSet.has(tag.toLowerCase())) return;
    if (!store.tags[tag]) {
      store.tags[tag] = {
        tag,
        pinned: false,
        count: 0,
        source,
        updatedAt: now,
        videos: []
      };
    }
    const rec = store.tags[tag];
    if (!Array.isArray(rec.videos)) rec.videos = [];
    if (!rec.videos.some(v => v.id === videoId)) {
      rec.videos.unshift(videoEntry);
      if (rec.videos.length > 50) rec.videos = rec.videos.slice(0, 50);
    }
    rec.count = rec.videos.length;
    rec.updatedAt = now;
    if (rec.source && rec.source !== source && rec.source !== 'both') {
      rec.source = 'both';
    }
  };

  (Array.isArray(metaTags) ? metaTags : []).forEach(t => addTag(t, 'meta'));
  (Array.isArray(commentTags) ? commentTags : []).forEach(t => addTag(t, 'comment'));

  pruneTagStore(store);
  await chrome.storage.local.set({ [TAG_STORE_KEY]: store }).catch(() => {});
  return { success: true, totalTags: Object.keys(store.tags).length };
}

async function collectTagsForVideoFromPage(videoId, fallbackTitle = '', fallbackChannel = '') {
  if (!videoId) return { success: false };
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      credentials: 'include'
    });
    if (!res.ok) return { success: false };
    const html = await res.text();
    const metaTags = [];
    const km = html.match(/"keywords":\s*(\[[^\]]*\])/);
    if (km) {
      try {
        const arr = JSON.parse(km[1]);
        if (Array.isArray(arr)) {
          arr.forEach(t => {
            const clean = String(t || '').trim();
            if (clean && clean.length <= 50) metaTags.push(clean);
          });
        }
      } catch (_) {}
    }
    const commentTags = [];
    const descM = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
    if (descM) {
      const desc = descM[1].replace(/\\n/g, '\n');
      const hashRe = /#([^\s#「」『』()（）【】、。,.\n\r\\]{1,40})/g;
      let hm;
      while ((hm = hashRe.exec(desc)) !== null) {
        if (hm[1]) commentTags.push(hm[1]);
      }
    }
    if (metaTags.length === 0 && commentTags.length === 0) return { success: true, skipped: true };
    return await saveCollectedVideoTags({
      videoId,
      title: fallbackTitle,
      channel: fallbackChannel,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      metaTags,
      commentTags
    });
  } catch (e) {
    return { success: false, error: e.message };
  }
}

async function updateTagStoreAction({ op, tag, maxTags } = {}) {
  const store = await getTagStore();
  if (op === 'toggle_pin' && tag && store.tags[tag]) {
    store.tags[tag].pinned = !store.tags[tag].pinned;
  } else if (op === 'delete' && tag) {
    delete store.tags[tag];
    if (!store.blockedTags.some(t => t.toLowerCase() === tag.toLowerCase())) {
      store.blockedTags.push(tag);
    }
  } else if (op === 'unblock' && tag) {
    store.blockedTags = store.blockedTags.filter(t => t.toLowerCase() !== tag.toLowerCase());
  } else if (op === 'set_max') {
    const n = Number(maxTags);
    if (!isNaN(n) && n >= 20) {
      store.maxTags = n;
      store.maxTagsUpdatedAt = Date.now();
      pruneTagStore(store);
    }
  } else if (op === 'clear_unpinned') {
    Object.keys(store.tags).forEach(k => {
      if (!store.tags[k]?.pinned) delete store.tags[k];
    });
  }
  await chrome.storage.local.set({ [TAG_STORE_KEY]: store }).catch(() => {});
  return { success: true, store };
}

// UI (app.js) からのメッセージリスナー
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'SYNC_YOUTUBE_SESSION') {
    syncYouTubeSession().then(result => {
      sendResponse({
        success: true,
        data: result.account,
        videos: result.videos,
        chips: result.chips || [],
        continuation: result.continuation || null
      });
    }).catch(err => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  } else if (request.action === 'FETCH_YOUTUBE_CHIP_FEED') {
    fetchYouTubeChipFeed({
      token: request.token,
      label: request.label,
      isAll: !!request.isAll,
      browseId: request.browseId,
      params: request.params
    }).then(result => {
      sendResponse(result);
    }).catch(err => {
      sendResponse({ success: false, videos: [], continuation: null, error: err.message });
    });
    return true;
  } else if (request.action === 'FETCH_MORE_YOUTUBE_FEED') {
    fetchYouTubeChipFeed({
      token: request.token,
      label: request.label || 'recommended',
      isAll: false
    }).then(result => {
      sendResponse(result);
    }).catch(err => {
      sendResponse({ success: false, videos: [], continuation: null, error: err.message });
    });
    return true;
  } else if (request.action === 'SAVE_YOUTUBE_RECOMMENDED_FEED') {
    if (request.videos && Array.isArray(request.videos) && request.videos.length > 0) {
      chrome.storage.local.get(['tubeFolio_real_videos', 'tubeFolio_yt_chips'], (existing) => {
        const payload = {};
        const existingVideos = (existing && existing.tubeFolio_real_videos) || [];
        if (existingVideos.length === 0) {
          payload.tubeFolio_real_videos = request.videos;
        }
        const existingChips = (existing && existing.tubeFolio_yt_chips) || [];
        const hasTokenizedChips = existingChips.some(c => !!c.token);
        if (!hasTokenizedChips && Array.isArray(request.chips) && request.chips.length > 0) {
          payload.tubeFolio_yt_chips = request.chips;
        }
        if (Object.keys(payload).length > 0) {
          chrome.storage.local.set(payload, () => {
            console.log(`Content Scriptより初回キャッシュを保存しました。`);
          });
        }
      });
    }
    sendResponse({ success: true });
    return true;
  } else if (request.action === 'GET_REAL_VIDEOS') {
    chrome.storage.local.get(['tubeFolio_real_videos', 'tubeFolio_yt_chips', 'tubeFolio_home_continuation'], (res) => {
      sendResponse({
        videos: (res && res.tubeFolio_real_videos) || [],
        chips: (res && res.tubeFolio_yt_chips) || [],
        continuation: (res && res.tubeFolio_home_continuation) || null
      });
    });
    return true;
  } else if (request.action === 'FETCH_SUBSCRIBED_CHANNELS') {
    fetchSubscribedChannels().then(channels => {
      sendResponse({ success: true, channels });
    }).catch(err => {
      sendResponse({ success: false, channels: [], error: err.message });
    });
    return true;
  } else if (request.action === 'FETCH_CHANNEL_VIDEOS') {
    fetchChannelVideos(request.channelId, request.channelTitle).then(videos => {
      sendResponse({ success: true, videos });
    }).catch(err => {
      sendResponse({ success: false, videos: [], error: err.message });
    });
    return true;
  } else if (request.action === 'FETCH_CHANNEL_INSIGHTS') {
    fetchChannelInsights(request.channelId, request.channelTitle, !!request.force).then(insight => {
      sendResponse({ success: true, insight });
    }).catch(err => {
      sendResponse({ success: false, insight: null, error: err.message });
    });
    return true;
  } else if (request.action === 'GET_CHANNEL_INSIGHTS_CACHE') {
    chrome.storage.local.get(['tubeFolio_channel_insights']).then(res => {
      sendResponse({ success: true, insights: (res && res.tubeFolio_channel_insights) || {} });
    }).catch(err => {
      sendResponse({ success: false, insights: {}, error: err.message });
    });
    return true;
  } else if (request.action === 'DELETE_CHANNEL_INSIGHT') {
    enqueueInsightsDelete(request.channelId).then(() => {
      sendResponse({ success: true });
    }).catch(err => {
      sendResponse({ success: false, error: err && err.message ? err.message : '削除エラー' });
    });
    return true;
  } else if (request.action === 'FETCH_YOUTUBE_PLAYLISTS') {
    fetchYouTubePlaylists(!!request.force).then(playlists => {
      sendResponse({ success: true, playlists });
    }).catch(err => {
      sendResponse({ success: false, playlists: [], error: err.message });
    });
    return true;
  } else if (request.action === 'FETCH_PLAYLIST_VIDEOS') {
    fetchPlaylistVideos(request.playlistId).then(data => {
      sendResponse({
        success: true,
        title: data.title,
        videos: data.videos,
        pendingShortCheckIds: data.pendingShortCheckIds || []
      });
    }).catch(err => {
      sendResponse({ success: false, videos: [], pendingShortCheckIds: [], error: err.message });
    });
    return true;
  } else if (request.action === 'CHECK_VIDEOS_IS_SHORT') {
    const ids = Array.isArray(request.videoIds) ? request.videoIds.slice(0, 40) : [];
    checkVideosIsShortBatch(ids, { concurrency: 8, timeoutMs: 8000 }).then(data => {
      sendResponse({ success: true, results: data.results, remainingIds: data.remainingIds });
    }).catch(err => {
      sendResponse({ success: false, results: {}, remainingIds: [], error: err.message });
    });
    return true;
  } else if (request.action === 'GET_VIDEO_PLAYLIST_STATUS') {
    getVideoPlaylistStatus(request.videoId).then(options => {
      chrome.storage.local.get(['tubeFolio_playlist_order'], (res) => {
        const order = Array.isArray(res && res.tubeFolio_playlist_order) ? res.tubeFolio_playlist_order : [];
        if (order.length > 0 && Array.isArray(options)) {
          const rank = new Map();
          order.forEach((id, idx) => rank.set(String(id), idx));
          options.sort((a, b) => {
            const ra = rank.has(String(a.id)) ? rank.get(String(a.id)) : 1e9;
            const rb = rank.has(String(b.id)) ? rank.get(String(b.id)) : 1e9;
            return ra - rb;
          });
        }
        sendResponse({ success: true, options });
      });
    }).catch(err => {
      sendResponse({ success: false, options: [], error: err.message });
    });
    return true;
  } else if (request.action === 'GET_END_SCREEN_RECOMMENDATIONS') {
    getEndScreenRecommendations({
      currentVideoId: request.currentVideoId,
      currentListId: request.currentListId
    }).then(res => sendResponse(res)).catch(err => sendResponse({ success: false, videos: [], error: err.message }));
    return true;
  } else if (request.action === 'SAVE_PLAYLIST_ORDER') {
    const order = Array.isArray(request.order) ? request.order.map(id => String(id || '').trim()).filter(Boolean) : [];
    chrome.storage.local.set({ tubeFolio_playlist_order: order }, () => {
      sendResponse({ success: true, order });
    });
    return true;
  } else if (request.action === 'TOGGLE_VIDEO_IN_PLAYLIST') {
    toggleVideoInPlaylist(request.playlistId, request.videoId, !!request.add).then(res => {
      sendResponse(res);
    }).catch(err => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  } else if (request.action === 'RELOAD_EXTENSION') {
    chrome.runtime.reload();
    return true;
  } else if (request.action === 'DRIVE_GET_STATUS') {
    getDriveStatus().then(res => sendResponse({ success: true, ...res })).catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'DRIVE_SAVE_CONFIG') {
    saveDriveConfig(request.clientId, request.clientSecret).then(res => sendResponse(res)).catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'DRIVE_CONNECT') {
    connectGoogleDrive(request.localData, request.localUpdatedAt).then(res => sendResponse(res)).catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'DRIVE_DISCONNECT') {
    disconnectGoogleDrive().then(res => sendResponse(res)).catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'DRIVE_INSPECT') {
    inspectDriveSyncState({
      localData: request.localData,
      localUpdatedAt: request.localUpdatedAt,
      interactive: request.interactive !== false
    }).then(res => sendResponse(res)).catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'DRIVE_SYNC_NOW') {
    performDriveSync({
      mode: request.mode || 'auto',
      localData: request.localData,
      localUpdatedAt: request.localUpdatedAt,
      interactive: !!request.interactive
    }).then(res => sendResponse(res)).catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'CHECK_NEW_VIDEOS') {
    checkNewVideosForNotification({
      bellChannelIds: request.bellChannelIds,
      allChannelIds: request.allChannelIds,
      keywords: request.keywords,
      knownVideoIds: request.knownVideoIds,
      baselineOnly: !!request.baselineOnly
    }).then(res => sendResponse(res)).catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'SEARCH_YOUTUBE_VIDEOS') {
    searchYouTubeVideos({ query: request.query, sp: request.sp || '', continuation: request.continuation || null })
      .then(result => sendResponse({ success: true, videos: result.videos || [], nextToken: result.nextToken || null }))
      .catch(err => sendResponse({ success: false, videos: [], error: err.message }));
    return true;
  } else if (request.action === 'FETCH_SUBSCRIPTIONS_FEED') {
    fetchSubscriptionsFeed({
      continuation: request.continuation || null,
      force: !!request.force
    })
      .then(result => sendResponse({
        success: true,
        videos: Array.isArray(result?.videos) ? result.videos : [],
        nextToken: result?.nextToken || null
      }))
      .catch(err => sendResponse({ success: false, videos: [], nextToken: null, error: err.message }));
    return true;
  } else if (request.action === 'FETCH_SUBSCRIBED_SHORTS') {
    fetchSubscribedChannelsShorts({ channels: request.channels || [], maxChannels: request.maxChannels || 150 })
      .then(data => sendResponse({
        success: true,
        videos: (data && data.videos) || [],
        publishedTimestampMap: (data && data.publishedTimestampMap) || {}
      }))
      .catch(err => sendResponse({ success: false, videos: [], publishedTimestampMap: {}, error: err.message }));
    return true;
  } else if (request.action === 'TRANSLATE_TO_JA') {
    const text = String(request.text || '').trim();
    if (!text) { sendResponse({ success: true, translated: '' }); return false; }
    fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ja&dt=t&q=${encodeURIComponent(text.slice(0, 1000))}`)
      .then(r => r.json())
      .then(data => {
        const translated = Array.isArray(data && data[0])
          ? data[0].map(seg => (Array.isArray(seg) && seg[0]) ? seg[0] : '').join('')
          : text;
        const detectedLang = (Array.isArray(data) && typeof data[2] === 'string') ? data[2] : '';
        sendResponse({ success: true, translated: translated || text, detectedLang });
      })
      .catch(() => sendResponse({ success: false, translated: text }));
    return true;
  } else if (request.action === 'FETCH_VIDEO_WATCH_DETAILS') {
    const vid = String(request.videoId || '').trim();
    if (!vid) { sendResponse({ success: false, chapters: [], comments: [] }); return false; }
    (async () => {
      try {
        const nextData = await callInnertubePost('next', { videoId: vid });
        const chapters = [];
        const seenChap = new Set();
        const comments = [];
        const seenCom = new Set();
        let commentToken = null;

        const walkNext = (obj) => {
          if (!obj || typeof obj !== 'object') return;
          if (obj.chapterRenderer) {
            const cr = obj.chapterRenderer;
            const title = (cr.title && cr.title.simpleText) || (cr.title && Array.isArray(cr.title.runs) ? cr.title.runs.map(r => r.text || '').join('') : '');
            const ms = Number(cr.timeRangeStartMillis);
            if (title && !isNaN(ms)) {
              const sec = Math.floor(ms / 1000);
              if (!seenChap.has(sec)) {
                seenChap.add(sec);
                chapters.push({ sec, label: title.trim(), source: 'chapter' });
              }
            }
          }
          if (obj.macroMarkersListItemRenderer) {
            const mr = obj.macroMarkersListItemRenderer;
            const title = (mr.title && mr.title.simpleText) || (mr.title && Array.isArray(mr.title.runs) ? mr.title.runs.map(r => r.text || '').join('') : '');
            const tStr = (mr.timeDescription && mr.timeDescription.simpleText) || '';
            const parts = tStr.split(':').map(Number);
            let sec = -1;
            if (parts.length === 2 && !parts.some(isNaN)) sec = parts[0] * 60 + parts[1];
            else if (parts.length === 3 && !parts.some(isNaN)) sec = parts[0] * 3600 + parts[1] * 60 + parts[2];
            if (title && sec >= 0 && !seenChap.has(sec)) {
              seenChap.add(sec);
              chapters.push({ sec, label: title.trim(), source: 'chapter' });
            }
          }
          if (obj.attributedDescriptionBodyText && typeof obj.attributedDescriptionBodyText.content === 'string') {
            const lines = obj.attributedDescriptionBodyText.content.split(/\r?\n/);
            for (const line of lines) {
              const m = line.match(/^\s*((?:\d{1,2}:)?\d{1,2}:\d{2})\s+(.+)$/);
              if (m) {
                const parts = m[1].split(':').map(Number);
                let sec = -1;
                if (parts.length === 2 && !parts.some(isNaN)) sec = parts[0] * 60 + parts[1];
                else if (parts.length === 3 && !parts.some(isNaN)) sec = parts[0] * 3600 + parts[1] * 60 + parts[2];
                if (sec >= 0 && !seenChap.has(sec)) {
                  seenChap.add(sec);
                  chapters.push({ sec, label: m[2].trim(), source: 'chapter' });
                }
              }
            }
          }
          if (!commentToken && obj.itemSectionRenderer && (
            obj.itemSectionRenderer.sectionIdentifier === 'comment-item-section' ||
            obj.itemSectionRenderer.targetId === 'comments-section'
          )) {
            const contents = Array.isArray(obj.itemSectionRenderer.contents) ? obj.itemSectionRenderer.contents : [];
            for (const item of contents) {
              const cont = item && item.continuationItemRenderer;
              const tok = cont && cont.continuationEndpoint && cont.continuationEndpoint.continuationCommand && cont.continuationEndpoint.continuationCommand.token;
              if (tok) { commentToken = tok; break; }
            }
          }
          if (Array.isArray(obj)) {
            for (let i = 0; i < obj.length; i++) walkNext(obj[i]);
          } else {
            for (const k of Object.keys(obj)) walkNext(obj[k]);
          }
        };
        if (nextData) walkNext(nextData);

        if (commentToken) {
          const comData = await callInnertubePost('next', { continuation: commentToken }).catch(() => null);
          const walkCom = (obj) => {
            if (!obj || typeof obj !== 'object') return;
            if (obj.commentRenderer) {
              const c = obj.commentRenderer;
              const cid = c.commentId || '';
              const author = (c.authorText && c.authorText.simpleText) || (c.authorText && Array.isArray(c.authorText.runs) ? c.authorText.runs.map(r => r.text || '').join('') : '') || 'ユーザー';
              const avatar = (c.authorThumbnail && Array.isArray(c.authorThumbnail.thumbnails) && c.authorThumbnail.thumbnails[0] && c.authorThumbnail.thumbnails[0].url) || '';
              const text = (c.contentText && Array.isArray(c.contentText.runs) ? c.contentText.runs.map(r => r.text || '').join('') : (c.contentText && c.contentText.simpleText) || '').trim();
              if (text && (!cid || !seenCom.has(cid))) {
                if (cid) seenCom.add(cid);
                comments.push({ author: author.trim(), avatar, text });
              }
            }
            if (obj.commentEntityPayload) {
              const cp = obj.commentEntityPayload;
              const props = cp.properties || {};
              const authorObj = cp.author || {};
              const cid = props.commentId || '';
              const text = (props.content && props.content.content ? String(props.content.content) : '').trim();
              const author = (authorObj.displayName || 'ユーザー').trim();
              const avatar = authorObj.avatarThumbnailUrl || '';
              const authorHref = (authorObj.channelCommand && authorObj.channelCommand.innertubeCommand && authorObj.channelCommand.innertubeCommand.browseEndpoint && authorObj.channelCommand.innertubeCommand.browseEndpoint.canonicalBaseUrl) || '';
              if (text && (!cid || !seenCom.has(cid))) {
                if (cid) seenCom.add(cid);
                comments.push({ author, avatar, authorHref, text });
              }
            }
            if (Array.isArray(obj)) {
              for (let i = 0; i < obj.length; i++) walkCom(obj[i]);
            } else {
              for (const k of Object.keys(obj)) walkCom(obj[k]);
            }
          };
          if (comData) walkCom(comData);
        }

        sendResponse({ success: true, chapters, comments });
      } catch (e) {
        sendResponse({ success: false, chapters: [], comments: [] });
      }
    })();
    return true;
  } else if (request.action === 'FETCH_SPONSORBLOCK_SEGMENTS') {
    const vid = String(request.videoId || '').trim();
    if (!vid) { sendResponse({ success: true, segments: [] }); return false; }
    const cats = encodeURIComponent(JSON.stringify(['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'preview', 'music_offtopic', 'filler']));
    fetch(`https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(vid)}&categories=${cats}`)
      .then(r => (r.ok ? r.json() : []))
      .then(arr => sendResponse({ success: true, segments: Array.isArray(arr) ? arr : [] }))
      .catch(() => sendResponse({ success: true, segments: [] }));
    return true;
  } else if (request.action === 'CLOSE_CURRENT_TAB') {
    if (sender && sender.tab && sender.tab.id && chrome.tabs && chrome.tabs.remove) {
      chrome.tabs.remove(sender.tab.id, () => { void chrome.runtime.lastError; });
    }
    sendResponse({ success: true });
    return false;
  } else if (request.action === 'BROADCAST_CUSTOM_NOTIFY_BANNER') {
    if (request.item) broadcastCustomNotifyBanner(request.item);
    sendResponse({ success: true });
    return false;
  } else if (request.action === 'RESOLVE_VIDEO_CHANNEL_URL') {
    const vid = String(request.videoId || '').trim();
    if (!vid) { sendResponse({ success: false, url: '' }); return false; }
    if (!globalThis.__ytVideoChannelUrlCache) globalThis.__ytVideoChannelUrlCache = new Map();
    if (globalThis.__ytVideoChannelUrlCache.has(vid)) {
      sendResponse({ success: true, url: globalThis.__ytVideoChannelUrlCache.get(vid) });
      return false;
    }
    (async () => {
      try {
        let chUrl = '';
        const oeRes = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}&format=json`, { credentials: 'omit' }).catch(() => null);
        if (oeRes && oeRes.ok) {
          const oeData = await oeRes.json().catch(() => null);
          if (oeData && oeData.author_url) chUrl = String(oeData.author_url).trim();
        }
        if (!chUrl) {
          const wRes = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`, { credentials: 'omit' }).catch(() => null);
          if (wRes && wRes.ok) {
            const html = await wRes.text();
            const m = html.match(/"channelId":"(UC[a-zA-Z0-9_-]+)"/);
            if (m && m[1]) chUrl = `https://www.youtube.com/channel/${m[1]}`;
          }
        }
        if (chUrl) globalThis.__ytVideoChannelUrlCache.set(vid, chUrl);
        sendResponse({ success: !!chUrl, url: chUrl });
      } catch (_) {
        sendResponse({ success: false, url: '' });
      }
    })();
    return true;
  } else if (request.action === 'RESOLVE_YT_CHANNEL_NAME') {
    const handleOrUrl = String(request.handleOrUrl || '').trim();
    if (!handleOrUrl) { sendResponse({ success: false, name: '' }); return false; }
    if (!globalThis.__ytChannelNameCache) globalThis.__ytChannelNameCache = new Map();
    if (globalThis.__ytChannelNameCache.has(handleOrUrl)) {
      const cached = globalThis.__ytChannelNameCache.get(handleOrUrl);
      sendResponse({ success: true, name: cached.name, avatar: cached.avatar || '' });
      return false;
    }
    const targetUrl = handleOrUrl.startsWith('http') ? handleOrUrl : `https://www.youtube.com${handleOrUrl.startsWith('/') ? '' : '/'}${handleOrUrl}`;
    fetch(targetUrl, { credentials: 'omit' })
      .then(r => r.text())
      .then(html => {
        let name = '';
        let avatar = '';
        const og = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) || html.match(/<meta\s+content="([^"]+)"\s+property="og:title"/i);
        if (og && og[1]) name = og[1].trim();
        if (!name) {
          const tm = html.match(/<title>([^<]+)<\/title>/i);
          if (tm && tm[1]) name = tm[1].replace(/\s*-\s*YouTube\s*$/i, '').trim();
        }
        const imgM = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i) || html.match(/<meta\s+content="([^"]+)"\s+property="og:image"/i);
        if (imgM && imgM[1]) avatar = imgM[1].trim();
        if (name) globalThis.__ytChannelNameCache.set(handleOrUrl, { name, avatar });
        sendResponse({ success: !!name, name, avatar });
      })
      .catch(() => sendResponse({ success: false, name: '', avatar: '' }));
    return true;
  } else if (request.action === 'GET_TUBEFOLIO_FOLDERS') {
    chrome.storage.local.get(['tubeFolio_folders', 'tubeFolio_folder_icons', 'tubeFolio_sync_snapshot'], (res) => {
      const rawList = Array.isArray(res && res.tubeFolio_folders)
        ? res.tubeFolio_folders
        : (res && res.tubeFolio_sync_snapshot && res.tubeFolio_sync_snapshot.data && Array.isArray(res.tubeFolio_sync_snapshot.data.folders)
          ? res.tubeFolio_sync_snapshot.data.folders
          : []);
      const iconMap = (res && res.tubeFolio_folder_icons && typeof res.tubeFolio_folder_icons === 'object') ? res.tubeFolio_folder_icons : {};
      const list = rawList.map(f => {
        if (!f) return f;
        if (!f.iconImage && iconMap[f.id]) {
          return { ...f, iconImage: iconMap[f.id] };
        }
        return f;
      });
      sendResponse({ success: true, folders: list });
    });
    return true;
  } else if (request.action === 'TOGGLE_CHANNEL_IN_FOLDER') {
    const folderId = String(request.folderId || '').trim();
    const channelId = String(request.channelId || '').trim();
    if (!folderId || !channelId) { sendResponse({ success: false, error: 'パラメータ不足' }); return false; }
    chrome.storage.local.get(['tubeFolio_folders', 'tubeFolio_sync_snapshot'], (res) => {
      const list = Array.isArray(res && res.tubeFolio_folders)
        ? res.tubeFolio_folders
        : (res && res.tubeFolio_sync_snapshot && res.tubeFolio_sync_snapshot.data && Array.isArray(res.tubeFolio_sync_snapshot.data.folders)
          ? res.tubeFolio_sync_snapshot.data.folders
          : []);
      let added = false;
      const next = list.map(f => {
        if (!f || f.id !== folderId) return f;
        const chIds = Array.isArray(f.channelIds) ? [...f.channelIds] : [];
        const idx = chIds.indexOf(channelId);
        if (idx >= 0) {
          chIds.splice(idx, 1);
          added = false;
        } else {
          chIds.push(channelId);
          added = true;
        }
        return { ...f, channelIds: chIds };
      });
      chrome.storage.local.set({ tubeFolio_folders: next }, () => {
        sendResponse({ success: true, added, folders: next });
      });
    });
    return true;
  } else if (request.action === 'SAVE_COLLECTED_VIDEO_TAGS') {
    saveCollectedVideoTags(request)
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'COLLECT_TAGS_FOR_VIDEO') {
    collectTagsForVideoFromPage(request.videoId, request.title, request.channel)
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'GET_TAG_STORE') {
    getTagStore()
      .then(store => sendResponse({ success: true, store }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'UPDATE_TAG_STORE') {
    updateTagStoreAction(request)
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'FETCH_GOOGLE_TRENDS') {
    fetchGoogleTrends({ hours: request.hours, force: !!request.force })
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'FETCH_GOOGLE_NEWS') {
    fetchGoogleNewsForKeyword(request.keyword)
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  } else if (request.action === 'OLLAMA_LIST_MODELS') {
    listOllamaModels(request.endpoint)
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message, models: [] }));
    return true;
  } else if (request.action === 'OLLAMA_CLASSIFY_CHANNEL') {
    classifyChannelWithOllama(request)
      .then(res => sendResponse(res))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

// =====================================================================
// Google 急上昇ワード & Google ニュース取得エンジン
// =====================================================================
const __googleTrendsCache = new Map();
const __googleNewsCache = new Map();
const GOOGLE_TRENDS_CACHE_TTL_MS = 5 * 60 * 1000;
const GOOGLE_NEWS_CACHE_TTL_MS = 10 * 60 * 1000;

function decodeXmlEntities(str) {
  let s = String(str || '');
  s = s.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1');
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : _;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCharCode(n) : _;
    })
    .trim();
}

function extractXmlTag(xml, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = String(xml || '').match(re);
  return m ? decodeXmlEntities(m[1]) : '';
}

async function fetchGoogleTrends({ hours = 24, force = false } = {}) {
  const allowedHours = [4, 24, 48, 168];
  const h = allowedHours.includes(Number(hours)) ? Number(hours) : 24;
  const cacheKey = String(h);
  const now = Date.now();
  const cached = __googleTrendsCache.get(cacheKey);
  if (!force && cached && (now - cached.ts) < GOOGLE_TRENDS_CACHE_TTL_MS) {
    return { success: true, hours: h, items: cached.items, cached: true };
  }

  let items = [];
  try {
    const url = `https://trends.google.com/trending?geo=JP&hl=ja&hours=${h}`;
    const resp = await fetch(url, {
      headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' },
      cache: 'no-store'
    });
    if (resp.ok) {
      const html = await resp.text();
      const m = html.match(/AF_initDataCallback\(\{key:\s*'ds:0'[^}]*?data:(\[[\s\S]*?\]),\s*sideChannel:/);
      if (m && m[1]) {
        const parsed = JSON.parse(m[1]);
        const rawList = Array.isArray(parsed && parsed[1]) ? parsed[1] : [];
        items = rawList
          .filter(it => Array.isArray(it) && typeof it[0] === 'string' && it[0].trim())
          .map(it => ({
            keyword: it[0].trim(),
            startedAt: Array.isArray(it[3]) ? (Number(it[3][0]) || 0) : 0,
            volume: Number(it[6]) || 0,
            growthPct: Number(it[8]) || 0,
            related: Array.isArray(it[9]) ? it[9].filter(x => typeof x === 'string' && x.trim()).slice(0, 8) : [],
            categories: Array.isArray(it[10]) ? it[10].map(Number).filter(n => Number.isFinite(n) && n > 0) : []
          }));
      }
    }
  } catch (e) {}

  if (items.length === 0) {
    try {
      const rssResp = await fetch('https://trends.google.co.jp/trending/rss?geo=JP', { cache: 'no-store' });
      if (rssResp.ok) {
        const xml = await rssResp.text();
        const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
        items = itemMatches.map((block) => {
          const title = extractXmlTag(block, 'title');
          const trafficRaw = extractXmlTag(block, 'ht:approx_traffic');
          const vol = parseInt(String(trafficRaw).replace(/[^\d]/g, ''), 10) || 0;
          const pubStr = extractXmlTag(block, 'pubDate');
          const startedAt = pubStr ? Math.floor((Date.parse(pubStr) || 0) / 1000) : 0;
          return {
            keyword: title,
            startedAt,
            volume: vol,
            growthPct: 0,
            related: [],
            categories: []
          };
        }).filter(it => it.keyword);
      }
    } catch (e) {}
  }

  items.sort((a, b) => (b.volume - a.volume) || (b.startedAt - a.startedAt));
  const sliced = items.slice(0, 120);
  if (sliced.length > 0) {
    __googleTrendsCache.set(cacheKey, { ts: now, items: sliced });
  }
  return { success: true, hours: h, items: sliced, cached: false };
}

async function fetchGoogleNewsForKeyword(keyword) {
  const kw = String(keyword || '').trim();
  if (!kw) return { success: false, error: 'キーワードが空です', items: [] };

  const now = Date.now();
  const cached = __googleNewsCache.get(kw);
  if (cached && (now - cached.ts) < GOOGLE_NEWS_CACHE_TTL_MS) {
    return { success: true, keyword: kw, items: cached.items, cached: true };
  }

  let items = [];
  try {
    const bingUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(kw)}&format=rss&mkt=ja-JP`;
    const bingResp = await fetch(bingUrl, { cache: 'no-store' });
    if (bingResp.ok) {
      const xml = await bingResp.text();
      const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
      items = itemMatches.slice(0, 6).map((block) => {
        const title = extractXmlTag(block, 'title');
        let link = extractXmlTag(block, 'link');
        try {
          const u = new URL(link);
          const direct = u.searchParams.get('url');
          if (direct && /^https?:\/\//i.test(direct)) link = direct;
        } catch (_) {}
        const pubDate = extractXmlTag(block, 'pubDate');
        const source = extractXmlTag(block, 'News:Source') || extractXmlTag(block, 'source');
        let thumbnail = extractXmlTag(block, 'News:Image');
        if (thumbnail) {
          thumbnail = thumbnail.replace(/^http:\/\//i, 'https://');
          if (!/[?&]w=/.test(thumbnail)) {
            thumbnail += (thumbnail.includes('?') ? '&' : '?') + 'w=160&h=110&c=14';
          }
        }
        const publishedAt = pubDate ? (Date.parse(pubDate) || 0) : 0;
        return { title, url: link, source, pubDate, publishedAt, thumbnail };
      }).filter(it => it.title && it.url);
    }
  } catch (e) {}

  if (items.length === 0) {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(kw)}&hl=ja&gl=JP&ceid=JP:ja`;
    const resp = await fetch(url, { cache: 'no-store' });
    if (!resp.ok) {
      return { success: false, error: `HTTP ${resp.status}`, items: [] };
    }
    const xml = await resp.text();
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    items = itemMatches.slice(0, 6).map((block) => {
      let title = extractXmlTag(block, 'title');
      const link = extractXmlTag(block, 'link');
      const pubDate = extractXmlTag(block, 'pubDate');
      const source = extractXmlTag(block, 'source');
      if (source && title.endsWith(` - ${source}`)) {
        title = title.slice(0, -(source.length + 3)).trim();
      }
      const publishedAt = pubDate ? (Date.parse(pubDate) || 0) : 0;
      return { title, url: link, source, pubDate, publishedAt, thumbnail: '' };
    }).filter(it => it.title && it.url);
  }

  if (__googleNewsCache.size >= 100) {
    const firstKey = __googleNewsCache.keys().next().value;
    if (firstKey !== undefined) __googleNewsCache.delete(firstKey);
  }
  __googleNewsCache.set(kw, { ts: now, items });
  return { success: true, keyword: kw, items, cached: false };
}

// =====================================================================
// ローカル LLM (Ollama) 連携エンジン
// =====================================================================
function normalizeOllamaEndpoint(endpoint) {
  const raw = String(endpoint || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(raw) ? raw : 'http://127.0.0.1:11434';
}

async function listOllamaModels(endpoint) {
  const base = normalizeOllamaEndpoint(endpoint);
  const resp = await fetch(`${base}/api/tags`, { cache: 'no-store' });
  if (!resp.ok) {
    return { success: false, error: `HTTP ${resp.status}`, models: [] };
  }
  const data = await resp.json();
  const models = Array.isArray(data && data.models)
    ? data.models.map(m => m && m.name).filter(Boolean)
    : [];
  return { success: true, models };
}

function buildOllamaClassifyPrompts({ channel = {}, folderPaths = [], folderDefs = [], keywordHints = [] } = {}) {
  const defs = Array.isArray(folderDefs) && folderDefs.length > 0
    ? folderDefs.filter(d => d && d.path)
    : (Array.isArray(folderPaths) ? folderPaths.filter(Boolean).map(p => ({ path: p, keywords: [] })) : []);
  const folderPathLines = defs.map(d => String(d.path));

  const hintLines = (Array.isArray(keywordHints) ? keywordHints : [])
    .filter(h => h && h.folderPath)
    .slice(0, 5)
    .map((h) => {
      const hits = Array.isArray(h.hits) && h.hits.length > 0 ? ` / 一致語: ${h.hits.join(', ')}` : '';
      const fKws = Array.isArray(h.folderKeywords) && h.folderKeywords.length > 0
        ? ` / 登録KW: ${h.folderKeywords.slice(0, 6).join(', ')}`
        : '';
      return `- ${h.folderPath}（一致スコア: ${Number(h.score) || 0}${hits}${fKws}）`;
    });
  const titles = Array.isArray(channel.titles)
    ? channel.titles.slice(0, 8).map(t => String(t || '').trim().slice(0, 40)).filter(Boolean).join('\n- ')
    : '';
  const topWords = Array.isArray(channel.topWords)
    ? channel.topWords.slice(0, 10).map(w => String(w || '').trim().slice(0, 18)).filter(Boolean).join(', ')
    : '';
  const desc = String(channel.description || '').slice(0, 200);

  // 毎回共通の候補フォルダ一覧を systemPrompt に配置し、Ollama のプロンプトキャッシュを有効活用する
  const systemPrompt = [
    'あなたはYouTubeチャンネルのフォルダ分類アシスタントです。',
    'チャンネルのタグ・説明欄・動画タイトル・登録補助キーワードの一致ヒントを総合的に精査し、最も合うフォルダを候補フォルダ一覧から1つだけ選んでください。',
    '既存のどのフォルダにも当てはまらない場合は、無理に既存フォルダへ押し込まず、新しく作成すべき簡潔な日本語フォルダ名（1〜10文字程度、既存親フォルダの下に置く場合は「既存親名/新フォルダ名」）を提案してください。',
    '分類の確信度を表す0〜100の整数スコア（score）も算出してください（80〜100: 強く一致、50〜79: 有力、0〜49: 確信度低め）。',
    '必ず次のJSON形式のみで回答してください:',
    '・既存: {"folder":"候補一覧から完全一致するフォルダパス1つ","newFolder":false,"score":85,"reason":"日本語で30文字以内の短い理由"}',
    '・新規: {"folder":"新しいフォルダ名（または既存親名/新フォルダ名）","newFolder":true,"score":70,"reason":"日本語で30文字以内の短い理由"}',
    `\n【候補フォルダ一覧】\n${folderPathLines.join('\n')}`
  ].join('\n');

  const userPrompt = [
    hintLines.length > 0 ? `【登録補助キーワード一致ヒント（有力候補）】\n${hintLines.join('\n')}` : '',
    `【チャンネル情報】`,
    `チャンネル名: ${channel.title || ''}`,
    desc ? `説明欄: ${desc}` : '',
    topWords ? `頻出単語: ${topWords}` : '',
    titles ? `最近の動画:\n- ${titles}` : ''
  ].filter(Boolean).join('\n');

  return { systemPrompt, userPrompt };
}

async function readOllamaHttpError(resp) {
  const raw = await resp.text().catch(() => '');
  let detail = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') detail = parsed.error;
  } catch (_) {}
  const clean = String(detail || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return clean ? `Ollama HTTP ${resp.status}: ${clean}` : `Ollama HTTP ${resp.status}`;
}

function parseOllamaClassifyJson(content) {
  const raw = String(content || '').trim();
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch (_) {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try { parsed = JSON.parse(m[0]); } catch (__) {}
    }
  }
  return (parsed && typeof parsed === 'object') ? parsed : null;
}

async function classifyChannelWithOllama({ endpoint, model, channel = {}, folderPaths = [], folderDefs = [], keywordHints = [] } = {}) {
  const base = normalizeOllamaEndpoint(endpoint);
  const mdl = String(model || '').trim();
  if (!mdl) return { success: false, error: 'モデルが未選択です' };
  const paths = Array.isArray(folderPaths) ? folderPaths.filter(Boolean) : [];
  const defs = Array.isArray(folderDefs) ? folderDefs.filter(d => d && d.path) : [];
  if (defs.length === 0 && paths.length === 0) return { success: false, error: 'フォルダ一覧が空です' };

  const { systemPrompt, userPrompt } = buildOllamaClassifyPrompts({ channel, folderPaths: paths, folderDefs: defs, keywordHints });

  const resp = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: mdl,
      stream: false,
      format: 'json',
      options: { temperature: 0.1, num_ctx: 4096 },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    })
  });
  if (!resp.ok) {
    return { success: false, error: await readOllamaHttpError(resp) };
  }
  const data = await resp.json();
  const parsed = parseOllamaClassifyJson(data?.message?.content);
  if (!parsed) {
    return { success: false, error: 'JSON応答の解析に失敗しました' };
  }
  return {
    success: true,
    folder: String(parsed.folder || '').trim(),
    newFolder: Boolean(parsed.newFolder),
    score: Math.min(100, Math.max(0, Math.round(Number(parsed.score) || 0))),
    reason: String(parsed.reason || '').trim()
  };
}

async function classifyChannelWithOllamaStream({ endpoint, model, channel = {}, folderPaths = [], folderDefs = [], keywordHints = [] } = {}, onEvent = null, signal = null) {
  const base = normalizeOllamaEndpoint(endpoint);
  const mdl = String(model || '').trim();
  if (!mdl) return { success: false, error: 'モデルが未選択です' };
  const paths = Array.isArray(folderPaths) ? folderPaths.filter(Boolean) : [];
  const defs = Array.isArray(folderDefs) ? folderDefs.filter(d => d && d.path) : [];
  if (defs.length === 0 && paths.length === 0) return { success: false, error: 'フォルダ一覧が空です' };

  const { systemPrompt, userPrompt } = buildOllamaClassifyPrompts({ channel, folderPaths: paths, folderDefs: defs, keywordHints });
  if (typeof onEvent === 'function') {
    onEvent({ type: 'prompt', systemPrompt, userPrompt });
  }

  const resp = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model: mdl,
      stream: true,
      format: 'json',
      options: { temperature: 0.1, num_ctx: 4096 },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    })
  });
  if (!resp.ok) {
    return { success: false, error: await readOllamaHttpError(resp) };
  }
  if (!resp.body || typeof resp.body.getReader !== 'function') {
    return { success: false, error: 'ストリーミング応答を読み取れません' };
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullThinking = '';
  let fullContent = '';
  let evalCount = 0;
  let promptEvalCount = 0;
  let evalDuration = 0;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let obj = null;
      try {
        obj = JSON.parse(trimmed);
      } catch (_) {
        continue;
      }
      const thinkingDelta = String(obj?.message?.thinking || '');
      const contentDelta = String(obj?.message?.content || '');
      if (thinkingDelta || contentDelta) {
        fullThinking += thinkingDelta;
        fullContent += contentDelta;
        if (typeof onEvent === 'function') {
          onEvent({
            type: 'delta',
            thinkingDelta,
            contentDelta,
            thinkingLength: fullThinking.length,
            contentLength: fullContent.length
          });
        }
      }
      if (obj?.done) {
        evalCount = Number(obj.eval_count) || 0;
        promptEvalCount = Number(obj.prompt_eval_count) || 0;
        evalDuration = Number(obj.eval_duration) || 0;
      }
    }
  }
  if (buffer.trim()) {
    try {
      const obj = JSON.parse(buffer.trim());
      const thinkingDelta = String(obj?.message?.thinking || '');
      const contentDelta = String(obj?.message?.content || '');
      if (thinkingDelta || contentDelta) {
        fullThinking += thinkingDelta;
        fullContent += contentDelta;
        if (typeof onEvent === 'function') {
          onEvent({
            type: 'delta',
            thinkingDelta,
            contentDelta,
            thinkingLength: fullThinking.length,
            contentLength: fullContent.length
          });
        }
      }
      if (obj?.done) {
        evalCount = Number(obj.eval_count) || evalCount;
        promptEvalCount = Number(obj.prompt_eval_count) || promptEvalCount;
        evalDuration = Number(obj.eval_duration) || evalDuration;
      }
    } catch (_) {}
  }

  const tokensPerSec = (evalCount && evalDuration)
    ? Number((evalCount / (evalDuration / 1e9)).toFixed(1))
    : null;
  const parsed = parseOllamaClassifyJson(fullContent);
  if (!parsed) {
    return {
      success: false,
      error: 'JSON応答の解析に失敗しました',
      thinking: fullThinking,
      rawContent: fullContent
    };
  }
  return {
    success: true,
    folder: String(parsed.folder || '').trim(),
    newFolder: Boolean(parsed.newFolder),
    score: Math.min(100, Math.max(0, Math.round(Number(parsed.score) || 0))),
    reason: String(parsed.reason || '').trim(),
    thinking: fullThinking,
    rawContent: fullContent,
    stats: { evalCount, promptEvalCount, tokensPerSec }
  };
}

chrome.runtime.onConnect.addListener((port) => {
  if (!port || port.name !== 'ollama_classify_stream') return;
  let aborted = false;
  const controller = new AbortController();
  let keepAliveTimer = null;

  const stopKeepAlive = () => {
    if (keepAliveTimer) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
  };

  port.onDisconnect.addListener(() => {
    aborted = true;
    stopKeepAlive();
    try { controller.abort(); } catch (_) {}
  });

  port.onMessage.addListener((msg) => {
    if (!msg || msg.action !== 'START') return;
    stopKeepAlive();
    keepAliveTimer = setInterval(() => {
      if (aborted) { stopKeepAlive(); return; }
      try { port.postMessage({ type: 'ping' }); } catch (_) { stopKeepAlive(); }
    }, 15000);

    classifyChannelWithOllamaStream(
      msg,
      (ev) => {
        if (!aborted) {
          try { port.postMessage(ev); } catch (_) {}
        }
      },
      controller.signal
    ).then((res) => {
      stopKeepAlive();
      if (!aborted) {
        try { port.postMessage({ type: 'result', ...res }); } catch (_) {}
      }
    }).catch((err) => {
      stopKeepAlive();
      if (aborted) return;
      const isAbort = err && err.name === 'AbortError';
      try {
        port.postMessage({
          type: 'result',
          success: false,
          aborted: isAbort,
          error: isAbort ? '中断されました' : (err?.message || '通信エラー')
        });
      } catch (_) {}
    });
  });
});

// =====================================================================
// Google Drive (appDataFolder) 同期エンジン
// =====================================================================
const DRIVE_SYNC_FILENAME = 'tubefolio-sync.json';
const DRIVE_SCOPES = 'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email';
const DRIVE_KEYS = {
  CONFIG: 'tubeFolio_drive_config',
  AUTH: 'tubeFolio_drive_auth',
  META: 'tubeFolio_drive_meta',
  SNAPSHOT: 'tubeFolio_sync_snapshot'
};

async function getOrCreateDeviceId() {
  const res = await chrome.storage.local.get([DRIVE_KEYS.META]).catch(() => ({}));
  const meta = (res && res[DRIVE_KEYS.META]) || {};
  if (meta.deviceId) return meta.deviceId;
  const deviceId = 'dev_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  meta.deviceId = deviceId;
  await chrome.storage.local.set({ [DRIVE_KEYS.META]: meta }).catch(() => {});
  return deviceId;
}

async function getDriveStatus() {
  const res = await chrome.storage.local.get([DRIVE_KEYS.CONFIG, DRIVE_KEYS.AUTH, DRIVE_KEYS.META]).catch(() => ({}));
  const config = (res && res[DRIVE_KEYS.CONFIG]) || {};
  const auth = (res && res[DRIVE_KEYS.AUTH]) || {};
  const meta = (res && res[DRIVE_KEYS.META]) || {};
  const redirectUri = (chrome.identity && chrome.identity.getRedirectURL)
    ? chrome.identity.getRedirectURL()
    : `https://${chrome.runtime.id}.chromiumapp.org/`;
  return {
    redirectUri,
    clientId: config.clientId || '',
    hasClientSecret: !!config.clientSecret,
    connected: !!auth.connected,
    email: auth.email || '',
    meta: {
      fileId: meta.fileId || null,
      lastSyncAt: meta.lastSyncAt || null,
      remoteUpdatedAt: meta.remoteUpdatedAt || null,
      localUpdatedAt: meta.localUpdatedAt || null,
      dirty: !!meta.dirty,
      lastError: meta.lastError || ''
    }
  };
}

async function saveDriveConfig(clientId, clientSecret) {
  const cleanId = String(clientId || '').trim();
  const res = await chrome.storage.local.get([DRIVE_KEYS.CONFIG]).catch(() => ({}));
  const prev = (res && res[DRIVE_KEYS.CONFIG]) || {};
  const nextSecret = clientSecret !== undefined && clientSecret !== null && String(clientSecret).trim() !== ''
    ? String(clientSecret).trim()
    : (clientSecret === '' ? '' : (prev.clientSecret || ''));
  await chrome.storage.local.set({
    [DRIVE_KEYS.CONFIG]: { clientId: cleanId, clientSecret: nextSecret }
  });
  return { success: true };
}

function parseOAuthFragment(redirectUrl) {
  const hashIdx = redirectUrl.indexOf('#');
  const queryIdx = redirectUrl.indexOf('?');
  const params = new URLSearchParams(
    hashIdx !== -1 ? redirectUrl.slice(hashIdx + 1) : (queryIdx !== -1 ? redirectUrl.slice(queryIdx + 1) : '')
  );
  return params;
}

// モバイル版など launchWebAuthFlow がウィンドウを作れない環境向けのタブベース OAuth フォールバック
function launchTabWebAuthFlow(authUrl, redirectUri) {
  return new Promise((resolve, reject) => {
    if (!chrome.tabs || !chrome.tabs.create || !chrome.tabs.onUpdated) {
      reject(new Error('chrome.tabs API が利用できません'));
      return;
    }

    let authTabId = null;
    let originTabId = null;
    let settled = false;

    const cleanup = () => {
      try { chrome.tabs.onUpdated.removeListener(onUpdated); } catch (_) {}
      try { chrome.tabs.onRemoved.removeListener(onRemoved); } catch (_) {}
      clearTimeout(timer);
    };

    const finishResolve = (url) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (authTabId !== null) {
        chrome.tabs.remove(authTabId, () => { void chrome.runtime.lastError; });
      }
      if (originTabId !== null) {
        chrome.tabs.update(originTabId, { active: true }, () => { void chrome.runtime.lastError; });
      }
      resolve(url);
    };

    const finishReject = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onUpdated = (tabId, changeInfo, tab) => {
      if (settled || authTabId === null || tabId !== authTabId) return;
      const candidateUrl = changeInfo.url || (tab && tab.url) || '';
      if (candidateUrl && candidateUrl.startsWith(redirectUri)) {
        finishResolve(candidateUrl);
      }
    };

    const onRemoved = (tabId) => {
      if (settled || authTabId === null || tabId !== authTabId) return;
      finishReject(new Error('Google 認証がキャンセルされました'));
    };

    const timer = setTimeout(() => {
      if (authTabId !== null) {
        chrome.tabs.remove(authTabId, () => { void chrome.runtime.lastError; });
      }
      finishReject(new Error('Google 認証がタイムアウトしました'));
    }, 5 * 60 * 1000);

    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onRemoved.addListener(onRemoved);

    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
      if (!chrome.runtime.lastError && Array.isArray(tabs) && tabs[0] && tabs[0].id) {
        originTabId = tabs[0].id;
      }
      chrome.tabs.create({ url: authUrl, active: true }, (createdTab) => {
        if (chrome.runtime.lastError || !createdTab || !createdTab.id) {
          finishReject(new Error((chrome.runtime.lastError && chrome.runtime.lastError.message) || '認証タブを開けませんでした'));
          return;
        }
        authTabId = createdTab.id;
        if (createdTab.url && createdTab.url.startsWith(redirectUri)) {
          finishResolve(createdTab.url);
        }
      });
    });
  });
}

async function refreshDriveAccessToken(interactive) {
  const res = await chrome.storage.local.get([DRIVE_KEYS.CONFIG, DRIVE_KEYS.AUTH]).catch(() => ({}));
  const config = (res && res[DRIVE_KEYS.CONFIG]) || {};
  const auth = (res && res[DRIVE_KEYS.AUTH]) || {};
  const clientId = String(config.clientId || '').trim();
  if (!clientId) {
    throw new Error('OAuth 2.0 Client ID が設定されていません');
  }

  // 有効期限60秒前までなら既存トークンをそのまま使用
  if (auth.accessToken && auth.expiresAt && Date.now() < auth.expiresAt - 60000) {
    return auth.accessToken;
  }

  // refresh_token がある場合は OAuth トークンエンドポイントでサイレント更新
  if (auth.refreshToken && config.clientSecret) {
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: config.clientSecret,
      refresh_token: auth.refreshToken,
      grant_type: 'refresh_token'
    });
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    if (tokenRes.ok) {
      const data = await tokenRes.json();
      if (data.access_token) {
        const nextAuth = {
          ...auth,
          accessToken: data.access_token,
          expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
          connected: true
        };
        await chrome.storage.local.set({ [DRIVE_KEYS.AUTH]: nextAuth });
        return nextAuth.accessToken;
      }
    }
  }

  const redirectUri = (chrome.identity && chrome.identity.getRedirectURL)
    ? chrome.identity.getRedirectURL()
    : `https://${chrome.runtime.id}.chromiumapp.org/`;
  const useCodeFlow = !!config.clientSecret;
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', DRIVE_SCOPES);
  if (useCodeFlow) {
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('access_type', 'offline');
    if (interactive) authUrl.searchParams.set('prompt', 'consent');
  } else {
    authUrl.searchParams.set('response_type', 'token');
    if (interactive) authUrl.searchParams.set('prompt', 'select_account');
  }

  let responseUrl = '';
  if (chrome.identity && chrome.identity.launchWebAuthFlow) {
    try {
      responseUrl = await chrome.identity.launchWebAuthFlow({
        url: authUrl.toString(),
        interactive: !!interactive
      });
    } catch (webAuthErr) {
      const msg = (webAuthErr && webAuthErr.message) ? webAuthErr.message : String(webAuthErr || '');
      const isWindowUnsupported = /browser window|not supported|not implemented|could not create|cannot create|window/i.test(msg);
      if (interactive && isWindowUnsupported) {
        responseUrl = await launchTabWebAuthFlow(authUrl.toString(), redirectUri);
      } else {
        throw webAuthErr;
      }
    }
  } else if (interactive) {
    responseUrl = await launchTabWebAuthFlow(authUrl.toString(), redirectUri);
  } else {
    throw new Error('chrome.identity API が利用できません');
  }
  if (!responseUrl) {
    throw new Error('Google 認証がキャンセルされました');
  }

  const params = parseOAuthFragment(responseUrl);
  const errParam = params.get('error');
  if (errParam) {
    throw new Error(`Google 認証エラー: ${errParam}`);
  }

  let accessToken = params.get('access_token') || '';
  let refreshToken = auth.refreshToken || '';
  let expiresIn = Number(params.get('expires_in')) || 3600;

  if (useCodeFlow) {
    const code = params.get('code');
    if (!code) throw new Error('認可コードを取得できませんでした');
    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    });
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'トークン交換に失敗しました');
    }
    accessToken = tokenData.access_token;
    if (tokenData.refresh_token) refreshToken = tokenData.refresh_token;
    expiresIn = Number(tokenData.expires_in) || 3600;
  }

  if (!accessToken) {
    throw new Error('アクセストークンを取得できませんでした');
  }

  const nextAuth = {
    ...auth,
    accessToken,
    refreshToken,
    expiresAt: Date.now() + expiresIn * 1000,
    connected: true
  };
  await chrome.storage.local.set({ [DRIVE_KEYS.AUTH]: nextAuth });
  return accessToken;
}

async function fetchGoogleUserEmail(token) {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return '';
    const data = await res.json();
    return data.email || '';
  } catch (e) {
    return '';
  }
}

async function driveFindSyncFile(token) {
  const q = encodeURIComponent(`name='${DRIVE_SYNC_FILENAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime%20desc`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive ファイル検索失敗 (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return Array.isArray(data.files) && data.files.length > 0 ? data.files[0] : null;
}

async function driveDownloadSyncFile(token, fileId) {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    throw new Error(`Drive ダウンロード失敗 (${res.status})`);
  }
  return await res.json();
}

async function driveUploadSyncFile(token, fileId, payloadObj) {
  const jsonStr = JSON.stringify(payloadObj);
  if (!fileId) {
    const boundary = '-------tubefolio_boundary_' + Date.now().toString(36);
    const metadata = JSON.stringify({
      name: DRIVE_SYNC_FILENAME,
      parents: ['appDataFolder'],
      mimeType: 'application/json'
    });
    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${metadata}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${jsonStr}\r\n` +
      `--${boundary}--`;
    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Drive 新規作成失敗 (${res.status}): ${errText}`);
    }
    return await res.json();
  }

  const res = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,modifiedTime`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8'
    },
    body: jsonStr
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive 更新失敗 (${res.status}): ${errText}`);
  }
  return await res.json();
}

function normalizeSyncData(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const ns = src.notifySettings && typeof src.notifySettings === 'object' ? src.notifySettings : null;
  const mins = ns ? Number(ns.intervalMinutes) : 10;

  // フォルダアイコンマップ（data:image/ で始まる Data URL のみ保持）
  const folderIcons = {};
  if (src.folderIcons && typeof src.folderIcons === 'object' && !Array.isArray(src.folderIcons)) {
    Object.entries(src.folderIcons).forEach(([fid, val]) => {
      if (fid && typeof val === 'string' && val.startsWith('data:image/')) {
        folderIcons[fid] = val;
      }
    });
  }
  const rawFolders = Array.isArray(src.folders) ? src.folders : [];
  const folders = rawFolders.map(f => {
    if (!f || !f.id) return f;
    if (typeof f.iconImage === 'string' && f.iconImage.startsWith('data:image/')) {
      folderIcons[f.id] = f.iconImage;
      return f;
    }
    if (folderIcons[f.id]) {
      return { ...f, iconImage: folderIcons[f.id] };
    }
    return f;
  });

  // 再生リストの並び順（重複排除した文字列配列）
  const playlistOrder = Array.isArray(src.playlistOrder)
    ? Array.from(new Set(src.playlistOrder.map(id => String(id || '').trim()).filter(Boolean)))
    : [];

  return {
    folders,
    folderIcons,
    playlistOrder,
    bookmarks: Array.isArray(src.bookmarks) ? src.bookmarks : [],
    bookmarkVideos: src.bookmarkVideos && typeof src.bookmarkVideos === 'object' && !Array.isArray(src.bookmarkVideos) ? src.bookmarkVideos : {},
    customVideos: Array.isArray(src.customVideos) ? src.customVideos : [],
    notifyChannelIds: Array.isArray(src.notifyChannelIds) ? src.notifyChannelIds : [],
    notifyKeywords: Array.isArray(src.notifyKeywords) ? src.notifyKeywords : [],
    notifySettings: ns ? {
      enabled: ns.enabled !== false,
      intervalMinutes: [5, 10, 15].includes(mins) ? mins : 10
    } : null,
    notificationHistory: Array.isArray(src.notificationHistory) ? src.notificationHistory.slice(0, 100) : [],
    assistSettings: src.assistSettings && typeof src.assistSettings === 'object' ? {
      enabled: !!src.assistSettings.enabled,
      folderKeywords: src.assistSettings.folderKeywords && typeof src.assistSettings.folderKeywords === 'object' ? src.assistSettings.folderKeywords : {},
      lockedChannelIds: Array.isArray(src.assistSettings.lockedChannelIds) ? Array.from(new Set(src.assistSettings.lockedChannelIds.filter(Boolean))) : [],
      autoLockOnManualMove: src.assistSettings.autoLockOnManualMove !== false,
      defaultMode: src.assistSettings.defaultMode === 'add' ? 'add' : 'move'
    } : null,
    assistChannelFeatures: src.assistChannelFeatures && typeof src.assistChannelFeatures === 'object' && !Array.isArray(src.assistChannelFeatures) ? src.assistChannelFeatures : {},
    assistScanResults: src.assistScanResults && typeof src.assistScanResults === 'object' && !Array.isArray(src.assistScanResults) ? src.assistScanResults : {},
    assistAiResults: src.assistAiResults && typeof src.assistAiResults === 'object' && !Array.isArray(src.assistAiResults) ? src.assistAiResults : {},
    assistClearedMap: src.assistClearedMap && typeof src.assistClearedMap === 'object' && !Array.isArray(src.assistClearedMap) ? src.assistClearedMap : {},
    tagStore: src.tagStore && typeof src.tagStore === 'object' ? normalizeTagStore(src.tagStore) : null,
    channelInsights: src.channelInsights && typeof src.channelInsights === 'object' && !Array.isArray(src.channelInsights) ? src.channelInsights : {},
    generalSettings: src.generalSettings && typeof src.generalSettings === 'object' ? src.generalSettings : null
  };
}

function mergeAssistClearedMap(mapA, mapB) {
  const out = {};
  const applyMap = (src) => {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return;
    Object.entries(src).forEach(([cid, ts]) => {
      const t = Number(ts) || 0;
      if (!cid || t <= 0) return;
      if (!out[cid] || t > out[cid]) out[cid] = t;
    });
  };
  applyMap(mapA);
  applyMap(mapB);
  return out;
}

function mergeChannelInsights(insA, insB, clearedMap = null) {
  const out = {};
  const applyMap = (src) => {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return;
    Object.entries(src).forEach(([cid, val]) => {
      if (!cid || !val || typeof val !== 'object') return;
      const t = Number(val.fetchedAt) || 0;
      const clearedAt = clearedMap ? (Number(clearedMap[cid]) || 0) : 0;
      if (clearedAt > 0 && t <= clearedAt) return;
      const cur = out[cid];
      if (!cur || t >= (Number(cur.fetchedAt) || 0)) {
        out[cid] = val;
      }
    });
  };
  applyMap(insA);
  applyMap(insB);
  return out;
}

function mergeAssistChannelFeatures(mapA, mapB, clearedMap = null) {
  const out = {};
  const applyMap = (src) => {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return;
    Object.entries(src).forEach(([cid, val]) => {
      if (!cid || !val || typeof val !== 'object') return;
      const valTime = Number(val.updatedAt) || 0;
      const clearedAt = clearedMap ? (Number(clearedMap[cid]) || 0) : 0;
      if (clearedAt > 0 && valTime <= clearedAt) return;
      const cur = out[cid];
      const curTime = Number(cur && cur.updatedAt) || 0;
      const valWords = Array.isArray(val.topWords) ? val.topWords.length : 0;
      const curWords = Array.isArray(cur && cur.topWords) ? cur.topWords.length : 0;
      if (!cur || valTime > curTime || (valTime === curTime && valWords >= curWords)) {
        out[cid] = val;
      }
    });
  };
  applyMap(mapA);
  applyMap(mapB);
  return out;
}

function mergeAssistScanResults(mapA, mapB, clearedMap = null) {
  const out = {};
  const applyMap = (src) => {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return;
    Object.entries(src).forEach(([cid, val]) => {
      if (!cid || !val || typeof val !== 'object') return;
      const t = Number(val.updatedAt) || 0;
      const clearedAt = clearedMap ? (Number(clearedMap[cid]) || 0) : 0;
      if (clearedAt > 0 && t <= clearedAt) return;
      const cur = out[cid];
      if (!cur || t >= (Number(cur.updatedAt) || 0)) {
        out[cid] = val;
      }
    });
  };
  applyMap(mapA);
  applyMap(mapB);
  return out;
}

function mergeAssistAiResults(mapA, mapB, clearedMap = null) {
  const out = {};
  const applyMap = (src) => {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return;
    Object.entries(src).forEach(([cid, val]) => {
      if (!cid || !val || typeof val !== 'object') return;
      const t = Number(val.evaluatedAt) || 0;
      const clearedAt = clearedMap ? (Number(clearedMap[cid]) || 0) : 0;
      if (clearedAt > 0 && t <= clearedAt) return;
      const cur = out[cid];
      if (!cur || t >= (Number(cur.evaluatedAt) || 0)) {
        out[cid] = val;
      }
    });
  };
  applyMap(mapA);
  applyMap(mapB);
  return out;
}

function isSyncDataEmpty(data) {
  const d = normalizeSyncData(data);
  const tagCount = d.tagStore && d.tagStore.tags ? Object.keys(d.tagStore.tags).length : 0;
  const assistKwCount = d.assistSettings && d.assistSettings.folderKeywords
    ? Object.values(d.assistSettings.folderKeywords).filter(arr => Array.isArray(arr) && arr.length > 0).length
    : 0;
  return d.folders.length === 0 && d.playlistOrder.length === 0 && d.bookmarks.length === 0 && Object.keys(d.bookmarkVideos).length === 0 && d.customVideos.length === 0 && d.notifyChannelIds.length === 0 && d.notifyKeywords.length === 0 && d.notificationHistory.length === 0 && tagCount === 0 && assistKwCount === 0 && Object.keys(d.channelInsights || {}).length === 0 && Object.keys(d.assistChannelFeatures || {}).length === 0 && Object.keys(d.assistScanResults || {}).length === 0 && Object.keys(d.assistAiResults || {}).length === 0;
}

function mergeTagStores(storeA, storeB, preferSide = 'latest') {
  const lTs = storeA ? normalizeTagStore(storeA) : normalizeTagStore(null);
  const rTs = storeB ? normalizeTagStore(storeB) : normalizeTagStore(null);
  const blockedTags = Array.from(new Set([...(lTs.blockedTags || []), ...(rTs.blockedTags || [])]));
  const blockedSet = new Set(blockedTags.map(t => t.toLowerCase()));
  const tags = {};
  const mergeTagRec = (rec) => {
    if (!rec || !rec.tag || blockedSet.has(rec.tag.toLowerCase())) return;
    if (!tags[rec.tag]) {
      tags[rec.tag] = { ...rec, videos: Array.isArray(rec.videos) ? [...rec.videos] : [] };
    } else {
      const cur = tags[rec.tag];
      cur.pinned = !!cur.pinned || !!rec.pinned;
      cur.updatedAt = Math.max(cur.updatedAt || 0, rec.updatedAt || 0);
      const vidMap = new Map();
      [...(cur.videos || []), ...(rec.videos || [])].forEach(v => {
        if (v && v.id && !vidMap.has(v.id)) vidMap.set(v.id, v);
      });
      cur.videos = Array.from(vidMap.values()).slice(0, 50);
      cur.count = cur.videos.length;
    }
  };
  Object.values(lTs.tags || {}).forEach(mergeTagRec);
  Object.values(rTs.tags || {}).forEach(mergeTagRec);

  let chosenMaxTags = 200;
  let chosenMaxTagsUpdatedAt = 0;
  if (preferSide === 'remote' && storeB) {
    chosenMaxTags = rTs.maxTags;
    chosenMaxTagsUpdatedAt = rTs.maxTagsUpdatedAt;
  } else if (preferSide === 'local' && storeA) {
    chosenMaxTags = lTs.maxTags;
    chosenMaxTagsUpdatedAt = lTs.maxTagsUpdatedAt;
  } else {
    if ((lTs.maxTagsUpdatedAt || 0) > 0 || (rTs.maxTagsUpdatedAt || 0) > 0) {
      if ((rTs.maxTagsUpdatedAt || 0) > (lTs.maxTagsUpdatedAt || 0)) {
        chosenMaxTags = rTs.maxTags;
        chosenMaxTagsUpdatedAt = rTs.maxTagsUpdatedAt;
      } else {
        chosenMaxTags = lTs.maxTags;
        chosenMaxTagsUpdatedAt = lTs.maxTagsUpdatedAt;
      }
    } else if (lTs.maxTags !== 200 && rTs.maxTags === 200) {
      chosenMaxTags = lTs.maxTags;
    } else if (rTs.maxTags !== 200 && lTs.maxTags === 200) {
      chosenMaxTags = rTs.maxTags;
    } else {
      chosenMaxTags = Math.max(lTs.maxTags || 200, rTs.maxTags || 200);
    }
  }

  return pruneTagStore({
    maxTags: chosenMaxTags,
    maxTagsUpdatedAt: chosenMaxTagsUpdatedAt,
    blockedTags,
    tags
  });
}

function mergeSyncPayloads(localRaw, remoteRaw, tagPreferSide = 'latest') {
  const local = normalizeSyncData(localRaw);
  const remote = normalizeSyncData(remoteRaw);

  // folders: id 基準で和集合（ローカル優先で順序を保持し、リモートにのみiconImageがある場合は補完）
  const remoteFolderById = new Map();
  remote.folders.forEach(f => {
    if (f && f.id && !remoteFolderById.has(f.id)) remoteFolderById.set(f.id, f);
  });
  const folderMap = new Map();
  const mergedFolders = [];
  const mergedFolderIcons = {};
  local.folders.forEach(f => {
    if (f && f.id && !folderMap.has(f.id)) {
      const rf = remoteFolderById.get(f.id);
      const fallbackImg = (remote.folderIcons && remote.folderIcons[f.id]) || (rf && rf.iconImage) || null;
      const localChIds = Array.isArray(f.channelIds) ? f.channelIds : [];
      const remoteChIds = (rf && Array.isArray(rf.channelIds)) ? rf.channelIds : [];
      const mergedChIds = Array.from(new Set([...localChIds, ...remoteChIds]));
      const mergedFolder = {
        ...f,
        channelIds: mergedChIds,
        ...(!f.iconImage && fallbackImg ? { iconImage: fallbackImg } : {})
      };
      folderMap.set(f.id, mergedFolder);
      mergedFolders.push(mergedFolder);
      if (mergedFolder.iconImage && String(mergedFolder.iconImage).startsWith('data:image/')) {
        mergedFolderIcons[f.id] = mergedFolder.iconImage;
      }
    }
  });
  remote.folders.forEach(f => {
    if (f && f.id && !folderMap.has(f.id)) {
      folderMap.set(f.id, f);
      mergedFolders.push(f);
      if (f.iconImage && String(f.iconImage).startsWith('data:image/')) {
        mergedFolderIcons[f.id] = f.iconImage;
      }
    }
  });

  // 再生リストの並び順: ローカル優先で重複排除し、リモートのみのIDを末尾に追加
  const mergedPlaylistOrder = Array.from(new Set([...(local.playlistOrder || []), ...(remote.playlistOrder || [])]));

  // bookmarks: Set で結合
  const mergedBookmarks = Array.from(new Set([...local.bookmarks, ...remote.bookmarks]));

  // bookmarkVideos: オブジェクトマージ（ローカル優先）
  const mergedBookmarkVideos = { ...remote.bookmarkVideos, ...local.bookmarkVideos };

  // customVideos: id 重複排除
  const customMap = new Map();
  const mergedCustom = [];
  [...local.customVideos, ...remote.customVideos].forEach(v => {
    if (v && v.id && !customMap.has(v.id)) {
      customMap.set(v.id, v);
      mergedCustom.push(v);
    }
  });

  // 通知チャンネル・キーワード・通知設定・通知履歴のマージ
  const mergedNotifyChannelIds = Array.isArray(local.notifyChannelIds) ? local.notifyChannelIds : (Array.isArray(remote.notifyChannelIds) ? remote.notifyChannelIds : []);
  const mergedNotifyKeywords = Array.from(new Set([...local.notifyKeywords, ...remote.notifyKeywords]));
  const mergedNotifySettings = local.notifySettings || remote.notifySettings || { enabled: true, intervalMinutes: 10 };

  const histMap = new Map();
  [...local.notificationHistory, ...remote.notificationHistory].forEach(item => {
    if (!item || !item.videoId) return;
    const key = item.id || `${item.videoId}_${item.notifiedAt || 0}`;
    if (!histMap.has(key)) histMap.set(key, item);
  });
  const mergedNotificationHistory = Array.from(histMap.values())
    .sort((a, b) => (b.notifiedAt || b.publishedAt || 0) - (a.notifiedAt || a.publishedAt || 0))
    .slice(0, 100);

  // 登録補助設定のマージ
  let mergedAssistSettings = null;
  if (local.assistSettings || remote.assistSettings) {
    const lFk = (local.assistSettings && local.assistSettings.folderKeywords) || {};
    const rFk = (remote.assistSettings && remote.assistSettings.folderKeywords) || {};
    const mergedFk = {};
    new Set([...Object.keys(lFk), ...Object.keys(rFk)]).forEach(fid => {
      const lArr = Array.isArray(lFk[fid]) ? lFk[fid] : [];
      const rArr = Array.isArray(rFk[fid]) ? rFk[fid] : [];
      mergedFk[fid] = Array.from(new Set([...lArr, ...rArr]));
    });
    const lLocked = (local.assistSettings && Array.isArray(local.assistSettings.lockedChannelIds)) ? local.assistSettings.lockedChannelIds : [];
    const rLocked = (remote.assistSettings && Array.isArray(remote.assistSettings.lockedChannelIds)) ? remote.assistSettings.lockedChannelIds : [];
    mergedAssistSettings = {
      enabled: local.assistSettings ? !!local.assistSettings.enabled : !!(remote.assistSettings && remote.assistSettings.enabled),
      folderKeywords: mergedFk,
      lockedChannelIds: local.assistSettings ? lLocked : rLocked,
      autoLockOnManualMove: local.assistSettings ? (local.assistSettings.autoLockOnManualMove !== false) : (remote.assistSettings ? (remote.assistSettings.autoLockOnManualMove !== false) : true),
      defaultMode: (local.assistSettings && local.assistSettings.defaultMode === 'add') || (remote.assistSettings && remote.assistSettings.defaultMode === 'add') ? 'add' : 'move'
    };
  }

  // タグストアのマージ
  let mergedTagStore = null;
  if (local.tagStore || remote.tagStore) {
    mergedTagStore = mergeTagStores(local.tagStore, remote.tagStore, tagPreferSide);
  }

  const mergedClearedMap = mergeAssistClearedMap(local.assistClearedMap, remote.assistClearedMap);
  return {
    folders: mergedFolders,
    folderIcons: mergedFolderIcons,
    playlistOrder: mergedPlaylistOrder,
    bookmarks: mergedBookmarks,
    bookmarkVideos: mergedBookmarkVideos,
    customVideos: mergedCustom,
    notifyChannelIds: mergedNotifyChannelIds,
    notifyKeywords: mergedNotifyKeywords,
    notifySettings: mergedNotifySettings,
    notificationHistory: mergedNotificationHistory,
    assistSettings: mergedAssistSettings,
    assistChannelFeatures: mergeAssistChannelFeatures(local.assistChannelFeatures, remote.assistChannelFeatures, mergedClearedMap),
    assistScanResults: mergeAssistScanResults(local.assistScanResults, remote.assistScanResults, mergedClearedMap),
    assistAiResults: mergeAssistAiResults(local.assistAiResults, remote.assistAiResults, mergedClearedMap),
    assistClearedMap: mergedClearedMap,
    tagStore: mergedTagStore,
    channelInsights: mergeChannelInsights(local.channelInsights, remote.channelInsights),
    generalSettings: local.generalSettings || remote.generalSettings || null
  };
}

// ローカルと Google Drive の同期状態・タイムスタンプを比較して返す（書き込みは行わない）
async function inspectDriveSyncState({ localData, localUpdatedAt, interactive = true }) {
  const storeRes = await chrome.storage.local.get([DRIVE_KEYS.AUTH, DRIVE_KEYS.META, DRIVE_KEYS.SNAPSHOT]).catch(() => ({}));
  const auth = (storeRes && storeRes[DRIVE_KEYS.AUTH]) || {};
  const meta = (storeRes && storeRes[DRIVE_KEYS.META]) || {};
  const snapshot = (storeRes && storeRes[DRIVE_KEYS.SNAPSHOT]) || {};

  if (!auth.connected && !interactive) {
    return { success: false, skipped: true, reason: 'not_connected' };
  }

  const hasExplicitLocal = localData !== undefined;
  const effectiveLocal = normalizeSyncData(hasExplicitLocal ? localData : snapshot.data);
  const storedTagStore = await getTagStore().catch(() => null);
  if (storedTagStore) {
    effectiveLocal.tagStore = mergeTagStores(storedTagStore, effectiveLocal.tagStore, 'local');
  }
  const storedInsWrap = await chrome.storage.local.get([
    'tubeFolio_channel_insights',
    'tubeFolio_folders',
    'tubeFolio_folder_icons',
    'tubeFolio_assist_channel_features',
    'tubeFolio_assist_scan_results',
    'tubeFolio_assist_ai_results'
  ]).catch(() => ({}));
  if (!hasExplicitLocal) {
    const storedInsights = (storedInsWrap && storedInsWrap.tubeFolio_channel_insights) || {};
    effectiveLocal.channelInsights = mergeChannelInsights(storedInsights, effectiveLocal.channelInsights);
    if (storedInsWrap && storedInsWrap.tubeFolio_assist_channel_features) {
      effectiveLocal.assistChannelFeatures = mergeAssistChannelFeatures(storedInsWrap.tubeFolio_assist_channel_features, effectiveLocal.assistChannelFeatures);
    }
    if (storedInsWrap && storedInsWrap.tubeFolio_assist_scan_results) {
      effectiveLocal.assistScanResults = mergeAssistScanResults(storedInsWrap.tubeFolio_assist_scan_results, effectiveLocal.assistScanResults);
    }
    if (storedInsWrap && storedInsWrap.tubeFolio_assist_ai_results) {
      effectiveLocal.assistAiResults = mergeAssistAiResults(storedInsWrap.tubeFolio_assist_ai_results, effectiveLocal.assistAiResults);
    }
  }
  if (storedInsWrap && Array.isArray(storedInsWrap.tubeFolio_folders)) {
    const storedIcons = (storedInsWrap.tubeFolio_folder_icons && typeof storedInsWrap.tubeFolio_folder_icons === 'object') ? storedInsWrap.tubeFolio_folder_icons : {};
    effectiveLocal.folderIcons = { ...(effectiveLocal.folderIcons || {}), ...storedIcons };
    effectiveLocal.folders = storedInsWrap.tubeFolio_folders.filter(f => f && f.id && f.name).map(f => {
      if (!f.iconImage && effectiveLocal.folderIcons[f.id]) return { ...f, iconImage: effectiveLocal.folderIcons[f.id] };
      return f;
    });
  }
  const effectiveLocalUpdatedAt = localUpdatedAt || meta.localUpdatedAt || snapshot.updatedAt || null;

  try {
    const token = await refreshDriveAccessToken(interactive);
    const remoteFile = await driveFindSyncFile(token);
    let remotePayload = null;
    if (remoteFile) {
      try {
        remotePayload = await driveDownloadSyncFile(token, remoteFile.id);
      } catch (e) {
        remotePayload = null;
      }
    }

    const remoteData = remotePayload && remotePayload.data ? normalizeSyncData(remotePayload.data) : null;
    const remoteUpdatedAt = (remotePayload && remotePayload.updatedAt) || (remoteFile && remoteFile.modifiedTime) || null;
    const remoteEmpty = !remoteData || isSyncDataEmpty(remoteData);
    const localEmpty = isSyncDataEmpty(effectiveLocal);

    const localTime = effectiveLocalUpdatedAt ? (Date.parse(effectiveLocalUpdatedAt) || 0) : 0;
    const remoteTime = remoteUpdatedAt ? (Date.parse(remoteUpdatedAt) || 0) : 0;

    let newerSide = 'equal';
    if (remoteEmpty && localEmpty) {
      newerSide = 'both_empty';
    } else if (remoteEmpty) {
      newerSide = 'local';
    } else if (localEmpty) {
      newerSide = 'remote';
    } else if (remoteTime > localTime + 1000) {
      newerSide = 'remote';
    } else if (localTime > remoteTime + 1000) {
      newerSide = 'local';
    }

    return {
      success: true,
      newerSide,
      local: {
        updatedAt: effectiveLocalUpdatedAt,
        counts: {
          folders: effectiveLocal.folders.length,
          bookmarks: effectiveLocal.bookmarks.length,
          customVideos: effectiveLocal.customVideos.length,
          insights: Object.keys(effectiveLocal.channelInsights || {}).length,
          features: Object.keys(effectiveLocal.assistChannelFeatures || {}).length,
          aiResults: Object.keys(effectiveLocal.assistAiResults || {}).length
        }
      },
      remote: {
        exists: !!remoteFile && !remoteEmpty,
        updatedAt: remoteUpdatedAt,
        counts: remoteData ? {
          folders: remoteData.folders.length,
          bookmarks: remoteData.bookmarks.length,
          customVideos: remoteData.customVideos.length,
          insights: Object.keys(remoteData.channelInsights || {}).length,
          features: Object.keys(remoteData.assistChannelFeatures || {}).length,
          aiResults: Object.keys(remoteData.assistAiResults || {}).length
        } : { folders: 0, bookmarks: 0, customVideos: 0, insights: 0, features: 0, aiResults: 0 }
      }
    };
  } catch (err) {
    await chrome.storage.local.set({
      [DRIVE_KEYS.META]: { ...meta, lastError: err.message || '同期確認エラー' }
    }).catch(() => {});
    return { success: false, error: err.message || '同期確認エラー' };
  }
}

async function connectGoogleDrive(localData, localUpdatedAt) {
  const token = await refreshDriveAccessToken(true);
  const email = await fetchGoogleUserEmail(token);
  const res = await chrome.storage.local.get([DRIVE_KEYS.AUTH]).catch(() => ({}));
  const auth = (res && res[DRIVE_KEYS.AUTH]) || {};
  await chrome.storage.local.set({
    [DRIVE_KEYS.AUTH]: { ...auth, email, connected: true }
  });
  // 連携直後は自動で上書きせず、まずタイムスタンプと件数を比較して返す
  const inspectRes = await inspectDriveSyncState({
    localData,
    localUpdatedAt,
    interactive: true
  });
  return { ...inspectRes, email, inspected: true };
}

async function disconnectGoogleDrive() {
  const res = await chrome.storage.local.get([DRIVE_KEYS.META]).catch(() => ({}));
  const meta = (res && res[DRIVE_KEYS.META]) || {};
  await chrome.storage.local.set({
    [DRIVE_KEYS.AUTH]: { connected: false, accessToken: '', refreshToken: '', expiresAt: 0, email: '' },
    [DRIVE_KEYS.META]: { ...meta, lastError: '' }
  });
  return { success: true };
}

async function performDriveSync({ mode = 'auto', localData, localUpdatedAt, interactive = false }) {
  const storeRes = await chrome.storage.local.get([DRIVE_KEYS.AUTH, DRIVE_KEYS.META, DRIVE_KEYS.SNAPSHOT]).catch(() => ({}));
  const auth = (storeRes && storeRes[DRIVE_KEYS.AUTH]) || {};
  const meta = (storeRes && storeRes[DRIVE_KEYS.META]) || {};
  const snapshot = (storeRes && storeRes[DRIVE_KEYS.SNAPSHOT]) || {};

  if (!auth.connected && !interactive) {
    return { success: false, skipped: true, reason: 'not_connected' };
  }

  const hasExplicitLocal = localData !== undefined;
  const effectiveLocal = normalizeSyncData(hasExplicitLocal ? localData : snapshot.data);
  const storedTagStore = await getTagStore().catch(() => null);
  if (storedTagStore) {
    effectiveLocal.tagStore = mergeTagStores(storedTagStore, effectiveLocal.tagStore, 'local');
  }
  const storedInsWrap = await chrome.storage.local.get([
    'tubeFolio_channel_insights',
    'tubeFolio_folders',
    'tubeFolio_folder_icons',
    'tubeFolio_assist_channel_features',
    'tubeFolio_assist_scan_results',
    'tubeFolio_assist_ai_results'
  ]).catch(() => ({}));
  if (!hasExplicitLocal) {
    const storedInsights = (storedInsWrap && storedInsWrap.tubeFolio_channel_insights) || {};
    effectiveLocal.channelInsights = mergeChannelInsights(storedInsights, effectiveLocal.channelInsights);
    if (storedInsWrap && storedInsWrap.tubeFolio_assist_channel_features) {
      effectiveLocal.assistChannelFeatures = mergeAssistChannelFeatures(storedInsWrap.tubeFolio_assist_channel_features, effectiveLocal.assistChannelFeatures);
    }
    if (storedInsWrap && storedInsWrap.tubeFolio_assist_scan_results) {
      effectiveLocal.assistScanResults = mergeAssistScanResults(storedInsWrap.tubeFolio_assist_scan_results, effectiveLocal.assistScanResults);
    }
    if (storedInsWrap && storedInsWrap.tubeFolio_assist_ai_results) {
      effectiveLocal.assistAiResults = mergeAssistAiResults(storedInsWrap.tubeFolio_assist_ai_results, effectiveLocal.assistAiResults);
    }
  }
  if (storedInsWrap && Array.isArray(storedInsWrap.tubeFolio_folders)) {
    const storedIcons = (storedInsWrap.tubeFolio_folder_icons && typeof storedInsWrap.tubeFolio_folder_icons === 'object') ? storedInsWrap.tubeFolio_folder_icons : {};
    effectiveLocal.folderIcons = { ...(effectiveLocal.folderIcons || {}), ...storedIcons };
    effectiveLocal.folders = storedInsWrap.tubeFolio_folders.filter(f => f && f.id && f.name).map(f => {
      if (!f.iconImage && effectiveLocal.folderIcons[f.id]) return { ...f, iconImage: effectiveLocal.folderIcons[f.id] };
      return f;
    });
  }
  const effectiveLocalUpdatedAt = localUpdatedAt || meta.localUpdatedAt || snapshot.updatedAt || null;
  const startLocalUpdatedAt = meta.localUpdatedAt || null;
  const deviceId = await getOrCreateDeviceId();

  try {
    const token = await refreshDriveAccessToken(interactive);
    const remoteFile = await driveFindSyncFile(token);
    let fileId = remoteFile ? remoteFile.id : (meta.fileId || null);
    let remotePayload = null;
    if (remoteFile) {
      fileId = remoteFile.id;
      try {
        remotePayload = await driveDownloadSyncFile(token, fileId);
      } catch (e) {
        remotePayload = null;
      }
    }

    const remoteData = remotePayload && remotePayload.data ? normalizeSyncData(remotePayload.data) : null;
    const remoteUpdatedAt = (remotePayload && remotePayload.updatedAt) || (remoteFile && remoteFile.modifiedTime) || null;
    const nowIso = new Date().toISOString();
    const pushUpdatedAt = effectiveLocalUpdatedAt || nowIso;

    // タグ検索(tagStore)と登録補助(assistSettings)は常にローカルとDriveを統合する
    const tagPrefer = mode === 'push' ? 'local' : (mode === 'pull' ? 'remote' : 'latest');
    const mergedShared = remoteData ? mergeSyncPayloads(effectiveLocal, remoteData, tagPrefer) : null;
    const mergedAssist = mergedShared ? mergedShared.assistSettings : effectiveLocal.assistSettings;
    const mergedAssistFeatures = mergedShared ? mergedShared.assistChannelFeatures : effectiveLocal.assistChannelFeatures;
    const mergedAssistScanResults = mergedShared ? mergedShared.assistScanResults : effectiveLocal.assistScanResults;
    const mergedAssistAiResults = mergedShared ? mergedShared.assistAiResults : effectiveLocal.assistAiResults;
    const mergedClearedMap = mergedShared ? mergedShared.assistClearedMap : effectiveLocal.assistClearedMap;
    const mergedTags = mergedShared ? mergedShared.tagStore : effectiveLocal.tagStore;
    const mergedInsights = mergedShared ? mergedShared.channelInsights : effectiveLocal.channelInsights;

    let actionTaken = 'noop';
    let appliedData = null;

    if (mode === 'push') {
      const dataToPush = {
        ...effectiveLocal,
        assistSettings: effectiveLocal.assistSettings,
        assistChannelFeatures: effectiveLocal.assistChannelFeatures,
        assistScanResults: effectiveLocal.assistScanResults,
        assistAiResults: effectiveLocal.assistAiResults,
        assistClearedMap: effectiveLocal.assistClearedMap,
        tagStore: mergedTags,
        channelInsights: mergedInsights
      };
      const uploaded = await driveUploadSyncFile(token, fileId, {
        version: 1,
        updatedAt: pushUpdatedAt,
        deviceId,
        data: dataToPush
      });
      fileId = uploaded.id || fileId;
      actionTaken = 'pushed';
      appliedData = dataToPush;
      const latestMetaWrap = await chrome.storage.local.get([DRIVE_KEYS.META]).catch(() => ({}));
      const latestMeta = (latestMetaWrap && latestMetaWrap[DRIVE_KEYS.META]) || {};
      const hasNewerLocalChange = Boolean(
        latestMeta.localUpdatedAt &&
        latestMeta.localUpdatedAt !== pushUpdatedAt &&
        (Date.parse(latestMeta.localUpdatedAt) || 0) > (Date.parse(pushUpdatedAt) || 0)
      );
      await chrome.storage.local.set({
        [DRIVE_KEYS.SNAPSHOT]: { updatedAt: pushUpdatedAt, data: dataToPush },
        [DRIVE_KEYS.META]: {
          ...meta,
          fileId,
          lastSyncAt: nowIso,
          remoteUpdatedAt: pushUpdatedAt,
          localUpdatedAt: hasNewerLocalChange ? latestMeta.localUpdatedAt : pushUpdatedAt,
          dirty: hasNewerLocalChange,
          deviceId,
          lastError: ''
        }
      });
    } else if (mode === 'pull') {
      if (!remoteData) {
        return { success: false, error: 'Google Drive 上に同期データが見つかりません' };
      }
      const dataToApply = {
        ...remoteData,
        tagStore: mergedTags,
        channelInsights: mergedInsights
      };
      const needsDriveUpdate = JSON.stringify(remoteData.tagStore) !== JSON.stringify(mergedTags) ||
        Object.keys(remoteData.channelInsights || {}).length !== Object.keys(mergedInsights || {}).length;
      if (needsDriveUpdate) {
        const uploaded = await driveUploadSyncFile(token, fileId, {
          version: 1,
          updatedAt: nowIso,
          deviceId,
          data: dataToApply
        });
        fileId = uploaded.id || fileId;
      }
      actionTaken = 'pulled';
      appliedData = dataToApply;
      const effectiveAppliedAt = needsDriveUpdate ? nowIso : (remoteUpdatedAt || nowIso);
      await chrome.storage.local.set({
        [DRIVE_KEYS.SNAPSHOT]: { updatedAt: effectiveAppliedAt, data: dataToApply },
        [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, remoteUpdatedAt: effectiveAppliedAt, localUpdatedAt: effectiveAppliedAt, dirty: false, deviceId, lastError: '' }
      });
    } else if (mode === 'merge') {
      const mergedPayloadData = mergedShared ? {
        ...effectiveLocal,
        ...mergedShared,
        assistSettings: mergedAssist,
        assistChannelFeatures: mergedAssistFeatures,
        assistScanResults: mergedAssistScanResults,
        assistAiResults: mergedAssistAiResults,
        tagStore: mergedTags,
        channelInsights: mergedInsights
      } : {
        ...effectiveLocal,
        assistSettings: mergedAssist,
        assistChannelFeatures: mergedAssistFeatures,
        assistScanResults: mergedAssistScanResults,
        assistAiResults: mergedAssistAiResults,
        tagStore: mergedTags,
        channelInsights: mergedInsights
      };
      const uploaded = await driveUploadSyncFile(token, fileId, {
        version: 1,
        updatedAt: nowIso,
        deviceId,
        data: mergedPayloadData
      });
      fileId = uploaded.id || fileId;
      actionTaken = 'merged';
      appliedData = mergedPayloadData;
      await chrome.storage.local.set({
        [DRIVE_KEYS.SNAPSHOT]: { updatedAt: nowIso, data: mergedPayloadData },
        [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, remoteUpdatedAt: nowIso, localUpdatedAt: nowIso, dirty: false, deviceId, lastError: '' }
      });
    } else {
      // auto モード
      if (!remoteData || isSyncDataEmpty(remoteData)) {
        const dataToPush = {
          ...effectiveLocal,
          tagStore: mergedTags,
          channelInsights: mergedInsights
        };
        if (!isSyncDataEmpty(dataToPush)) {
          const uploaded = await driveUploadSyncFile(token, fileId, {
            version: 1,
            updatedAt: effectiveLocalUpdatedAt,
            deviceId,
            data: dataToPush
          });
          fileId = uploaded.id || fileId;
          actionTaken = 'pushed';
          appliedData = dataToPush;
        }
        await chrome.storage.local.set({
          [DRIVE_KEYS.SNAPSHOT]: { updatedAt: pushUpdatedAt, data: dataToPush },
          [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, remoteUpdatedAt: pushUpdatedAt, localUpdatedAt: pushUpdatedAt, dirty: false, deviceId, lastError: '' }
        });
      } else if (isSyncDataEmpty(effectiveLocal)) {
        const dataToApply = {
          ...remoteData,
          tagStore: mergedTags,
          channelInsights: mergedInsights
        };
        actionTaken = 'pulled';
        appliedData = dataToApply;
        await chrome.storage.local.set({
          [DRIVE_KEYS.SNAPSHOT]: { updatedAt: remoteUpdatedAt || nowIso, data: dataToApply },
          [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, remoteUpdatedAt: remoteUpdatedAt || nowIso, localUpdatedAt: remoteUpdatedAt || nowIso, dirty: false, deviceId, lastError: '' }
        });
      } else {
        const localTime = effectiveLocalUpdatedAt ? (Date.parse(effectiveLocalUpdatedAt) || 0) : 0;
        const remoteTime = remoteUpdatedAt ? (Date.parse(remoteUpdatedAt) || 0) : 0;
        if (remoteTime > localTime + 1000) {
          if (meta.dirty && mergedShared) {
            const mergedPayloadData = {
              ...effectiveLocal,
              folders: mergedShared.folders,
              folderIcons: mergedShared.folderIcons,
              assistSettings: mergedAssist,
              assistChannelFeatures: mergedAssistFeatures,
              assistScanResults: mergedAssistScanResults,
              assistAiResults: mergedAssistAiResults,
              tagStore: mergedTags,
              channelInsights: mergedInsights
            };
            const latestMetaWrap = await chrome.storage.local.get([DRIVE_KEYS.META]).catch(() => ({}));
            const latestMeta = (latestMetaWrap && latestMetaWrap[DRIVE_KEYS.META]) || {};
            if (latestMeta.localUpdatedAt && latestMeta.localUpdatedAt !== startLocalUpdatedAt) {
              return { success: true, actionTaken: 'skipped_local_dirty' };
            }
            const uploaded = await driveUploadSyncFile(token, fileId, {
              version: 1,
              updatedAt: nowIso,
              deviceId,
              data: mergedPayloadData
            });
            fileId = uploaded.id || fileId;
            actionTaken = 'merged';
            appliedData = mergedPayloadData;
            await chrome.storage.local.set({
              [DRIVE_KEYS.SNAPSHOT]: { updatedAt: nowIso, data: mergedPayloadData },
              [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, remoteUpdatedAt: nowIso, localUpdatedAt: nowIso, dirty: false, deviceId, lastError: '' }
            });
          } else {
            const dataToApply = {
              ...remoteData,
              tagStore: mergedTags,
              channelInsights: mergedInsights
            };
            const needsDriveUpdate = JSON.stringify(remoteData.tagStore) !== JSON.stringify(mergedTags) ||
              Object.keys(remoteData.channelInsights || {}).length !== Object.keys(mergedInsights || {}).length;
            const latestMetaWrap = await chrome.storage.local.get([DRIVE_KEYS.META]).catch(() => ({}));
            const latestMeta = (latestMetaWrap && latestMetaWrap[DRIVE_KEYS.META]) || {};
            if (latestMeta.localUpdatedAt && latestMeta.localUpdatedAt !== startLocalUpdatedAt) {
              return { success: true, actionTaken: 'skipped_local_dirty' };
            }
            if (needsDriveUpdate) {
              const uploaded = await driveUploadSyncFile(token, fileId, {
                version: 1,
                updatedAt: nowIso,
                deviceId,
                data: dataToApply
              });
              fileId = uploaded.id || fileId;
            }
            actionTaken = 'pulled';
            appliedData = dataToApply;
            const effectiveAppliedAt = needsDriveUpdate ? nowIso : (remoteUpdatedAt || nowIso);
            await chrome.storage.local.set({
              [DRIVE_KEYS.SNAPSHOT]: { updatedAt: effectiveAppliedAt, data: dataToApply },
              [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, remoteUpdatedAt: effectiveAppliedAt, localUpdatedAt: effectiveAppliedAt, dirty: false, deviceId, lastError: '' }
            });
          }
        } else if (localTime > remoteTime + 1000) {
          const dataToPush = {
            ...effectiveLocal,
            tagStore: mergedTags,
            channelInsights: mergedInsights
          };
          const uploaded = await driveUploadSyncFile(token, fileId, {
            version: 1,
            updatedAt: effectiveLocalUpdatedAt,
            deviceId,
            data: dataToPush
          });
          fileId = uploaded.id || fileId;
          actionTaken = 'pushed';
          appliedData = dataToPush;
          await chrome.storage.local.set({
            [DRIVE_KEYS.SNAPSHOT]: { updatedAt: effectiveLocalUpdatedAt, data: dataToPush },
            [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, remoteUpdatedAt: effectiveLocalUpdatedAt, localUpdatedAt: effectiveLocalUpdatedAt, dirty: false, deviceId, lastError: '' }
          });
        } else {
          const needsDriveUpdate = JSON.stringify(remoteData.tagStore) !== JSON.stringify(mergedTags) ||
            Object.keys(remoteData.channelInsights || {}).length !== Object.keys(mergedInsights || {}).length;
          const needsLocalApply = JSON.stringify(effectiveLocal.tagStore) !== JSON.stringify(mergedTags) ||
            Object.keys(effectiveLocal.channelInsights || {}).length !== Object.keys(mergedInsights || {}).length;
          if (needsDriveUpdate || needsLocalApply) {
            const mergedPayloadData = {
              ...effectiveLocal,
              tagStore: mergedTags,
              channelInsights: mergedInsights
            };
            if (needsDriveUpdate) {
              const uploaded = await driveUploadSyncFile(token, fileId, {
                version: 1,
                updatedAt: nowIso,
                deviceId,
                data: mergedPayloadData
              });
              fileId = uploaded.id || fileId;
            }
            actionTaken = 'merged';
            appliedData = mergedPayloadData;
            const latestMetaWrap = await chrome.storage.local.get([DRIVE_KEYS.META]).catch(() => ({}));
            const latestMeta = (latestMetaWrap && latestMetaWrap[DRIVE_KEYS.META]) || {};
            if (latestMeta.localUpdatedAt && latestMeta.localUpdatedAt !== startLocalUpdatedAt) {
              return { success: true, actionTaken: 'skipped_local_dirty' };
            }
            const effectiveAppliedAt = needsDriveUpdate ? nowIso : (remoteUpdatedAt || nowIso);
            await chrome.storage.local.set({
              [DRIVE_KEYS.SNAPSHOT]: { updatedAt: effectiveAppliedAt, data: mergedPayloadData },
              [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, remoteUpdatedAt: effectiveAppliedAt, localUpdatedAt: effectiveAppliedAt, dirty: false, deviceId, lastError: '' }
            });
          } else {
            await chrome.storage.local.set({
              [DRIVE_KEYS.META]: { ...meta, fileId, lastSyncAt: nowIso, dirty: false, deviceId, lastError: '' }
            });
          }
        }
      }
    }

    const finalInsights = mergedInsights;
    const finalAssistFeatures = appliedData ? appliedData.assistChannelFeatures : null;
    const finalAssistScanResults = appliedData ? appliedData.assistScanResults : null;
    const finalAssistAiResults = appliedData ? appliedData.assistAiResults : null;
    const finalClearedMap = appliedData ? appliedData.assistClearedMap : null;

    if (mergedTags && typeof mergedTags === 'object') {
      await chrome.storage.local.set({ [TAG_STORE_KEY]: mergedTags }).catch(() => {});
    }
    if (finalInsights && typeof finalInsights === 'object') {
      await chrome.storage.local.set({ tubeFolio_channel_insights: finalInsights }).catch(() => {});
    }
    if (finalAssistFeatures && typeof finalAssistFeatures === 'object') {
      await chrome.storage.local.set({ tubeFolio_assist_channel_features: finalAssistFeatures }).catch(() => {});
    }
    if (finalAssistScanResults && typeof finalAssistScanResults === 'object') {
      await chrome.storage.local.set({ tubeFolio_assist_scan_results: finalAssistScanResults }).catch(() => {});
    }
    if (finalAssistAiResults && typeof finalAssistAiResults === 'object') {
      await chrome.storage.local.set({ tubeFolio_assist_ai_results: finalAssistAiResults }).catch(() => {});
    }
    if (finalClearedMap && typeof finalClearedMap === 'object') {
      await chrome.storage.local.set({ tubeFolio_assist_cleared_map: finalClearedMap }).catch(() => {});
    }

    return {
      success: true,
      actionTaken,
      data: appliedData,
      lastSyncAt: nowIso
    };
  } catch (err) {
    await chrome.storage.local.set({
      [DRIVE_KEYS.META]: { ...meta, lastError: err.message || '同期エラー' }
    }).catch(() => {});
    return { success: false, error: err.message || '同期エラー' };
  }
}

// コンテキストメニュークリック時の挙動 (YouTube動画の自動保存)
if (chrome.contextMenus && chrome.contextMenus.onClicked) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'add-to-tubefolio') {
      const targetUrl = info.linkUrl || info.pageUrl || '';
      const idMatch = targetUrl.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);

      if (idMatch) {
        const videoId = idMatch[1];
        const videoTitle = tab && tab.title ? tab.title.replace(' - YouTube', '') : '追加されたYouTube動画';

        chrome.storage.local.get(['tubeFolio_custom_videos', DRIVE_KEYS.SNAPSHOT, DRIVE_KEYS.META, DRIVE_KEYS.AUTH], (result) => {
          const list = (result && result.tubeFolio_custom_videos) || [];
          list.unshift({
            id: videoId,
            title: videoTitle,
            channel: 'Web Import',
            category: 'architecture',
            addedAt: new Date().toISOString()
          });
          const nowIso = new Date().toISOString();
          const prevSnap = (result && result[DRIVE_KEYS.SNAPSHOT]) || { data: {} };
          const nextData = normalizeSyncData({ ...(prevSnap.data || {}), customVideos: list });
          const prevMeta = (result && result[DRIVE_KEYS.META]) || {};
          const auth = (result && result[DRIVE_KEYS.AUTH]) || {};
          chrome.storage.local.set({
            tubeFolio_custom_videos: list,
            [DRIVE_KEYS.SNAPSHOT]: { updatedAt: nowIso, data: nextData },
            [DRIVE_KEYS.META]: { ...prevMeta, localUpdatedAt: nowIso, dirty: true }
          }, () => {
            if (auth.connected) {
              performDriveSync({ mode: 'push', localData: nextData, localUpdatedAt: nowIso, interactive: false }).catch(() => {});
            }
          });
        });
      }
    }
  });
}
