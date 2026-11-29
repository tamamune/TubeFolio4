// =================================================================
// TubeFolio - YouTube Tab Content Script
// ユーザーがYouTubeを開いている際に、リアルタイムなおすすめ動画を自動抽出して同期
// =================================================================

function extractHomeVideos() {
  try {
    // YouTubeホーム画面のみを対象にする
    if (window.location.pathname !== '/' && window.location.pathname !== '') return;

    // ショート動画セクション (ytd-rich-section-renderer) を除外した通常の動画カードを取得
    const cards = document.querySelectorAll('ytd-rich-item-renderer:not(ytd-rich-section-renderer ytd-rich-item-renderer)');
    const videos = [];
    const seen = new Set();

    cards.forEach(card => {
      if (videos.length >= 24) return;

      const linkEl = card.querySelector('a[href*="/watch?v="]');
      if (!linkEl) return;
      const href = linkEl.getAttribute('href') || '';
      const m = href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
      if (!m || seen.has(m[1])) return;

      const titleEl = card.querySelector('h3 a, a.yt-lockup-metadata-view-model-wiz__title, #video-title, #video-title-link, yt-formatted-string#video-title');
      const channelEl = card.querySelector('.yt-content-metadata-view-model-wiz__metadata-row a, .yt-content-metadata-view-model-wiz__metadata-row span, ytd-channel-name #text, #channel-name, ytd-channel-name a, #byline');
      const timeEl = card.querySelector('badge-shape .badge-shape-wiz__text, ytd-thumbnail-overlay-time-status-renderer, #time-status');
      const imgEl = card.querySelector('img.yt-core-image, a#thumbnail img');

      const vid = m[1];
      const title = titleEl ? (titleEl.textContent || titleEl.getAttribute('title') || '').trim() : '';
      if (!title) return;

      seen.add(vid);
      const channel = (channelEl ? (channelEl.textContent || '') : 'YouTube').trim();
      const duration = (timeEl ? (timeEl.textContent || '') : '').trim();
      let thumbnail = imgEl ? (imgEl.src || '') : '';
      if (!thumbnail || thumbnail.startsWith('data:')) {
        thumbnail = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
      }

      videos.push({
        id: vid,
        title: title,
        channel: channel || 'YouTube',
        duration: duration,
        thumbnail: thumbnail,
        category: 'recommended',
        isRecommended: true
      });
    });

    if (videos.length > 0) {
      chrome.runtime.sendMessage({
        action: 'SAVE_YOUTUBE_RECOMMENDED_FEED',
        videos: videos
      }, () => {
        if (chrome.runtime.lastError) {}
      });
    }
  } catch (e) {
    console.warn('TubeFolio Content Script extraction warning:', e);
  }
}

// ページ読み込み完了時およびスクロール時に自動同期
if (window.location.hostname.includes('youtube.com')) {
  // 初回抽出 (DOM構築待ち)
  setTimeout(extractHomeVideos, 1500);
  setTimeout(extractHomeVideos, 3500);

  // 画面スクロールや動的ローディング時に再同期 (スロットル)
  let scrollTimeout = null;
  window.addEventListener('scroll', () => {
    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(extractHomeVideos, 2000);
  }, { passive: true });
}
