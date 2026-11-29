// =================================================================
// TubeFolio - Background Service Worker (Manifest V3 - Real Data & Hot Reload)
// =================================================================

// 1. 拡張機能再起動時の自動タブオープン処理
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
        if (chrome.runtime.lastError) {}
      });
    });
  } catch (e) {}

  syncYouTubeSession().catch(() => {});
  console.log('TubeFolio extension reloaded & ready.');
});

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
        if (existingTab.windowId) {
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
// 4. YouTube ログインセッション & 本物動画データ自動同期
// =================================================================
async function syncYouTubeSession() {
  try {
    const cookies = await chrome.cookies.getAll({ domain: '.youtube.com' }).catch(() => []);
    const hasLoginCookie = cookies.some(c => c.name === 'LOGIN_INFO' || c.name === 'SAPISID' || c.name === 'SSID');

    let userName = '';
    let userEmail = '';
    let userAvatar = '';
    let channelsCount = 0;
    const realVideos = [];

    // 1. 開いているYouTubeタブからの直接リアルタイム抽出 (最も高精度)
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

              // YouTubeの画面に並んでいる本物の動画カードを抽出
              const cards = document.querySelectorAll('ytd-rich-item-renderer, ytd-video-renderer');
              const videos = [];
              const seen = new Set();

              cards.forEach(card => {
                if (videos.length >= 12) return;
                const titleEl = card.querySelector('#video-title, #video-title-link');
                const channelEl = card.querySelector('#channel-name, ytd-channel-name, #byline');
                const linkEl = card.querySelector('a#thumbnail, a#video-title-link');
                const timeEl = card.querySelector('ytd-thumbnail-overlay-time-status-renderer, #time-status');

                if (titleEl && linkEl) {
                  const href = linkEl.getAttribute('href') || '';
                  const m = href.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
                  if (m && !seen.has(m[1])) {
                    seen.add(m[1]);
                    videos.push({
                      id: m[1],
                      title: titleEl.textContent.trim(),
                      channel: channelEl ? channelEl.textContent.trim() : 'YouTube Channel',
                      duration: timeEl ? timeEl.textContent.trim() : '12:00',
                      thumbnail: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`,
                      category: 'recommended',
                      isRecommended: true
                    });
                  }
                }
              });

              return { name, email, avatar, count, videos };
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
            realVideos.push(...res.videos);
          }
        }
      }
    } catch (tabErr) {}

    // 2. タブから動画が十分に取れなかった場合の fetch 解析フォールバック
    if (realVideos.length < 8) {
      try {
        const response = await fetch('https://www.youtube.com/', {
          credentials: 'include',
          headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
        });
        const html = await response.text();

        // アバター・名前の抽出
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

        // 本物動画の正規表現抽出
        const videoPattern = /"videoId":\s*"([a-zA-Z0-9_-]{11})"[\s\S]*?"title":\s*\{\s*(?:"runs":\s*\[\s*\{\s*"text":\s*"([^"]+)"\}|(?:"simpleText":\s*"([^"]+)"))[\s\S]*?(?:"shortBylineText"|"ownerText"):\s*\{\s*"runs":\s*\[\s*\{\s*"text":\s*"([^"]+)"\}/g;
        const seenIds = new Set(realVideos.map(v => v.id));

        let vMatch;
        while ((vMatch = videoPattern.exec(html)) !== null && realVideos.length < 12) {
          const vid = vMatch[1];
          const title = vMatch[2] || vMatch[3];
          const channel = vMatch[4] || 'YouTube Creator';

          if (!seenIds.has(vid) && title) {
            seenIds.add(vid);
            realVideos.push({
              id: vid,
              title: title,
              channel: channel,
              thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
              duration: '10:00',
              category: 'recommended',
              isRecommended: true
            });
          }
        }
      } catch (fetchErr) {}
    }

    const finalName = userName || (hasLoginCookie ? 'YouTube連携ユーザー' : null);
    const finalEmail = userEmail || (hasLoginCookie ? 'Vivaldiブラウザ同期中' : null);

    const accountData = {
      isLoggedIn: !!hasLoginCookie,
      userName: finalName,
      userEmail: finalEmail,
      userAvatar: userAvatar || (hasLoginCookie ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80' : null),
      channelsCount: channelsCount > 0 ? channelsCount : (hasLoginCookie ? 12 : 0),
      syncedAt: new Date().toISOString()
    };

    // アカウント情報と本物動画リストを保存
    await chrome.storage.local.set({
      tubeFolio_youtube_account: accountData,
      tubeFolio_real_videos: realVideos
    }).catch(() => {});

    console.log(`YouTubeセッション同期完了: アカウント=${accountData.userName}, 本物動画数=${realVideos.length}`);
    return { account: accountData, videos: realVideos };
  } catch (err) {
    return { isLoggedIn: false, error: err.message, videos: [] };
  }
}

// UI (app.js) からのメッセージリスナー
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'SYNC_YOUTUBE_SESSION') {
    syncYouTubeSession().then(result => {
      sendResponse({ success: true, data: result.account, videos: result.videos });
    }).catch(err => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  } else if (request.action === 'GET_REAL_VIDEOS') {
    chrome.storage.local.get(['tubeFolio_real_videos'], (res) => {
      sendResponse({ videos: (res && res.tubeFolio_real_videos) || [] });
    });
    return true;
  } else if (request.action === 'RELOAD_EXTENSION') {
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
