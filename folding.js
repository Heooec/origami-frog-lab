/**
 * folding.js
 * 단계별 점프 개구리 종이접기 시뮬레이터
 */

class OrigamiFoldingSimulator {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.frontColor = '#38a169';
    this.backColor = '#dcfce7';
    this.currentStep = 0;
    this.autoTimer = null;

    this.steps = [
      {
        title: '1. 정사각형 색종이 준비',
        desc: '정사각형 색종이(15×15cm 권장)를 준비합니다. 개구리 겉면이 될 색상이 아래(바닥)를 향하도록 놓으세요.',
        tip: '종이의 두께와 결(섬유 방향)에 따라 점프할 때의 탄성 복원력이 달라집니다.'
      },
      {
        title: '2. 세로로 반 접기',
        desc: '색종이를 왼쪽에서 오른쪽으로 반 접어 직사각형 모양으로 만듭니다.',
        tip: '좌우 대칭이 정확해야 개구리가 점프할 때 옆으로 쏠리지 않고 똑바로 날아갑니다.'
      },
      {
        title: '3. 윗부분 X자 대각선 접기',
        desc: '위쪽 정사각형 영역의 양쪽 모서리를 대각선으로 교차하여 접었다 편 뒤, 수직 반접기 선을 냅니다.',
        tip: '종이 접기 선(Crease)을 손톱으로 꾹 눌러주면 삼각주머니가 깔끔하게 모입니다.'
      },
      {
        title: '4. 삼각주머니 접기 (머리 완성)',
        desc: '내어둔 대각선 자국을 따라 양쪽을 안으로 밀어 넣어 위쪽이 뾰족한 삼각형(집 모양)을 만듭니다.',
        tip: '이 삼각형 부분이 개구리의 머리와 앞몸통이 되어 공기 저항을 줄여줍니다.'
      },
      {
        title: '5. 앞다리 접기',
        desc: '삼각형의 양쪽 날개 끝을 바깥쪽 위를 향해 비스듬히 접어 올립니다.',
        tip: '앞다리는 착지할 때 충격을 흡수하고 몸의 균형을 잡는 지지대 역할을 합니다.'
      },
      {
        title: '6. 아랫부분 양쪽 안으로 접기',
        desc: '아래쪽 직사각형의 왼쪽·오른쪽 가장자리를 중심선에 맞춰 안쪽으로 접어 몸통을 좁힙니다.',
        tip: '몸통을 좁게 접을수록 종이가 여러 겹 겹쳐져 튼튼한 구조 강성이 생깁니다.'
      },
      {
        title: '7. 뒷다리 바깥으로 펼치기',
        desc: '아래쪽 끝을 위로 접어 올린 뒤 양쪽 모서리를 바깥으로 빼내어 뒷다리 모양을 만듭니다.',
        tip: '뒷다리의 각도가 지면과의 발사각을 안정화합니다.'
      },
      {
        title: '8. 계단 접기 (Z자 스프링)',
        desc: '몸통의 허리 부분을 위로 접었다가 다시 아래로 반 접어 측면에서 볼 때 Z자 계단 모양을 만듭니다.',
        tip: '핵심 장치! 이 Z자 주름이 눌렸다가 펴지며 탄성 에너지를 운동 에너지로 바꿉니다.'
      },
      {
        title: '9. 점프 개구리 완성!',
        desc: '개구리를 뒤집어 놓으면 완성! 이제 엉덩이(계단 접기 위)를 손가락으로 눌렀다 떼어 점프시켜 보세요.',
        tip: '누르는 위치가 뒤쪽일수록 멀리, 중앙일수록 높이 회전하며 점프합니다.'
      }
    ];

