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
      // ランタイムエラーを安全に捕捉
      if (chrome.runtime.lastError) {
        console.warn('Context menu creation warning:', chrome.runtime.lastError.message);
      }
    });
  });

  console.log('TubeFolio extension installed successfully.');
});

// ツールバーの拡張機能アイコンクリック時:
// 既存タブがあれば画像・画面を最新に更新（リロード）してから前面に開き、なければ新規タブで開く
chrome.action.onClicked.addListener(() => {
  const targetUrl = chrome.runtime.getURL('index.html');

  chrome.tabs.query({}, (tabs) => {
    const existingTab = tabs.find(tab => tab.url && tab.url.startsWith(targetUrl));

    if (existingTab && existingTab.id) {
      // 既存のTubeFolioタブがある場合:
      // キャッシュをバイパスして画像・画面を最新にリフレッシュ（更新）してからタブを前面表示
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
      // タブがまだ開かれていない場合: 新しい全画面タブとして開く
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
