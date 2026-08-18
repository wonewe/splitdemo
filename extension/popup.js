// popup.js - Extension popup logic
// Uses IndexedDB instead of chrome.storage.local to avoid quota limits

(function () {
  'use strict';

  const DB_NAME = 'splitdemo';
  const DB_VERSION = 1;
  const STORE_STEPS = 'steps';
  const STORE_META = 'meta';
  const TITLE_KEY = 'demo_title';

  const btnCapture = document.getElementById('btn-capture');
  const btnExport = document.getElementById('btn-export');
  const btnClear = document.getElementById('btn-clear');
  const demoTitleInput = document.getElementById('demo-title');
  const statusEl = document.getElementById('status');
  const stepList = document.getElementById('step-list');
  const stepCount = document.getElementById('step-count');

  let steps = [];
  let db = null;

  // Initialize
  openDB().then(() => loadState());

  // Event listeners
  btnCapture.addEventListener('click', captureCurrentPage);
  btnExport.addEventListener('click', exportJSON);
  btnClear.addEventListener('click', clearAll);
  demoTitleInput.addEventListener('input', () => {
    putMeta(TITLE_KEY, demoTitleInput.value);
  });

  // ==================== IndexedDB Helpers ====================

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains(STORE_STEPS)) {
          d.createObjectStore(STORE_STEPS, { keyPath: 'id' });
        }
        if (!d.objectStoreNames.contains(STORE_META)) {
          d.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = (e) => {
        db = e.target.result;
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
  }

  function getAllSteps() {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_STEPS, 'readonly');
      const store = tx.objectStore(STORE_STEPS);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  function putStep(step) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_STEPS, 'readwrite');
      const store = tx.objectStore(STORE_STEPS);
      const req = store.put(step);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  function deleteStep(id) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_STEPS, 'readwrite');
      const store = tx.objectStore(STORE_STEPS);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  function clearSteps() {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_STEPS, 'readwrite');
      const store = tx.objectStore(STORE_STEPS);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  function getMeta(key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const store = tx.objectStore(STORE_META);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result?.value ?? '');
      req.onerror = () => reject(req.error);
    });
  }

  function putMeta(key, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      const store = tx.objectStore(STORE_META);
      const req = store.put({ key, value });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  // ==================== State ====================

  async function loadState() {
    steps = await getAllSteps();
    // Sort by insertion order (we store an _order field)
    steps.sort((a, b) => (a._order || 0) - (b._order || 0));
    demoTitleInput.value = await getMeta(TITLE_KEY);
    renderSteps();
  }

  async function saveStep(step) {
    step._order = Date.now();
    await putStep(step);
    steps.push(step);
    renderSteps();
  }

  function renderSteps() {
    stepCount.textContent = steps.length;
    btnExport.disabled = steps.length === 0;

    if (steps.length === 0) {
      stepList.innerHTML = '<p class="empty-state">캡처된 스텝이 없습니다</p>';
      return;
    }

    stepList.innerHTML = steps.map((step, i) => `
      <div class="step-item" data-index="${i}">
        <span class="step-number">${i + 1}</span>
        <div class="step-info">
          <div class="step-title">${escapeHTML(step.title || '제목 없음')}</div>
          <div class="step-url">${escapeHTML(step.url)}</div>
        </div>
        <button class="step-delete" data-index="${i}" title="스텝 삭제">&times;</button>
      </div>
    `).join('');

    // Attach delete handlers
    stepList.querySelectorAll('.step-delete').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.index);
        const removed = steps.splice(idx, 1)[0];
        if (removed) await deleteStep(removed.id);
        renderSteps();
      });
    });
  }

  // ==================== Capture ====================

  async function captureCurrentPage() {
    showStatus('페이지 캡처 중...', 'loading');
    btnCapture.disabled = true;

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab) {
        showStatus('활성 탭을 찾을 수 없습니다', 'error');
        return;
      }

      if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') ||
          tab.url.startsWith('about:') || tab.url.startsWith('edge://')) {
        showStatus('브라우저 내부 페이지는 캡처할 수 없습니다', 'error');
        return;
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });

      if (!results || !results[0] || !results[0].result) {
        showStatus('캡처 실패 - 결과 없음', 'error');
        return;
      }

      const captureData = results[0].result;

      showStatus('이미지 및 스타일 처리 중...', 'loading');

      const processed = await chrome.runtime.sendMessage({
        type: 'PROCESS_CAPTURE',
        data: captureData
      });

      if (!processed || !processed.success) {
        showStatus('처리 실패: ' + (processed?.error || '알 수 없는 오류'), 'error');
        return;
      }

      const step = {
        id: generateId(),
        url: captureData.url,
        title: captureData.title || '제목 없음',
        html: processed.result.html,
        viewport: captureData.viewport,
        annotations: []
      };

      await saveStep(step);

      showStatus(`스텝 ${steps.length} 캡처 완료!`, 'success');
    } catch (err) {
      console.error('Capture error:', err);
      showStatus('오류: ' + err.message, 'error');
    } finally {
      btnCapture.disabled = false;
    }
  }

  // ==================== Export ====================

  function exportJSON() {
    if (steps.length === 0) return;

    // Strip internal _order field from export
    const cleanSteps = steps.map(({ _order, ...rest }) => rest);

    const demo = {
      id: generateId(),
      title: demoTitleInput.value || '제목 없는 데모',
      steps: cleanSteps
    };

    const json = JSON.stringify(demo, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeFilename(demo.title) + '.splitdemo.json';
    a.click();

    URL.revokeObjectURL(url);
    showStatus('내보내기 완료!', 'success');
  }

  // ==================== Clear ====================

  async function clearAll() {
    if (steps.length === 0) return;
    if (!confirm('모든 캡처된 스텝을 삭제하시겠습니까?')) return;
    await clearSteps();
    steps = [];
    renderSteps();
    showStatus('모든 스텝이 삭제되었습니다', 'success');
  }

  // ==================== Utilities ====================

  function showStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'status ' + type;

    if (type !== 'loading') {
      setTimeout(() => {
        statusEl.className = 'status hidden';
      }, 3000);
    }
  }

  function generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function sanitizeFilename(name) {
    return name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50);
  }
})();
