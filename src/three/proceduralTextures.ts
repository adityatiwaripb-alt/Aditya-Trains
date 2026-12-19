import * as THREE from 'three';

function finalizeColorTexture(canvas: HTMLCanvasElement, maxAniso: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(canvas: HTMLCanvasElement, maxAniso: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.max(1, maxAniso);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createBallastTextures(maxAniso: number, repeatX = 6, repeatY = 180) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#5c5852';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#666666';
  bCtx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 3.8;
    const shade = 68 + Math.floor(rand() * 58);
    const warm = Math.floor(rand() * 14) - 4;
    ctx.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.5)},${shade - 4})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const bv = 80 + Math.floor(rand() * 155);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: finalizeColorTexture(colorCanvas, maxAniso, repeatX, repeatY),
    bumpMap: finalizeDataTexture(bumpCanvas, maxAniso, repeatX, repeatY),
  };
}

export function createGroundFieldTexture(maxAniso: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#697252';
  ctx.fillRect(0, 0, size, size);

  let seed = 4201;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 10 + rand() * 38;
    const h = 8 + rand() * 28;
    const v = rand();
    if (v < 0.4) ctx.fillStyle = 'rgba(90, 108, 62, 0.28)';
    else if (v < 0.78) ctx.fillStyle = 'rgba(130, 118, 78, 0.22)';
    else ctx.fillStyle = 'rgba(74, 88, 52, 0.25)';
    ctx.fillRect(x, y, w, h);
  }
  return finalizeColorTexture(canvas, maxAniso, 40, 160);
}

export function createPlatformSurfaceTexture(maxAniso: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete tile grid
  ctx.strokeStyle = 'rgba(55, 62, 70, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  // Subtle weathering speckles
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const c = 135 + (i % 45);
    ctx.fillStyle = `rgba(${c},${c},${c},0.22)`;
    ctx.fillRect(x, y, 2, 2);
  }
  return finalizeColorTexture(canvas, maxAniso, 2, 32);
}

export function createStationBoardTexture(hindi: string, english: string, code: string, maxAniso: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Iconic Indian Railways bright yellow board
  ctx.fillStyle = '#f5b800';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Crisp black outer border
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 18;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  // Subtle chamfered corner lines
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  // Hindi line
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 84px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(hindi, canvas.width / 2, 132);

  // English line
  ctx.font = '800 78px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(english, canvas.width / 2, 248);

  // Elevation / Station code line
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillStyle = '#1f2937';
  ctx.fillText(`CODE: ${code}  ·  ALT 321m  ·  NORTHERN RAILWAY`, canvas.width / 2, 322);

  return finalizeColorTexture(canvas, maxAniso);
}

export function createDepartureBoardTexture(trainName: string, number: string, status: string, maxAniso: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c1218';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = '#f59e0b';
  ctx.font = '700 38px "JetBrains Mono", monospace';
  ctx.fillText(`${number}  ${trainName}`, 28, 66);

  ctx.fillStyle = '#22c55e';
  ctx.font = '600 30px "JetBrains Mono", monospace';
  ctx.fillText(`PF 01  ·  ${status}`, 28, 120);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText('CDG ─────────► NDLS  (130 KMPH)', 28, 162);

  return finalizeColorTexture(canvas, maxAniso);
}

export function createWap7SideTexture(maxAniso: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // White upper body
  ctx.fillStyle = '#e8ebee';
  ctx.fillRect(0, 0, 1024, 256);

  // Iconic WAP-7 crimson horizontal band
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 128, 1024, 34);

  // Dark gray bottom skirt line
  ctx.fillStyle = '#374151';
  ctx.fillRect(0, 218, 1024, 38);

  // Grille louvers in the middle
  ctx.fillStyle = '#cbd5e1';
  for (let i = 0; i < 4; i++) {
    const gx = 240 + i * 140;
    ctx.fillRect(gx, 48, 100, 62);
    ctx.fillStyle = '#475569';
    for (let y = 54; y < 108; y += 8) {
      ctx.fillRect(gx + 6, y, 88, 3);
    }
    ctx.fillStyle = '#cbd5e1';
  }

  // Indian Railways emblem text & road number
  ctx.fillStyle = '#991b1b';
  ctx.font = '800 32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('भारतीय रेल  ·  INDIAN RAILWAYS', 512, 194);

  ctx.fillStyle = '#111827';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('WAP-7', 58, 194);
  ctx.textAlign = 'right';
  ctx.fillText('30328 GZB', 966, 194);

  // Cab door outlines
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 40, 64, 170);
  ctx.strokeRect(924, 40, 64, 170);

  return finalizeColorTexture(canvas, maxAniso);
}

