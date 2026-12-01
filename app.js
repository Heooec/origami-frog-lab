/**
 * app.js
 * UI 이벤트 바인딩, 실험 기록 관리, 미션 체크 및 Web Audio 효과음
 */

document.addEventListener('DOMContentLoaded', () => {
  // ---------------- Web Audio 효과음 ----------------
  let soundEnabled = true;
  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  window.playJumpSound = (intensity = 0.65) => {
    if (!soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(160 + intensity * 120, now);
    osc.frequency.exponentialRampToValueAtTime(520 + intensity * 240, now + 0.14);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  };

  window.playLandSound = () => {
    if (!soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  };

  function playFoldSound() {
    if (!soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 0.06;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  const btnSound = document.getElementById('btn-sound-toggle');
  if (btnSound) {
    btnSound.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      btnSound.setAttribute('aria-pressed', String(soundEnabled));
      btnSound.innerHTML = soundEnabled
        ? '<span class="sound-icon">🔊</span> 효과음 켜짐'
        : '<span class="sound-icon">🔇</span> 효과음 꺼짐';
    });
  }

  // ---------------- 탭 전환 ----------------
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');

  function switchTab(tabName) {
    tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    tabPanels.forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ---------------- 종이접기 시뮬레이터 ----------------
  const foldingSim = new OrigamiFoldingSimulator('folding-canvas');
  const btnFoldPrev = document.getElementById('btn-fold-prev');
  const btnFoldNext = document.getElementById('btn-fold-next');
  const btnFoldAuto = document.getElementById('btn-fold-auto');

  btnFoldPrev?.addEventListener('click', () => {
    foldingSim.stopAuto();
    btnFoldAuto.textContent = '▶ 자동 재생';
    if (foldingSim.prev()) playFoldSound();
  });

  btnFoldNext?.addEventListener('click', () => {
    foldingSim.stopAuto();
    btnFoldAuto.textContent = '▶ 자동 재생';
    if (foldingSim.next()) playFoldSound();
  });

  btnFoldAuto?.addEventListener('click', () => {
    const running = foldingSim.toggleAuto();
    btnFoldAuto.textContent = running ? '⏸ 일시정지' : '▶ 자동 재생';
  });

  document.querySelectorAll('#fold-colors .swatch').forEach((sw) => {
    sw.addEventListener('click', () => {
      document.querySelectorAll('#fold-colors .swatch').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      foldingSim.setColors(sw.dataset.front, sw.dataset.back);
      playFoldSound();
    });
  });

  document.getElementById('btn-go-experiment')?.addEventListener('click', () => {
    switchTab('physics');
  });

  // ---------------- 점프 물리 실험실 ----------------
  const experimentLogs = [];
  const testedSizes = new Set();
  const missionState = { m1: false, m2: false, m3: false };

  function updateMissions(record) {
    if (record.distanceCm >= 70) missionState.m1 = true;
    if (record.upright && record.distanceCm > 5) missionState.m2 = true;
    testedSizes.add(record.sizeCm);
    if (testedSizes.size >= 3) missionState.m3 = true;

    const map = { 1: missionState.m1, 2: missionState.m2, 3: missionState.m3 };
    Object.entries(map).forEach(([id, done]) => {
      const el = document.querySelector(`.mission-item[data-mission="${id}"]`);
      if (!el) return;
      el.classList.toggle('completed', done);
      const chk = el.querySelector('.mission-check');
      if (chk) chk.textContent = done ? '✅' : '⬜';
    });
  }

  function renderLogTable() {
    const tbody = document.getElementById('log-tbody');
    const countEl = document.getElementById('trial-count');
    const bestEl = document.getElementById('best-record');
    if (!tbody) return;

    countEl.textContent = String(experimentLogs.length);
    if (experimentLogs.length === 0) {
      tbody.innerHTML =
        '<tr class="empty-row"><td colspan="9">아직 실험 기록이 없습니다. <strong>점프 실행!</strong> 버튼을 눌러 첫 데이터를 측정해 보세요.</td></tr>';
      bestEl.textContent = '최고 기록: -';
      return;
    }

    const best = Math.max(...experimentLogs.map((r) => r.distanceCm));
    bestEl.textContent = `최고 기록: ${best.toFixed(1)} cm`;

    tbody.innerHTML = '';
    [...experimentLogs].reverse().forEach((r) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${r.trial}</td>
        <td>${r.materialName}</td>
        <td>${r.sizeCm} cm</td>
        <td>${r.forcePct}%</td>
        <td>${r.pressPosPct}%</td>
        <td><strong>${r.distanceCm.toFixed(1)} cm</strong></td>
        <td>${r.maxHeightCm.toFixed(1)} cm</td>
        <td>${r.flips}회전</td>
        <td>${
          r.upright
            ? '<span class="pill-success">네 발 착지</span>'
            : '<span class="pill-flip">뒤집힘</span>'
        }</td>
      `;
      tbody.appendChild(tr);
    });
  }

  const physicsSim = new FrogPhysicsSim('physics-canvas', (result) => {
    const dEl = document.getElementById('metric-distance');
    const hEl = document.getElementById('metric-height');
    const tEl = document.getElementById('metric-time');
    const fEl = document.getElementById('metric-flips');
    const lEl = document.getElementById('metric-landing');

    if (dEl) dEl.innerHTML = `${result.distanceCm.toFixed(1)} <small>cm</small>`;
    if (hEl) hEl.innerHTML = `${result.maxHeightCm.toFixed(1)} <small>cm</small>`;
    if (tEl) tEl.innerHTML = `${result.flightTime.toFixed(2)} <small>초</small>`;
    if (fEl) fEl.innerHTML = `${result.flips} <small>회전</small>`;
    if (lEl) {
      lEl.innerHTML = result.upright
        ? '<span style="color:#166534">네 발 착지 성공!</span>'
        : '<span style="color:#b91c1c">뒤집힘 (180°)</span>';
    }

    const record = {
      trial: experimentLogs.length + 1,
      ...result
    };
    experimentLogs.push(record);
    renderLogTable();
    updateMissions(record);
  });

  function refreshMaterialStats() {
    const spec = physicsSim.getMaterialSpec();
    const statsEl = document.getElementById('material-stats');
    if (statsEl) {
      statsEl.innerHTML = `<span>질량: <strong>${spec.mass} g</strong></span><span>탄성계수: <strong>${spec.stiffnessLabel}</strong></span>`;
    }
  }

  const selectMaterial = document.getElementById('select-material');
  selectMaterial?.addEventListener('change', () => {
    physicsSim.params.material = selectMaterial.value;
    refreshMaterialStats();
    physicsSim.render();
  });

  document.querySelectorAll('#size-selector .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#size-selector .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      physicsSim.params.sizeCm = Number(btn.dataset.size);
      refreshMaterialStats();
      physicsSim.reset();
    });
  });

  const rangeForce = document.getElementById('range-force');
  const valForce = document.getElementById('val-force');
  rangeForce?.addEventListener('input', () => {
    const v = Number(rangeForce.value);
    physicsSim.params.forcePct = v;
    if (valForce) valForce.textContent = `${v} %`;
  });

  const rangePos = document.getElementById('range-position');
  const valPos = document.getElementById('val-position');
  rangePos?.addEventListener('input', () => {
    const v = Number(rangePos.value);
    physicsSim.params.pressPosPct = v;
    const label = v <= 30 ? '꼬리쪽' : v <= 55 ? '중간' : '중앙부';
    if (valPos) valPos.textContent = `${label} (${v}%)`;
    physicsSim.render();
  });

  document.querySelectorAll('#spring-selector .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#spring-selector .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      physicsSim.params.springFactor = Number(btn.dataset.spring);
    });
  });

  document.querySelectorAll('#physics-colors .swatch').forEach((sw) => {
    sw.addEventListener('click', () => {
      document.querySelectorAll('#physics-colors .swatch').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      physicsSim.params.color = sw.dataset.color;
      physicsSim.render();
    });
  });

  document.getElementById('chk-trail')?.addEventListener('change', (e) => {
    physicsSim.params.showTrail = e.target.checked;
    physicsSim.render();
  });

  document.getElementById('chk-vectors')?.addEventListener('change', (e) => {
    physicsSim.params.showVectors = e.target.checked;
    physicsSim.render();
  });

  document.getElementById('btn-jump')?.addEventListener('click', () => {
    physicsSim.launch();
  });

  document.getElementById('btn-reset-pos')?.addEventListener('click', () => {
    physicsSim.reset();
    document.getElementById('metric-landing').textContent = '대기 중';
  });

  document.getElementById('btn-reset-vars')?.addEventListener('click', () => {
    selectMaterial.value = 'origami';
    physicsSim.params.material = 'origami';
    physicsSim.params.sizeCm = 15;
    physicsSim.params.forcePct = 65;
    physicsSim.params.pressPosPct = 30;
    physicsSim.params.springFactor = 1.0;

    rangeForce.value = 65;
    valForce.textContent = '65 %';
    rangePos.value = 30;
    valPos.textContent = '꼬리쪽 (30%)';

    document.querySelectorAll('#size-selector .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.size === '15'));
    document.querySelectorAll('#spring-selector .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.spring === '1.0'));
    refreshMaterialStats();
    physicsSim.reset();
  });

  document.getElementById('btn-clear-log')?.addEventListener('click', () => {
    experimentLogs.length = 0;
    renderLogTable();
  });

  document.getElementById('btn-export-csv')?.addEventListener('click', () => {
    if (experimentLogs.length === 0) {
      alert('내보낼 실험 기록이 없습니다.');
      return;
    }
    const headers = ['시행', '종이재질', '크기(cm)', '누르는힘(%)', '누른위치(%)', '비거리(cm)', '최고높이(cm)', '체공시간(s)', '공중회전', '착지상태'];
    const rows = experimentLogs.map((r) => [
      r.trial,
      r.materialName,
      r.sizeCm,
      r.forcePct,
      r.pressPosPct,
      r.distanceCm.toFixed(1),
      r.maxHeightCm.toFixed(1),
      r.flightTime.toFixed(2),
      r.flips,
      r.upright ? '네 발 착지' : '뒤집힘'
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'origami_frog_experiment.csv';
    a.click();
    URL.revokeObjectURL(url);
  });

  // ---------------- 원본 영상 모달 ----------------
  const modal = document.getElementById('video-modal');
  const ytIframe = document.getElementById('yt-iframe');
  const YT_EMBED_URL = 'https://www.youtube.com/embed/6PvZecBYhhQ?rel=0';

  function openModal() {
    if (!modal) return;
    ytIframe.src = YT_EMBED_URL;
    modal.classList.remove('hidden');
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.add('hidden');
    ytIframe.src = '';
  }

  document.getElementById('btn-video-modal')?.addEventListener('click', openModal);
  document.getElementById('btn-close-modal')?.addEventListener('click', closeModal);
  document.getElementById('modal-backdrop')?.addEventListener('click', closeModal);

  refreshMaterialStats();
});
