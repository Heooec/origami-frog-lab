/**
 * physics.js
 * 종이 개구리 탄성-포물선 점프 물리 시뮬레이션 엔진
 */

const PAPER_MATERIALS = {
  origami: {
    name: '일반 색종이',
    mass15: 1.8, // g
    stiffness: 1.0,
    stiffnessLabel: '보통',
    drag: 0.045
  },
  construction: {
    name: '도화지',
    mass15: 4.2,
    stiffness: 1.75,
    stiffnessLabel: '강함',
    drag: 0.032
  },
  copy: {
    name: 'A4 복사용지',
    mass15: 1.6,
    stiffness: 0.72,
    stiffnessLabel: '약함',
    drag: 0.052
  },
  hanji: {
    name: '한지',
    mass15: 1.1,
    stiffness: 0.55,
    stiffnessLabel: '부드러움',
    drag: 0.068
  },
  cardstock: {
    name: '두꺼운 카드지',
    mass15: 6.5,
    stiffness: 2.35,
    stiffnessLabel: '초강력',
    drag: 0.025
  }
};

class FrogPhysicsSim {
  constructor(canvasId, onComplete) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.onComplete = onComplete;

    // 화면 스케일: 1 cm = 5.2 px (출발선 x=70px -> 최대 ~155cm 표시)
    this.pxPerCm = 5.2;
    this.startX = 75; // px
    this.groundY = 330; // px

    // 실험 파라미터
    this.params = {
      material: 'origami',
      sizeCm: 15,
      forcePct: 65,
      pressPosPct: 30, // 10(꼬리) ~ 80(중앙)
      springFactor: 1.0,
      color: '#38a169',
      showTrail: true,
      showVectors: true
    };

    // 시뮬레이션 상태
    this.state = 'idle'; // 'idle' | 'charging' | 'flying' | 'landed'
    this.frog = {
      xCm: 0,
      yCm: 0,
      vx: 0, // cm/s
      vy: 0, // cm/s
      angle: 0, // rad
      omega: 0, // rad/s
      compression: 0 // 0 ~ 1
    };

    this.trail = [];
    this.maxHeightCm = 0;
    this.flightTime = 0;
    this.totalRotation = 0;
    this.rafId = null;
    this.lastTime = 0;

    // 캔버스 직접 누르기(드래그/홀드) 상태
    this.chargeInterval = null;