export function createLhbCoachSideTexture(coachNum: string, maxAniso: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Authentic LHB Rajdhani Crimson Red body
  ctx.fillStyle = '#a61c24';
  ctx.fillRect(0, 0, 1024, 256);

  // Metallic silver/grey window belt
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(0, 66, 1024, 96);

  // Thin crisp silver lower pinstripe
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 198, 1024, 10);

  // Dark gray bottom skirt
  ctx.fillStyle = '#374151';
  ctx.fillRect(0, 224, 1024, 32);

  // Tinted passenger windows
  for (let i = 0; i < 8; i++) {
    const wx = 128 + i * 98;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx, 78, 76, 68);
    // Warm subtle cabin interior glow reflection
    const g = ctx.createLinearGradient(wx, 78, wx + 76, 146);
    g.addColorStop(0, 'rgba(255, 220, 150, 0.25)');
    g.addColorStop(0.5, 'rgba(148, 163, 184, 0.14)');
    g.addColorStop(1, 'rgba(15, 23, 42, 0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(wx + 4, 82, 68, 60);
    // Window rubber frame
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(wx, 78, 76, 68);
  }

  // Coach branding text
  ctx.fillStyle = '#fef08a';
  ctx.font = '700 26px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`INDIAN RAILWAYS   ·   ${coachNum}   ·   LHB AC EXPRESS`, 512, 184);

  // Destination board near door
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(108, 168, 102, 24);
  ctx.fillStyle = '#f59e0b';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillText('12006 NDLS', 159, 184);

  return finalizeColorTexture(canvas, maxAniso);
}

export function createWap7FrontBadgeTexture(maxAniso: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 54px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WAP-7  30328', 256, 72);
  ctx.fillStyle = '#fde047';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText('GZB  ·  6350 HP', 256, 128);
  return finalizeColorTexture(canvas, maxAniso);
}

export function createCabGaugeTexture(
  title: string,
  unit: string,
  min: number,
  max: number,
  value: number,
  accent: string,
  maxAniso: number
) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d131a';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.stroke();

  const start = Math.PI * 0.75;
  const span = Math.PI * 1.5;
  const ticks = 8;
  for (let i = 0; i <= ticks; i++) {
    const t = i / ticks;
    const ang = start + t * span;
    const x1 = 128 + Math.cos(ang) * 90;
    const y1 = 128 + Math.sin(ang) * 90;
    const x2 = 128 + Math.cos(ang) * 108;
    const y2 = 128 + Math.sin(ang) * 108;
    ctx.strokeStyle = i >= ticks - 1 ? '#ef4444' : '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Value arc
  const frac = THREE.MathUtils.clamp((value - min) / (max - min), 0, 1);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 82, start, start + frac * span);
  ctx.stroke();

  // Text
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.font = '700 22px "Barlow Condensed", sans-serif';
  ctx.fillText(title, 128, 76);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.fillText(value.toFixed(max > 10 ? 0 : 1), 128, 178);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(unit, 128, 208);

  return finalizeColorTexture(canvas, maxAniso);
}

// --- Snow Plow Cozy Mountain Town Textures ---

export function createCobblestoneRoadTexture(maxAniso: number, repeatX = 12, repeatY = 12) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#4a4540';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 2;
      const y = r * rowH + 2;
      const shade = 92 + ((r * 17 + c * 31) & 31);
      const warm = ((r + c) % 3) * 5;
      ctx.fillStyle = `rgb(${shade + warm},${shade},${shade - 4})`;
      ctx.beginPath();
      ctx.roundRect(x, y, colW - 4, rowH - 4, 5);
      ctx.fill();

      bCtx.fillStyle = `rgb(${160 + ((r * 13 + c * 29) & 45)},${160},${160})`;
      bCtx.beginPath();
      bCtx.roundRect(x, y, colW - 4, rowH - 4, 5);
      bCtx.fill();
    }
  }

  return {
    map: finalizeColorTexture(colorCanvas, maxAniso, repeatX, repeatY),
    bumpMap: finalizeDataTexture(bumpCanvas, maxAniso, repeatX, repeatY),
  };
}

export function createSparkleSnowTexture(maxAniso: number, repeatX = 8, repeatY = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#edf4fc';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 600; i++) {
    const x = (i * 97) % size;
    const y = (i * 151) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(205,222,240,0.45)';
    ctx.fillRect(x, y, 2 + (i % 3), 2 + (i % 3));
  }
  return finalizeColorTexture(canvas, maxAniso, repeatX, repeatY);
}

export function createChaletWallTexture(maxAniso: number, baseHex: string) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Horizontal timber planks
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < size; y += 24) {
    ctx.fillRect(0, y, size, 3);
  }
  ctx.fillStyle = 'rgba(255,245,220,0.08)';
  for (let y = 4; y < size; y += 24) {
    ctx.fillRect(0, y, size, 2);
  }
  return finalizeColorTexture(canvas, maxAniso, 1, 1);
}
