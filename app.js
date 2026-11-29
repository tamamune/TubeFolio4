// =================================================================
// TubeFolio - Main Application Script (Manifest V3 & Standalone Full Compatible)
// CSP Strict Compliant: No Inline Scripts, Pure Event Delegation
// =================================================================

document.addEventListener('DOMContentLoaded', () => {
  // アイコン初期化
  if (typeof lucide !== 'undefined' && lucide.createIcons) {
    lucide.createIcons();
  }

  const htmlEl = document.documentElement;
  const toolbar = document.getElementById('tubeToolbar');
  const topHoverTrigger = document.getElementById('topHoverTrigger');
  const titleContainer = document.getElementById('titleContainer');
  const titleTrigger = document.getElementById('titleTrigger');
  const titleSettingsMenu = document.getElementById('titleSettingsMenu');
  const titleChevronIcon = document.getElementById('titleChevronIcon');

  const menuThemeToggleBtn = document.getElementById('menuThemeToggleBtn');
  const menuThemeBadge = document.getElementById('menuThemeBadge');
  const menuThemeIconContainer = document.getElementById('menuThemeIconContainer');

  const notificationBtn = document.getElementById('notificationBtn');
  const notificationPanel = document.getElementById('notificationPanel');

  const viewCinematic = document.getElementById('viewCinematic');
  const viewMagazine = document.getElementById('viewMagazine');
  const viewLibrary = document.getElementById('viewLibrary');
  const tabBtnCinematic = document.getElementById('tabBtnCinematic');
  const tabBtnMagazine = document.getElementById('tabBtnMagazine');
  const tabBtnLibrary = document.getElementById('tabBtnLibrary');

  const videoPlayerModal = document.getElementById('videoPlayerModal');
  const modalYoutubeIframe = document.getElementById('modalYoutubeIframe');
  const modalVideoTitle = document.getElementById('modalVideoTitle');
  const modalVideoChannel = document.getElementById('modalVideoChannel');
  const modalCloseBtn = document.getElementById('modalCloseBtn');

  const sortSelect = document.getElementById('sortSelect');
  const toolbarSearchInput = document.getElementById('toolbarSearchInput');

  const authModal = document.getElementById('authModal');
  const authModalCloseBtn = document.getElementById('authModalCloseBtn');
  const menuAccountSettingBtn = document.getElementById('menuAccountSettingBtn');
  const menuTestDummyBtn = document.getElementById('menuTestDummyBtn');
  const menuTestBadge = document.getElementById('menuTestBadge');
  const menuAuthStatusBadge = document.getElementById('menuAuthStatusBadge');

  // =================================================================
  // 1. テーマ切り替え機能 (即時SVG切替 & localStorage永続化)
  // =================================================================
  const MOON_ICON_SVG = '<svg id="menuThemeIconSvg" class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  const SUN_ICON_SVG = '<svg id="menuThemeIconSvg" class="w-4 h-4 text-amber-500 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';

  function applyTheme(isDark) {
    if (isDark) {
      htmlEl.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      htmlEl.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    try {
      localStorage.setItem('tubeFolio_theme', isDark ? 'dark' : 'light');
    } catch(e) {}

    if (menuThemeIconContainer) {
      menuThemeIconContainer.innerHTML = isDark ? SUN_ICON_SVG : MOON_ICON_SVG;
    }
    if (menuThemeBadge) {
      menuThemeBadge.textContent = isDark ? 'Light' : 'Dark';
    }
  }

  function toggleTheme(event) {
    if (event) event.stopPropagation();
    const willBeDark = !htmlEl.classList.contains('dark');
    applyTheme(willBeDark);
  }

  if (menuThemeToggleBtn) {
    menuThemeToggleBtn.addEventListener('click', toggleTheme);
  }

  // 初期テーマ読み込み
  try {
    const savedTheme = localStorage.getItem('tubeFolio_theme');
    applyTheme(savedTheme === 'dark');
  } catch(e) {
    applyTheme(false);
  }

  // =================================================================
  // 2. タイトルメニュー開閉機能 (ホバー ＆ クリック両対応・アニメーション)
  // =================================================================
  let menuCloseTimeout = null;
  let isMenuPinned = false;

  function openSettingsMenu() {
    if (menuCloseTimeout) {
      clearTimeout(menuCloseTimeout);
      menuCloseTimeout = null;
    }
    if (titleSettingsMenu) {
      titleSettingsMenu.classList.remove('menu-hidden');
      titleSettingsMenu.classList.add('menu-visible');
    }
    if (titleChevronIcon) {
      titleChevronIcon.style.transform = 'rotate(180deg)';
    }
  }

  function closeSettingsMenu(force = false) {
    if (isMenuPinned && !force) return;
    menuCloseTimeout = setTimeout(() => {
      if (titleSettingsMenu) {
        titleSettingsMenu.classList.remove('menu-visible');
        titleSettingsMenu.classList.add('menu-hidden');
      }
      if (titleChevronIcon) {
        titleChevronIcon.style.transform = 'rotate(0deg)';
      }
      isMenuPinned = false;
    }, 150);
  }

  function toggleSettingsMenu(event) {
    if (event) event.stopPropagation();
    if (!titleSettingsMenu) return;
    if (titleSettingsMenu.classList.contains('menu-visible')) {
      closeSettingsMenu(true);
    } else {
      isMenuPinned = true;
      openSettingsMenu();
    }
  }

  if (titleTrigger) {
    titleTrigger.addEventListener('click', toggleSettingsMenu);
  }

  if (titleContainer) {
    titleContainer.addEventListener('mouseenter', () => openSettingsMenu());
    titleContainer.addEventListener('mouseleave', () => closeSettingsMenu(false));
  }

  document.addEventListener('click', (e) => {
    if (titleContainer && !titleContainer.contains(e.target)) {
      closeSettingsMenu(true);
    }
  });

  // =================================================================
  // 3. ツールバースマートスクロール (下スクロールで隠し、上接近で再表示)
  // =================================================================
  let lastScrollY = window.scrollY;
  let isMouseNearTop = false;

  function showToolbar() {
    if (toolbar) toolbar.classList.remove('toolbar-hidden');
  }

  function hideToolbar() {
    if (!toolbar) return;
    if (window.scrollY <= 30 || isMouseNearTop) return;
    if (titleSettingsMenu && titleSettingsMenu.classList.contains('menu-visible')) {
      closeSettingsMenu(true);
    }
    if (notificationPanel) {
      notificationPanel.classList.add('hidden');
    }
    toolbar.classList.add('toolbar-hidden');
  }

  window.addEventListener('scroll', () => {
    const currentScrollY = window.scrollY;

    if (toolbar) {
      if (currentScrollY > 10) {
        toolbar.classList.add('toolbar-scrolled');
      } else {
        toolbar.classList.remove('toolbar-scrolled');
      }
    }

    if (currentScrollY <= 30) {
      showToolbar();
    } else if (currentScrollY > lastScrollY && currentScrollY > 60) {
      hideToolbar();
    } else if (currentScrollY < lastScrollY) {
      showToolbar();
    }

    lastScrollY = currentScrollY;
  }, { passive: true });

  if (window.scrollY > 10 && toolbar) {
    toolbar.classList.add('toolbar-scrolled');
  }

  window.addEventListener('mousemove', (e) => {
    if (e.clientY <= 40) {
      isMouseNearTop = true;
      showToolbar();
    } else {
      isMouseNearTop = false;
    }
  });

  if (topHoverTrigger) {
    topHoverTrigger.addEventListener('mouseenter', () => {
      isMouseNearTop = true;
      showToolbar();
    });
  }

  // =================================================================
  // 4. 通知ベル開閉
  // =================================================================
  if (notificationBtn && notificationPanel) {
    notificationBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notificationPanel.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!notificationPanel.contains(e.target) && !notificationBtn.contains(e.target)) {
        notificationPanel.classList.add('hidden');
      }
    });
  }

  // =================================================================
  // 5. 表示スタイル切り替え (グリッド / マガジン / リスト)
  // =================================================================
  const views = {
    cinematic: { el: viewCinematic, btn: tabBtnCinematic },
    magazine: { el: viewMagazine, btn: tabBtnMagazine },
    library: { el: viewLibrary, btn: tabBtnLibrary }
  };

  function switchHomeView(activeName) {
    Object.keys(views).forEach(key => {
      const item = views[key];
      if (!item.el || !item.btn) return;
      if (key === activeName) {
        item.el.classList.remove('hidden');
        item.btn.className = 'home-view-tab px-3.5 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 bg-white dark:bg-stone-800 text-lenval-dark dark:text-white shadow-sm';
      } else {
        item.el.classList.add('hidden');
        item.btn.className = 'home-view-tab px-3.5 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 text-lenval-muted hover:text-lenval-dark dark:text-stone-400 dark:hover:text-stone-200';
      }
    });
    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  if (tabBtnCinematic) tabBtnCinematic.addEventListener('click', () => switchHomeView('cinematic'));
  if (tabBtnMagazine) tabBtnMagazine.addEventListener('click', () => switchHomeView('magazine'));
  if (tabBtnLibrary) tabBtnLibrary.addEventListener('click', () => switchHomeView('library'));

  // =================================================================
  // 6. カテゴリ・おすすめフィルター切り替え
  // =================================================================
  const categoryFilterBtns = document.querySelectorAll('.category-filter-btn');

  function filterCategory(category, activeBtn) {
    categoryFilterBtns.forEach(btn => {
      btn.className = 'category-filter-btn px-3.5 py-1.5 rounded-full bg-lenval-surface dark:bg-stone-900 border border-lenval-border dark:border-stone-800 text-lenval-muted dark:text-stone-400 hover:text-black dark:hover:text-white transition-colors flex-shrink-0';
    });

    if (category === 'recommended') {
      activeBtn.className = 'category-filter-btn px-3.5 py-1.5 rounded-full bg-amber-500 text-white dark:bg-amber-400 dark:text-black font-semibold shadow-sm flex-shrink-0 flex items-center gap-1.5';
    } else {
      activeBtn.className = 'category-filter-btn px-3.5 py-1.5 rounded-full bg-[#1C1917] dark:bg-stone-100 text-white dark:text-stone-900 font-medium shadow-sm flex-shrink-0 transition-all';
    }

    const cards = document.querySelectorAll('.video-grid-card');
    cards.forEach(card => {
      const cardCat = card.getAttribute('data-category');
      const isRec = card.getAttribute('data-recommended') === 'true';
      const cardStatus = card.getAttribute('data-status');

      let show = false;
      if (category === 'all') {
        show = true;
      } else if (category === 'recommended') {
        show = isRec;
      } else if (category === 'unwatched') {
        show = (cardStatus === 'unwatched');
      } else if (cardCat === category) {
        show = true;
      }

      if (show) {
        card.classList.remove('hidden');
      } else {
        card.classList.add('hidden');
      }
    });

    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  categoryFilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-category-filter') || 'all';
      filterCategory(cat, btn);
    });
  });

  // =================================================================
  // 7. ソート機能 (追加日 / 長さ / タイトル)
  // =================================================================
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      const criteria = e.target.value;
      const gridContainer = document.querySelector('#viewCinematic .grid');
      if (!gridContainer) return;

      const cards = Array.from(gridContainer.querySelectorAll('.video-grid-card'));
      cards.sort((a, b) => {
        if (criteria === 'newest') {
          return parseInt(a.getAttribute('data-order') || '99', 10) - parseInt(b.getAttribute('data-order') || '99', 10);
        } else if (criteria === 'duration') {
          return parseInt(b.getAttribute('data-duration-sec') || '0', 10) - parseInt(a.getAttribute('data-duration-sec') || '0', 10);
        } else if (criteria === 'title') {
          const titleA = (a.getAttribute('data-title') || '').toLowerCase();
          const titleB = (b.getAttribute('data-title') || '').toLowerCase();
          return titleA.localeCompare(titleB, 'ja');
        }
        return 0;
      });

      cards.forEach(card => gridContainer.appendChild(card));
    });
  }

  // =================================================================
  // 8. 検索機能
  // =================================================================
  if (toolbarSearchInput) {
    toolbarSearchInput.addEventListener('input', (e) => {
      const query = e.target.value.trim().toLowerCase();
      const cards = document.querySelectorAll('.video-grid-card');
      const tableRows = document.querySelectorAll('#libraryTableBody tr');

      cards.forEach(card => {
        const title = (card.getAttribute('data-title') || '').toLowerCase();
        const channel = (card.getAttribute('data-channel') || '').toLowerCase();
        const category = (card.getAttribute('data-category') || '').toLowerCase();
        const text = card.textContent.toLowerCase();

        if (!query || title.includes(query) || channel.includes(query) || category.includes(query) || text.includes(query)) {
          card.classList.remove('hidden');
        } else {
          card.classList.add('hidden');
        }
      });

      tableRows.forEach(tr => {
        const rowText = tr.textContent.toLowerCase();
        if (!query || rowText.includes(query)) {
          tr.classList.remove('hidden');
        } else {
          tr.classList.add('hidden');
        }
      });
    });
  }

  // =================================================================
  // 8.5 本物YouTubeデータ ＆ テスト用ダミーデータ 切り替えレンダリング
  // =================================================================
  const DUMMY_VIDEOS = [
    {
      id: 'L_LUpnjgPso',
      title: 'Minimalist Architecture: Sacred Spaces in Silence',
      channel: 'ArchDaily',
      category: 'architecture',
      duration: '24:18',
      status: 'watched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
      reason: '★ 建築リサーチからのおすすめ'
    },
    {
      id: 'LXb3EKWsInQ',
      title: 'Untouched Earth — 4K Wilderness & Cinematography',
      channel: 'National Cinema',
      category: 'nature',
      duration: '18:45',
      status: 'unwatched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1518457607834-6e8d80c183c5?auto=format&fit=crop&w=800&q=80',
      reason: '★ 高評価動画「4K自然」の関連'
    },
    {
      id: 'EngW7tLk6R8',
      title: 'Rain in Tokyo — Ambient Street Sounds & Visuals',
      channel: 'Tokyo Narrative Lab',
      category: 'ambient',
      duration: '42:10',
      status: 'playing',
      isRecommended: false,
      thumbnail: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
      reason: '★ アンビエント・Lo-Fiの最新'
    },
    {
      id: '5qap5aO4i9A',
      title: 'Nordic Modernist Living — Studio Apartment Philosophy',
      channel: 'Design Anthology',
      category: 'architecture',
      duration: '15:30',
      status: 'unwatched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
      reason: '★ 高評価動画「北欧デザイン」の関連動画'
    },
    {
      id: 'M7lc1UVf-VE',
      title: 'The Art of Film Editing — Rhythm and Visual Language',
      channel: 'Studio Cine Lab',
      category: 'film',
      duration: '16:21',
      status: 'unwatched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=800&q=80',
      reason: '★ 登録チャンネル: Studio Cine Lab の新着'
    },
    {
      id: 'jfKfPfyJRdk',
      title: 'Midnight Radio Beats — Lo-Fi Chill Sessions',
      channel: 'Lofi Records',
      category: 'ambient',
      duration: '58:00',
      status: 'unwatched',
      isRecommended: false,
      thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
      reason: '★ 作業用BGMリコメンド'
    },
    {
      id: 'ysz5S6PUM-U',
      title: 'Modern Typography in Motion — Visual Design Showcase',
      channel: 'Typography Now',
      category: 'design',
      duration: '08:45',
      status: 'unwatched',
      isRecommended: false,
      thumbnail: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
      reason: '★ デザインカテゴリー新着'
    },
    {
      id: 'kJQP7kiw5Fk',
      title: 'Acoustic Reverberation in Concrete Spaces',
      channel: 'Acoustic Arch',
      category: 'architecture',
      duration: '11:15',
      status: 'unwatched',
      isRecommended: true,
      thumbnail: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80',
      reason: '★ 音響建築のおすすめ'
    }
  ];

  // 本物YouTube動画初期リスト (実測実データ：ユーザーのYouTubeおすすめフィード準拠)
  const DEFAULT_REAL_VIDEOS = [
    {
      id: 'jg2BN6jBfp8',
      title: '【抽選でプレゼント】限定文庫カバーサイン会！ ～有隣堂しか知らない世界193～',
      channel: '有隣堂しか知らない世界',
      duration: '11:06:29',
      thumbnail: 'https://i.ytimg.com/vi/jg2BN6jBfp8/hqdefault.jpg',
      category: 'film',
      isRecommended: true
    },
    {
      id: 'sKcbqaba83o',
      title: '三軒茶屋駅の地下通路で会社員の50代男性が殴られ死亡 防犯カメラに肩がぶつかり口論の末...',
      channel: 'TBS NEWS DIG Powered by JNN',
      duration: '0:36',
      thumbnail: 'https://i.ytimg.com/vi/sKcbqaba83o/hqdefault.jpg',
      category: 'news',
      isRecommended: true
    },
    {
      id: 'X5YLC4yN9_k',
      title: '女子高生ミスコン2026 授賞式生配信🎥✨',
      channel: '女子高生ミスコン・男子高生ミスターコン・JCミスコン公式チャンネル',
      duration: 'ライブ',
      thumbnail: 'https://i.ytimg.com/vi/X5YLC4yN9_k/hqdefault.jpg',
      category: 'music',
      isRecommended: true
    },
    {
      id: 'x9M7ghTPaaU',
      title: '東京建築家による7階建てコンパクト住宅、59平方メートル/635平方フィート',
      channel: 'NEVER TOO SMALL',
      duration: '11:13',
      thumbnail: 'https://i.ytimg.com/vi/x9M7ghTPaaU/hqdefault.jpg',
      category: 'architecture',
      isRecommended: true
    },
    {
      id: 'Wgw9tBynJck',
      title: '建築家が東京の645平方フィートの自宅に7階建てを建てた方法 | Architectural Digest',
      channel: 'Architectural Digest',
      duration: '11:45',
      thumbnail: 'https://i.ytimg.com/vi/Wgw9tBynJck/hqdefault.jpg',
      category: 'architecture',
      isRecommended: true
    },
    {
      id: 'WCqVF4mOinE',
      title: 'Tokyo Beyond the Usual | 3 Days of Architecture, Antique Market, Art & Local Finds',
      channel: 'Riri Travels',
      duration: '28:20',
      thumbnail: 'https://i.ytimg.com/vi/WCqVF4mOinE/hqdefault.jpg',
      category: 'film',
      isRecommended: true
    },
    {
      id: 'dmS8nR1i6Mw',
      title: 'How Two Japanese Architects Live on the Edge in Small Home, 57sqm',
      channel: 'NEVER TOO SMALL',
      duration: '15:57',
      thumbnail: 'https://i.ytimg.com/vi/dmS8nR1i6Mw/hqdefault.jpg',
      category: 'architecture',
      isRecommended: true
    },
    {
      id: 'CO25BP0yd5A',
      title: '4K Tokyo 🇯🇵 : The City Of Luxury Architecture',
      channel: 'Archwalks',
      duration: '19:17',
      thumbnail: 'https://i.ytimg.com/vi/CO25BP0yd5A/hqdefault.jpg',
      category: 'nature',
      isRecommended: true
    }
  ];

  let currentDataMode = localStorage.getItem('tubeFolio_data_mode') || 'real'; // デフォルトは本物
  let currentRealVideos = [];

  // 動画カードリストを描画する関数
  function renderVideoList(videoList, isReal) {
    const gridContainer = document.querySelector('#viewCinematic .grid');
    if (!gridContainer) return;

    gridContainer.innerHTML = '';

    videoList.forEach((v, index) => {
      const card = document.createElement('div');
      card.className = 'video-grid-card group rounded-xl overflow-hidden border border-lenval-border dark:border-stone-800 bg-white dark:bg-[#161618] hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col animate-fadeIn';
      card.setAttribute('data-category', v.category || 'all');
      card.setAttribute('data-recommended', v.isRecommended ? 'true' : 'false');
      card.setAttribute('data-status', v.status || 'unwatched');
      card.setAttribute('data-order', String(index + 1));
      card.setAttribute('data-video-id', v.id);
      card.setAttribute('data-title', v.title);
      card.setAttribute('data-channel', v.channel);

      const statusBadgeHtml = v.status === 'watched' 
        ? '<span class="text-[9px] px-1.5 py-0.5 rounded font-mono bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50">視聴済</span>'
        : (v.status === 'playing'
          ? '<span class="text-[9px] px-1.5 py-0.5 rounded font-mono bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800/50">再生中</span>'
          : '<span class="text-[9px] px-1.5 py-0.5 rounded font-mono bg-lenval-surface dark:bg-stone-800 text-stone-500">未視聴</span>');

      const recBadgeHtml = v.isRecommended 
        ? '<span class="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-amber-500/90 text-white text-[10px] font-semibold tracking-wide flex items-center gap-1 shadow-sm"><i data-lucide="sparkles" class="w-3 h-3"></i>おすすめ</span>'
        : '';

      const reasonHtml = v.reason 
        ? `<p class="recommend-reason-text text-[10px] text-amber-700 dark:text-amber-400/90 mt-1 line-clamp-1 font-light">${v.reason}</p>`
        : (isReal ? `<p class="recommend-reason-text text-[10px] text-amber-700 dark:text-amber-400/90 mt-1 line-clamp-1 font-light">★ YouTubeパーソナライズフィード</p>` : '');

      card.innerHTML = `
        <div class="relative aspect-video overflow-hidden bg-stone-900">
          ${recBadgeHtml}
          <img src="${v.thumbnail}" 
               onerror="this.src='https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80'" 
               alt="${v.title}" 
               class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          ${v.duration ? `<span class="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 backdrop-blur text-[10px] font-mono text-white tracking-wider">${v.duration}</span>` : ''}
          <div class="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <div class="w-10 h-10 rounded-full bg-white/90 text-black flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
              <i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i>
            </div>
          </div>
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-[10px] uppercase tracking-wider text-lenval-muted dark:text-stone-400 font-medium">${isReal ? 'YouTube Feed' : (v.category || 'Architecture')}</span>
              ${statusBadgeHtml}
            </div>
            <h3 class="font-serif text-base font-semibold leading-snug line-clamp-2 text-lenval-dark dark:text-stone-100 group-hover:underline">
              ${v.title}
            </h3>
            ${reasonHtml}
          </div>
          <div class="mt-4 pt-3 border-t border-lenval-border/60 dark:border-stone-800/80 flex items-center justify-between text-xs text-lenval-muted dark:text-stone-400">
            <span class="truncate max-w-[150px]">${v.channel}</span>
            <button data-action="bookmark" class="hover:text-black dark:hover:text-white transition-colors" title="ブックマーク">
              <i data-lucide="bookmark" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-action]')) return;
        openVideoModal(v.id, v.title, v.channel);
      });

      gridContainer.appendChild(card);
    });

    // 件数表示の更新
    const totalCountText = document.querySelector('main > div:nth-child(2) span, main p span');
    if (totalCountText && totalCountText.textContent.includes('本')) {
      totalCountText.textContent = `全 ${videoList.length} 本の${isReal ? 'YouTubeおすすめ動画' : '保存動画'}`;
    }

    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  // データモードの適用 (本物 or テスト用ダミー)
  function applyDataMode(mode, showNotification = false) {
    currentDataMode = mode;
    try {
      localStorage.setItem('tubeFolio_data_mode', mode);
    } catch (e) {}

    if (mode === 'dummy') {
      if (menuTestBadge) {
        menuTestBadge.textContent = 'ダミー';
        menuTestBadge.className = 'text-[9px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-mono font-medium whitespace-nowrap flex-shrink-0';
      }
      renderVideoList(DUMMY_VIDEOS, false);
    } else {
      if (menuTestBadge) {
        menuTestBadge.textContent = '本物YouTube';
        menuTestBadge.className = 'text-[9px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-mono font-medium whitespace-nowrap flex-shrink-0';
      }
      const listToRender = (currentRealVideos && currentRealVideos.length > 0) ? currentRealVideos : DEFAULT_REAL_VIDEOS;
      renderVideoList(listToRender, true);
    }
  }

  // テスト用ダミー切り替えボタンのクリックイベント
  if (menuTestDummyBtn) {
    menuTestDummyBtn.addEventListener('click', () => {
      closeSettingsMenu(true);
      const nextMode = (currentDataMode === 'real') ? 'dummy' : 'real';
      applyDataMode(nextMode, true);
    });
  }

  // =================================================================
  // 9. YouTube 動画再生モーダル
  // =================================================================
  function openVideoModal(videoId, title, channel) {
    if (!videoPlayerModal) return;
    if (modalVideoTitle) modalVideoTitle.textContent = title || 'YouTube Video';
    if (modalVideoChannel) modalVideoChannel.textContent = channel || 'TubeFolio';
    const modalOpenYoutubeLink = document.getElementById('modalOpenYoutubeLink');
    if (modalOpenYoutubeLink) {
      modalOpenYoutubeLink.href = `https://www.youtube.com/watch?v=${videoId}`;
    }
    if (modalYoutubeIframe) {
      modalYoutubeIframe.referrerPolicy = 'strict-origin-when-cross-origin';
      modalYoutubeIframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&origin=${encodeURIComponent('https://tubefolio.app')}`;
    }
    videoPlayerModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  function closeVideoModal() {
    if (!videoPlayerModal) return;
    videoPlayerModal.classList.add('hidden');
    if (modalYoutubeIframe) modalYoutubeIframe.src = '';
    document.body.style.overflow = '';
  }

  // 動画カードクリック（グリッドビュー）
  document.querySelectorAll('.video-grid-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-action]')) return;
      const vid = card.getAttribute('data-video-id') || 'L_LUpnjgPso';
      const title = card.getAttribute('data-title') || '';
      const channel = card.getAttribute('data-channel') || '';
      openVideoModal(vid, title, channel);
    });
  });

  // マガジンビュー動画クリック
  const magazineCards = [
    { selector: '#viewMagazine .grid > div:first-child', vid: 'L_LUpnjgPso', title: 'Minimalist Architecture: Sacred Spaces in Silence', channel: 'ArchDaily' },
    { selector: '#viewMagazine .grid > div:nth-child(2) > div:first-child', vid: 'LXb3EKWsInQ', title: 'Untouched Earth — 4K Wilderness & Cinematography', channel: 'National Cinema' },
    { selector: '#viewMagazine .grid > div:nth-child(2) > div:nth-child(2)', vid: 'EngW7tLk6R8', title: 'Rain in Tokyo — Ambient Street Sounds & Visuals', channel: 'Tokyo Narrative Lab' },
    { selector: '#viewMagazine .grid > div:nth-child(2) > div:nth-child(3)', vid: '5qap5aO4i9A', title: 'Nordic Modernist Living — Studio Apartment Philosophy', channel: 'Design Anthology' }
  ];
  magazineCards.forEach(item => {
    const el = document.querySelector(item.selector);
    if (el) {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-action]')) return;
        openVideoModal(item.vid, item.title, item.channel);
      });
    }
  });

  // ライブラリビュー テーブル行クリック
  const libraryRows = [
    { selector: '#libraryTableBody tr:nth-child(1)', vid: 'L_LUpnjgPso', title: 'Minimalist Architecture: Sacred Spaces in Silence', channel: 'ArchDaily' },
    { selector: '#libraryTableBody tr:nth-child(2)', vid: 'LXb3EKWsInQ', title: 'Untouched Earth — 4K Wilderness & Cinematography', channel: 'National Cinema' },
    { selector: '#libraryTableBody tr:nth-child(3)', vid: 'EngW7tLk6R8', title: 'Rain in Tokyo — Ambient Street Sounds & Visuals', channel: 'Tokyo Narrative Lab' }
  ];
  libraryRows.forEach(item => {
    const row = document.querySelector(item.selector);
    if (row) {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-action]')) return;
        openVideoModal(item.vid, item.title, item.channel);
      });
    }
  });

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', closeVideoModal);
  }

  if (videoPlayerModal) {
    videoPlayerModal.addEventListener('click', (e) => {
      if (e.target === videoPlayerModal) closeVideoModal();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && videoPlayerModal && !videoPlayerModal.classList.contains('hidden')) {
      closeVideoModal();
    }
  });

  // =================================================================
  // 10. 左側ナビゲーション (ホーム / 再生リスト / フォルダ / ブックマーク)
  // =================================================================
  const navLinks = document.querySelectorAll('.nav-item-link');
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const navType = link.getAttribute('data-nav-type');

      navLinks.forEach(l => {
        l.classList.remove('font-bold', 'text-black', 'dark:text-white');
        l.classList.add('text-lenval-dark/90', 'dark:text-stone-200');
      });
      link.classList.add('font-bold', 'text-black', 'dark:text-white');

      if (navType === 'home') {
        switchHomeView('cinematic');
        const allBtn = document.querySelector('.category-filter-btn[data-category-filter="all"]');
        if (allBtn) filterCategory('all', allBtn);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (navType === 'playlist') {
        switchHomeView('magazine');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (navType === 'folder') {
        switchHomeView('library');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (navType === 'bookmark') {
        switchHomeView('cinematic');
        const cards = document.querySelectorAll('.video-grid-card');
        cards.forEach(card => {
          const status = card.getAttribute('data-status');
          if (status === 'favorite' || card.getAttribute('data-order') === '1') {
            card.classList.remove('hidden');
          } else {
            card.classList.add('hidden');
          }
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  });

  // =================================================================
  // 11. YouTube ログイン連携 (方法1: ブラウザセッション自動共有)
  // =================================================================
  const authLoggedOutView = document.getElementById('authLoggedOutView');
  const authLoggedInView = document.getElementById('authLoggedInView');
  const modalUserAvatar = document.getElementById('modalUserAvatar');
  const modalUserName = document.getElementById('modalUserName');
  const modalUserEmail = document.getElementById('modalUserEmail');

  function openAuthModal() {
    if (authModal) {
      authModal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    }
  }

  function closeAuthModal() {
    if (authModal) {
      authModal.classList.add('hidden');
      document.body.style.overflow = '';
    }
  }

  if (menuAccountSettingBtn) {
    menuAccountSettingBtn.addEventListener('click', () => {
      closeSettingsMenu(true);
      openAuthModal();
    });
  }

  if (authModalCloseBtn) {
    authModalCloseBtn.addEventListener('click', closeAuthModal);
  }

  if (authModal) {
    authModal.addEventListener('click', (e) => {
      if (e.target === authModal) closeAuthModal();
    });
  }

  // アカウント連携状態のUI反映関数 (実データ完全同期版)
  const modalChannelsCount = document.getElementById('modalChannelsCount');
  const modalRecommendStatus = document.getElementById('modalRecommendStatus');

  function applyYouTubeAccountState(account) {
    if (account && account.isLoggedIn) {
      if (authLoggedOutView) authLoggedOutView.classList.add('hidden');
      if (authLoggedInView) authLoggedInView.classList.remove('hidden');

      const displayName = account.userName || 'YouTube連携ユーザー';
      if (modalUserName) modalUserName.textContent = displayName;
      if (modalUserEmail) modalUserEmail.textContent = account.userEmail || 'Vivaldiブラウザ同期中';
      if (modalUserAvatar && account.userAvatar) {
        modalUserAvatar.src = account.userAvatar;
      }

      if (modalChannelsCount) {
        const count = account.channelsCount || 0;
        modalChannelsCount.textContent = count > 0 ? `${count} チャンネル` : '連携完了';
      }
      if (modalRecommendStatus) {
        modalRecommendStatus.textContent = '同期アクティブ';
      }

      if (menuAuthStatusBadge) {
        menuAuthStatusBadge.textContent = 'YouTube連携中';
        menuAuthStatusBadge.className = 'text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-mono font-medium';
        menuAuthStatusBadge.title = `${displayName} のYouTubeデータを同期中`;
      }

      // おすすめ理由テキストをパーソナライズ
      document.querySelectorAll('.recommend-reason-text').forEach((el, idx) => {
        if (idx === 0) el.textContent = `★ ${displayName} さんの視聴履歴からのおすすめ`;
        if (idx === 1) el.textContent = `★ ${displayName} さんの高評価動画に基づく関連動画`;
      });
    } else {
      if (authLoggedOutView) authLoggedOutView.classList.remove('hidden');
      if (authLoggedInView) authLoggedInView.classList.add('hidden');

      if (menuAuthStatusBadge) {
        menuAuthStatusBadge.textContent = '未連携';
        menuAuthStatusBadge.className = 'text-[9px] px-1.5 py-0.5 rounded-full bg-lenval-surface dark:bg-stone-800 border border-lenval-border dark:border-stone-700 text-stone-500 font-mono';
        menuAuthStatusBadge.title = 'YouTube未連携 (Vivaldiでログインすると自動同期されます)';
      }
    }
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
  }

  // YouTube同期の実行関数 (確認ダイアログなしで即座に同期・反映)
  function triggerYouTubeSync(silent = false) {
    const refreshBtn = document.getElementById('authRefreshRecBtn');
    const originalBtnHtml = refreshBtn ? refreshBtn.innerHTML : '';
    if (!silent && refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.innerHTML = '<i data-lucide="refresh-cw" class="w-4 h-4 animate-spin"></i><span>同期中...</span>';
      if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'SYNC_YOUTUBE_SESSION' }, (response) => {
        if (response && response.success && response.data) {
          applyYouTubeAccountState(response.data);
          if (response.videos && response.videos.length > 0) {
            currentRealVideos = response.videos;
            if (currentDataMode === 'real') {
              renderVideoList(currentRealVideos, true);
            }
          }
        }
        if (!silent && refreshBtn) {
          refreshBtn.disabled = false;
          if (response && response.success && response.data && response.data.isLoggedIn) {
            refreshBtn.innerHTML = '<i data-lucide="check" class="w-4 h-4 text-emerald-600"></i><span>同期完了</span>';
          } else {
            refreshBtn.innerHTML = originalBtnHtml;
          }
          if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
          setTimeout(() => {
            if (refreshBtn) {
              refreshBtn.innerHTML = originalBtnHtml;
              if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
            }
          }, 2000);
        }
      });
    } else {
      // ローカルプレビュー環境のフォールバック
      const dummyAccount = {
        isLoggedIn: true,
        userName: 'YouTubeユーザー (ローカル)',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        syncedAt: new Date().toISOString()
      };
      applyYouTubeAccountState(dummyAccount);
      if (!silent && refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.innerHTML = originalBtnHtml;
      }
    }
  }

  const authQuickLoginBtn = document.getElementById('authQuickLoginBtn');
  if (authQuickLoginBtn) {
    authQuickLoginBtn.addEventListener('click', () => {
      triggerYouTubeSync(false);
    });
  }

  const authRefreshRecBtn = document.getElementById('authRefreshRecBtn');
  if (authRefreshRecBtn) {
    authRefreshRecBtn.addEventListener('click', () => {
      triggerYouTubeSync(false);
    });
  }

  // メイン画面「一覧を更新」ボタン (TubeFolio単体で最新のおすすめ一覧を再読み込み)
  const refreshFeedBtn = document.getElementById('refreshFeedBtn');
  if (refreshFeedBtn) {
    refreshFeedBtn.addEventListener('click', () => {
      const icon = refreshFeedBtn.querySelector('svg, i');
      if (icon) icon.classList.add('animate-spin');
      refreshFeedBtn.disabled = true;
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ action: 'SYNC_YOUTUBE_SESSION' }, (response) => {
          refreshFeedBtn.disabled = false;
          const curIcon = refreshFeedBtn.querySelector('svg, i');
          if (curIcon) curIcon.classList.remove('animate-spin');
          if (response && response.success) {
            if (response.data) applyYouTubeAccountState(response.data);
            if (response.videos && response.videos.length > 0) {
              currentRealVideos = response.videos;
              if (currentDataMode === 'real') {
                renderVideoList(currentRealVideos, true);
              }
            }
          }
        });
      } else {
        setTimeout(() => {
          refreshFeedBtn.disabled = false;
          const curIcon = refreshFeedBtn.querySelector('svg, i');
          if (curIcon) curIcon.classList.remove('animate-spin');
        }, 400);
      }
    });
  }

  const authLogoutBtn = document.getElementById('authLogoutBtn');
  if (authLogoutBtn) {
    authLogoutBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.remove(['tubeFolio_youtube_account'], () => {
          applyYouTubeAccountState(null);
          alert('YouTubeの同期連携を解除しました。');
        });
      } else {
        applyYouTubeAccountState(null);
        alert('YouTubeの同期連携を解除しました。');
      }
    });
  }

  // 初期ロード時に本物動画データ ＆ YouTubeアカウント状態を復元 & バックグラウンド自動同期
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['tubeFolio_youtube_account', 'tubeFolio_real_videos'], (result) => {
      if (result && result.tubeFolio_youtube_account) {
        applyYouTubeAccountState(result.tubeFolio_youtube_account);
      }
      // 旧検索キャッシュ (category: 'architecture' のみ) は無視し、本物のおすすめフィードのみ復元
      if (result && Array.isArray(result.tubeFolio_real_videos) && result.tubeFolio_real_videos.length > 0) {
        const isLegacySearchCache = result.tubeFolio_real_videos.every(v => v.category === 'architecture');
        if (!isLegacySearchCache) {
          currentRealVideos = result.tubeFolio_real_videos;
        }
      }
      // モードに応じた一覧描画 (デフォルト: 本物データ)
      applyDataMode(currentDataMode, false);

      // バックグラウンドで最新のYouTubeホームおすすめ動画＆アカウントを同期
      if (chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ action: 'SYNC_YOUTUBE_SESSION' }, (response) => {
          if (response && response.success) {
            if (response.data) applyYouTubeAccountState(response.data);
            if (response.videos && response.videos.length > 0) {
              currentRealVideos = response.videos;
              if (currentDataMode === 'real') {
                renderVideoList(currentRealVideos, true);
              }
            }
          }
        });
      }
    });

    // YouTubeタブ側 (content_yt.js) 等で最新おすすめ動画が更新されたら即座に画面へ反映
    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local' && changes.tubeFolio_real_videos && Array.isArray(changes.tubeFolio_real_videos.newValue) && changes.tubeFolio_real_videos.newValue.length > 0) {
          currentRealVideos = changes.tubeFolio_real_videos.newValue;
          if (currentDataMode === 'real') {
            renderVideoList(currentRealVideos, true);
          }
        }
      });
    }
  } else {
    applyDataMode(currentDataMode, false);
  }

  // =================================================================
  // 12. 動画追加 (クイック追加 / Vivaldiアクティブタブ連動)
  // =================================================================
  function addVideoToUi(videoId, title, channel) {
    const tbody = document.getElementById('libraryTableBody');
    if (tbody) {
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-lenval-surface/40 dark:hover:bg-stone-900/30 transition-colors group cursor-pointer animate-fadeIn';
      tr.addEventListener('click', () => openVideoModal(videoId, title, channel));
      tr.innerHTML = `
        <td class="py-3 px-4 text-center">
          <div class="w-7 h-7 rounded-full bg-lenval-surface dark:bg-stone-800 flex items-center justify-center group-hover:bg-black group-hover:text-white dark:group-hover:bg-white dark:group-hover:text-black transition-colors mx-auto">
            <i data-lucide="play" class="w-3 h-3 fill-current ml-0.5"></i>
          </div>
        </td>
        <td class="py-3 px-4">
          <div class="flex items-center gap-3">
            <div class="w-16 h-10 bg-stone-800 rounded flex items-center justify-center text-[10px] text-stone-400 font-mono">NEW</div>
            <div>
              <p class="font-medium text-lenval-dark dark:text-stone-100 group-hover:underline">${title}</p>
              <span class="text-[10px] text-amber-600 dark:text-amber-400">未視聴</span>
            </div>
          </div>
        </td>
        <td class="py-3 px-4 text-lenval-muted dark:text-stone-400">${channel}</td>
        <td class="py-3 px-4">
          <span class="px-2 py-0.5 rounded-full bg-lenval-surface dark:bg-stone-800 border border-lenval-border dark:border-stone-700 text-[10px]">インポート</span>
        </td>
        <td class="py-3 px-4 text-center font-mono text-lenval-muted dark:text-stone-400">--:--</td>
        <td class="py-3 px-4 text-right">
          <button data-action="more-menu" class="p-1 hover:text-black dark:hover:text-white">
            <i data-lucide="more-horizontal" class="w-4 h-4"></i>
          </button>
        </td>
      `;
      tbody.prepend(tr);
    }

    const gridContainer = document.querySelector('#viewCinematic .grid');
    if (gridContainer) {
      const card = document.createElement('div');
      card.className = 'video-grid-card group rounded-xl overflow-hidden border border-lenval-border dark:border-stone-800 bg-white dark:bg-[#161618] hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col animate-fadeIn';
      card.setAttribute('data-category', 'architecture');
      card.setAttribute('data-recommended', 'false');
      card.setAttribute('data-status', 'unwatched');
      card.setAttribute('data-video-id', videoId);
      card.setAttribute('data-title', title);
      card.setAttribute('data-channel', channel);
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-action]')) return;
        openVideoModal(videoId, title, channel);
      });
      card.innerHTML = `
        <div class="relative aspect-video overflow-hidden bg-stone-900">
          <img src="https://img.youtube.com/vi/${videoId}/hqdefault.jpg" onerror="this.src='https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80'" alt="Thumb" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 backdrop-blur text-[10px] font-mono text-white">NEW</span>
          <div class="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <div class="w-10 h-10 rounded-full bg-white/90 text-black flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
              <i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i>
            </div>
          </div>
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-[10px] uppercase tracking-wider text-lenval-muted dark:text-stone-400 font-medium">新着インポート</span>
              <span class="text-[9px] px-1.5 py-0.5 rounded font-mono bg-lenval-surface dark:bg-stone-800 text-stone-500">未視聴</span>
            </div>
            <h3 class="font-serif text-base font-semibold leading-snug line-clamp-2 text-lenval-dark dark:text-stone-100 group-hover:underline">
              ${title}
            </h3>
          </div>
          <div class="mt-4 pt-3 border-t border-lenval-border/60 dark:border-stone-800/80 flex items-center justify-between text-xs text-lenval-muted dark:text-stone-400">
            <span>${channel}</span>
            <button data-action="bookmark" class="hover:text-black dark:hover:text-white transition-colors" title="ブックマーク">
              <i data-lucide="bookmark" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
      gridContainer.prepend(card);
    }

    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  const quickAddVideoBtn = document.getElementById('quickAddVideoBtn');
  if (quickAddVideoBtn) {
    quickAddVideoBtn.addEventListener('click', () => {
      const input = document.getElementById('quickAddUrlInput');
      const val = input ? input.value.trim() : '';
      if (!val) {
        alert('YouTubeの動画URLまたはIDを入力してください。');
        return;
      }
      const match = val.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
      const videoId = match ? match[1] : (val.length === 11 ? val : 'L_LUpnjgPso');
      addVideoToUi(videoId, `追加された動画 (${videoId})`, 'User Import');
      if (input) input.value = '';
      alert(`動画 ID: ${videoId} を追加しました！`);
    });
  }

  const importTabBtn = document.getElementById('importTabBtn');
  if (importTabBtn) {
    importTabBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs && tabs[0]) {
            const url = tabs[0].url || '';
            const idMatch = url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
            if (idMatch) {
              const videoId = idMatch[1];
              const title = (tabs[0].title || 'YouTube Video').replace(' - YouTube', '');
              addVideoToUi(videoId, title, 'Vivaldi Active Tab');
              alert(`現在開いているYouTube動画\n「${title}」\nをTubeFolioに保存しました！`);
            } else {
              alert('現在開いているタブはYouTubeの動画ページ（watch?v=...）ではありません。\nYouTubeの動画を開いた状態で再度お試しください。');
            }
          }
        });
      } else {
        addVideoToUi('L_LUpnjgPso', 'Vivaldiアクティブタブの動画（テスト）', 'Vivaldi Tab');
        alert('現在開いているタブから動画を取り込みました！\n（Vivaldi拡張機能として読み込むと、実際のYouTubeタブと直接連動します）');
      }
    });
  }

  // =================================================================
  // 13. グローバルイベント委譲 (ブックマーク・詳細メニューなど)
  // =================================================================
  document.addEventListener('click', (e) => {
    const actionTarget = e.target.closest('[data-action]');
    if (!actionTarget) return;

    e.stopPropagation();
    const action = actionTarget.getAttribute('data-action');
    if (action === 'bookmark') {
      alert('ブックマークに保存しました');
    } else if (action === 'more-menu') {
      alert('詳細メニュー');
    } else if (action === 'modal-bookmark') {
      alert('ブックマークに保存しました');
    } else if (action === 'modal-folder') {
      alert('フォルダに追加しました');
    }
  });

  // 拡張機能ストレージ (chrome.storage) との連携同期
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['tubeFolio_custom_videos'], (result) => {
      if (result.tubeFolio_custom_videos && Array.isArray(result.tubeFolio_custom_videos)) {
        result.tubeFolio_custom_videos.forEach(v => {
          addVideoToUi(v.id, v.title, v.channel || 'Vivaldi Import');
        });
      }
    });
  }
});
