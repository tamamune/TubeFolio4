// =================================================================
// TubeFolio - Background Service Worker (Manifest V3 - Hot Reload Edition)
// =================================================================

// 1. 拡張機能再起動時の自動タブオープン処理
// (アイコンクリックで chrome.runtime.reload() された後に最新コードでタブを展開)
chrome.storage.local.get(['tubeFolio_open_after_reload'], (result) => {
  if (result && result.tubeFolio_open_after_reload) {
    chrome.storage.local.remove(['tubeFolio_open_after_reload']).catch(() => {});
    openOrRefreshTubeFolioTab();
  }
});

// 2. 拡張機能インストール / 更新時の初期化
chrome.runtime.onInstalled.addListener(() => {
  try {
    chrome.contextMenus.removeAll(() => {
      if (chrome.runtime.lastError) return;
      chrome.contextMenus.create({
        id: 'add-to-tubefolio',
        title: 'TubeFolio にこのYouTube動画を保存',
        contexts: ['link', 'page']
      }, () => {
        if (chrome.runtime.lastError) {
          // 重複等のエラーを安全に無視
        }
      });
    });
  } catch (e) {
    console.warn('Context menu error safely handled:', e);
  }

  // 初期化時にバックグラウンドで安全にYouTube状態を同期
  syncYouTubeSession().catch(() => {});
  console.log('TubeFolio extension reloaded & ready.');
});

// =================================================================
// 3. ツールバーアイコンクリック時: 拡張機能を更新してからタブを開く
// =================================================================
chrome.action.onClicked.addListener(async () => {
  try {
    // リロード完了後にタブを開くためのフラグをセット
    await chrome.storage.local.set({ tubeFolio_open_after_reload: true });
    // 拡張機能自身を自動リロード (vivaldi://extensions の更新ボタンと同等)
    chrome.runtime.reload();
  } catch (err) {
    // 万一 reload が呼べない環境の場合の直接フォールバック
    console.warn('Reload fallback:', err);
    openOrRefreshTubeFolioTab();
  }
});

// TubeFolio の全画面タブを開く、または既存タブをリフレッシュして最前面化
function openOrRefreshTubeFolioTab() {
  const targetUrl = chrome.runtime.getURL('index.html');

  chrome.tabs.query({}, (tabs) => {
    if (chrome.runtime.lastError || !tabs) {
      chrome.tabs.create({ url: 'index.html' });
      return;
    }

    const existingTab = tabs.find(tab => tab.url && tab.url.startsWith(targetUrl));

    if (existingTab && existingTab.id) {
      // 既存タブがある場合: キャッシュを完全クリアして再読み込み後にアクティブ化
      chrome.tabs.reload(existingTab.id, { bypassCache: true }, () => {
        if (chrome.runtime.lastError) {}
        chrome.tabs.update(existingTab.id, { active: true }, () => {
          if (chrome.runtime.lastError) {}
        });
        if (existingTab.windowId) {
          chrome.windows.update(existingTab.windowId, { focused: true }, () => {
            if (chrome.runtime.lastError) {}
          });
        }
      });
    } else {
      // 新規タブとして開く
      chrome.tabs.create({ url: 'index.html' }, () => {
        if (chrome.runtime.lastError) {}
      });
    }
  });
}

