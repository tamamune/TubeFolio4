// =================================================================
// TubeFolio - Background Service Worker (Manifest V3 - Full Tab Edition)
// =================================================================

// 拡張機能インストール時の初期化
chrome.runtime.onInstalled.addListener(() => {
  // 右クリックコンテキストメニューの登録
  chrome.contextMenus.create({
    id: 'add-to-tubefolio',
    title: 'TubeFolio にこのYouTube動画を保存',
    contexts: ['link', 'page']
  });

  console.log('TubeFolio extension installed successfully.');
});

// ツールバーのアイコンクリック時: 通常の全画面新規タブで開く
chrome.action.onClicked.addListener(() => {
  const targetUrl = chrome.runtime.getURL('index.html');

  // すでに開いている TubeFolio タブがあるか探す
  chrome.tabs.query({}, (tabs) => {
    const existingTab = tabs.find(tab => tab.url && tab.url.startsWith(targetUrl));
    if (existingTab && existingTab.id) {
      // 既存のタブを前面にアクティブ化
      chrome.tabs.update(existingTab.id, { active: true });
      if (existingTab.windowId) {
        chrome.windows.update(existingTab.windowId, { focused: true });
      }
    } else {
      // なければ新しいタブとして全画面で開く
      chrome.tabs.create({ url: 'index.html' });
    }
  });
});

// コンテキストメニュークリック時の挙動
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'add-to-tubefolio') {
    const targetUrl = info.linkUrl || info.pageUrl || '';
    const idMatch = targetUrl.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);

    if (idMatch) {
      const videoId = idMatch[1];
      const videoTitle = tab ? tab.title.replace(' - YouTube', '') : '追加されたYouTube動画';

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
