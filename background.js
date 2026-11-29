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
    const tabVideos = [];
    const seenIds = new Set();

    // 1. 開いているYouTubeタブからの直接リアルタイム抽出 (ホームタブを最優先)
    try {
      const ytTabs = await chrome.tabs.query({ url: "*://*.youtube.com/*" }).catch(() => []);
      if (ytTabs && ytTabs.length > 0) {
        // YouTubeホーム画面を開いているタブを優先的に選択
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

                // 「登録チャンネル」総数を YouTube 同一オリジンから全ページ取得 (800件以上対応)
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

                      // document.cookie から SAPISID 系 Cookie を取得して認証ヘッダを生成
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

                      // sectionListRenderer 全体 (contents[0]だけでなく後続の continuationItemRenderer も含む) を走査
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

                  tabSeen.add(m[1]);
                  videos.push({
                    id: m[1],
                    title: title,
                    channel: channel || 'YouTube',
                    duration: duration,
                    thumbnail: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`,
                    category: 'recommended',
                    isRecommended: true
                  });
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
              res.videos.forEach(v => tabVideos.push(v));
            }
          }
        }
      }
    } catch (tabErr) {}

    // 2. 常に最新のYouTubeホーム (https://www.youtube.com/) をキャッシュ無効で直接fetchし、最新のおすすめ動画を取得
    try {
      const fetchUrl = 'https://www.youtube.com/';
      const response = await fetch(fetchUrl, {
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8' }
      });
      const html = await response.text();

        // ユーザー情報のフォールバック抽出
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

        // ytInitialData から lockupViewModel (新UI) および videoRenderer (旧UI) を再帰抽出
        const pos = html.indexOf('var ytInitialData = ');
        if (pos !== -1) {
          const endScript = html.indexOf(';</script>', pos);
          if (endScript !== -1) {
            const jsonStr = html.substring(pos + 'var ytInitialData = '.length, endScript);
            const data = JSON.parse(jsonStr);

            function extractVideos(obj) {
              if (!obj || typeof obj !== 'object' || realVideos.length >= 24) return;

              // 新UI: lockupViewModel の抽出 (通常動画のみ・ショートやプレイリスト除外)
              if (obj.lockupViewModel && obj.lockupViewModel.contentId) {
                const lv = obj.lockupViewModel;
                const vid = lv.contentId;
                const ctype = lv.contentType || '';
                if (/^[a-zA-Z0-9_-]{11}$/.test(vid) && (!ctype || ctype === 'LOCKUP_CONTENT_TYPE_VIDEO') && !seenIds.has(vid)) {
                  const meta = lv.metadata && lv.metadata.lockupMetadataViewModel;
                  const title = meta && meta.title && meta.title.content ? meta.title.content.trim() : '';
                  let channel = '';
                  const rows = meta && meta.metadata && meta.metadata.contentMetadataViewModel && meta.metadata.contentMetadataViewModel.metadataRows;
                  if (Array.isArray(rows) && rows.length > 0 && rows[0].metadataParts && rows[0].metadataParts[0] && rows[0].metadataParts[0].text) {
                    channel = rows[0].metadataParts[0].text.content || '';
                  }
                  let dur = '';
                  const overlays = lv.contentImage && lv.contentImage.thumbnailViewModel && lv.contentImage.thumbnailViewModel.overlays;
                  if (Array.isArray(overlays)) {
                    for (const ov of overlays) {
                      const badges = ov.thumbnailBottomOverlayViewModel && ov.thumbnailBottomOverlayViewModel.badges;
                      if (Array.isArray(badges) && badges[0] && badges[0].thumbnailBadgeViewModel && badges[0].thumbnailBadgeViewModel.text) {
                        dur = badges[0].thumbnailBadgeViewModel.text;
                        break;
                      }
                    }
                  }
                  if (title) {
                    seenIds.add(vid);
                    realVideos.push({
                      id: vid,
                      title: title,
                      channel: channel || 'YouTube',
                      duration: dur || '',
                      thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
                      category: 'recommended',
                      isRecommended: true
                    });
                  }
                }
              }

              // 旧UI: videoRenderer の抽出
              if (obj.videoRenderer && obj.videoRenderer.videoId) {
                const vr = obj.videoRenderer;
                const vid = vr.videoId;
                let title = '';
                if (vr.title) {
                  if (Array.isArray(vr.title.runs) && vr.title.runs[0]) title = vr.title.runs[0].text;
                  else if (vr.title.simpleText) title = vr.title.simpleText;
                }
                let channel = '';
                const chObj = vr.ownerText || vr.shortBylineText;
                if (chObj && Array.isArray(chObj.runs) && chObj.runs[0]) {
                  channel = chObj.runs[0].text;
                }
                const dur = (vr.lengthText && vr.lengthText.simpleText) || '';

                if (vid && title && !seenIds.has(vid)) {
                  seenIds.add(vid);
                  realVideos.push({
                    id: vid,
                    title: title,
                    channel: channel || 'YouTube',
                    duration: dur,
                    thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
                    category: 'recommended',
                    isRecommended: true
                  });
                }
              }

              // ショート動画棚などはスキップして通常のフィードのみ巡回
              if (Array.isArray(obj)) {
                for (let i = 0; i < obj.length; i++) {
                  if (realVideos.length >= 24) break;
                  extractVideos(obj[i]);
                }
              } else {
                for (const key of Object.keys(obj)) {
                  if (realVideos.length >= 24) break;
                  if (key === 'richSectionRenderer' || key === 'reelShelfRenderer' || key === 'shortsLockupViewModel') continue;
                  extractVideos(obj[key]);
                }
              }
            }

            extractVideos(data);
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

    // 3. タブから登録チャンネル数が取れなかった場合のみ、feed/channels から登録済みチャンネルのみ厳密カウント
    if (hasLoginCookie && channelsCount === 0) {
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

            // SAPISID Cookie から YouTube API 認証用 SAPISIDHASH を生成
            let authHeader = '';
            try {
              const sapisidCookie =
                (await chrome.cookies.get({ url: 'https://www.youtube.com', name: 'SAPISID' })) ||
                (await chrome.cookies.get({ url: 'https://www.youtube.com', name: '__Secure-3PAPISID' }));
              if (sapisidCookie && sapisidCookie.value) {
                const ts = Math.floor(Date.now() / 1000);
                const input = `${ts} ${sapisidCookie.value} https://www.youtube.com`;
                const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(input));
                const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
                authHeader = `SAPISIDHASH ${ts}_${hex}`;
              }
            } catch (e) {}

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

            // sectionListRenderer 全体 (continuationItemRenderer 含む) を対象にする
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

    const storagePayload = { tubeFolio_youtube_account: accountData };
    if (realVideos.length > 0) {
      storagePayload.tubeFolio_real_videos = realVideos;
    }
    await chrome.storage.local.set(storagePayload).catch(() => {});

    console.log(`YouTube同期完了: アカウント=${accountData.userName}, 本物おすすめ動画数=${realVideos.length}`);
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
  } else if (request.action === 'SAVE_YOUTUBE_RECOMMENDED_FEED') {
    // Content Script (YouTubeタブ) から自動抽出された最新おすすめ動画を保存
    if (request.videos && Array.isArray(request.videos) && request.videos.length > 0) {
      chrome.storage.local.set({ tubeFolio_real_videos: request.videos }, () => {
        console.log(`Content Scriptより本物のおすすめ動画 ${request.videos.length} 本を自動同期しました。`);
      });
    }
    sendResponse({ success: true });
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
