const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights';
const EXPRESSIONS = [
  'happy',
  'sad',
  'angry',
  'surprised',
  'neutral',
  'disgusted',
  'fearful'
];

const state = {
  modelsReady: false,
  stream: null,
  frameId: null,
  currentExpressions: null,
  currentExpression: null,
  currentGuess: null,
  loaded: false
};

const els = {
  loadBtn: document.getElementById('loadBtn'),
  startBtn: document.getElementById('startBtn'),
  stopBtn: document.getElementById('stopBtn'),
  video: document.getElementById('video'),
  overlay: document.getElementById('overlay'),
  statusBadge: document.getElementById('statusBadge'),
  faceCount: document.getElementById('faceCount'),
  faceCountBadge: document.getElementById('faceCountBadge'),
  resultSummary: document.getElementById('resultSummary'),
  bars: document.getElementById('bars'),
  answerText: document.getElementById('answerText'),
  answerButtons: document.getElementById('answerButtons'),
  guessResult: document.getElementById('guessResult'),
  emptyState: document.getElementById('emptyState')
};

function setStatus(message, tone = 'waiting') {
  els.statusBadge.textContent = message;
  els.statusBadge.className = `status-pill status-${tone}`;
}

function updateFaceCount(amount) {
  els.faceCount.textContent = String(amount);
  els.faceCountBadge.textContent = amount > 0 ? `${amount} 個人臉` : '尚未偵測';
}

function clearBars() {
  els.bars.innerHTML = '';
  state.currentExpressions = null;
  state.currentExpression = null;
}

function renderBars(expressions) {
  clearBars();

  const sorted = Object.entries(expressions).sort((a, b) => b[1] - a[1]);
  const best = sorted[0];
  state.currentExpression = best?.[0] || null;
  state.currentExpressions = expressions;

  if (!best) {
    els.resultSummary.innerHTML = '<p>目前尚未取得辨識結果。</p>';
    els.answerText.textContent = '等待系統辨識...';
    els.guessResult.textContent = '選擇一個答案來開始遊戲。';
    els.guessResult.className = 'guess-result';
    return;
  }

  const percentage = Math.round(best[1] * 100);
  els.resultSummary.innerHTML = `<p><strong>${formatExpression(best[0])}</strong> 為目前最高機率表情，信心度為 <strong>${percentage}%</strong>。</p>`;

  els.answerText.textContent = `目前系統答案：${formatExpression(best[0])}（${percentage}%）`;
  els.guessResult.textContent = '選擇一個答案來開始遊戲。';
  els.guessResult.className = 'guess-result';

  sorted.forEach(([name, value]) => {
    const row = document.createElement('div');
    row.className = 'bar-row';

    const header = document.createElement('div');
    header.className = 'bar-header';
    header.innerHTML = `<span>${formatExpression(name)}</span><span>${Math.round(value * 100)}%</span>`;

    const track = document.createElement('div');
    track.className = 'bar-track';

    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    fill.style.width = `${Math.max(value * 100, 2)}%`;

    track.appendChild(fill);
    row.appendChild(header);
    row.appendChild(track);
    els.bars.appendChild(row);
  });

  renderAnswerButtons();
}

function renderAnswerButtons() {
  els.answerButtons.innerHTML = '';

  EXPRESSIONS.forEach((expression) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer-btn';
    button.textContent = formatExpression(expression);
    button.addEventListener('click', () => {
      state.currentGuess = expression;
      renderAnswerButtons();
      checkGuess();
    });

    if (state.currentGuess === expression) {
      button.classList.add('active');
    }

    els.answerButtons.appendChild(button);
  });
}

function checkGuess() {
  if (!state.currentExpression) {
    els.guessResult.textContent = '目前尚未偵測到有效表情。';
    els.guessResult.className = 'guess-result';
    return;
  }

  if (state.currentGuess === state.currentExpression) {
    els.guessResult.textContent = `答對了！系統答案就是 ${formatExpression(state.currentExpression)}。`;
    els.guessResult.className = 'guess-result correct';
  } else {
    els.guessResult.textContent = `還差一點，系統答案是 ${formatExpression(state.currentExpression)}，你選的是 ${formatExpression(state.currentGuess)}。`;
    els.guessResult.className = 'guess-result wrong';
  }
}

