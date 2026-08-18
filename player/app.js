// app.js - SplitDemo Editor Logic

(function () {
  'use strict';

  // ==================== State ====================
  let demo = null;
  let currentStepIndex = 0;
  let currentTool = 'select';
  let selectedAnnotation = null;
  let isPreviewMode = false;
  let currentAnnotationIndex = 0;
  let undoStack = [];
  const MAX_UNDO = 30;

  // Drag state
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragAnnotationStartX = 0;
  let dragAnnotationStartY = 0;

  // Scale
  let scaleFactor = 1;
  const BROWSER_MAX_WIDTH = 1600;

  // ==================== DOM Refs ====================
  const loadScreen = document.getElementById('load-screen');
  const editorEl = document.getElementById('editor');
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const toolbarTitle = document.getElementById('toolbar-title');
  const stepIndicator = document.getElementById('step-indicator');
  const addressBar = document.getElementById('address-bar');
  const browserFrame = document.getElementById('browser-frame');
  const browserContent = document.getElementById('browser-content');
  const demoIframe = document.getElementById('demo-iframe');
  const annotationOverlay = document.getElementById('annotation-overlay');
  const toolPanel = document.getElementById('tool-panel');
  const stepsPanel = document.getElementById('steps-panel');
  const propsPanel = document.getElementById('props-panel');

  // Toolbar buttons
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnMode = document.getElementById('btn-mode');
  const btnUndo = document.getElementById('btn-undo');
  const btnExportHTML = document.getElementById('btn-export-html');
  const btnExportJSON = document.getElementById('btn-export-json');
  const btnAddStep = document.getElementById('btn-add-step');

  // Property inputs
  const propText = document.getElementById('prop-text');
  const propColor = document.getElementById('prop-color');
  const propArrow = document.getElementById('prop-arrow');
  const propArrowGroup = document.getElementById('prop-arrow-group');
  const propX = document.getElementById('prop-x');
  const propY = document.getElementById('prop-y');
  const propW = document.getElementById('prop-w');
  const propH = document.getElementById('prop-h');
  const btnDeleteAnnotation = document.getElementById('btn-delete-annotation');

  // ==================== File Loading ====================

  dropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => {
    if (e.target.files[0]) loadFile(e.target.files[0]);
  });

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });

  function loadFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!validateDemo(data)) {
          alert('올바르지 않은 SplitDemo JSON 형식입니다');
          return;
        }
        demo = data;
        currentStepIndex = 0;
        undoStack = [];
        initEditor();
      } catch (err) {
        alert('JSON 파싱 오류: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  function validateDemo(data) {
    return data && data.steps && Array.isArray(data.steps) && data.steps.length > 0 &&
      data.steps.every(s => s.html && s.viewport);
  }

  // ==================== Editor Init ====================

  function initEditor() {
    loadScreen.classList.add('hidden');
    editorEl.classList.remove('hidden');
    toolbarTitle.textContent = demo.title || '제목 없는 데모';
    renderStep();
    renderStepsPanel();
  }

  // ==================== Step Rendering ====================

  function renderStep() {
    const step = demo.steps[currentStepIndex];
    if (!step) return;

    // Update toolbar
    stepIndicator.textContent = `${currentStepIndex + 1} / ${demo.steps.length}`;
    addressBar.textContent = demo.title || '제목 없는 데모';
    btnPrev.disabled = currentStepIndex === 0;
    btnNext.disabled = currentStepIndex === demo.steps.length - 1;

    // Calculate scale
    const vw = step.viewport.width;
    const vh = step.viewport.height;
    const availableWidth = Math.min(BROWSER_MAX_WIDTH, window.innerWidth - 300);
    scaleFactor = Math.min(1, availableWidth / vw);

    const scaledW = Math.round(vw * scaleFactor);
    const scaledH = Math.round(vh * scaleFactor);

    // Set browser frame size
    browserFrame.style.width = scaledW + 'px';
    browserContent.style.width = scaledW + 'px';
    browserContent.style.height = scaledH + 'px';

    // Set iframe to original size, then scale
    demoIframe.style.width = vw + 'px';
    demoIframe.style.height = vh + 'px';
    demoIframe.style.transform = `scale(${scaleFactor})`;

    // Set overlay to match scaled content, but use transform for annotations
    annotationOverlay.style.width = vw + 'px';
    annotationOverlay.style.height = vh + 'px';
    annotationOverlay.style.transform = `scale(${scaleFactor})`;

    // Load HTML into iframe
    demoIframe.srcdoc = step.html;

    // Render annotations
    selectedAnnotation = null;
    propsPanel.classList.add('hidden');
    currentAnnotationIndex = 0;
    renderAnnotations();
    renderStepsPanel();
    renderStepDots();
  }

  // ==================== Step Dots (Arcade-style bottom nav) ====================

  function renderStepDots() {
    if (!demo) return;
    const dotsContainer = document.getElementById('step-dots');
    const indicatorLabel = document.getElementById('step-indicator');
    if (!dotsContainer) return;

    dotsContainer.innerHTML = demo.steps.map((_, i) =>
      `<button class="step-dot ${i === currentStepIndex ? 'active' : ''}" data-index="${i}"></button>`
    ).join('');

    dotsContainer.querySelectorAll('.step-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        currentStepIndex = parseInt(dot.dataset.index);
        renderStep();
      });
    });

    if (indicatorLabel) {
      indicatorLabel.textContent = `${currentStepIndex + 1} / ${demo.steps.length}`;
    }
  }

  // ==================== Annotation Rendering ====================

  function renderAnnotations() {
    const step = demo.steps[currentStepIndex];
    annotationOverlay.innerHTML = '';

    if (!step.annotations) step.annotations = [];

    if (isPreviewMode && step.annotations.length > 0) {
      // Preview mode: show one annotation at a time with navigation
      if (currentAnnotationIndex >= step.annotations.length) currentAnnotationIndex = step.annotations.length - 1;
      if (currentAnnotationIndex < 0) currentAnnotationIndex = 0;

      const ann = step.annotations[currentAnnotationIndex];
      const el = createAnnotationElement(ann);
      el.style.opacity = '0';
      el.style.animation = ann.type === 'tooltip'
        ? 'ann-enter 0.4s ease-out forwards, tooltip-glow 2.5s ease-in-out 0.5s'
        : 'ann-enter 0.4s ease-out forwards';

      if (step.annotations.length > 1) {
        const nav = document.createElement('div');
        nav.className = 'ann-nav';
        const prevDis = currentAnnotationIndex === 0 ? 'disabled' : '';
        const nextDis = currentAnnotationIndex === step.annotations.length - 1 ? 'disabled' : '';
        nav.innerHTML = `
          <button class="ann-nav-btn" ${prevDis}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"/></svg></button>
          <span class="ann-nav-indicator">${currentAnnotationIndex + 1} / ${step.annotations.length}</span>
          <button class="ann-nav-btn" ${nextDis}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg></button>
        `;
        el.appendChild(nav);

        const btns = nav.querySelectorAll('.ann-nav-btn');
        btns[0].addEventListener('click', (e) => {
          e.stopPropagation();
          if (currentAnnotationIndex > 0) { currentAnnotationIndex--; renderAnnotations(); }
        });
        btns[1].addEventListener('click', (e) => {
          e.stopPropagation();
          if (currentAnnotationIndex < step.annotations.length - 1) { currentAnnotationIndex++; renderAnnotations(); }
        });
      }

      annotationOverlay.appendChild(el);
    } else {
      // Edit mode: show all annotations
      step.annotations.forEach((ann) => {
        const el = createAnnotationElement(ann);
        annotationOverlay.appendChild(el);
      });
    }
  }

  function createAnnotationElement(ann) {
    const el = document.createElement('div');
    el.className = `annotation annotation-${ann.type}`;
    el.dataset.id = ann.id;
    el.style.left = ann.x + 'px';
    el.style.top = ann.y + 'px';

    if (ann.id === selectedAnnotation) {
      el.classList.add('selected');
    }

    const color = ann.style?.color || '#7C5CFC';

    switch (ann.type) {
      case 'tooltip':
        el.style.width = (ann.width || 220) + 'px';
        el.setAttribute('data-arrow', ann.style?.arrowDirection || 'top');
        el.innerHTML = `
          <div class="tooltip-arrow"></div>
          <div class="tooltip-text">${escapeHTML(ann.text || '여기를 클릭하세요')}</div>
        `;
        break;

      case 'highlight':
        el.style.width = (ann.width || 200) + 'px';
        el.style.height = (ann.height || 60) + 'px';
        el.style.borderColor = color;
        el.style.background = hexToRGBA(color, 0.12);
        break;

      case 'hotspot':
        el.style.background = color;
        el.innerHTML = `
          <div class="hotspot-ring" style="border-color: ${color}"></div>
          <span>?</span>
          ${ann.text ? `<div class="hotspot-tooltip">${escapeHTML(ann.text)}</div>` : ''}
        `;
        break;
    }

    // Event handlers (edit mode only)
    if (!isPreviewMode) {
      el.addEventListener('mousedown', (e) => {
        if (currentTool !== 'select') return;
        // Don't start drag if clicking a resize handle
        if (e.target.classList.contains('resize-handle')) return;
        e.stopPropagation();
        selectAnnotation(ann.id);
        startDrag(e, ann);
      });

      // Add resize handles for selected tooltip/highlight
      if (ann.id === selectedAnnotation && (ann.type === 'tooltip' || ann.type === 'highlight')) {
        addResizeHandles(el, ann);
      }
    }

    return el;
  }

  // ==================== Annotation CRUD ====================

  function createAnnotation(type, x, y) {
    const step = demo.steps[currentStepIndex];
    pushUndo();

    const ann = {
      id: generateId(),
      type: type,
      x: Math.round(x),
      y: Math.round(y),
      width: type === 'tooltip' ? 220 : type === 'highlight' ? 200 : 28,
      height: type === 'tooltip' ? 60 : type === 'highlight' ? 60 : 28,
      text: type === 'tooltip' ? '여기를 클릭하세요' : type === 'hotspot' ? '팁' : '',
      style: {
        color: '#7C5CFC',
        arrowDirection: 'top'
      }
    };

    if (!step.annotations) step.annotations = [];
    step.annotations.push(ann);
    selectedAnnotation = ann.id;
    renderAnnotations();
    showProperties(ann);
  }

  function deleteAnnotation(id) {
    const step = demo.steps[currentStepIndex];
    pushUndo();
    step.annotations = step.annotations.filter(a => a.id !== id);
    selectedAnnotation = null;
    propsPanel.classList.add('hidden');
    renderAnnotations();
  }

  function selectAnnotation(id) {
    selectedAnnotation = id;
    const step = demo.steps[currentStepIndex];
    const ann = step.annotations.find(a => a.id === id);
    if (ann) showProperties(ann);
    renderAnnotations();
  }

  function deselectAnnotation() {
    selectedAnnotation = null;
    propsPanel.classList.add('hidden');
    renderAnnotations();
  }

  // ==================== Properties Panel ====================

  function showProperties(ann) {
    propsPanel.classList.remove('hidden');
    propText.value = ann.text || '';
    propColor.value = ann.style?.color || '#7C5CFC';
    propX.value = Math.round(ann.x);
    propY.value = Math.round(ann.y);
    propW.value = Math.round(ann.width || 0);
    propH.value = Math.round(ann.height || 0);

    // Show/hide arrow direction for tooltips
    propArrowGroup.style.display = ann.type === 'tooltip' ? 'block' : 'none';
    if (ann.type === 'tooltip') {
      propArrow.value = ann.style?.arrowDirection || 'top';
    }
  }

  function updateSelectedAnnotation(prop, value) {
    if (!selectedAnnotation) return;
    const step = demo.steps[currentStepIndex];
    const ann = step.annotations.find(a => a.id === selectedAnnotation);
    if (!ann) return;
    pushUndo();

    if (prop === 'text') ann.text = value;
    else if (prop === 'color') {
      if (!ann.style) ann.style = {};
      ann.style.color = value;
    }
    else if (prop === 'arrowDirection') {
      if (!ann.style) ann.style = {};
      ann.style.arrowDirection = value;
    }
    else if (prop === 'x') ann.x = parseInt(value) || 0;
    else if (prop === 'y') ann.y = parseInt(value) || 0;
    else if (prop === 'width') ann.width = parseInt(value) || 0;
    else if (prop === 'height') ann.height = parseInt(value) || 0;

    renderAnnotations();
  }

  // Property event listeners
  propText.addEventListener('input', () => updateSelectedAnnotation('text', propText.value));
  propColor.addEventListener('input', () => updateSelectedAnnotation('color', propColor.value));
  propArrow.addEventListener('change', () => updateSelectedAnnotation('arrowDirection', propArrow.value));
  propX.addEventListener('change', () => updateSelectedAnnotation('x', propX.value));
  propY.addEventListener('change', () => updateSelectedAnnotation('y', propY.value));
  propW.addEventListener('change', () => updateSelectedAnnotation('width', propW.value));
  propH.addEventListener('change', () => updateSelectedAnnotation('height', propH.value));
  btnDeleteAnnotation.addEventListener('click', () => {
    if (selectedAnnotation) deleteAnnotation(selectedAnnotation);
  });

  // ==================== Drag ====================

  function startDrag(e, ann) {
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragAnnotationStartX = ann.x;
    dragAnnotationStartY = ann.y;
    pushUndo();

    const onMouseMove = (e) => {
      if (!isDragging) return;
      const dx = (e.clientX - dragStartX) / scaleFactor;
      const dy = (e.clientY - dragStartY) / scaleFactor;
      ann.x = Math.round(dragAnnotationStartX + dx);
      ann.y = Math.round(dragAnnotationStartY + dy);
      renderAnnotations();
      showProperties(ann);
    };

    const onMouseUp = () => {
      isDragging = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  // ==================== Resize ====================

  function addResizeHandles(el, ann) {
    const handles = ['tl', 'tr', 'bl', 'br', 't', 'b', 'l', 'r'];
    handles.forEach(pos => {
      const handle = document.createElement('div');
      handle.className = `resize-handle resize-handle-${pos}`;
      handle.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        startResize(e, ann, pos);
      });
      el.appendChild(handle);
    });
  }

  function startResize(e, ann, handlePos) {
    e.preventDefault();
    pushUndo();

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = ann.x;
    const origY = ann.y;
    const origW = ann.width || 200;
    const origH = ann.height || 60;
    const MIN_SIZE = 30;

    const onMouseMove = (e) => {
      const dx = (e.clientX - startX) / scaleFactor;
      const dy = (e.clientY - startY) / scaleFactor;

      let newX = origX, newY = origY, newW = origW, newH = origH;

      // Horizontal
      if (handlePos.includes('r')) {
        newW = Math.max(MIN_SIZE, origW + dx);
      } else if (handlePos.includes('l')) {
        newW = Math.max(MIN_SIZE, origW - dx);
        newX = origX + origW - newW;
      }

      // Vertical
      if (handlePos.includes('b')) {
        newH = Math.max(MIN_SIZE, origH + dy);
      } else if (handlePos.includes('t')) {
        newH = Math.max(MIN_SIZE, origH - dy);
        newY = origY + origH - newH;
      }

      ann.x = Math.round(newX);
      ann.y = Math.round(newY);
      ann.width = Math.round(newW);
      ann.height = Math.round(newH);

      renderAnnotations();
      showProperties(ann);
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  // ==================== Overlay Click (Create Annotation) ====================

  annotationOverlay.addEventListener('mousedown', (e) => {
    if (isPreviewMode) return;
    if (currentTool === 'select') {
      // Click on empty space to deselect
      if (e.target === annotationOverlay) {
        deselectAnnotation();
      }
      return;
    }

    // Get position relative to overlay (accounting for scale)
    const rect = annotationOverlay.getBoundingClientRect();
    const x = (e.clientX - rect.left) / scaleFactor;
    const y = (e.clientY - rect.top) / scaleFactor;

    createAnnotation(currentTool, x, y);

    // Switch back to select tool
    currentTool = 'select';
    updateToolButtons();
  });

  // Make overlay interactive for creating/selecting
  annotationOverlay.style.pointerEvents = 'auto';

  // ==================== Tool Selection ====================

  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTool = btn.dataset.tool;
      updateToolButtons();
    });
  });

  function updateToolButtons() {
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === currentTool);
    });
    annotationOverlay.style.cursor = currentTool === 'select' ? 'default' : 'crosshair';
  }

  // ==================== Step Navigation ====================

  btnPrev.addEventListener('click', () => {
    if (currentStepIndex > 0) {
      currentStepIndex--;
      renderStep();
    }
  });

  btnNext.addEventListener('click', () => {
    if (currentStepIndex < demo.steps.length - 1) {
      currentStepIndex++;
      renderStep();
    }
  });

  btnAddStep.addEventListener('click', () => {
    if (!demo) return;
    const newStep = {
      id: generateId(),
      url: 'about:blank',
      title: '새 스텝',
      html: '<!DOCTYPE html><html><head><style>body{display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;color:#888;}</style></head><body><p>빈 스텝 - 확장 프로그램에서 새 페이지를 캡처하세요</p></body></html>',
      viewport: { width: 1440, height: 900 },
      annotations: []
    };
    demo.steps.push(newStep);
    currentStepIndex = demo.steps.length - 1;
    renderStep();
  });

  // ==================== Steps Panel ====================

  function renderStepsPanel() {
    if (!demo) return;
    stepsPanel.innerHTML = demo.steps.map((step, i) => `
      <div class="step-thumb ${i === currentStepIndex ? 'active' : ''}" data-index="${i}">
        <span class="step-thumb-num">${i + 1}</span>
        <span class="step-thumb-title">${escapeHTML(step.title || '제목 없음')}</span>
        <button class="step-thumb-delete" data-index="${i}" title="스텝 삭제">&times;</button>
      </div>
    `).join('');

    stepsPanel.querySelectorAll('.step-thumb').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.classList.contains('step-thumb-delete')) return;
        currentStepIndex = parseInt(el.dataset.index);
        renderStep();
      });
    });

    stepsPanel.querySelectorAll('.step-thumb-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.index);
        if (demo.steps.length <= 1) return; // 최소 1개 스텝 유지
        demo.steps.splice(idx, 1);
        if (currentStepIndex >= demo.steps.length) {
          currentStepIndex = demo.steps.length - 1;
        }
        renderStep();
      });
    });
  }

  // ==================== Mode Toggle ====================

  btnMode.addEventListener('click', () => {
    isPreviewMode = !isPreviewMode;
    btnMode.textContent = isPreviewMode ? '미리보기' : '편집';
    btnMode.classList.toggle('preview-active', isPreviewMode);
    toolPanel.style.display = isPreviewMode ? 'none' : 'block';
    currentAnnotationIndex = 0;
    deselectAnnotation();
    renderAnnotations();
  });

  // ==================== Undo ====================

  function pushUndo() {
    const step = demo.steps[currentStepIndex];
    const snapshot = JSON.stringify(step.annotations || []);
    // Avoid duplicate snapshots
    if (undoStack.length > 0 && undoStack[undoStack.length - 1].snapshot === snapshot) return;
    undoStack.push({
      stepIndex: currentStepIndex,
      snapshot
    });
    if (undoStack.length > MAX_UNDO) undoStack.shift();
  }

  function undo() {
    if (undoStack.length === 0) return;
    const entry = undoStack.pop();
    if (entry.stepIndex !== currentStepIndex) {
      currentStepIndex = entry.stepIndex;
    }
    demo.steps[currentStepIndex].annotations = JSON.parse(entry.snapshot);
    selectedAnnotation = null;
    propsPanel.classList.add('hidden');
    renderAnnotations();
    renderStepsPanel();
  }

  btnUndo.addEventListener('click', undo);

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      e.preventDefault();
      undo();
    }
  });

  // ==================== Export ====================

  btnExportJSON.addEventListener('click', () => {
    if (!demo) return;
    const json = JSON.stringify(demo, null, 2);
    downloadFile(json, sanitizeFilename(demo.title || '데모') + '.splitdemo.json', 'application/json');
  });

  btnExportHTML.addEventListener('click', () => {
    if (!demo || typeof window.SplitDemoExport === 'undefined') return;
    const html = window.SplitDemoExport(demo);
    downloadFile(html, sanitizeFilename(demo.title || '데모') + '.html', 'text/html');
  });

  // ==================== Resize Handling ====================

  window.addEventListener('resize', () => {
    if (demo) renderStep();
  });

  // ==================== Utilities ====================

  function generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  function hexToRGBA(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function sanitizeFilename(name) {
    return name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50);
  }

  // ==================== Deploy to GitHub ====================

  const GITHUB_REPO = 'portone-io/ai-demo-web';
  const GITHUB_DEPLOY_PATH = 'application/demo-sales/site';
  const TOKEN_KEY = 'splitdemo_github_token';

  const btnDeploy = document.getElementById('btn-deploy');
  const tokenModal = document.getElementById('token-modal');
  const tokenInput = document.getElementById('token-input');
  const tokenCancel = document.getElementById('token-cancel');
  const tokenSave = document.getElementById('token-save');
  const deployResultModal = document.getElementById('deploy-result-modal');
  const deployResultTitle = document.getElementById('deploy-result-title');
  const deployResultMessage = document.getElementById('deploy-result-message');
  const deployResultClose = document.getElementById('deploy-result-close');

  let pendingDeploy = false;

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
  }

  function showTokenModal() {
    tokenInput.value = getToken();
    tokenModal.classList.remove('hidden');
    tokenInput.focus();
  }

  function hideTokenModal() {
    tokenModal.classList.add('hidden');
    tokenInput.value = '';
  }

  function showDeployResult(title, messageHTML) {
    deployResultTitle.textContent = title;
    deployResultMessage.innerHTML = messageHTML;
    deployResultModal.classList.remove('hidden');
  }

  function hideDeployResult() {
    deployResultModal.classList.add('hidden');
  }

  function setDeployButtonState(deploying) {
    if (deploying) {
      btnDeploy.disabled = true;
      btnDeploy.classList.add('deploying');
      btnDeploy.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
        배포 중...`;
    } else {
      btnDeploy.disabled = false;
      btnDeploy.classList.remove('deploying');
      btnDeploy.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>
        배포`;
    }
  }

  async function githubAPI(method, path, token, body) {
    const res = await fetch(`https://api.github.com${path}`, {
      method,
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.message || `GitHub API error (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function deployToGitHub() {
    if (!demo || typeof window.SplitDemoExport === 'undefined') return;

    const token = getToken();
    if (!token) {
      pendingDeploy = true;
      showTokenModal();
      return;
    }

    const title = demo.title || '데모';
    const filename = sanitizeFilename(title);
    const html = window.SplitDemoExport(demo);
    const timestamp = Date.now();
    const branchName = `splitdemo/${filename}-${timestamp}`;
    const folderPath = `${GITHUB_DEPLOY_PATH}/${filename}-${timestamp}`;

    setDeployButtonState(true);

    let step = '';
    try {
      // Extract base64 images from HTML, replace with relative paths
      step = '이미지 추출';
      const images = [];
      const processedHtml = html.replace(
        /(<img\s[^>]*src\s*=\s*["'])(data:image\/([^;]+);base64,([^"']+))(["'][^>]*>)/gi,
        (match, prefix, fullDataUrl, ext, base64Data, suffix) => {
          const imgName = `img_${images.length}.${ext === 'jpeg' ? 'jpg' : ext}`;
          images.push({ name: imgName, base64: base64Data });
          return `${prefix}${imgName}${suffix}`;
        }
      );
      // Also handle CSS background-image with data URIs
      const finalHtml = processedHtml.replace(
        /(url\(\s*["']?)(data:image\/([^;]+);base64,([^"')]+))(["']?\s*\))/gi,
        (match, prefix, fullDataUrl, ext, base64Data, suffix) => {
          const imgName = `img_${images.length}.${ext === 'jpeg' ? 'jpg' : ext}`;
          images.push({ name: imgName, base64: base64Data });
          return `${prefix}${imgName}${suffix}`;
        }
      );

      // 1. Get main branch SHA
      step = 'main 브랜치 조회';
      const refData = await githubAPI('GET', `/repos/${GITHUB_REPO}/git/ref/heads/main`, token);
      const mainSha = refData.object.sha;

      // 2. Upload image blobs
      step = '이미지 업로드';
      const treeItems = [];
      for (let i = 0; i < images.length; i++) {
        step = `이미지 업로드 (${i + 1}/${images.length})`;
        const imgBlob = await githubAPI('POST', `/repos/${GITHUB_REPO}/git/blobs`, token, {
          content: images[i].base64,
          encoding: 'base64',
        });
        treeItems.push({
          path: `${folderPath}/${images[i].name}`,
          mode: '100644',
          type: 'blob',
          sha: imgBlob.sha,
        });
      }

      // 3. Upload HTML blob
      step = 'HTML 업로드';
      const htmlBase64 = btoa(unescape(encodeURIComponent(finalHtml)));
      const htmlBlob = await githubAPI('POST', `/repos/${GITHUB_REPO}/git/blobs`, token, {
        content: htmlBase64,
        encoding: 'base64',
      });
      treeItems.push({
        path: `${folderPath}/index.html`,
        mode: '100644',
        type: 'blob',
        sha: htmlBlob.sha,
      });

      // 4. Get base tree
      step = '트리 조회';
      const commitData = await githubAPI('GET', `/repos/${GITHUB_REPO}/git/commits/${mainSha}`, token);
      const baseTreeSha = commitData.tree.sha;

      // 5. Create tree with all files
      step = '트리 생성';
      const treeData = await githubAPI('POST', `/repos/${GITHUB_REPO}/git/trees`, token, {
        base_tree: baseTreeSha,
        tree: treeItems,
      });

      // 6. Create commit
      step = '커밋 생성';
      const newCommit = await githubAPI('POST', `/repos/${GITHUB_REPO}/git/commits`, token, {
        message: `feat(demo-sales): add ${title} demo`,
        tree: treeData.sha,
        parents: [mainSha],
      });

      // 7. Create branch pointing to new commit
      step = '브랜치 생성';
      await githubAPI('POST', `/repos/${GITHUB_REPO}/git/refs`, token, {
        ref: `refs/heads/${branchName}`,
        sha: newCommit.sha,
      });

      // 8. Create PR
      step = 'PR 생성';
      const prData = await githubAPI('POST', `/repos/${GITHUB_REPO}/pulls`, token, {
        title: `feat(demo-sales): ${title} 데모 추가`,
        head: branchName,
        base: 'main',
        body: 'SplitDemo 에디터에서 생성된 데모입니다.',
      });

      showDeployResult('배포 완료', `PR이 생성되었습니다.<br><a href="${escapeHTML(prData.html_url)}" target="_blank" rel="noopener">${escapeHTML(prData.html_url)}</a>`);
    } catch (err) {
      let msg = `[${step}] ${err.message}`;
      if (err.status === 401) {
        msg = '토큰이 유효하지 않습니다. 토큰을 다시 설정해 주세요.';
        localStorage.removeItem(TOKEN_KEY);
      } else if (err.status === 404) {
        msg = `[${step}] 리포지토리를 찾을 수 없거나 접근 권한이 없습니다.`;
      }
      showDeployResult('배포 실패', escapeHTML(msg));
    } finally {
      setDeployButtonState(false);
    }
  }

  // Event listeners
  btnDeploy.addEventListener('click', deployToGitHub);

  tokenCancel.addEventListener('click', () => {
    pendingDeploy = false;
    hideTokenModal();
  });

  tokenSave.addEventListener('click', () => {
    const token = tokenInput.value.trim();
    if (!token) {
      tokenInput.focus();
      return;
    }
    setToken(token);
    hideTokenModal();
    if (pendingDeploy) {
      pendingDeploy = false;
      deployToGitHub();
    }
  });

  tokenInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') tokenSave.click();
    if (e.key === 'Escape') tokenCancel.click();
  });

  deployResultClose.addEventListener('click', hideDeployResult);
  deployResultModal.addEventListener('click', (e) => {
    if (e.target === deployResultModal) hideDeployResult();
  });
  tokenModal.addEventListener('click', (e) => {
    if (e.target === tokenModal) {
      pendingDeploy = false;
      hideTokenModal();
    }
  });
})();