    this.initStepList();
    this.render();
  }

  initStepList() {
    const listEl = document.getElementById('step-list');
    if (!listEl) return;
    listEl.innerHTML = '';
    this.steps.forEach((step, idx) => {
      const li = document.createElement('li');
      li.className = 'step-item' + (idx === 0 ? ' active' : '');
      li.textContent = step.title;
      li.addEventListener('click', () => {
        this.stopAuto();
        this.goTo(idx);
      });
      listEl.appendChild(li);
    });
  }

  setColors(front, back) {
    this.frontColor = front;
    this.backColor = back;
    this.render();
  }

  goTo(idx) {
    this.currentStep = Math.max(0, Math.min(this.steps.length - 1, idx));
    this.updateUI();
    this.render();
  }

  next() {
    if (this.currentStep < this.steps.length - 1) {
      this.goTo(this.currentStep + 1);
      return true;
    }
    return false;
  }

  prev() {
    if (this.currentStep > 0) {
      this.goTo(this.currentStep - 1);
      return true;
    }
    return false;
  }

  toggleAuto() {
    if (this.autoTimer) {
      this.stopAuto();
      return false;
    }
    if (this.currentStep >= this.steps.length - 1) {
      this.goTo(0);
    }
    this.autoTimer = setInterval(() => {
      const moved = this.next();
      if (!moved) {
        this.stopAuto();
        const btn = document.getElementById('btn-fold-auto');
        if (btn) btn.textContent = '▶ 자동 재생';
      }
    }, 1800);
    return true;
  }

  stopAuto() {
    if (this.autoTimer) {
      clearInterval(this.autoTimer);
      this.autoTimer = null;
    }
  }

  updateUI() {
    const step = this.steps[this.currentStep];
    const badge = document.getElementById('fold-step-badge');
    const title = document.getElementById('step-title');
    const desc = document.getElementById('step-desc');
    const tip = document.getElementById('step-tip');

    if (badge) badge.textContent = `${this.currentStep + 1} / ${this.steps.length} 단계`;
    if (title) title.textContent = step.title;
    if (desc) desc.textContent = step.desc;
    if (tip) tip.innerHTML = `<strong>🔬 과학 포인트:</strong> ${step.tip}`;

    const items = document.querySelectorAll('#step-list .step-item');
    items.forEach((el, i) => {
      el.classList.toggle('active', i === this.currentStep);
    });
  }

  drawPoly(pts, fill, stroke = '#1f2937', lineWidth = 2) {
    const ctx = this.ctx;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  drawDashedLine(x1, y1, x2, y2, color = '#dc2626') {
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([7, 5]);
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  drawFoldArrow(x1, y1, cx, cy, x2, y2) {
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.stroke();

    const angle = Math.atan2(y2 - cy, x2 - cx);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 12 * Math.cos(angle - 0.45), y2 - 12 * Math.sin(angle - 0.45));
    ctx.lineTo(x2 - 12 * Math.cos(angle + 0.45), y2 - 12 * Math.sin(angle + 0.45));
    ctx.closePath();
    ctx.fillStyle = '#d97706';
    ctx.fill();
    ctx.restore();
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 은은한 모눈 배경
    ctx.strokeStyle = 'rgba(0,0,0,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const cx = w / 2;
    const cy = h / 2;
    const s = 140; // half square

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.12)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;

    switch (this.currentStep) {
      case 0: {
        // 정사각형 색종이
        this.drawPoly([[cx - s, cy - s], [cx + s, cy - s], [cx + s, cy + s], [cx - s, cy + s]], this.backColor);
        ctx.shadowColor = 'transparent';
        this.drawDashedLine(cx, cy - s, cx, cy + s);
        this.drawFoldArrow(cx - s + 25, cy, cx, cy - 35, cx + s - 25, cy);
        break;
      }
      case 1: {
        // 세로 반 접기 (직사각형)
        const rw = 76;
        this.drawPoly([[cx - rw, cy - s], [cx + rw, cy - s], [cx + rw, cy + s], [cx - rw, cy + s]], this.frontColor);
        ctx.shadowColor = 'transparent';
        // 윗부분 X자 점선
        this.drawDashedLine(cx - rw, cy - s, cx + rw, cy - s + rw * 2);
        this.drawDashedLine(cx + rw, cy - s, cx - rw, cy - s + rw * 2);
        this.drawDashedLine(cx - rw, cy - s + rw, cx + rw, cy - s + rw, '#2563eb');
        break;
      }
      case 2: {
        // X자 대각선 접기 표시
        const rw = 76;
        this.drawPoly([[cx - rw, cy - s], [cx + rw, cy - s], [cx + rw, cy + s], [cx - rw, cy + s]], this.frontColor);
        ctx.shadowColor = 'transparent';
        this.drawDashedLine(cx - rw, cy - s, cx + rw, cy - s + rw * 2);
        this.drawDashedLine(cx + rw, cy - s, cx - rw, cy - s + rw * 2);
        this.drawFoldArrow(cx - rw - 16, cy - s + 40, cx - rw + 20, cy - s + 10, cx - 10, cy - s + 75);
        this.drawFoldArrow(cx + rw + 16, cy - s + 40, cx + rw - 20, cy - s + 10, cx + 10, cy - s + 75);
        break;
      }
      case 3: {
        // 삼각주머니 완성 (집 모양)
        const rw = 76;
        const topY = cy - s;
        const midY = topY + rw * 1.4;
        const botY = cy + s;
        this.drawPoly([[cx - rw, midY], [cx + rw, midY], [cx + rw, botY], [cx - rw, botY]], this.frontColor);
        this.drawPoly([[cx, topY], [cx + rw, midY], [cx - rw, midY]], this.frontColor);
        ctx.shadowColor = 'transparent';
        this.drawDashedLine(cx, midY, cx - rw + 14, topY + 25);
        this.drawDashedLine(cx, midY, cx + rw - 14, topY + 25);
        break;
      }
      case 4: {
        // 앞다리 접기
        const rw = 76;
        const topY = cy - s;
        const midY = topY + rw * 1.4;
        const botY = cy + s;
        this.drawPoly([[cx - rw, midY], [cx + rw, midY], [cx + rw, botY], [cx - rw, botY]], this.frontColor);
        this.drawPoly([[cx, topY], [cx + rw, midY], [cx - rw, midY]], this.frontColor);
        // 접혀 올라간 앞다리
        this.drawPoly([[cx - 22, midY], [cx - rw - 28, topY + 35], [cx - rw + 8, midY - 12]], this.frontColor);
        this.drawPoly([[cx + 22, midY], [cx + rw + 28, topY + 35], [cx + rw - 8, midY - 12]], this.frontColor);
        ctx.shadowColor = 'transparent';
        this.drawDashedLine(cx - rw, midY, cx - rw, botY);
        this.drawDashedLine(cx + rw, midY, cx + rw, botY);
        this.drawDashedLine(cx - rw + 28, midY, cx - rw + 28, botY, '#2563eb');
        this.drawDashedLine(cx + rw - 28, midY, cx + rw - 28, botY, '#2563eb');
        break;
      }
      case 5: {
        // 아랫부분 양쪽 안으로 접기
        const rw = 48;
        const topY = cy - s;
        const midY = topY + 106;
        const botY = cy + s;
        this.drawPoly([[cx - rw, midY], [cx + rw, midY], [cx + rw, botY], [cx - rw, botY]], this.frontColor);
        this.drawPoly([[cx, topY], [cx + 76, midY], [cx - 76, midY]], this.frontColor);
        this.drawPoly([[cx - 22, midY], [cx - 104, topY + 35], [cx - 68, midY - 12]], this.frontColor);
        this.drawPoly([[cx + 22, midY], [cx + 104, topY + 35], [cx + 68, midY - 12]], this.frontColor);
        ctx.shadowColor = 'transparent';
        this.drawDashedLine(cx - rw, botY - 40, cx + rw, botY - 40);
        this.drawFoldArrow(cx, botY + 12, cx - 35, botY - 10, cx, botY - 45);
        break;
      }
      case 6: {
        // 뒷다리 바깥으로 펼치기
        const rw = 48;
        const topY = cy - s;
        const midY = topY + 106;
        const botY = cy + s - 32;
        this.drawPoly([[cx - rw, midY], [cx + rw, midY], [cx + rw, botY], [cx - rw, botY]], this.frontColor);
        this.drawPoly([[cx, topY], [cx + 76, midY], [cx - 76, midY]], this.frontColor);
        this.drawPoly([[cx - 22, midY], [cx - 104, topY + 35], [cx - 68, midY - 12]], this.frontColor);
        this.drawPoly([[cx + 22, midY], [cx + 104, topY + 35], [cx + 68, midY - 12]], this.frontColor);
        // 뒷다리
        this.drawPoly([[cx - rw, botY - 18], [cx - 105, botY + 38], [cx - 58, botY + 38], [cx - 25, botY]], this.frontColor);
        this.drawPoly([[cx + rw, botY - 18], [cx + 105, botY + 38], [cx + 58, botY + 38], [cx + 25, botY]], this.frontColor);
        ctx.shadowColor = 'transparent';
        this.drawDashedLine(cx - rw, midY + 30, cx + rw, midY + 30);
        break;
      }
      case 7: {
        // 계단 접기 (측면 Z자 스프링 도식)
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 16px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('옆에서 본 모습 (Z자 계단 스프링)', cx, cy - 95);

        ctx.beginPath();
        ctx.moveTo(cx - 130, cy + 40);
        ctx.lineTo(cx + 20, cy - 20);
        ctx.lineTo(cx - 40, cy + 30);
        ctx.lineTo(cx + 120, cy + 30);
        ctx.strokeStyle = this.frontColor;
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        // 누르는 손가락 표시
        this.drawFoldArrow(cx - 60, cy - 70, cx - 60, cy - 30, cx - 60, cy - 5);
        ctx.fillStyle = '#d97706';
        ctx.font = 'bold 14px "Noto Sans KR", sans-serif';
        ctx.fillText('여기를 눌렀다 떼면 점프!', cx - 60, cy - 78);
        break;
      }
      case 8: {
        // 완성된 개구리
        const rw = 50;
        const topY = cy - 115;
        const midY = topY + 90;
        const botY = cy + 65;
        this.drawPoly([[cx - rw, midY], [cx + rw, midY], [cx + rw, botY], [cx - rw, botY]], this.frontColor);
        this.drawPoly([[cx, topY], [cx + 76, midY], [cx - 76, midY]], this.frontColor);
        // 앞다리
        this.drawPoly([[cx - 22, midY], [cx - 102, topY + 25], [cx - 66, midY - 10]], this.frontColor);
        this.drawPoly([[cx + 22, midY], [cx + 102, topY + 25], [cx + 66, midY - 10]], this.frontColor);
        // 뒷다리
        this.drawPoly([[cx - rw, botY - 14], [cx - 105, botY + 42], [cx - 56, botY + 42], [cx - 24, botY]], this.frontColor);
        this.drawPoly([[cx + rw, botY - 14], [cx + 105, botY + 42], [cx + 56, botY + 42], [cx + 24, botY]], this.frontColor);

        ctx.shadowColor = 'transparent';
        // 눈
        [cx - 24, cx + 24].forEach((ex) => {
          ctx.beginPath();
          ctx.arc(ex, topY + 42, 10, 0, Math.PI * 2);
          ctx.fillStyle = '#fff';
          ctx.fill();
          ctx.strokeStyle = '#1f2937';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(ex, topY + 40, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#111827';
          ctx.fill();
        });
        break;
      }
    }
    ctx.restore();
  }
}