function formatExpression(value) {
  const map = {
    happy: '開心',
    sad: '難過',
    angry: '生氣',
    surprised: '驚訝',
    neutral: '中性',
    disgusted: '噁心',
    fearful: '害怕'
  };
  return map[value] || value;
}

async function loadModels() {
  if (state.modelsReady) {
    return;
  }

  setStatus('模型載入中...', 'loading');
  try {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
    ]);
    state.modelsReady = true;
    setStatus('模型已載入，可開始辨識', 'ready');
    els.startBtn.disabled = false;
    els.loadBtn.disabled = true;
    els.emptyState.style.display = 'none';
  } catch (error) {
    console.error(error);
    setStatus('模型載入失敗，請重新整理後重試', 'waiting');
    els.emptyState.textContent = '模型載入失敗，請重新整理或稍後再試。';
    els.emptyState.style.display = 'grid';
  }
}

function stopDetectionLoop() {
  if (state.frameId) {
    cancelAnimationFrame(state.frameId);
    state.frameId = null;
  }
}

async function startCamera() {
  if (!state.modelsReady) {
    setStatus('請先載入模型', 'waiting');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: 'user'
      }
    });

    state.stream = stream;
    els.video.srcObject = stream;
    await els.video.play();

    els.startBtn.disabled = true;
    els.stopBtn.disabled = false;
    setStatus('鏡頭已啟動，開始偵測人臉', 'ready');
    els.emptyState.style.display = 'none';
    detectLoop();
  } catch (error) {
    console.error(error);
    setStatus('無法存取鏡頭，請確認瀏覽器權限', 'waiting');
    els.emptyState.textContent = '無法取得鏡頭權限，請檢查瀏覽器設定。';
    els.emptyState.style.display = 'grid';
  }
}

function stopCamera() {
  stopDetectionLoop();

  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }

  els.video.srcObject = null;
  els.startBtn.disabled = false;
  els.stopBtn.disabled = true;
  updateFaceCount(0);
  clearBars();
  state.currentGuess = null;
  renderAnswerButtons();
  els.resultSummary.innerHTML = '<p>目前尚未取得辨識結果。</p>';
  els.answerText.textContent = '等待系統辨識...';
  els.guessResult.textContent = '選擇一個答案來開始遊戲。';
  els.guessResult.className = 'guess-result';
  els.emptyState.style.display = 'grid';
  setStatus('鏡頭已停止', 'waiting');
}

async function detectLoop() {
  if (!state.stream) {
    return;
  }

  const video = els.video;
  if (video.readyState < 2) {
    state.frameId = requestAnimationFrame(detectLoop);
    return;
  }

  const displaySize = { width: video.videoWidth, height: video.videoHeight };
  faceapi.matchDimensions(els.overlay, displaySize);

  try {
    const detections = await faceapi
      .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceExpressions();

    const resized = faceapi.resizeResults(detections, displaySize);
    const ctx = els.overlay.getContext('2d');
    ctx.clearRect(0, 0, els.overlay.width, els.overlay.height);

    if (resized.length > 0) {
      faceapi.draw.drawDetections(els.overlay, resized);
      updateFaceCount(resized.length);
      renderBars(resized[0].expressions);
      els.emptyState.style.display = 'none';
    } else {
      updateFaceCount(0);
      clearBars();
      els.resultSummary.innerHTML = '<p>尚未偵測到人臉，請靠近鏡頭並保持正面。</p>';
      els.answerText.textContent = '等待系統辨識...';
      els.guessResult.textContent = '選擇一個答案來開始遊戲。';
      els.guessResult.className = 'guess-result';
      state.currentGuess = null;
      renderAnswerButtons();
    }
  } catch (error) {
    console.error(error);
  }

  state.frameId = requestAnimationFrame(detectLoop);
}

function bindEvents() {
  els.loadBtn.addEventListener('click', loadModels);
  els.startBtn.addEventListener('click', startCamera);
  els.stopBtn.addEventListener('click', stopCamera);
}

window.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  renderAnswerButtons();
  setStatus('等待載入模型', 'waiting');
});
