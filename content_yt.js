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
    const timeRegex = /(?:\d+\s*(?:秒|分|時間|日|週間|か月|ヶ月|年)前|\d+\s*(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s*ago|ライブ|LIVE|配信中|視聴中|watching|ストリーム配信|Streamed)/i;

    cards.forEach(card => {
      if (videos.length >= 24) return;

      const linkEl = card.querySelector('a[href*="/watch?v="]');
      if (!linkEl) return;
      const href = linkEl.getAttribute('href') || '';
      const m = href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
      if (!m || seen.has(m[1])) return;

      const titleEl = card.querySelector('h3 a, a.yt-lockup-metadata-view-model-wiz__title, a.yt-lockup-metadata-view-model__title, #video-title, #video-title-link, yt-formatted-string#video-title');
      const imgEl = card.querySelector('img.yt-core-image, a#thumbnail img');

      const vid = m[1];
      const title = titleEl ? (titleEl.textContent || titleEl.getAttribute('title') || '').trim() : '';
      if (!title) return;

      // 本物のチャンネル名を抽出 (新旧UI両対応)
      let channel = '';
      const chEl = card.querySelector('ytd-channel-name #text, #channel-name, ytd-channel-name a, .yt-content-metadata-view-model__metadata-row a, .yt-content-metadata-view-model-wiz__metadata-row a, a[href^="/@"], a[href^="/channel/"], a[href^="/c/"], a[href^="/user/"]');
      if (chEl && chEl !== linkEl && chEl !== titleEl) {
        channel = (chEl.textContent || '').trim();
      }
      if (!channel) {
        const metaRow = card.querySelector('.yt-content-metadata-view-model__metadata-row, .yt-content-metadata-view-model-wiz__metadata-row, #byline-container, #byline');
        if (metaRow) {
          channel = (metaRow.textContent || '').split(/[•·\n]/)[0].trim();
        }
      }

      // 本物の再生時間 (またはライブ表示) を抽出
      let duration = '';
      const timeCandidates = card.querySelectorAll('badge-shape, yt-thumbnail-badge-view-model, ytd-thumbnail-overlay-time-status-renderer, #time-status, [class*="badge-shape"], span.yt-core-attributed-string');
      for (const el of timeCandidates) {
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (/^(?:\d{1,2}:)?\d{1,2}:\d{2}$/.test(txt) || /^(?:ライブ|LIVE|配信中)$/i.test(txt)) {
          duration = txt;
          break;
        }
      }
      // aria-label からのフォールバック抽出 (例: "12 分 34 秒" -> "12:34")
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

      // 公開経過時間 (例: "2時間前", "3日前") を抽出
      let publishedText = '';
      const metaSpans = card.querySelectorAll('#metadata-line span, .yt-content-metadata-view-model__metadata-text, .yt-content-metadata-view-model-wiz__metadata-text, span.inline-metadata-item');
      for (const sp of metaSpans) {
        const txt = (sp.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt && timeRegex.test(txt)) {
          publishedText = txt;
          break;
        }
      }

      seen.add(vid);
      let thumbnail = imgEl ? (imgEl.src || '') : '';
      if (!thumbnail || thumbnail.startsWith('data:')) {
        thumbnail = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
      }

      videos.push({
        id: vid,
        title: title,
        channel: channel || 'YouTube',
        duration: duration,
        publishedText: publishedText,
        thumbnail: thumbnail,
        category: 'recommended',
        isRecommended: true
      });
    });

    // ショート動画カードも抽出 (最大12本)
    let shortCount = 0;
    const shortCards = document.querySelectorAll('ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytd-reel-item-renderer, ytd-rich-section-renderer a[href*="/shorts/"]');
    shortCards.forEach(node => {
      if (videos.length >= 36 || shortCount >= 12) return;
      const linkEl = node.tagName === 'A' ? node : node.querySelector('a[href*="/shorts/"]');
      if (!linkEl) return;
      const href = linkEl.getAttribute('href') || '';
      const sm = href.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
      if (!sm || seen.has(sm[1])) return;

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

      seen.add(sm[1]);
      shortCount++;
      videos.push({
        id: sm[1],
        title: title,
        channel: 'YouTube Shorts',
        duration: 'ショート',
        publishedText: '',
        viewsText: viewsText,
        thumbnail: thumb,
        category: 'recommended',
        isRecommended: true,
        isShort: true
      });
    });

    // ページ上部のトピックフィルターチップを抽出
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

    if (videos.length > 0) {
      chrome.runtime.sendMessage({
        action: 'SAVE_YOUTUBE_RECOMMENDED_FEED',
        videos: videos,
        chips: chips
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

  // 視聴動画の裏タグ & コメント欄・概要欄ハッシュタグ収集
  let lastCollectedTagSignature = '';
  function collectWatchedVideoTags() {
    try {
      const path = window.location.pathname || '';
      let videoId = '';
      if (path === '/watch') {
        const m = (window.location.search || '').match(/[?&]v=([a-zA-Z0-9_-]{11})/);
        if (m) videoId = m[1];
      } else if (path.startsWith('/shorts/')) {
        const sm = path.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
        if (sm) videoId = sm[1];
      }
      if (!videoId) return;

      const metaTagsSet = new Set();
      const metaEl = document.querySelector('meta[name="keywords"]');
      if (metaEl && metaEl.content) {
        metaEl.content.split(',').forEach(t => {
          const clean = t.trim();
          if (clean && clean.length <= 50) metaTagsSet.add(clean);
        });
      }

      // ページ内スクリプトの videoDetails.keywords から裏タグを抽出
      const scripts = document.querySelectorAll('script');
      for (const sc of scripts) {
        const txt = sc.textContent || '';
        if (!txt.includes('"keywords":[')) continue;
        const km = txt.match(/"keywords":\s*(\[[^\]]*\])/);
        if (km) {
          try {
            const arr = JSON.parse(km[1]);
            if (Array.isArray(arr)) {
              arr.forEach(t => {
                const clean = String(t || '').trim();
                if (clean && clean.length <= 50) metaTagsSet.add(clean);
              });
            }
          } catch (_) {}
          break;
        }
      }

      // コメント欄・概要欄からハッシュタグを抽出
      const commentTagsSet = new Set();
      const hashRe = /#([^\s#「」『』()（）【】、。,.\n\r]{1,40})/g;
      const textNodes = document.querySelectorAll(
        'ytd-comment-thread-renderer #content-text, ytd-expander #content-text, #description a[href*="/hashtag/"], ytd-comment-thread-renderer a[href*="/hashtag/"]'
      );
      textNodes.forEach(el => {
        const txt = (el.textContent || '').trim();
        if (!txt) return;
        let hm;
        while ((hm = hashRe.exec(txt)) !== null) {
          const tag = (hm[1] || '').trim();
          if (tag && tag.length >= 1 && tag.length <= 40) {
            commentTagsSet.add(tag);
          }
        }
      });

      const metaTags = Array.from(metaTagsSet);
      const commentTags = Array.from(commentTagsSet);
      if (metaTags.length === 0 && commentTags.length === 0) return;

      const sig = `${videoId}:${metaTags.length}:${commentTags.length}`;
      if (sig === lastCollectedTagSignature) return;
      lastCollectedTagSignature = sig;

      const titleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1.title yt-formatted-string, #title h1');
      const title = (titleEl && titleEl.textContent ? titleEl.textContent.trim() : '') || document.title.replace(/\s*-\s*YouTube$/, '').trim();
      const chEl = document.querySelector('ytd-watch-metadata ytd-channel-name #text, ytd-channel-name a');
      const channel = chEl && chEl.textContent ? chEl.textContent.trim() : '';

      chrome.runtime.sendMessage({
        action: 'SAVE_COLLECTED_VIDEO_TAGS',
        videoId,
        title,
        channel,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        metaTags,
        commentTags
      }, () => {
        if (chrome.runtime.lastError) {}
      });
    } catch (e) {}
  }

  let lastWatchedHref = window.location.href;
  const scheduleTagCollection = () => {
    setTimeout(collectWatchedVideoTags, 2500);
    setTimeout(collectWatchedVideoTags, 7000);
  };
  scheduleTagCollection();
  window.addEventListener('yt-navigate-finish', scheduleTagCollection);
  setInterval(() => {
    if (window.location.href !== lastWatchedHref) {
      lastWatchedHref = window.location.href;
      lastCollectedTagSignature = '';
      scheduleTagCollection();
    }
  }, 2000);
}