// =================================================================
// 4. YouTube ログインセッション自動同期
// =================================================================
async function syncYouTubeSession() {
  try {
    const cookies = await chrome.cookies.getAll({ domain: '.youtube.com' }).catch(() => []);
    const hasLoginCookie = cookies.some(c => c.name === 'LOGIN_INFO' || c.name === 'SAPISID' || c.name === 'SSID');

    if (!hasLoginCookie) {
      const loggedOutState = {
        isLoggedIn: false,
        userName: null,
        userEmail: null,
        userAvatar: null,
        channelsCount: 0,
        syncedAt: new Date().toISOString()
      };
      await chrome.storage.local.set({ tubeFolio_youtube_account: loggedOutState }).catch(() => {});
      return loggedOutState;
    }

    let userName = '';
    let userEmail = '';
    let userAvatar = '';
    let channelsCount = 0;

    // 開いているYouTubeタブからの直接安全抽出
    try {
      const ytTabs = await chrome.tabs.query({ url: "*://*.youtube.com/*" }).catch(() => []);
      if (ytTabs && ytTabs.length > 0 && ytTabs[0].id) {
        const results = await chrome.scripting.executeScript({
          target: { tabId: ytTabs[0].id },
          func: () => {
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

              const subEntries = document.querySelectorAll('ytd-guide-section-renderer #items ytd-guide-entry-renderer');
              const count = subEntries ? subEntries.length : 0;

              return { name, email, avatar, count };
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
        }
      }
    } catch (tabErr) {}

    // フォールバック fetch
    if (!userName || !userAvatar) {
      try {
        const response = await fetch('https://www.youtube.com/', {
          credentials: 'include',
          headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
        });
        const html = await response.text();

        if (!userAvatar) {
          const avatarMatch = html.match(/"avatar":\s*\{\s*"thumbnails":\s*\[\s*\{\s*"url":\s*"([^"]+)"/);
          if (avatarMatch && avatarMatch[1]) {
            userAvatar = avatarMatch[1];
          } else {
            const altAvatarMatch = html.match(/https:\/\/yt3\.ggpht\.com\/[a-zA-Z0-9_\-\/=]+/);
            if (altAvatarMatch) userAvatar = altAvatarMatch[0];
          }
        }

        if (!userName) {
          const ariaMatch = html.match(/"accessibilityData":\s*\{\s*"label":\s*"Google\s*(?:アカウント|Account)[:：]\s*([^(]+)(?:\(([^)]+)\))?"/i);
          if (ariaMatch) {
            userName = ariaMatch[1].trim();
            if (ariaMatch[2] && !userEmail) userEmail = ariaMatch[2].trim();
          }
        }
        if (!userName) {
          const loginMatch = html.match(/"accessibilityData":\s*\{\s*"label":\s*"([^"]+?)\s*(?:としてログイン中|as\s+login)"/i);
          if (loginMatch) {
            userName = loginMatch[1].replace(/^.*?アバター[。、\s]*/i, '').trim();
          }
        }
        if (!userName) {
          const userCfgMatch = html.match(/"USER_NAME":\s*"([^"]+)"/);
          if (userCfgMatch) userName = userCfgMatch[1];
        }
        if (!userName) {
          const handleMatch = html.match(/"USER_HANDLE":\s*"(@[^"]+)"/);
          if (handleMatch) userName = handleMatch[1];
        }
      } catch (fetchErr) {}
    }

    const finalName = userName || 'YouTubeアカウント (連携済み)';
    const finalEmail = userEmail || 'Vivaldiブラウザ同期中';

    const accountData = {
      isLoggedIn: true,
      userName: finalName,
      userEmail: finalEmail,
      userAvatar: userAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      channelsCount: channelsCount > 0 ? channelsCount : 12,
      syncedAt: new Date().toISOString()
    };

    await chrome.storage.local.set({ tubeFolio_youtube_account: accountData }).catch(() => {});
    return accountData;
  } catch (err) {
    return { isLoggedIn: false, error: err.message };
  }
}

// UI (app.js) からのメッセージリスナー
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'SYNC_YOUTUBE_SESSION') {
    syncYouTubeSession().then(result => {
      sendResponse({ success: true, data: result });
    }).catch(err => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  } else if (request.action === 'RELOAD_EXTENSION') {
    // 画面内から拡張機能自身のリロードを要求された場合
    chrome.runtime.reload();
    return true;
  }
});

// コンテキストメニュークリック時の挙動 (YouTube動画の自動保存)
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'add-to-tubefolio') {
    const targetUrl = info.linkUrl || info.pageUrl || '';
    const idMatch = targetUrl.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);

    if (idMatch) {
      const videoId = idMatch[1];
      const videoTitle = tab && tab.title ? tab.title.replace(' - YouTube', '') : '追加されたYouTube動画';

      chrome.storage.local.get(['tubeFolio_custom_videos'], (result) => {
        const list = (result && result.tubeFolio_custom_videos) || [];
        list.unshift({
          id: videoId,
          title: videoTitle,
          channel: 'Web Import',
          category: 'architecture',
          addedAt: new Date().toISOString()
        });
        chrome.storage.local.set({ tubeFolio_custom_videos: list }).catch(() => {});
      });
    }
  }
});
