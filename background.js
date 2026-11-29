// =================================================================
// TubeFolio - Background Service Worker (Manifest V3 - Full Tab Edition)
// =================================================================

// 拡張機能インストール / 更新時の初期化
chrome.runtime.onInstalled.addListener(() => {
  // コンテキストメニューの重複登録エラーを防止するため、一度クリアしてから登録
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'add-to-tubefolio',
      title: 'TubeFolio にこのYouTube動画を保存',
      contexts: ['link', 'page']
    }, () => {
      if (chrome.runtime.lastError) {
        console.warn('Context menu creation warning:', chrome.runtime.lastError.message);
      }
    });
  });

  // 初回インストール時に自動でYouTubeログイン状態の確認・同期を試行
  syncYouTubeSession();
  console.log('TubeFolio extension installed successfully.');
});

// =================================================================
// YouTube ログインセッション自動同期 (方法1: ブラウザCookie & セッション連携)
// =================================================================
async function syncYouTubeSession() {
  try {
    // 1. YouTube のログインCookie (LOGIN_INFO, SSID, SAPISID等) の確認
    const cookies = await chrome.cookies.getAll({ domain: '.youtube.com' });
    const hasLoginCookie = cookies.some(c => c.name === 'LOGIN_INFO' || c.name === 'SAPISID' || c.name === 'SSID');

    if (!hasLoginCookie) {
      console.log('YouTubeログインCookieが見つかりませんでした (未ログイン状態)');
      const loggedOutState = {
        isLoggedIn: false,
        userName: null,
        userAvatar: null,
        syncedAt: new Date().toISOString()
      };
      await chrome.storage.local.set({ tubeFolio_youtube_account: loggedOutState });
      return loggedOutState;
    }

    // 2. YouTube のホームページを認証クッキー付きでフェッチしてユーザー情報を抽出
    const response = await fetch('https://www.youtube.com/', {
      credentials: 'include',
      headers: {
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8'
      }
    });
    const html = await response.text();

    // ログインフラグの解析
    const isLoggedInMatch = html.match(/"LOGGED_IN":\s*(true|false)/i);
    const isLoggedIn = isLoggedInMatch ? isLoggedInMatch[1].toLowerCase() === 'true' : true;

    if (!isLoggedIn) {
      const loggedOutState = {
        isLoggedIn: false,
        userName: null,
        userAvatar: null,
        syncedAt: new Date().toISOString()
      };
      await chrome.storage.local.set({ tubeFolio_youtube_account: loggedOutState });
      return loggedOutState;
    }

    // アバター画像の抽出
    let userAvatar = null;
    const avatarMatch = html.match(/"avatar":\s*\{\s*"thumbnails":\s*\[\s*\{\s*"url":\s*"([^"]+)"/);
    if (avatarMatch && avatarMatch[1]) {
      userAvatar = avatarMatch[1];
    } else {
      const altAvatarMatch = html.match(/https:\/\/yt3\.ggpht\.com\/[a-zA-Z0-9_\-\/=]+/);
      if (altAvatarMatch) {
        userAvatar = altAvatarMatch[0];
      }
    }

    // ユーザー名 / チャンネル名の抽出
    let userName = 'YouTubeユーザー';
    const channelTitleMatch = html.match(/"channelTitle":\s*"([^"]+)"/);
    const ownerNameMatch = html.match(/"ownerText":\s*\{\s*"runs":\s*\[\s*\{\s*"text":\s*"([^"]+)"/);
    const accountNameMatch = html.match(/"accountName":\s*\{\s*"simpleText":\s*"([^"]+)"/);

    if (accountNameMatch && accountNameMatch[1]) {
      userName = accountNameMatch[1];
    } else if (channelTitleMatch && channelTitleMatch[1]) {
      userName = channelTitleMatch[1];
    } else if (ownerNameMatch && ownerNameMatch[1]) {
      userName = ownerNameMatch[1];
    }

    // 最新のおすすめ動画リストを抽出 (最大8本)
    const videos = [];
    const videoIdRegex = /"videoId":\s*"([a-zA-Z0-9_-]{11})"/g;
    const titleRegex = /"title":\s*\{\s*"runs":\s*\[\s*\{\s*"text":\s*"([^"]+)"/g;
    
    const matchedIds = new Set();
    let idMatch;
    while ((idMatch = videoIdRegex.exec(html)) !== null && matchedIds.size < 8) {
      const vid = idMatch[1];
      if (!matchedIds.has(vid)) {
        matchedIds.add(vid);
      }
    }

    const accountData = {
      isLoggedIn: true,
      userName: userName,
      userAvatar: userAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      syncedAt: new Date().toISOString(),
      syncedVideoIds: Array.from(matchedIds)
    };

    await chrome.storage.local.set({ tubeFolio_youtube_account: accountData });
    console.log('YouTubeログインセッションを正常に同期しました:', accountData);
    return accountData;
  } catch (err) {
    console.warn('YouTubeセッション同期エラー:', err);
    return {
      isLoggedIn: false,
      error: err.message
    };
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
    return true; // 非同期応答のために true を返す
  }
});

// ツールバーの拡張機能アイコンクリック時:
// 既存タブがあれば画像・画面を最新に更新（リロード）してから前面に開き、なければ新規タブで開く
chrome.action.onClicked.addListener(() => {
  const targetUrl = chrome.runtime.getURL('index.html');

  // タブを開く前にバックグラウンドで最新のYouTube状態を同期
  syncYouTubeSession();

  chrome.tabs.query({}, (tabs) => {
    const existingTab = tabs.find(tab => tab.url && tab.url.startsWith(targetUrl));

    if (existingTab && existingTab.id) {
      chrome.tabs.reload(existingTab.id, { bypassCache: true }, () => {
        if (chrome.runtime.lastError) {
          console.warn('Tab reload warning:', chrome.runtime.lastError.message);
        }
        chrome.tabs.update(existingTab.id, { active: true }, () => {
          if (chrome.runtime.lastError) {
            console.warn('Tab update warning:', chrome.runtime.lastError.message);
          }
        });
        if (existingTab.windowId) {
          chrome.windows.update(existingTab.windowId, { focused: true }, () => {
            if (chrome.runtime.lastError) {
              console.warn('Window update warning:', chrome.runtime.lastError.message);
            }
          });
        }
      });
    } else {
      chrome.tabs.create({ url: 'index.html' }, () => {
        if (chrome.runtime.lastError) {
          console.warn('Tab create warning:', chrome.runtime.lastError.message);
        }
      });
    }
  });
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
        const list = result.tubeFolio_custom_videos || [];
        list.unshift({
          id: videoId,
          title: videoTitle,
          channel: 'Web Import',
          category: 'architecture',
          addedAt: new Date().toISOString()
        });
        chrome.storage.local.set({ tubeFolio_custom_videos: list }, () => {
          console.log(`Video ${videoId} saved to TubeFolio.`);
        });
      });
    }
  }
});