    this.bindCanvasInteraction();
    this.render();
  }

  getMaterialSpec() {
    const mat = PAPER_MATERIALS[this.params.material];
    const scale = this.params.sizeCm / 15;
    const mass = mat.mass15 * scale * scale;
    return {
      ...mat,
      mass: Number(mass.toFixed(2))
    };
  }

  reset() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.state = 'idle';
    this.frog = { xCm: 0, yCm: 0, vx: 0, vy: 0, angle: 0, omega: 0, compression: 0 };
    this.trail = [];
    this.maxHeightCm = 0;
    this.flightTime = 0;
    this.totalRotation = 0;
    this.render();
  }

  bindCanvasInteraction() {
    const pressIndicator = document.getElementById('press-indicator');
    const pressPctEl = document.getElementById('press-pct');

    const startCharge = (e) => {
      if (this.state === 'flying') return;
      e.preventDefault();
      this.reset();
      this.state = 'charging';
      let pct = 15;
      this.frog.compression = pct / 100;
      if (pressIndicator) pressIndicator.classList.remove('hidden');
      if (pressPctEl) pressPctEl.textContent = `${pct}%`;

      clearInterval(this.chargeInterval);
      this.chargeInterval = setInterval(() => {
        pct = Math.min(100, pct + 3);
        this.frog.compression = pct / 100;
        this.params.forcePct = pct;
        const rangeForce = document.getElementById('range-force');
        const valForce = document.getElementById('val-force');
        if (rangeForce) rangeForce.value = pct;
        if (valForce) valForce.textContent = `${pct} %`;
        if (pressPctEl) pressPctEl.textContent = `${pct}%`;
        this.render();
      }, 35);
    };

    const releaseCharge = () => {
      if (this.state !== 'charging') return;
      clearInterval(this.chargeInterval);
      if (pressIndicator) pressIndicator.classList.add('hidden');
      this.launch();
    };

    this.canvas.addEventListener('pointerdown', startCharge);
    window.addEventListener('pointerup', releaseCharge);
  }

  launch() {
    this.reset();
    const spec = this.getMaterialSpec();
    const forceNorm = this.params.forcePct / 100; // 0.15 ~ 1.0
    const sizeScale = this.params.sizeCm / 15;

    // 탄성 에너지 E = 0.5 * k * x^2 -> 초기 속력 v0 (cm/s)
    // 큰 종이는 관성이 크지만 스프링 길이도 길어짐
    const kEffective = spec.stiffness * this.params.springFactor * Math.pow(sizeScale, 1.35);
    const energy = 0.5 * kEffective * Math.pow(forceNorm, 1.75) * 420;
    const massKgScale = spec.mass / 1.8;
    const speedCmS = Math.sqrt((2 * energy) / Math.max(0.35, massKgScale)) * 12.5;

    // 누르는 위치(10% 꼬리 ~ 80% 중앙)에 따른 발사각 및 회전 각속도
    const posNorm = (this.params.pressPosPct - 10) / 70; // 0(꼬리) ~ 1(중앙)
    const angleDeg = 38 + posNorm * 38; // 38° ~ 76°
    const angleRad = (angleDeg * Math.PI) / 180;

    this.frog.vx = speedCmS * Math.cos(angleRad);
    this.frog.vy = speedCmS * Math.sin(angleRad);

    // 토크(회전): 중앙에 가까울수록 + 힘과 탄성이 클수록 공중제비 증가
    const torqueFactor = 0.45 + posNorm * 1.15;
    this.frog.omega = -(forceNorm * torqueFactor * spec.stiffness * 10.5);

    this.state = 'flying';
    this.lastTime = performance.now();
    this.trail.push({ xCm: 0, yCm: 0 });

    if (window.playJumpSound) window.playJumpSound(forceNorm);
    this.rafId = requestAnimationFrame((t) => this.step(t));
  }

  step(now) {
    const dt = Math.min(0.032, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.state !== 'flying') return;

    const spec = this.getMaterialSpec();
    const gCm = 981; // 9.81 m/s^2 = 981 cm/s^2
    const drag = spec.drag * (15 / this.params.sizeCm);

    // 공기 저항 가속도
    const speed = Math.hypot(this.frog.vx, this.frog.vy);
    const ax = -drag * this.frog.vx * (speed * 0.0025);
    const ay = -gCm - drag * this.frog.vy * (speed * 0.0025);

    this.frog.vx += ax * dt;
    this.frog.vy += ay * dt;
    this.frog.xCm += this.frog.vx * dt;
    this.frog.yCm += this.frog.vy * dt;
    this.frog.angle += this.frog.omega * dt;
    this.totalRotation += Math.abs(this.frog.omega * dt);
    this.flightTime += dt;

    if (this.frog.yCm > this.maxHeightCm) {
      this.maxHeightCm = this.frog.yCm;
    }

    this.trail.push({ xCm: this.frog.xCm, yCm: Math.max(0, this.frog.yCm) });

    // 실시간 계기판 업데이트
    this.updateLiveMetrics();

    // 착지 판정
    if (this.frog.yCm <= 0 && this.frog.vy < 0) {
      this.frog.yCm = 0;
      this.state = 'landed';
      if (window.playLandSound) window.playLandSound();

      // 착지 각도 정규화 (0 ~ 360도)
      let deg = ((this.frog.angle * 180) / Math.PI) % 360;
      if (deg < 0) deg += 360;
      const upright = deg <= 75 || deg >= 285;
      // 착지 시 자연스럽게 수평 또는 뒤집힌 자세로 안착
      this.frog.angle = upright ? 0 : Math.PI;

      const flips = Math.round(this.totalRotation / (Math.PI * 2));
      this.render();
      if (this.onComplete) {
        this.onComplete({
          materialName: spec.name,
          sizeCm: this.params.sizeCm,
          forcePct: this.params.forcePct,
          pressPosPct: this.params.pressPosPct,
          distanceCm: this.frog.xCm,
          maxHeightCm: this.maxHeightCm,
          flightTime: this.flightTime,
          flips,
          upright
        });
      }
      return;
    }

    this.render();
    this.rafId = requestAnimationFrame((t) => this.step(t));
  }

  updateLiveMetrics() {
    const dEl = document.getElementById('metric-distance');
    const hEl = document.getElementById('metric-height');
    const tEl = document.getElementById('metric-time');
    const fEl = document.getElementById('metric-flips');
    const lEl = document.getElementById('metric-landing');

    if (dEl) dEl.innerHTML = `${this.frog.xCm.toFixed(1)} <small>cm</small>`;
    if (hEl) hEl.innerHTML = `${this.maxHeightCm.toFixed(1)} <small>cm</small>`;
    if (tEl) tEl.innerHTML = `${this.flightTime.toFixed(2)} <small>초</small>`;
    if (fEl) fEl.innerHTML = `${(this.totalRotation / (Math.PI * 2)).toFixed(1)} <small>회전</small>`;
    if (lEl) lEl.textContent = '비행 중...';
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 1. 높이 눈금선 (10cm 간격)
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillStyle = '#64748b';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    for (let cm = 10; cm <= 50; cm += 10) {
      const y = this.groundY - cm * this.pxPerCm;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.fillText(`${cm}cm`, 8, y - 4);
    }

    // 2. 바닥선 & cm 자 눈금
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    ctx.lineTo(w, this.groundY);
    ctx.stroke();

    ctx.textAlign = 'center';
    for (let cm = 0; cm <= 150; cm += 10) {
      const x = this.startX + cm * this.pxPerCm;
      if (x > w - 15) break;
      const isMajor = cm % 20 === 0;
      ctx.beginPath();
      ctx.moveTo(x, this.groundY);
      ctx.lineTo(x, this.groundY + (isMajor ? 12 : 7));
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = isMajor ? 2 : 1;
      ctx.stroke();
      if (isMajor) {
        ctx.fillStyle = '#334155';
        ctx.fillText(`${cm}cm`, x, this.groundY + 26);
      }
    }
    ctx.restore();

    // 3. 포물선 궤적
    if (this.params.showTrail && this.trail.length > 1) {
      ctx.save();
      ctx.beginPath();
      this.trail.forEach((pt, idx) => {
        const px = this.startX + pt.xCm * this.pxPerCm;
        const py = this.groundY - pt.yCm * this.pxPerCm;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // 4. 개구리 그리기 (측면 종이접기 실루엣 + Z자 스프링)
    const frogX = this.startX + this.frog.xCm * this.pxPerCm;
    const frogY = this.groundY - this.frog.yCm * this.pxPerCm;
    const scale = (this.params.sizeCm / 15) * 0.95 + 0.15;

    ctx.save();
    ctx.translate(frogX, frogY);
    ctx.rotate(this.frog.angle);

    // 그림자 (땅에 가까울수록 진함)
    if (this.frog.yCm < 30) {
      ctx.save();
      ctx.rotate(-this.frog.angle);
      ctx.translate(0, this.frog.yCm * this.pxPerCm);
      ctx.fillStyle = `rgba(0,0,0,${Math.max(0.05, 0.22 - this.frog.yCm * 0.006)})`;
      ctx.beginPath();
      ctx.ellipse(0, 3, 24 * scale, 5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const comp = this.state === 'charging' ? this.frog.compression * 0.55 : 0;
    const bodyH = (18 * (1 - comp)) * scale;
    const bodyW = 44 * scale;

    // Z자 계단 스프링 다리
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3 * scale;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-bodyW * 0.45, 0);
    ctx.lineTo(-bodyW * 0.05, -bodyH * 0.55);
    ctx.lineTo(-bodyW * 0.35, -bodyH * 0.85);
    ctx.stroke();

    // 개구리 몸통 (측면 삼각 종이접기)
    ctx.beginPath();
    ctx.moveTo(-bodyW * 0.4, -bodyH * 0.75);
    ctx.lineTo(bodyW * 0.55, -bodyH * 1.15); // 머리 끝
    ctx.lineTo(bodyW * 0.45, 0); // 앞다리 발
    ctx.lineTo(bodyW * 0.1, -bodyH * 0.35);
    ctx.closePath();
    ctx.fillStyle = this.params.color;
    ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 눈
    ctx.beginPath();
    ctx.arc(bodyW * 0.34, -bodyH * 0.92, 4.2 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bodyW * 0.36, -bodyH * 0.92, 2 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();

    // 누르는 위치 표시 마커 (대기/충전 중일 때)
    if (this.state === 'idle' || this.state === 'charging') {
      const posNorm = (this.params.pressPosPct - 10) / 70;
      const markerX = -bodyW * 0.35 + posNorm * (bodyW * 0.55);
      const markerY = -bodyH * 0.85 - posNorm * (bodyH * 0.18);
      ctx.beginPath();
      ctx.arc(markerX, markerY - 6, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();

    // 5. 속도 벡터 화살표
    if (this.params.showVectors && this.state === 'flying') {
      ctx.save();
      const vScale = 0.14;
      const vxPx = this.frog.vx * vScale;
      const vyPx = -this.frog.vy * vScale;
      ctx.beginPath();
      ctx.moveTo(frogX, frogY);
      ctx.lineTo(frogX + vxPx, frogY + vyPx);
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }
}
