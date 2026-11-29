// =================================================================
// TubeFolio - YouTube Tab Content Script
// ユーザーがYouTubeを開いている際に、リアルタイムなおすすめ動画を自動抽出して同期
// =================================================================

function extractHomeVideos() {
  try {
    // ショート動画セクション (ytd-rich-section-renderer) を除外した通常の動画カードを取得
    const cards = document.querySelectorAll('ytd-rich-item-renderer:not(ytd-rich-section-renderer ytd-rich-item-renderer)');
    const videos = [];
    const seen = new Set();

    cards.forEach(card => {
      if (videos.length >= 16) return;

      const titleEl = card.querySelector('#video-title, #video-title-link, yt-formatted-string#video-title');
      const channelEl = card.querySelector('ytd-channel-name #text, #channel-name, ytd-channel-name a, #byline');
      const linkEl = card.querySelector('a#thumbnail, a#video-title-link');
      const timeEl = card.querySelector('ytd-thumbnail-overlay-time-status-renderer, #time-status, badge-shape-wiz__text');
      const imgEl = card.querySelector('img.yt-core-image, a#thumbnail img');

      if (titleEl && linkEl) {
        const href = linkEl.getAttribute('href') || '';
        const m = href.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
        if (m && !seen.has(m[1])) {
          const vid = m[1];
          seen.add(vid);

          const title = (titleEl.textContent || titleEl.getAttribute('title') || '').trim();
          const channel = (channelEl ? (channelEl.textContent || '') : 'YouTube Creator').trim();
          const duration = (timeEl ? (timeEl.textContent || '') : '10:00').trim();
          let thumbnail = imgEl ? (imgEl.src || '') : '';
          if (!thumbnail || thumbnail.startsWith('data:')) {
            thumbnail = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
          }

          if (title) {
            videos.push({
              id: vid,
              title: title,
              channel: channel || 'YouTube Creator',
              duration: duration || '10:00',
              thumbnail: thumbnail,
              category: 'recommended',
              isRecommended: true
            });
          }
        }
      }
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
