// Core Application Logic for Standalone Stitch Visual Canvas Workspace

(function() {
  // --- APPLICATION STATE ---
  const state = {
    zoom: 1.0,
    panX: 0,
    panY: 0,
    isPanning: false,
    dragStart: { x: 0, y: 0 },
    activeTool: 'select', // 'select' | 'pan'
    
    // Canvas dimensions
    canvasWidth: 100000,
    canvasHeight: 100000,
    
    // Loaded frames on the canvas
    frames: [], // Array of { id, path, name, x, y, w, h, viewMode: 'code'|'design', favorite: bool, interacting: bool }
    selectedFrameIds: new Set(),
    
    // Local project registry
    projectMap: null,
    favorites: new Set(),
    
    // Grid settings
    gridSnap: true,
    gridSize: 20,
    
    // Keyboard state
    spacePressed: false,
    shiftPressed: false,
    ctrlPressed: false,
    
    // Drag/Resize frame state
    draggedFrames: null, // Array of { id, startX, startY }
    resizingFrame: null, // { id, startW, startH, mouseStartX, mouseStartY }
    
    // UI Panels toggle state
    leftSidebarCollapsed: false,
    rightSidebarCollapsed: false,
    
    // In-memory files mapping for manual directory picker fallbacks
    uploadedFilesMap: new Map()
  };

  // Default frame size
  const DEFAULT_FRAME_WIDTH = 375;
  const DEFAULT_FRAME_HEIGHT = 812;
  const GRID_SPACING_X = 450;
  const GRID_SPACING_Y = 900;

  // --- DOM REFERENCES ---
  const DOM = {};

  function initDOM() {
    DOM.appLayout = document.getElementById('app-layout');
    DOM.topbar = document.getElementById('topbar');
    DOM.canvasContainer = document.getElementById('canvas-container');
    DOM.canvas = document.getElementById('canvas');
    DOM.zoomLvl = document.getElementById('zoom-lvl');
    DOM.zoomInBtn = document.getElementById('zoom-in-btn');
    DOM.zoomOutBtn = document.getElementById('zoom-out-btn');
    DOM.toolSelect = document.getElementById('tool-select');
    DOM.toolPan = document.getElementById('tool-pan');
    DOM.hudSelect = document.getElementById('hud-select');
    DOM.hudPan = document.getElementById('hud-pan');
    DOM.hudZoomFit = document.getElementById('hud-zoom-fit');
    DOM.hudZoom100 = document.getElementById('hud-zoom-100');
    DOM.hudClear = document.getElementById('hud-clear');
    DOM.btnArrange = document.getElementById('btn-arrange');
    DOM.btnExport = document.getElementById('btn-export');
    DOM.btnImport = document.getElementById('btn-import');
    DOM.btnShortcuts = document.getElementById('btn-shortcuts');
    DOM.shortcutsPanel = document.getElementById('shortcuts-panel');
    DOM.btnOpenFolder = document.getElementById('btn-open-folder');
    
    // Sidebar
    DOM.searchBar = document.getElementById('search-bar');
    DOM.tabFiles = document.getElementById('tab-files');
    DOM.tabFavorites = document.getElementById('tab-favorites');
    DOM.panelFiles = document.getElementById('panel-files');
    DOM.panelFavorites = document.getElementById('panel-favorites');
    DOM.fileTree = document.getElementById('file-tree');
    DOM.favoritesList = document.getElementById('favorites-list');
    DOM.sidebarLeft = document.getElementById('sidebar-left');
    
    // Inspector
    DOM.inspectorRight = document.getElementById('inspector-right');
    DOM.inspectorCanvas = document.getElementById('inspector-canvas');
    DOM.inspectorSelection = document.getElementById('inspector-selection');
    DOM.pagesFoundCount = document.getElementById('pages-found-count');
    DOM.activeFramesCount = document.getElementById('active-frames-count');
    DOM.gridSnapToggle = document.getElementById('grid-snap-toggle');
    DOM.gridSizeInput = document.getElementById('grid-size-input');
    
    DOM.inspectFrameName = document.getElementById('inspect-frame-name');
    DOM.inspectFramePath = document.getElementById('inspect-frame-path');
    DOM.inspectX = document.getElementById('inspect-x');
    DOM.inspectY = document.getElementById('inspect-y');
    DOM.inspectW = document.getElementById('inspect-w');
    DOM.inspectH = document.getElementById('inspect-h');
    DOM.frameInteractToggle = document.getElementById('frame-interact-toggle');
    DOM.inspectReload = document.getElementById('inspect-reload');
    DOM.inspectDelete = document.getElementById('inspect-delete');
    
    DOM.assetsGridContent = document.getElementById('assets-grid-content');
    DOM.assetsEmptyMsg = document.getElementById('assets-empty-msg');
    
    // Minimap
    DOM.minimapContainer = document.getElementById('minimap-container');
    DOM.minimapViewport = document.getElementById('minimap-viewport');
    DOM.minimapCanvasWrapper = document.getElementById('minimap-canvas-wrapper');
    
    // Context Menu
    DOM.contextMenu = document.getElementById('context-menu');
    DOM.ctxInteract = document.getElementById('ctx-interact');
    DOM.ctxReload = document.getElementById('ctx-reload');
    DOM.ctxFavorite = document.getElementById('ctx-favorite');
    DOM.ctxAlign = document.getElementById('ctx-align');
    DOM.ctxDelete = document.getElementById('ctx-delete');
    DOM.ctxCanvasArrange = document.getElementById('ctx-canvas-arrange');
    DOM.ctxCanvasClear = document.getElementById('ctx-canvas-clear');
    
    // Welcome Overlay dashboard
    DOM.welcomeOverlay = document.getElementById('welcome-overlay');
    DOM.btnSelectFolder = document.getElementById('btn-select-folder');
    DOM.folderPicker = document.getElementById('folder-picker');
    DOM.btnOpenFile = document.getElementById('btn-open-file');
    DOM.btnSelectFileDash = document.getElementById('btn-select-file-dash');
    DOM.filePicker = document.getElementById('file-picker');
    DOM.btnShowDashboard = document.getElementById('btn-show-dashboard');
    DOM.btnCloseDashboard = document.getElementById('btn-close-dashboard');
    DOM.btnImportLayoutDash = document.getElementById('btn-import-layout-dash');
    DOM.dashActAutoScan = document.getElementById('dash-act-auto-scan');
    DOM.dashLinkRecentsTab = document.getElementById('dash-link-recents-tab');
    DOM.dashboardRecentsList = document.getElementById('dashboard-recents-list');
    DOM.dashboardRecentsGrid = document.getElementById('dashboard-recents-grid');
    DOM.dashNavBtns = document.querySelectorAll('.dash-nav-btn');
    DOM.dashPanels = document.querySelectorAll('.dash-panel');
    DOM.dashTemplateCards = document.querySelectorAll('.dash-template-card');
    DOM.selectTplBtns = document.querySelectorAll('.select-tpl-btn');

    // Sidebar Toggles
    DOM.btnToggleLeftSidebar = document.getElementById('btn-toggle-left-sidebar');
    DOM.btnToggleRightSidebar = document.getElementById('btn-toggle-right-sidebar');

    // Duplicate Frame Context Item
    DOM.ctxDuplicate = document.getElementById('ctx-duplicate');

    // Sidebar Right-Click Context Menu
    DOM.sidebarContextMenu = document.getElementById('sidebar-context-menu');
    DOM.ctxSidebarRename = document.getElementById('ctx-sidebar-rename');
    DOM.ctxSidebarDuplicate = document.getElementById('ctx-sidebar-duplicate');
    DOM.ctxSidebarDelete = document.getElementById('ctx-sidebar-delete');
  }

  // --- SAFE LOCAL STORAGE WRAPPER ---
  const storage = {
    getItem(key) {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        console.warn('localStorage getItem failed', e);
        return null;
      }
    },
    setItem(key, val) {
      try {
        localStorage.setItem(key, val);
        return true;
      } catch (e) {
        console.warn('localStorage setItem failed', e);
        return false;
      }
    },
    removeItem(key) {
      try {
        localStorage.removeItem(key);
        return true;
      } catch (e) {
        console.warn('localStorage removeItem failed', e);
        return false;
      }
    }
  };

  // --- HELPERS ---
  function getFileURL(path) {
    // Strip leading '../' if present for map lookup
    const cleanPath = path.startsWith('../') ? path.substring(3) : path;
    if (state.uploadedFilesMap && state.uploadedFilesMap.has(cleanPath)) {
      const fileObj = state.uploadedFilesMap.get(cleanPath);
      return URL.createObjectURL(fileObj);
    }
    return path;
  }

  // --- INITIALIZATION ---
  function init() {
    initDOM();
    
    loadSavedSettings();
    bindEvents();
    
    // Bind routing change listener
    window.addEventListener('hashchange', handleRouting);
    
    // Run initial routing check so UI shows immediately
    handleRouting();
    
    // Check if server scanner API is active
    fetch('../api/scan')
      .then(res => {
        if (!res.ok) throw new Error('API not active');
        return res.json();
      })
      .then(data => {
        console.log('Detected active server workspace scan API!');
        state.serverProjectMap = data;
        if (DOM.dashActAutoScan) DOM.dashActAutoScan.style.display = 'flex';
        
        // Auto-load if this was the last active project type
        const lastType = storage.getItem('stitch_last_active_project_type');
        if (lastType === 'server') {
          console.log('Auto-restoring server workspace...');
          state.projectMap = data;
          state.isServerLoaded = true;
          initializeApp();
        } else {
          handleRouting();
        }
      })
      .catch(err => {
        console.log('Server workspace API not present (pure client-side mode).');
        handleRouting();
      });
  }

  function handleRouting() {
    const hash = window.location.hash || '#canvas';
    
    if (hash.startsWith('#dashboard')) {
      if (DOM.welcomeOverlay) DOM.welcomeOverlay.style.display = 'flex';
      
      let target = 'home';
      if (hash === '#dashboard-recents') target = 'recents';
      else if (hash === '#dashboard-templates') target = 'templates';
      else if (hash === '#dashboard-shortcuts') target = 'shortcuts';
      
      // Sync Sidebar active buttons
      if (DOM.dashNavBtns) {
        DOM.dashNavBtns.forEach(btn => {
          btn.classList.toggle('active', btn.dataset.target === target);
        });
      }
      
      // Sync Dashboard Panels active views
      if (DOM.dashPanels) {
        DOM.dashPanels.forEach(panel => {
          const panelId = 'dash-panel-' + target;
          panel.classList.toggle('active', panel.id === panelId);
        });
      }
      
      renderDashboardRecents();
      
      if (DOM.btnCloseDashboard) {
        DOM.btnCloseDashboard.style.display = state.projectMap ? 'flex' : 'none';
      }
    } else {
      // If canvas is target but no project loaded, redirect to dashboard
      if (!state.projectMap) {
        window.location.hash = '#dashboard';
        return;
      }
      
      if (DOM.welcomeOverlay) DOM.welcomeOverlay.style.display = 'none';
    }
  }

  function showDashboard() {
    window.location.hash = '#dashboard';
  }

  function hideDashboard() {
    window.location.hash = '#canvas';
  }

  function initializeApp() {
    hideDashboard();
    
    // Update stats
    if (DOM.pagesFoundCount) {
      DOM.pagesFoundCount.textContent = (state.projectMap && state.projectMap.files) ? state.projectMap.files.length : 0;
    }
    
    // Load favorites from local storage
    try {
      const savedFavs = storage.getItem('stitch_favorites');
      if (savedFavs) {
        state.favorites = new Set(JSON.parse(savedFavs));
      }
    } catch (e) {
      console.warn('Failed to load favorites from localStorage:', e);
      state.favorites = new Set();
    }
    
    // Reconstruct recursive tree in javascript from flat files lists
    if (state.projectMap && state.projectMap.files) {
      state.projectMap.tree = buildTreeFromPaths(state.projectMap.files);
    }
    
    renderSidebarTree();
    renderFavoritesList();
    
    // Restore layout or auto-populate canvas
    restoreCanvasLayout();
    
    // Center canvas viewport
    if (state.frames.length > 0) {
      focusOnSelection(true); // Focus on all active frames
    } else {
      centerCanvas();
    }
    
    updateActiveFramesCount();
    updateCanvasTransform();
    renderMinimap();
  }

  // --- RECENTS PERSISTENCE ---
  function saveRecentProject(projectName, fileCount, assetCount, type = 'local') {
    let recents = [];
    try {
      const saved = storage.getItem('stitch_recent_projects');
      if (saved) recents = JSON.parse(saved);
      if (!Array.isArray(recents)) recents = [];
    } catch (e) {
      recents = [];
    }

    // Filter out existing matching project name
    recents = recents.filter(p => p && p.name !== projectName);

    recents.unshift({
      name: projectName,
      htmlCount: fileCount,
      imageCount: assetCount,
      timestamp: Date.now(),
      type: type
    });

    // Cap at 10 items
    recents = recents.slice(0, 10);
    storage.setItem('stitch_recent_projects', JSON.stringify(recents));
    storage.setItem('stitch_last_active_project_type', type);
    storage.setItem('stitch_last_active_project_name', projectName);
    
    renderDashboardRecents();
  }

  function getRelativeTime(timestamp) {
    const elapsed = Date.now() - timestamp;
    const seconds = Math.floor(elapsed / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return days === 1 ? 'Yesterday' : `${days} days ago`;
    if (hours > 0) return `${hours} hours ago`;
    if (minutes > 0) return `${minutes} minutes ago`;
    return 'Just now';
  }

  function renderDashboardRecents() {
    let recents = [];
    try {
      const saved = storage.getItem('stitch_recent_projects');
      if (saved) recents = JSON.parse(saved);
      if (!Array.isArray(recents)) recents = [];
    } catch (e) {
      recents = [];
    }

    if (!DOM.dashboardRecentsList || !DOM.dashboardRecentsGrid) return;

    // Render list (Home tab)
    DOM.dashboardRecentsList.innerHTML = '';
    if (recents.length === 0) {
      DOM.dashboardRecentsList.innerHTML = `
        <div class="dash-empty-state">
          <p>No recent projects found</p>
          <span>Directories you scan will appear here.</span>
        </div>
      `;
    } else {
      recents.slice(0, 3).forEach(project => {
        const item = document.createElement('div');
        item.className = 'dash-list-item';
        item.innerHTML = `
          <div class="dash-list-item-info">
            <div class="dash-card-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <div class="dash-list-item-meta">
              <h4>${project.name}</h4>
              <span>${project.htmlCount} screens • ${project.imageCount} assets • ${project.type === 'server' ? 'Local Server' : 'Folder Pick'}</span>
            </div>
          </div>
          <div class="dash-list-item-time">${getRelativeTime(project.timestamp)}</div>
        `;
        item.addEventListener('click', () => handleRecentClick(project));
        DOM.dashboardRecentsList.appendChild(item);
      });
    }

    // Render grid (Recents tab)
    DOM.dashboardRecentsGrid.innerHTML = '';
    if (recents.length === 0) {
      DOM.dashboardRecentsGrid.innerHTML = `
        <div class="dash-empty-state" style="grid-column: 1 / -1;">
          <p>No recent projects found</p>
          <span>Directories you scan will appear here.</span>
        </div>
      `;
    } else {
      recents.forEach(project => {
        const item = document.createElement('div');
        item.className = 'dash-list-item';
        item.innerHTML = `
          <div class="dash-list-item-info">
            <div class="dash-card-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <div class="dash-list-item-meta">
              <h4>${project.name}</h4>
              <span>${project.htmlCount} screens • ${project.imageCount} assets • ${project.type === 'server' ? 'Local Server' : 'Folder Pick'}</span>
            </div>
          </div>
          <div class="dash-list-item-time">${getRelativeTime(project.timestamp)}</div>
        `;
        item.addEventListener('click', () => handleRecentClick(project));
        DOM.dashboardRecentsGrid.appendChild(item);
      });
    }
  }

  function handleRecentClick(project) {
    if (project.type === 'server') {
      scanServerWorkspace();
    } else {
      alert(`To open the offline directory '${project.name}', please select it from the directory selector dialog.`);
      DOM.folderPicker.click();
    }
  }

  function scanServerWorkspace() {
    fetch('../api/scan')
      .then(res => {
        if (!res.ok) throw new Error('API request failed');
        return res.json();
      })
      .then(data => {
        // Clear canvas layout details to fully replace instead of merging
        clearAllFrames();
        storage.removeItem('stitch_canvas_layout');

        state.projectMap = data;
        state.isServerLoaded = true;
        saveRecentProject('Local Server Root', data.files.length, data.images.length, 'server');
        initializeApp();
      })
      .catch(err => {
        alert('Could not connect to scanner server: ' + err.message);
      });
  }

  // --- SETTINGS & PERSISTENCE ---
  function loadSavedSettings() {
    state.gridSnap = DOM.gridSnapToggle ? DOM.gridSnapToggle.checked : true;
    state.gridSize = DOM.gridSizeInput ? (parseInt(DOM.gridSizeInput.value) || 20) : 20;
    
    // Read local storage settings
    const zoom = storage.getItem('stitch_canvas_zoom');
    const panX = storage.getItem('stitch_canvas_panX');
    const panY = storage.getItem('stitch_canvas_panY');
    
    if (zoom) state.zoom = parseFloat(zoom);
    if (panX) state.panX = parseFloat(panX);
    if (panY) state.panY = parseFloat(panY);
  }

  function saveCanvasState() {
    storage.setItem('stitch_canvas_zoom', state.zoom);
    storage.setItem('stitch_canvas_panX', state.panX);
    storage.setItem('stitch_canvas_panY', state.panY);
    
    // Save Frame placements
    const layout = state.frames.map(f => ({
      path: f.path,
      x: f.x,
      y: f.y,
      w: f.w,
      h: f.h,
      viewMode: f.viewMode,
      favorite: f.favorite
    }));
    storage.setItem('stitch_canvas_layout', JSON.stringify(layout));
  }

  function restoreCanvasLayout() {
    try {
      const savedLayout = storage.getItem('stitch_canvas_layout');
      if (savedLayout) {
        const layout = JSON.parse(savedLayout);
        if (Array.isArray(layout)) {
          layout.forEach(item => {
            // Verify file still exists in scanned project map and isn't already on canvas
            const match = state.projectMap && state.projectMap.files && state.projectMap.files.find(f => f.path === item.path);
            const alreadySpawned = state.frames.some(f => f.path === item.path);
            if (match && !alreadySpawned) {
              spawnFrame(item.path, item.x, item.y, item.w, item.h, item.viewMode);
            }
          });
        }
      }
    } catch (err) {
      console.error('Error restoring layout:', err);
    }
    
    // If canvas is still empty, auto spawn the first 4 pages in a clean grid
    if (state.frames.length === 0 && state.projectMap && state.projectMap.files && state.projectMap.files.length > 0) {
      const topCount = Math.min(state.projectMap.files.length, 4);
      for (let i = 0; i < topCount; i++) {
        const file = state.projectMap.files[i];
        spawnFrame(file.path, 50000 + i * GRID_SPACING_X, 50000);
      }
      saveCanvasState();
    }
  }

  // --- DIRECTORY TREE BUILDER ---
  function buildTreeFromPaths(files) {
    const root = { name: 'Project Root', type: 'directory', path: '', children: [] };
    
    files.forEach(file => {
      const parts = file.path.split('/');
      let current = root;
      
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const isLast = i === parts.length - 1;
        
        if (isLast) {
          current.children.push({
            name: part,
            type: 'file',
            fileType: file.fileType,
            path: file.path,
            size: file.size
          });
        } else {
          let dir = current.children.find(c => c.name === part && c.type === 'directory');
          if (!dir) {
            const dirPath = parts.slice(0, i + 1).join('/');
            dir = { name: part, type: 'directory', path: dirPath, children: [] };
            current.children.push(dir);
          }
          current = dir;
        }
      }
    });

    // Sort folders first, then files
    const sortTree = (node) => {
      node.children.sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === 'directory' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
      node.children.forEach(child => {
        if (child.type === 'directory') sortTree(child);
      });
    };
    
    sortTree(root);
    return root;
  }

  // --- RENDER SIDEBAR FILE TREE ---
  function renderSidebarTree(filterText = '') {
    DOM.fileTree.innerHTML = '';
    
    function buildHTML(node, container, depth = 0) {
      if (node.type === 'directory' && node.path !== '') {
        // Create directory element
        const dirEl = document.createElement('div');
        dirEl.className = 'tree-node directory';
        dirEl.dataset.path = node.path;
        
        const row = document.createElement('div');
        row.className = 'tree-row';
        row.style.paddingLeft = `${12 + depth * 12}px`;
        
        const toggle = document.createElement('div');
        toggle.className = 'tree-toggle';
        toggle.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="6 9 12 15 18 9"/></svg>`;
        
        const icon = document.createElement('div');
        icon.className = 'tree-icon';
        icon.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;
        
        const label = document.createElement('span');
        label.className = 'tree-label';
        label.textContent = node.name;
        
        row.appendChild(toggle);
        row.appendChild(icon);
        row.appendChild(label);
        dirEl.appendChild(row);
        
        const childrenContainer = document.createElement('div');
        childrenContainer.className = 'tree-node-children';
        dirEl.appendChild(childrenContainer);
        
        // Collapse toggle listener
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          toggle.classList.toggle('collapsed');
          childrenContainer.classList.toggle('collapsed');
        });
        
        container.appendChild(dirEl);
        
        // Recurse sub children
        node.children.forEach(child => buildHTML(child, childrenContainer, depth + 1));
        
        // Hide directory if searching and it has no visible child nodes
        if (filterText && childrenContainer.children.length === 0) {
          dirEl.style.display = 'none';
        }
        
      } else if (node.type === 'file') {
        // Verify if file name matches filter
        if (filterText && !node.name.toLowerCase().includes(filterText.toLowerCase())) {
          return; // Skip rendering
        }
        
        const fileEl = document.createElement('div');
        fileEl.className = 'tree-node file';
        fileEl.dataset.path = node.path;
        
        const row = document.createElement('div');
        row.className = 'tree-row';
        row.style.paddingLeft = `${28 + depth * 12}px`;
        
        const icon = document.createElement('div');
        icon.className = 'tree-icon';
        if (node.fileType === 'html') {
          icon.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
        } else {
          icon.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;
        }
        
        const label = document.createElement('span');
        label.className = 'tree-label';
        label.textContent = node.name;
        
        const isFav = state.favorites.has(node.path);
        const star = document.createElement('div');
        star.className = `fav-star ${isFav ? 'active' : ''}`;
        star.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
        
        row.appendChild(icon);
        row.appendChild(label);
        row.appendChild(star);
        fileEl.appendChild(row);
        
        // Favorite listener
        star.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleFavorite(node.path);
        });
        
        // Click to spawn or focus frame on canvas
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          handleFileClick(node.path);
        });
        
        container.appendChild(fileEl);
      } else {
        // Root node
        node.children.forEach(child => buildHTML(child, container, depth));
      }
    }
    
    buildHTML(state.projectMap.tree, DOM.fileTree);
  }

  function handleFileClick(path) {
    // Check if frame already exists
    const existing = state.frames.find(f => f.path === path);
    if (existing) {
      // Focus on it
      selectFrame(existing.id, false);
      focusOnSelection();
    } else {
      // Spawn at current canvas center
      const rect = DOM.canvasContainer.getBoundingClientRect();
      const centerX = (rect.width / 2 - state.panX) / state.zoom;
      const centerY = (rect.height / 2 - state.panY) / state.zoom;
      
      const snapped = snapToGrid(centerX - DEFAULT_FRAME_WIDTH / 2, centerY - 200);
      const frame = spawnFrame(path, snapped.x, snapped.y);
      selectFrame(frame.id, false);
      saveCanvasState();
    }
  }

  // --- RENDER SIDEBAR FAVORITES ---
  function renderFavoritesList() {
    DOM.favoritesList.innerHTML = '';
    
    if (state.favorites.size === 0) {
      DOM.favoritesList.innerHTML = `<p style="font-size:12px; color:var(--text-muted); text-align:center; padding-top:20px;">No favorites saved yet.</p>`;
      return;
    }
    
    state.favorites.forEach(path => {
      const file = state.projectMap.files.find(f => f.path === path);
      if (!file) return;
      
      const el = document.createElement('div');
      el.className = 'tree-row';
      el.style.borderRadius = '4px';
      el.style.marginBottom = '2px';
      
      const icon = document.createElement('div');
      icon.className = 'tree-icon';
      icon.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
      
      const label = document.createElement('span');
      label.className = 'tree-label';
      label.textContent = file.name;
      label.title = file.path;
      
      const star = document.createElement('div');
      star.className = 'fav-star active';
      star.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
      
      el.appendChild(icon);
      el.appendChild(label);
      el.appendChild(star);
      
      star.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(path);
      });
      
      el.addEventListener('click', () => {
        handleFileClick(path);
      });
      
      DOM.favoritesList.appendChild(el);
    });
  }

  function toggleFavorite(path) {
    if (state.favorites.has(path)) {
      state.favorites.delete(path);
    } else {
      state.favorites.add(path);
    }
    storage.setItem('stitch_favorites', JSON.stringify(Array.from(state.favorites)));
    
    // Update matching star elements in tree
    const treeRow = DOM.fileTree.querySelector(`.tree-node.file[data-path="${path}"] .fav-star`);
    if (treeRow) {
      treeRow.classList.toggle('active');
    }
    
    // Update active frame headers if visual on canvas
    const matchingFrame = state.frames.find(f => f.path === path);
    if (matchingFrame) {
      matchingFrame.favorite = state.favorites.has(path);
      const favBtn = matchingFrame.element.querySelector('.frame-btn.favorite');
      if (favBtn) {
        favBtn.classList.toggle('active', matchingFrame.favorite);
      }
    }
    
    renderFavoritesList();
  }

  // --- SPAWN FRAME SYSTEM ---
  function spawnFrame(path, x, y, width = DEFAULT_FRAME_WIDTH, height = DEFAULT_FRAME_HEIGHT, viewMode = 'code') {
    const id = 'frame_' + Math.random().toString(36).substr(2, 9);
    const fileName = path.substring(path.lastIndexOf('/') + 1);
    
    // Check if the directory folder has a screen.png for static preview
    const parentDir = path.substring(0, path.lastIndexOf('/'));
    const hasScreenPNG = state.projectMap.images.some(img => img.path === `${parentDir}/screen.png`);
    
    // Create card element
    const card = document.createElement('div');
    card.id = id;
    card.className = `frame-card ${viewMode === 'design' ? 'design-mode' : ''}`;
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
    card.style.width = `${width}px`;
    card.style.height = `${height}px`;
    
    // Frame Size Label
    const sizeLabel = document.createElement('div');
    sizeLabel.className = 'frame-size-label';
    sizeLabel.textContent = `${width} × ${height}`;
    card.appendChild(sizeLabel);
    
    // Build Header
    const header = document.createElement('div');
    header.className = 'frame-header';
    
    const title = document.createElement('span');
    title.className = 'frame-title';
    title.textContent = fileName;
    title.title = path;
    
    const actions = document.createElement('div');
    actions.className = 'frame-actions';
    
    // Mode switcher: code iframe vs design png mockup
    let modeBtn = '';
    if (hasScreenPNG) {
      modeBtn = `
        <button class="frame-btn frame-toggle-mode" data-tooltip="Toggle code iframe / image mockup">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M9 17V7l7 5-7 5z"/>
          </svg>
        </button>
      `;
    }
    
    const isFav = state.favorites.has(path);
    actions.innerHTML = `
      ${modeBtn}
      <button class="frame-btn reload-btn" data-tooltip="Reload frame page">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
        </svg>
      </button>
      <button class="frame-btn favorite ${isFav ? 'active' : ''}" data-tooltip="Add page to Favorites">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
      </button>
      <button class="frame-btn fullscreen-btn" data-tooltip="Open relative path in new tab">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>
        </svg>
      </button>
      <button class="frame-btn close-btn" style="color:#e74c3c;" data-tooltip="Close Frame from Canvas">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    `;
    
    header.appendChild(title);
    header.appendChild(actions);
    card.appendChild(header);
    
    // Build Body
    const body = document.createElement('div');
    body.className = 'frame-body';
    
    // Loading Spinner
    const loader = document.createElement('div');
    loader.className = 'frame-loader';
    loader.innerHTML = `<div class="spinner"></div><span style="font-size:11px; color:#aaa;">Loading Preview...</span>`;
    body.appendChild(loader);
    
    // Create elements based on mode
    let contentEl;
    if (viewMode === 'code') {
      contentEl = document.createElement('iframe');
      contentEl.className = 'frame-iframe';
      // Lazy load: set relative src (prepending ../ as we are inside stitch-canvas-explorer/)
      contentEl.src = getFileURL('../' + path);
      contentEl.addEventListener('load', () => loader.style.display = 'none');
    } else {
      contentEl = document.createElement('img');
      contentEl.className = 'frame-iframe'; // Style similarly to stretch
      contentEl.src = getFileURL('../' + parentDir + '/screen.png');
      contentEl.style.objectFit = 'contain';
      contentEl.style.backgroundColor = '#111';
      contentEl.addEventListener('load', () => loader.style.display = 'none');
    }
    
    body.appendChild(contentEl);
    
    // Overlay glass cover to handle select, dragging and prevent iframe interaction swallow
    const cover = document.createElement('div');
    cover.className = 'frame-cover';
    body.appendChild(cover);
    
    card.appendChild(body);
    
    // Resize Handle
    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'resize-handle bottom-right';
    card.appendChild(resizeHandle);
    
    DOM.canvas.appendChild(card);
    
    const frameObj = {
      id,
      path,
      name: fileName,
      x,
      y,
      w: width,
      h: height,
      viewMode,
      favorite: isFav,
      interacting: false,
      element: card
    };
    
    state.frames.push(frameObj);
    
    // Bind frame card click actions
    bindFrameCardEvents(frameObj, card, cover, resizeHandle);
    
    updateActiveFramesCount();
    renderMinimap();
    
    return frameObj;
  }

  function bindFrameCardEvents(frame, card, cover, resizeHandle) {
    // Header drag listeners
    const header = card.querySelector('.frame-header');
    header.addEventListener('mousedown', (e) => {
      if (state.activeTool === 'pan' || e.button !== 0) return;
      e.stopPropagation();
      
      // If not already selected, select it
      if (!state.selectedFrameIds.has(frame.id)) {
        selectFrame(frame.id, e.shiftKey);
      }
      
      // Store starting offset for all selected elements
      const mouseX = e.clientX;
      const mouseY = e.clientY;
      
      state.draggedFrames = Array.from(state.selectedFrameIds).map(fid => {
        const f = state.frames.find(frame => frame.id === fid);
        return {
          id: fid,
          startX: f.x,
          startY: f.y
        };
      });
      
      state.dragStart = { x: mouseX, y: mouseY };
      
      // Highlight current dragging
      document.body.style.cursor = 'move';
    });

    // Glass cover select listener
    cover.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (e.button === 0) {
        selectFrame(frame.id, e.shiftKey);
      }
    });

    // Click inside iframe toggle interactions button
    const modeBtn = card.querySelector('.frame-toggle-mode');
    if (modeBtn) {
      modeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFrameViewMode(frame);
      });
    }
    
    // Reload button
    card.querySelector('.reload-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      reloadFramePreview(frame);
    });
    
    // Favorite star button
    card.querySelector('.favorite').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(frame.path);
    });

    // Fullscreen new tab
    card.querySelector('.fullscreen-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      window.open('../' + frame.path, '_blank');
    });

    // Close button
    card.querySelector('.close-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteFrame(frame.id);
    });

    // Resizing listeners
    resizeHandle.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      
      selectFrame(frame.id, false);
      
      state.resizingFrame = {
        id: frame.id,
        startW: frame.w,
        startH: frame.h,
        mouseStartX: e.clientX,
        mouseStartY: e.clientY
      };
      
      document.body.style.cursor = 'se-resize';
    });
  }

  function reloadFramePreview(frame) {
    const iframe = frame.element.querySelector('.frame-iframe');
    const loader = frame.element.querySelector('.frame-loader');
    if (iframe && loader) {
      loader.style.display = 'flex';
      if (frame.viewMode === 'code') {
        iframe.src = getFileURL('../' + frame.path); // Reset source to reload code
      } else {
        const parentDir = frame.path.substring(0, frame.path.lastIndexOf('/'));
        iframe.src = getFileURL('../' + parentDir + '/screen.png'); // Reload image src
      }
    }
  }

  function toggleFrameViewMode(frame) {
    const body = frame.element.querySelector('.frame-body');
    const loader = frame.element.querySelector('.frame-loader');
    const parentDir = frame.path.substring(0, frame.path.lastIndexOf('/'));
    
    loader.style.display = 'flex';
    
    // Toggle state
    frame.viewMode = frame.viewMode === 'code' ? 'design' : 'code';
    
    // Clean old display element
    const oldDisplay = frame.element.querySelector('.frame-iframe');
    if (oldDisplay) oldDisplay.remove();
    
    let contentEl;
    if (frame.viewMode === 'code') {
      contentEl = document.createElement('iframe');
      contentEl.src = getFileURL('../' + frame.path);
    } else {
      contentEl = document.createElement('img');
      contentEl.src = getFileURL('../' + parentDir + '/screen.png');
      contentEl.style.objectFit = 'contain';
      contentEl.style.backgroundColor = '#111';
    }
    
    contentEl.className = 'frame-iframe';
    contentEl.addEventListener('load', () => loader.style.display = 'none');
    
    // Insert before glass cover
    body.insertBefore(contentEl, body.querySelector('.frame-cover'));
    
    // Update class and inspector sidebar
    frame.element.classList.toggle('design-mode', frame.viewMode === 'design');
    if (state.selectedFrameIds.has(frame.id)) {
      updateInspector();
    }
    
    saveCanvasState();
  }

  // --- SELECTION SYSTEM ---
  function selectFrame(id, multiSelect = false) {
    if (!multiSelect) {
      // Deselect existing
      state.selectedFrameIds.forEach(fid => {
        const f = state.frames.find(fr => fr.id === fid);
        if (f) f.element.classList.remove('selected');
      });
      state.selectedFrameIds.clear();
    }
    
    const frame = state.frames.find(f => f.id === id);
    if (frame) {
      if (state.selectedFrameIds.has(id)) {
        // Toggle off if already selected in multi-select
        if (multiSelect) {
          state.selectedFrameIds.delete(id);
          frame.element.classList.remove('selected');
        }
      } else {
        state.selectedFrameIds.add(id);
        frame.element.classList.add('selected');
      }
    }
    
    updateInspector();
    renderMinimap();
  }

  function deselectAll() {
    state.selectedFrameIds.forEach(fid => {
      const f = state.frames.find(fr => fr.id === fid);
      if (f) f.element.classList.remove('selected');
    });
    state.selectedFrameIds.clear();
    updateInspector();
    renderMinimap();
  }

  function deleteFrame(id) {
    const frameIndex = state.frames.findIndex(f => f.id === id);
    if (frameIndex !== -1) {
      const frame = state.frames[frameIndex];
      frame.element.remove();
      state.frames.splice(frameIndex, 1);
      state.selectedFrameIds.delete(id);
      
      updateActiveFramesCount();
      updateInspector();
      renderMinimap();
      saveCanvasState();
    }
  }

  function clearAllFrames() {
    state.frames.forEach(f => f.element.remove());
    state.frames = [];
    state.selectedFrameIds.clear();
    
    updateActiveFramesCount();
    updateInspector();
    renderMinimap();
    saveCanvasState();
  }

  // --- INSPECTOR SIDEBAR SYNC ---
  function updateInspector() {
    if (state.selectedFrameIds.size === 1) {
      // Show Selected Panel, hide Canvas Panel
      DOM.inspectorCanvas.style.display = 'none';
      DOM.inspectorSelection.style.display = 'block';
      
      const frameId = Array.from(state.selectedFrameIds)[0];
      const frame = state.frames.find(f => f.id === frameId);
      
      if (frame) {
        DOM.inspectFrameName.textContent = frame.name;
        DOM.inspectFramePath.textContent = frame.path;
        DOM.inspectX.value = frame.x;
        DOM.inspectY.value = frame.y;
        DOM.inspectW.value = frame.w;
        DOM.inspectH.value = frame.h;
        
        DOM.frameInteractToggle.checked = frame.interacting;
        
        // Pop directory images in assets list
        populateDirectoryAssets(frame.path);
      }
    } else {
      // Hide Selected Panel, show Canvas Panel
      DOM.inspectorSelection.style.display = 'none';
      DOM.inspectorCanvas.style.display = 'block';
      
      // Empty assets
      DOM.assetsGridContent.innerHTML = '';
      DOM.assetsEmptyMsg.style.display = 'block';
    }
  }

  function populateDirectoryAssets(filePath) {
    DOM.assetsGridContent.innerHTML = '';
    
    const parentDir = filePath.substring(0, filePath.lastIndexOf('/'));
    const dirImages = state.projectMap.images.filter(img => {
      const imgDir = img.path.substring(0, img.path.lastIndexOf('/'));
      return imgDir === parentDir;
    });
    
    if (dirImages.length === 0) {
      DOM.assetsEmptyMsg.style.display = 'block';
      return;
    }
    
    DOM.assetsEmptyMsg.style.display = 'none';
    
    dirImages.forEach(img => {
      const card = document.createElement('div');
      card.className = 'asset-card';
      card.title = img.path;
      
      const thumbWrapper = document.createElement('div');
      thumbWrapper.className = 'asset-thumbnail-wrapper';
      
      const thumb = document.createElement('img');
      thumb.className = 'asset-thumbnail';
      thumb.src = getFileURL('../' + img.path);
      thumbWrapper.appendChild(thumb);
      
      const name = document.createElement('span');
      name.className = 'asset-name';
      name.textContent = img.name;
      
      card.appendChild(thumbWrapper);
      card.appendChild(name);
      
      card.addEventListener('click', () => {
        window.open('../' + img.path, '_blank');
      });
      
      DOM.assetsGridContent.appendChild(card);
    });
  }

  function updateActiveFramesCount() {
    DOM.activeFramesCount.textContent = state.frames.length;
  }

  // --- CANVAS TRANSFORM & CAMERA CONTROLS ---
  function updateCanvasTransform() {
    DOM.canvas.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    DOM.zoomLvl.textContent = `${Math.round(state.zoom * 100)}%`;
    renderMinimap();
  }

  function snapToGrid(valX, valY) {
    if (!state.gridSnap) return { x: valX, y: valY };
    return {
      x: Math.round(valX / state.gridSize) * state.gridSize,
      y: Math.round(valY / state.gridSize) * state.gridSize
    };
  }

  function zoomAt(targetZoom, clientX, clientY) {
    // Limits
    const newZoom = Math.max(0.05, Math.min(4.0, targetZoom));
    
    const rect = DOM.canvasContainer.getBoundingClientRect();
    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;
    
    // Canvas coords before zoom
    const canvasX = (mouseX - state.panX) / state.zoom;
    const canvasY = (mouseY - state.panY) / state.zoom;
    
    state.zoom = newZoom;
    
    // Adjust pan offsets to keep point under mouse stationary
    state.panX = mouseX - canvasX * state.zoom;
    state.panY = mouseY - canvasY * state.zoom;
    
    updateCanvasTransform();
    saveCanvasState();
  }

  function centerCanvas() {
    const rect = DOM.canvasContainer.getBoundingClientRect();
    state.zoom = 1.0;
    state.panX = (rect.width - state.canvasWidth * state.zoom) / 2;
    state.panY = (rect.height - state.canvasHeight * state.zoom) / 2;
    
    // Since width/height is 100000px, center is 50000
    state.panX = rect.width / 2 - 50000;
    state.panY = rect.height / 2 - 50000;
    
    updateCanvasTransform();
    saveCanvasState();
  }

  function focusOnSelection(focusAll = false) {
    let targets = [];
    
    if (focusAll || state.selectedFrameIds.size === 0) {
      targets = state.frames;
    } else {
      targets = state.frames.filter(f => state.selectedFrameIds.has(f.id));
    }
    
    if (targets.length === 0) {
      centerCanvas();
      return;
    }
    
    // Get bounding box of frames
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    
    targets.forEach(f => {
      minX = Math.min(minX, f.x);
      minY = Math.min(minY, f.y);
      maxX = Math.max(maxX, f.x + f.w);
      maxY = Math.max(maxY, f.y + f.h);
    });
    
    const boxW = maxX - minX;
    const boxH = maxY - minY;
    
    const viewportRect = DOM.canvasContainer.getBoundingClientRect();
    const padding = 100;
    
    // Calculate optimal zoom
    const zoomX = (viewportRect.width - padding) / boxW;
    const zoomY = (viewportRect.height - padding) / boxH;
    let optimalZoom = Math.min(zoomX, zoomY);
    
    // Limit zoom to fit
    optimalZoom = Math.max(0.1, Math.min(1.2, optimalZoom));
    
    state.zoom = optimalZoom;
    state.panX = viewportRect.width / 2 - (minX + boxW / 2) * state.zoom;
    state.panY = viewportRect.height / 2 - (minY + boxH / 2) * state.zoom;
    
    updateCanvasTransform();
    saveCanvasState();
  }

  // --- ARRANGE CANVAS GRID (AUTO LAYOUT) ---
  function arrangeCanvasGrid() {
    if (state.frames.length === 0) return;
    
    // Sort frames alphabetically by path
    const sorted = [...state.frames].sort((a, b) => a.path.localeCompare(b.path));
    
    const columns = Math.ceil(Math.sqrt(sorted.length));
    const startX = 50000;
    const startY = 50000;
    
    sorted.forEach((frame, idx) => {
      const col = idx % columns;
      const row = Math.floor(idx / columns);
      
      frame.x = startX + col * GRID_SPACING_X;
      frame.y = startY + row * GRID_SPACING_Y;
      
      frame.element.style.left = `${frame.x}px`;
      frame.element.style.top = `${frame.y}px`;
    });
    
    focusOnSelection(true);
    saveCanvasState();
  }

  function arrangeLinearFlowLayout() {
    if (state.frames.length === 0) return;
    
    const sorted = [...state.frames].sort((a, b) => a.path.localeCompare(b.path));
    const startX = 50000;
    const startY = 50000;
    
    sorted.forEach((frame, idx) => {
      frame.x = startX + idx * GRID_SPACING_X;
      frame.y = startY;
      
      frame.element.style.left = `${frame.x}px`;
      frame.element.style.top = `${frame.y}px`;
    });
    
    focusOnSelection(true);
    saveCanvasState();
  }

  function arrangeColumnsLayout() {
    if (state.frames.length === 0) return;
    
    // Group frames by parent directory
    const groups = {};
    state.frames.forEach(frame => {
      const parentDir = frame.path.substring(0, frame.path.lastIndexOf('/')) || 'root';
      if (!groups[parentDir]) groups[parentDir] = [];
      groups[parentDir].push(frame);
    });
    
    // Sort directories alphabetically
    const sortedDirs = Object.keys(groups).sort();
    const startX = 50000;
    const startY = 50000;
    
    sortedDirs.forEach((dir, colIdx) => {
      // Sort files in this directory alphabetically
      const framesInDir = groups[dir].sort((a, b) => a.path.localeCompare(b.path));
      
      framesInDir.forEach((frame, rowIdx) => {
        frame.x = startX + colIdx * GRID_SPACING_X;
        frame.y = startY + rowIdx * GRID_SPACING_Y;
        
        frame.element.style.left = `${frame.x}px`;
        frame.element.style.top = `${frame.y}px`;
      });
    });
    
    focusOnSelection(true);
    saveCanvasState();
  }

  // --- MINIMAP RENDERING ---
  function renderMinimap() {
    const canvasEl = document.getElementById('minimap-canvas');
    if (!canvasEl) {
      const c = document.createElement('canvas');
      c.id = 'minimap-canvas';
      DOM.minimapCanvasWrapper.appendChild(c);
    }
    
    const mapCanvas = document.getElementById('minimap-canvas');
    const ctx = mapCanvas.getContext('2d');
    
    const width = 180;
    const height = 114;
    mapCanvas.width = width;
    mapCanvas.height = height;
    
    ctx.clearRect(0, 0, width, height);
    
    if (state.frames.length === 0) return;
    
    // Get absolute bounds of all frames + viewport
    const containerRect = DOM.canvasContainer.getBoundingClientRect();
    const vpX1 = -state.panX / state.zoom;
    const vpY1 = -state.panY / state.zoom;
    const vpX2 = vpX1 + containerRect.width / state.zoom;
    const vpY2 = vpY1 + containerRect.height / state.zoom;
    
    let minX = Math.min(vpX1, ...state.frames.map(f => f.x));
    let minY = Math.min(vpY1, ...state.frames.map(f => f.y));
    let maxX = Math.max(vpX2, ...state.frames.map(f => f.x + f.w));
    let maxY = Math.max(vpY2, ...state.frames.map(f => f.y + f.h));
    
    const totalW = maxX - minX;
    const totalH = maxY - minY;
    
    // Fit factor
    const scaleX = (width - 16) / totalW;
    const scaleY = (height - 16) / totalH;
    const scale = Math.min(scaleX, scaleY);
    
    // Offsets to center
    const offsetX = 8 + (width - 16 - totalW * scale) / 2;
    const offsetY = 8 + (height - 16 - totalH * scale) / 2;
    
    const toMapCoords = (x, y) => ({
      x: offsetX + (x - minX) * scale,
      y: offsetY + (y - minY) * scale
    });
    
    // Draw frames
    state.frames.forEach(f => {
      const pos = toMapCoords(f.x, f.y);
      const w = f.w * scale;
      const h = f.h * scale;
      
      const isSel = state.selectedFrameIds.has(f.id);
      ctx.fillStyle = isSel ? 'rgba(12, 140, 233, 0.7)' : 'rgba(255, 255, 255, 0.25)';
      ctx.strokeStyle = isSel ? '#0c8ce9' : 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1;
      
      ctx.fillRect(pos.x, pos.y, w, h);
      ctx.strokeRect(pos.x, pos.y, w, h);
    });
    
    // Draw Viewport boundary box
    const vpPos = toMapCoords(vpX1, vpY1);
    const vpW = (vpX2 - vpX1) * scale;
    const vpH = (vpY2 - vpY1) * scale;
    
    ctx.fillStyle = 'rgba(12, 140, 233, 0.05)';
    ctx.strokeStyle = '#0c8ce9';
    ctx.lineWidth = 1.5;
    ctx.fillRect(vpPos.x, vpPos.y, vpW, vpH);
    ctx.strokeRect(vpPos.x, vpPos.y, vpW, vpH);
  }

  // --- EXPORT & IMPORT ---
  function exportLayout() {
    const layout = state.frames.map(f => ({
      path: f.path,
      x: f.x,
      y: f.y,
      w: f.w,
      h: f.h,
      viewMode: f.viewMode,
      favorite: f.favorite
    }));
    
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(layout, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", "stitch_layout.json");
    dlAnchorElem.click();
  }

  function importLayout(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const layout = JSON.parse(e.target.result);
        clearAllFrames();
        
        layout.forEach(item => {
          const match = state.projectMap.files.find(f => f.path === item.path);
          if (match) {
            spawnFrame(item.path, item.x, item.y, item.w, item.h, item.viewMode);
          }
        });
        
        focusOnSelection(true);
        saveCanvasState();
      } catch (err) {
        alert('Failed to parse layout file: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  // --- SIDEBAR TOGGLE & MANAGEMENT HELPER FUNCTIONS ---
  function toggleLeftSidebar() {
    state.leftSidebarCollapsed = !state.leftSidebarCollapsed;
    if (DOM.sidebarLeft) DOM.sidebarLeft.classList.toggle('collapsed', state.leftSidebarCollapsed);
    renderMinimap();
  }

  function toggleRightSidebar() {
    state.rightSidebarCollapsed = !state.rightSidebarCollapsed;
    if (DOM.inspectorRight) DOM.inspectorRight.classList.toggle('collapsed', state.rightSidebarCollapsed);
    renderMinimap();
  }

  function duplicateSelectedFrame() {
    if (state.selectedFrameIds.size === 1) {
      const frameId = Array.from(state.selectedFrameIds)[0];
      const frame = state.frames.find(f => f.id === frameId);
      if (frame) {
        duplicateFrame(frame);
      }
    }
  }

  function duplicateFrame(frame) {
    const baseName = frame.name;
    const cleanBaseName = baseName.substring(0, baseName.lastIndexOf('.')) || baseName;
    const ext = baseName.substring(baseName.lastIndexOf('.'));
    
    // Find all frames matching this path prefix to generate suffix count
    const existingCopies = state.frames.filter(f => f.path === frame.path);
    let suffix = ' (Copy)';
    if (existingCopies.length > 1) {
      suffix = ` (Copy ${existingCopies.length})`;
    }
    
    const newX = frame.x + 40;
    const newY = frame.y + 40;
    
    const newFrame = spawnFrame(frame.path, newX, newY, frame.w, frame.h, frame.viewMode);
    if (newFrame && newFrame.element) {
      const titleEl = newFrame.element.querySelector('.frame-title');
      if (titleEl) {
        titleEl.textContent = cleanBaseName + suffix + ext;
      }
      newFrame.name = cleanBaseName + suffix + ext;
      
      selectFrame(newFrame.id, false);
      saveCanvasState();
    }
  }

  function renamePath(oldPath, newName, type) {
    if (!state.projectMap) return;
    
    if (type === 'file') {
      const idx = oldPath.lastIndexOf('/');
      const parentDir = idx !== -1 ? oldPath.substring(0, idx + 1) : '';
      const newPath = parentDir + newName;
      
      const file = state.projectMap.files.find(f => f.path === oldPath);
      if (file) {
        file.name = newName;
        file.path = newPath;
      }
      
      if (state.uploadedFilesMap.has(oldPath)) {
        const blob = state.uploadedFilesMap.get(oldPath);
        state.uploadedFilesMap.delete(oldPath);
        state.uploadedFilesMap.set(newPath, blob);
      }
      
      if (state.favorites.has(oldPath)) {
        state.favorites.delete(oldPath);
        state.favorites.add(newPath);
      }
      
      state.frames.forEach(frame => {
        if (frame.path === oldPath) {
          frame.path = newPath;
          frame.name = newName;
          const titleEl = frame.element.querySelector('.frame-title');
          if (titleEl) titleEl.textContent = newName;
          reloadFramePreview(frame);
        }
      });
      
    } else {
      const idx = oldPath.lastIndexOf('/');
      const parentDir = idx !== -1 ? oldPath.substring(0, idx + 1) : '';
      const newPath = parentDir + newName;
      
      state.projectMap.files.forEach(file => {
        if (file.path === oldPath || file.path.startsWith(oldPath + '/')) {
          const suffix = file.path.substring(oldPath.length);
          const oldFilePath = file.path;
          const newFilePath = newPath + suffix;
          
          file.path = newFilePath;
          
          if (state.uploadedFilesMap.has(oldFilePath)) {
            const blob = state.uploadedFilesMap.get(oldFilePath);
            state.uploadedFilesMap.delete(oldFilePath);
            state.uploadedFilesMap.set(newFilePath, blob);
          }
          
          if (state.favorites.has(oldFilePath)) {
            state.favorites.delete(oldFilePath);
            state.favorites.add(newFilePath);
          }
          
          state.frames.forEach(frame => {
            if (frame.path === oldFilePath) {
              frame.path = newFilePath;
              reloadFramePreview(frame);
            }
          });
        }
      });
      
      if (state.projectMap.images) {
        state.projectMap.images.forEach(img => {
          if (img.path === oldPath || img.path.startsWith(oldPath + '/')) {
            const suffix = img.path.substring(oldPath.length);
            const oldImgPath = img.path;
            const newImgPath = newPath + suffix;
            
            img.path = newImgPath;
            
            if (state.uploadedFilesMap.has(oldImgPath)) {
              const blob = state.uploadedFilesMap.get(oldImgPath);
              state.uploadedFilesMap.delete(oldImgPath);
              state.uploadedFilesMap.set(newImgPath, blob);
            }
          }
        });
      }
    }
    
    const lastActiveName = storage.getItem('stitch_last_active_project_name') || 'Local Directory';
    saveRecentProject(lastActiveName, state.projectMap.files.length, state.projectMap.images.length, state.projectMap.isServerLoaded ? 'server' : 'local');
    saveCanvasState();
    
    state.projectMap.tree = buildTreeFromPaths(state.projectMap.files);
    renderSidebarTree();
    renderFavoritesList();
  }

  function deletePath(path, type) {
    if (!state.projectMap) return;
    
    if (type === 'file') {
      state.projectMap.files = state.projectMap.files.filter(f => f.path !== path);
      state.uploadedFilesMap.delete(path);
      state.favorites.delete(path);
      
      const framesToDelete = state.frames.filter(f => f.path === path);
      framesToDelete.forEach(f => {
        f.element.remove();
        state.selectedFrameIds.delete(f.id);
      });
      state.frames = state.frames.filter(f => f.path !== path);
      
    } else {
      state.projectMap.files = state.projectMap.files.filter(file => {
        const isNested = file.path === path || file.path.startsWith(path + '/');
        if (isNested) {
          state.uploadedFilesMap.delete(file.path);
          state.favorites.delete(file.path);
          
          const framesToDelete = state.frames.filter(f => f.path === file.path);
          framesToDelete.forEach(f => {
            f.element.remove();
            state.selectedFrameIds.delete(f.id);
          });
          state.frames = state.frames.filter(f => f.path !== file.path);
        }
        return !isNested;
      });
      
      if (state.projectMap.images) {
        state.projectMap.images = state.projectMap.images.filter(img => {
          const isNested = img.path === path || img.path.startsWith(path + '/');
          if (isNested) {
            state.uploadedFilesMap.delete(img.path);
          }
          return !isNested;
        });
      }
    }
    
    state.projectMap.htmlCount = state.projectMap.files.length;
    if (state.projectMap.images) state.projectMap.imageCount = state.projectMap.images.length;
    
    const lastActiveName = storage.getItem('stitch_last_active_project_name') || 'Local Directory';
    saveRecentProject(lastActiveName, state.projectMap.files.length, state.projectMap.images.length, state.projectMap.isServerLoaded ? 'server' : 'local');
    saveCanvasState();
    
    state.projectMap.tree = buildTreeFromPaths(state.projectMap.files);
    renderSidebarTree();
    renderFavoritesList();
    updateActiveFramesCount();
    renderMinimap();
  }

  function duplicatePath(path) {
    if (!state.projectMap) return;
    
    const file = state.projectMap.files.find(f => f.path === path);
    if (!file) return;
    
    const baseName = file.name;
    const cleanBaseName = baseName.substring(0, baseName.lastIndexOf('.')) || baseName;
    const ext = baseName.substring(baseName.lastIndexOf('.'));
    
    const idx = path.lastIndexOf('/');
    const parentDir = idx !== -1 ? path.substring(0, idx + 1) : '';
    const baseCleanPath = parentDir + cleanBaseName;
    
    let suffix = ' (Copy)';
    let count = 1;
    while (state.projectMap.files.some(f => f.path === `${baseCleanPath}${suffix}${ext}`)) {
      count++;
      suffix = ` (Copy ${count})`;
    }
    
    const newName = cleanBaseName + suffix + ext;
    const newPath = parentDir + newName;
    
    const duplicateFileObj = {
      name: newName,
      type: 'file',
      fileType: file.fileType,
      path: newPath,
      size: file.size
    };
    
    state.projectMap.files.push(duplicateFileObj);
    state.projectMap.htmlCount = state.projectMap.files.length;
    
    if (state.uploadedFilesMap.has(path)) {
      const blob = state.uploadedFilesMap.get(path);
      state.uploadedFilesMap.set(newPath, blob);
    }
    
    state.projectMap.tree = buildTreeFromPaths(state.projectMap.files);
    renderSidebarTree();
    
    const lastActiveName = storage.getItem('stitch_last_active_project_name') || 'Local Directory';
    saveRecentProject(lastActiveName, state.projectMap.files.length, state.projectMap.images.length, state.projectMap.isServerLoaded ? 'server' : 'local');
    saveCanvasState();
    
    const originalFrame = state.frames.find(f => f.path === path);
    let newX = 50000;
    let newY = 50000;
    
    if (originalFrame) {
      newX = originalFrame.x + 40;
      newY = originalFrame.y + 40;
    } else {
      const rect = DOM.canvasContainer.getBoundingClientRect();
      const centerX = (rect.width / 2 - state.panX) / state.zoom;
      const centerY = (rect.height / 2 - state.panY) / state.zoom;
      const snapped = snapToGrid(centerX - DEFAULT_FRAME_WIDTH / 2, centerY - 200);
      newX = snapped.x;
      newY = snapped.y;
    }
    
    const newFrame = spawnFrame(newPath, newX, newY, originalFrame ? originalFrame.w : DEFAULT_FRAME_WIDTH, originalFrame ? originalFrame.h : DEFAULT_FRAME_HEIGHT, originalFrame ? originalFrame.viewMode : 'code');
    if (newFrame) {
      selectFrame(newFrame.id, false);
      saveCanvasState();
    }
  }

  // --- BIND EVENT LISTENERS ---
  function bindEvents() {
    
    window.addEventListener('resize', () => {
      renderMinimap();
    });

    // --- CANVAS ZOOM & PAN (TRACKPAD / SCROLL) ---
    DOM.canvasContainer.addEventListener('wheel', (e) => {
      e.preventDefault();
      
      if (e.ctrlKey) {
        // Pinch-to-zoom / Ctrl+Scroll
        const zoomFactor = 1.07;
        const targetZoom = e.deltaY < 0 ? state.zoom * zoomFactor : state.zoom / zoomFactor;
        zoomAt(targetZoom, e.clientX, e.clientY);
      } else {
        // Standard Panning (Touchpad scroll)
        state.panX -= e.deltaX;
        state.panY -= e.deltaY;
        updateCanvasTransform();
        saveCanvasState();
      }
    }, { passive: false });

    // Drag Canvas (Middle click, Pan tool, or dragging empty canvas space with Select tool)
    DOM.canvasContainer.addEventListener('mousedown', (e) => {
      if (e.button === 2) return;
      
      const isMiddleClick = e.button === 1;
      const isPanActive = state.activeTool === 'pan' || state.spacePressed;
      const isDraggingBg = e.button === 0 && (e.target === DOM.canvasContainer || e.target === DOM.canvas);
      
      if (isMiddleClick || isPanActive || isDraggingBg) {
        state.isPanning = true;
        state.dragStart = { x: e.clientX, y: e.clientY };
        DOM.canvasContainer.style.cursor = 'grabbing';
        e.preventDefault();
        
        if (isDraggingBg) {
          deselectAll();
        }
      }
    });

    // Window MouseMove (For panning, frame dragging, and resizing)
    window.addEventListener('mousemove', (e) => {
      if (state.isPanning) {
        const dx = e.clientX - state.dragStart.x;
        const dy = e.clientY - state.dragStart.y;
        
        state.panX += dx;
        state.panY += dy;
        
        state.dragStart = { x: e.clientX, y: e.clientY };
        updateCanvasTransform();
        saveCanvasState();
      }
      
      // Frame dragging
      else if (state.draggedFrames) {
        const dx = (e.clientX - state.dragStart.x) / state.zoom;
        const dy = (e.clientY - state.dragStart.y) / state.zoom;
        
        state.draggedFrames.forEach(df => {
          const frame = state.frames.find(f => f.id === df.id);
          if (frame) {
            const newPos = snapToGrid(df.startX + dx, df.startY + dy);
            frame.x = newPos.x;
            frame.y = newPos.y;
            
            frame.element.style.left = `${frame.x}px`;
            frame.element.style.top = `${frame.y}px`;
          }
        });
        
        updateInspector();
        renderMinimap();
      }
      
      // Frame resizing
      else if (state.resizingFrame) {
        const rf = state.resizingFrame;
        const dx = (e.clientX - rf.mouseStartX) / state.zoom;
        const dy = (e.clientY - rf.mouseStartY) / state.zoom;
        
        const frame = state.frames.find(f => f.id === rf.id);
        if (frame) {
          let newW = Math.max(160, rf.startW + dx);
          let newH = Math.max(200, rf.startH + dy);
          
          if (state.gridSnap) {
            newW = Math.round(newW / state.gridSize) * state.gridSize;
            newH = Math.round(newH / state.gridSize) * state.gridSize;
          }
          
          frame.w = newW;
          frame.h = newH;
          
          frame.element.style.width = `${frame.w}px`;
          frame.element.style.height = `${frame.h}px`;
          
          frame.element.querySelector('.frame-size-label').textContent = `${frame.w} × ${frame.h}`;
          
          updateInspector();
          renderMinimap();
        }
      }
    });

    // Window MouseUp
    window.addEventListener('mouseup', () => {
      if (state.isPanning) {
        state.isPanning = false;
        DOM.canvasContainer.style.cursor = state.activeTool === 'pan' ? 'grab' : 'default';
      }
      if (state.draggedFrames) {
        state.draggedFrames = null;
        document.body.style.cursor = 'default';
        saveCanvasState();
      }
      if (state.resizingFrame) {
        state.resizingFrame = null;
        document.body.style.cursor = 'default';
        saveCanvasState();
      }
    });

    // --- KEYBOARD BINDINGS ---
    window.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') return;
      
      if (e.key === 'Escape') {
        if (state.projectMap && DOM.welcomeOverlay.style.display === 'flex') {
          hideDashboard();
          e.preventDefault();
        }
      }

      if (e.code === 'Space') {
        state.spacePressed = true;
        DOM.canvasContainer.style.cursor = 'grab';
        e.preventDefault();
      }
      
      if (e.key === 'Shift') {
        state.shiftPressed = true;
      }
      
      if (e.ctrlKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          zoomAt(state.zoom * 1.15, window.innerWidth / 2, window.innerHeight / 2);
        } else if (e.key === '-') {
          e.preventDefault();
          zoomAt(state.zoom / 1.15, window.innerWidth / 2, window.innerHeight / 2);
        } else if (e.key === '0') {
          e.preventDefault();
          zoomAt(1.0, window.innerWidth / 2, window.innerHeight / 2);
        } else if (e.code === 'KeyL') {
          e.preventDefault();
          arrangeCanvasGrid();
        } else if (e.key === '\\' || e.code === 'Backslash') {
          e.preventDefault();
          toggleLeftSidebar();
        } else if (e.key === '/' || e.code === 'Slash') {
          e.preventDefault();
          toggleRightSidebar();
        } else if (e.code === 'KeyD') {
          e.preventDefault();
          duplicateSelectedFrame();
        }
      }
      
      if (e.code === 'KeyV') {
        setToolbarTool('select');
      } else if (e.code === 'KeyH') {
        setToolbarTool('pan');
      }
      
      if (e.key === 'Backspace' || e.key === 'Delete') {
        if (state.selectedFrameIds.size > 0) {
          e.preventDefault();
          const toDelete = Array.from(state.selectedFrameIds);
          toDelete.forEach(fid => deleteFrame(fid));
        }
      }
      
      if (e.code === 'KeyF') {
        e.preventDefault();
        focusOnSelection(false);
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        state.spacePressed = false;
        DOM.canvasContainer.style.cursor = state.activeTool === 'pan' ? 'grab' : 'default';
      }
      if (e.key === 'Shift') {
        state.shiftPressed = false;
      }
    });

    // --- SIDEBAR TABS ---
    DOM.tabFiles.addEventListener('click', () => {
      DOM.tabFiles.classList.add('active');
      DOM.tabFavorites.classList.remove('active');
      DOM.panelFiles.style.display = 'block';
      DOM.panelFavorites.style.display = 'none';
    });

    DOM.tabFavorites.addEventListener('click', () => {
      DOM.tabFavorites.classList.add('active');
      DOM.tabFiles.classList.remove('active');
      DOM.panelFavorites.style.display = 'block';
      DOM.panelFiles.style.display = 'none';
    });

    // --- SEARCH FILTER ---
    DOM.searchBar.addEventListener('input', (e) => {
      const val = e.target.value;
      renderSidebarTree(val);
    });

    // --- TOOL BAR SELECTORS ---
    function setToolbarTool(tool) {
      state.activeTool = tool;
      
      DOM.toolSelect.classList.toggle('active', tool === 'select');
      DOM.toolPan.classList.toggle('active', tool === 'pan');
      DOM.hudSelect.classList.toggle('active', tool === 'select');
      DOM.hudPan.classList.toggle('active', tool === 'pan');
      
      DOM.canvasContainer.className = tool === 'select' ? 'tool-select' : '';
      DOM.canvasContainer.style.cursor = tool === 'pan' ? 'grab' : 'default';
    }

    DOM.toolSelect.addEventListener('click', () => setToolbarTool('select'));
    DOM.toolPan.addEventListener('click', () => setToolbarTool('pan'));
    DOM.hudSelect.addEventListener('click', () => setToolbarTool('select'));
    DOM.hudPan.addEventListener('click', () => setToolbarTool('pan'));
    
    DOM.zoomInBtn.addEventListener('click', () => zoomAt(state.zoom * 1.15, window.innerWidth / 2, window.innerHeight / 2));
    DOM.zoomOutBtn.addEventListener('click', () => zoomAt(state.zoom / 1.15, window.innerWidth / 2, window.innerHeight / 2));
    
    DOM.hudZoomFit.addEventListener('click', () => focusOnSelection());
    DOM.hudZoom100.addEventListener('click', () => zoomAt(1.0, window.innerWidth / 2, window.innerHeight / 2));
    DOM.hudClear.addEventListener('click', () => {
      if (confirm('Are you sure you want to remove all frames from the canvas?')) {
        clearAllFrames();
      }
    });

    DOM.btnArrange.addEventListener('click', arrangeCanvasGrid);
    DOM.btnExport.addEventListener('click', exportLayout);
    DOM.btnImport.addEventListener('click', () => {
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = '.json';
      fileInput.onchange = (e) => {
        if (e.target.files.length > 0) {
          importLayout(e.target.files[0]);
        }
      };
      fileInput.click();
    });

    DOM.btnShortcuts.addEventListener('click', (e) => {
      e.stopPropagation();
      DOM.shortcutsPanel.style.display = DOM.shortcutsPanel.style.display === 'block' ? 'none' : 'block';
    });
    
    window.addEventListener('click', () => {
      if (DOM.shortcutsPanel) DOM.shortcutsPanel.style.display = 'none';
      if (DOM.contextMenu) DOM.contextMenu.style.display = 'none';
      if (DOM.sidebarContextMenu) DOM.sidebarContextMenu.style.display = 'none';
    });

    // --- INSPECTOR EVENTS ---
    DOM.gridSnapToggle.addEventListener('change', (e) => {
      state.gridSnap = e.target.checked;
    });

    DOM.gridSizeInput.addEventListener('change', (e) => {
      state.gridSize = parseInt(e.target.value) || 20;
    });

    function syncInspectCoords() {
      if (state.selectedFrameIds.size === 1) {
        const frameId = Array.from(state.selectedFrameIds)[0];
        const frame = state.frames.find(f => f.id === frameId);
        
        if (frame) {
          frame.x = parseInt(DOM.inspectX.value) || 0;
          frame.y = parseInt(DOM.inspectY.value) || 0;
          frame.w = parseInt(DOM.inspectW.value) || DEFAULT_FRAME_WIDTH;
          frame.h = parseInt(DOM.inspectH.value) || DEFAULT_FRAME_HEIGHT;
          
          frame.element.style.left = `${frame.x}px`;
          frame.element.style.top = `${frame.y}px`;
          frame.element.style.width = `${frame.w}px`;
          frame.element.style.height = `${frame.h}px`;
          
          frame.element.querySelector('.frame-size-label').textContent = `${frame.w} × ${frame.h}`;
          
          renderMinimap();
          saveCanvasState();
        }
      }
    }

    [DOM.inspectX, DOM.inspectY, DOM.inspectW, DOM.inspectH].forEach(input => {
      input.addEventListener('change', syncInspectCoords);
    });

    DOM.frameInteractToggle.addEventListener('change', (e) => {
      if (state.selectedFrameIds.size === 1) {
        const frameId = Array.from(state.selectedFrameIds)[0];
        const frame = state.frames.find(f => f.id === frameId);
        if (frame) {
          frame.interacting = e.target.checked;
          frame.element.classList.toggle('interacting', frame.interacting);
        }
      }
    });

    DOM.inspectReload.addEventListener('click', () => {
      if (state.selectedFrameIds.size === 1) {
        const frameId = Array.from(state.selectedFrameIds)[0];
        const frame = state.frames.find(f => f.id === frameId);
        if (frame) reloadFramePreview(frame);
      }
    });

    DOM.inspectDelete.addEventListener('click', () => {
      if (state.selectedFrameIds.size === 1) {
        const frameId = Array.from(state.selectedFrameIds)[0];
        deleteFrame(frameId);
      }
    });

    // --- CONTEXT MENU EVENTS ---
    DOM.canvasContainer.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      
      DOM.contextMenu.style.left = `${e.clientX}px`;
      DOM.contextMenu.style.top = `${e.clientY}px`;
      DOM.contextMenu.style.display = 'block';
      
      if (DOM.sidebarContextMenu) DOM.sidebarContextMenu.style.display = 'none';
      
      const clickedCard = e.target.closest('.frame-card');
      if (clickedCard) {
        const frame = state.frames.find(f => f.element === clickedCard);
        if (frame) {
          selectFrame(frame.id, false);
          
          DOM.ctxInteract.style.display = 'flex';
          DOM.ctxReload.style.display = 'flex';
          DOM.ctxFavorite.style.display = 'flex';
          if (DOM.ctxDuplicate) DOM.ctxDuplicate.style.display = 'flex';
          DOM.ctxDelete.style.display = 'flex';
          DOM.ctxAlign.style.display = 'flex';
          return;
        }
      }
      
      DOM.ctxInteract.style.display = 'none';
      DOM.ctxReload.style.display = 'none';
      DOM.ctxFavorite.style.display = 'none';
      if (DOM.ctxDuplicate) DOM.ctxDuplicate.style.display = 'none';
      DOM.ctxDelete.style.display = 'none';
      DOM.ctxAlign.style.display = 'none';
    });

    DOM.ctxInteract.addEventListener('click', () => {
      if (state.selectedFrameIds.size === 1) {
        const frameId = Array.from(state.selectedFrameIds)[0];
        const frame = state.frames.find(f => f.id === frameId);
        if (frame) {
          frame.interacting = !frame.interacting;
          frame.element.classList.toggle('interacting', frame.interacting);
          updateInspector();
        }
      }
    });
    DOM.ctxReload.addEventListener('click', () => {
      if (state.selectedFrameIds.size === 1) {
        const frameId = Array.from(state.selectedFrameIds)[0];
        const frame = state.frames.find(f => f.id === frameId);
        if (frame) reloadFramePreview(frame);
      }
    });
    DOM.ctxFavorite.addEventListener('click', () => {
      if (state.selectedFrameIds.size === 1) {
        const frameId = Array.from(state.selectedFrameIds)[0];
        const frame = state.frames.find(f => f.id === frameId);
        if (frame) toggleFavorite(frame.path);
      }
    });
    DOM.ctxAlign.addEventListener('click', () => focusOnSelection());
    DOM.ctxDelete.addEventListener('click', () => {
      if (state.selectedFrameIds.size === 1) {
        const frameId = Array.from(state.selectedFrameIds)[0];
        deleteFrame(frameId);
      }
    });
    if (DOM.ctxDuplicate) {
      DOM.ctxDuplicate.addEventListener('click', () => {
        duplicateSelectedFrame();
      });
    }
    DOM.ctxCanvasArrange.addEventListener('click', arrangeCanvasGrid);
    DOM.ctxCanvasClear.addEventListener('click', () => {
      if (confirm('Remove all frames from canvas?')) clearAllFrames();
    });

    // --- SIDEBAR TOGGLE BUTTON EVENTS ---
    if (DOM.btnToggleLeftSidebar) {
      DOM.btnToggleLeftSidebar.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleLeftSidebar();
      });
    }

    if (DOM.btnToggleRightSidebar) {
      DOM.btnToggleRightSidebar.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleRightSidebar();
      });
    }

    // --- SIDEBAR TREE CONTEXT MENU EVENTS ---
    if (DOM.sidebarLeft && DOM.sidebarContextMenu) {
      DOM.sidebarLeft.addEventListener('contextmenu', (e) => {
        const row = e.target.closest('.tree-row');
        if (!row) return;
        
        e.preventDefault();
        e.stopPropagation();
        
        const fileNode = row.closest('.tree-node');
        if (!fileNode) return;
        
        const path = fileNode.dataset.path;
        const type = fileNode.classList.contains('directory') ? 'directory' : 'file';
        
        // Store path and type in state for context operations
        state.activeSidebarContext = { path, type, element: fileNode };
        
        // Toggle Duplicate option (files only)
        if (DOM.ctxSidebarDuplicate) {
          DOM.ctxSidebarDuplicate.style.display = type === 'file' ? 'flex' : 'none';
        }
        
        DOM.sidebarContextMenu.style.left = `${e.clientX}px`;
        DOM.sidebarContextMenu.style.top = `${e.clientY}px`;
        DOM.sidebarContextMenu.style.display = 'block';
        
        // Close canvas context menu
        if (DOM.contextMenu) DOM.contextMenu.style.display = 'none';
      });
    }

    if (DOM.ctxSidebarRename) {
      DOM.ctxSidebarRename.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.activeSidebarContext) {
          const { path, type } = state.activeSidebarContext;
          const currentName = path.substring(path.lastIndexOf('/') + 1);
          const newName = prompt('Rename item to:', currentName);
          if (newName && newName.trim() !== '' && newName !== currentName) {
            renamePath(path, newName.trim(), type);
          }
        }
      });
    }

    if (DOM.ctxSidebarDuplicate) {
      DOM.ctxSidebarDuplicate.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.activeSidebarContext && state.activeSidebarContext.type === 'file') {
          duplicatePath(state.activeSidebarContext.path);
        }
      });
    }

    if (DOM.ctxSidebarDelete) {
      DOM.ctxSidebarDelete.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.activeSidebarContext) {
          const { path, type } = state.activeSidebarContext;
          if (confirm(`Are you sure you want to delete this ${type === 'directory' ? 'folder and all its files' : 'file'}? This action cannot be undone.`)) {
            deletePath(path, type);
          }
        }
      });
    }

    // --- FIGMA-STYLE DASHBOARD BINDINGS ---
    if (DOM.btnShowDashboard) {
      DOM.btnShowDashboard.addEventListener('click', (e) => {
        e.stopPropagation();
        showDashboard();
      });
    }

    if (DOM.btnCloseDashboard) {
      DOM.btnCloseDashboard.addEventListener('click', (e) => {
        e.stopPropagation();
        hideDashboard();
      });
    }

    if (DOM.btnImportLayoutDash) {
      DOM.btnImportLayoutDash.addEventListener('click', (e) => {
        e.stopPropagation();
        DOM.btnImport.click();
      });
    }

    if (DOM.dashActAutoScan) {
      DOM.dashActAutoScan.addEventListener('click', (e) => {
        e.stopPropagation();
        scanServerWorkspace();
      });
    }

    if (DOM.dashLinkRecentsTab) {
      DOM.dashLinkRecentsTab.addEventListener('click', (e) => {
        e.stopPropagation();
        window.location.hash = '#dashboard-recents';
      });
    }

    // Tab buttons toggle panel view via location hash routing
    DOM.dashNavBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = e.currentTarget.dataset.target;
        window.location.hash = '#dashboard' + (target === 'home' ? '' : '-' + target);
      });
    });

    // Templates quick picker on Home Panel
    DOM.dashTemplateCards.forEach(card => {
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        DOM.dashTemplateCards.forEach(c => c.classList.remove('active'));
        e.currentTarget.classList.add('active');
        state.selectedTemplate = e.currentTarget.dataset.template;
      });
    });

    // Templates showcase apply buttons on Templates Panel
    DOM.selectTplBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tpl = e.currentTarget.dataset.template;
        if (!state.projectMap) {
          alert('Please open a project folder or server workspace first to apply this template.');
          return;
        }

        if (tpl === 'grid') {
          arrangeCanvasGrid();
        } else if (tpl === 'flow') {
          arrangeLinearFlowLayout();
        } else if (tpl === 'comparison') {
          arrangeColumnsLayout();
        }
        hideDashboard();
      });
    });

    // --- FALLBACK INTERACTIVE SCANNER (BROWSER SELECTOR) ---
    DOM.btnSelectFolder.addEventListener('click', () => {
      DOM.folderPicker.click();
    });

    if (DOM.btnOpenFolder) {
      DOM.btnOpenFolder.addEventListener('click', () => {
        DOM.folderPicker.click();
      });
    }

    DOM.folderPicker.addEventListener('change', (e) => {
      const files = Array.from(e.target.files);
      if (files.length === 0) return;
      
      const crawledFiles = state.projectMap ? [...state.projectMap.files] : [];
      const crawledImages = state.projectMap ? [...state.projectMap.images] : [];
      
      const excludedDirs = ['node_modules', '.git', '.gemini', 'brain', '.system_generated', 'stitch-canvas-explorer'];
      const excludedFiles = ['viewer.html', 'file-scanner.js', 'server.js', 'project-map.js', 'run-workspace.ps1', 'implementation_plan.md', 'task.md', 'walkthrough.md'];
      
      const newlyAddedPaths = [];
      
      files.forEach(file => {
        const relPath = file.webkitRelativePath;
        const parts = relPath.split('/');
        
        // Remove the root folder name
        const relativeWorkspacePath = parts.slice(1).join('/');
        const fileName = parts[parts.length - 1];
        
        const inExcludedDir = parts.some(part => excludedDirs.includes(part));
        const inExcludedFile = excludedFiles.includes(fileName);
        
        if (inExcludedDir || inExcludedFile) return;
        
        const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
        let fileType = null;
        
        if (['.html', '.htm'].includes(ext)) {
          fileType = 'html';
        } else if (['.png', '.jpg', '.jpeg', '.svg', '.webp', '.gif'].includes(ext)) {
          fileType = 'image';
        }
        
        if (fileType) {
          const fileObj = {
            name: fileName,
            type: 'file',
            fileType: fileType,
            path: relativeWorkspacePath,
            size: file.size
          };
          
          state.uploadedFilesMap.set(relativeWorkspacePath, file);
          
          if (fileType === 'html') {
            const existingIdx = crawledFiles.findIndex(f => f.path === relativeWorkspacePath);
            if (existingIdx !== -1) {
              crawledFiles[existingIdx] = fileObj;
            } else {
              crawledFiles.push(fileObj);
              newlyAddedPaths.push(relativeWorkspacePath);
            }
          } else if (fileType === 'image') {
            const existingIdx = crawledImages.findIndex(f => f.path === relativeWorkspacePath);
            if (existingIdx !== -1) {
              crawledImages[existingIdx] = fileObj;
            } else {
              crawledImages.push(fileObj);
            }
          }
        }
      });
      
      state.projectMap = {
        generatedAt: new Date().toISOString(),
        htmlCount: crawledFiles.length,
        imageCount: crawledImages.length,
        files: crawledFiles,
        images: crawledImages
      };
      
      const folderName = files[0].webkitRelativePath.split('/')[0] || 'Local Directory';
      saveRecentProject(folderName, crawledFiles.length, crawledImages.length, 'local');
      initializeApp();
      
      // Spawn newly added HTML files on the canvas!
      if (newlyAddedPaths.length > 0) {
        // Find existing rightmost frame coordinate to place new frames next to it
        let maxX = 50000;
        let minY = 50000;
        state.frames.forEach(f => {
          if (f.x > maxX) {
            maxX = f.x;
            minY = f.y;
          }
        });
        
        // Spawn them side-by-side starting to the right of the rightmost frame
        newlyAddedPaths.forEach((path, idx) => {
          const spawnX = maxX + (idx + 1) * GRID_SPACING_X;
          const spawnY = minY;
          // Verify it's not already spawned
          if (!state.frames.some(f => f.path === path)) {
            spawnFrame(path, spawnX, spawnY);
          }
        });
        
        saveCanvasState();
        focusOnSelection(true); // Focus all frames
      }
    });

    // --- SINGLE FILE PICKER ---
    if (DOM.btnOpenFile) {
      DOM.btnOpenFile.addEventListener('click', (e) => {
        e.stopPropagation();
        DOM.filePicker.click();
      });
    }

    if (DOM.btnSelectFileDash) {
      DOM.btnSelectFileDash.addEventListener('click', (e) => {
        e.stopPropagation();
        DOM.filePicker.click();
      });
    }

    DOM.filePicker.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const path = file.name;
      state.uploadedFilesMap.set(path, file);

      const fileObj = {
        name: file.name,
        type: 'file',
        fileType: 'html',
        path: path,
        size: file.size
      };

      if (state.projectMap) {
        // If workspace is already open, add or overwrite this file in the files list
        const existingIdx = state.projectMap.files.findIndex(f => f.path === path);
        if (existingIdx !== -1) {
          state.projectMap.files[existingIdx] = fileObj;
        } else {
          state.projectMap.files.push(fileObj);
        }
        
        state.projectMap.htmlCount = state.projectMap.files.length;
        state.projectMap.tree = buildTreeFromPaths(state.projectMap.files);
        renderSidebarTree();
        
        // Save recents with updated count
        const lastActiveName = storage.getItem('stitch_last_active_project_name') || 'Local Directory';
        saveRecentProject(lastActiveName, state.projectMap.files.length, state.projectMap.images.length, 'local');
        
        handleFileClick(path);
        hideDashboard();
      } else {
        // Create new single file workspace map
        state.projectMap = {
          generatedAt: new Date().toISOString(),
          htmlCount: 1,
          imageCount: 0,
          files: [fileObj],
          images: []
        };
        
        saveRecentProject('Single File: ' + file.name, 1, 0, 'local');
        initializeApp();
        handleFileClick(path);
      }
    });
  }

  // --- START THE WORKSPACE ---
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
