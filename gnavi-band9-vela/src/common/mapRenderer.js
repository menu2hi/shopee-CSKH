/**
 * Engine vẽ Bản đồ Vector 2D trên Canvas 192x490 của Xiaomi Smart Band 9
 * Hỗ trợ đầy đủ cả chế độ dọc (Thường: 192x490) và xoay ngang cổ tay (Tay trái / Tay phải: 490x192)
 */

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arc(x + w - radius, y + radius, radius, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arc(x + w - radius, y + h - radius, radius, 0, Math.PI / 2);
  ctx.lineTo(x + radius, y + h);
  ctx.arc(x + radius, y + h - radius, radius, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + radius);
  ctx.arc(x + radius, y + radius, radius, Math.PI, (Math.PI * 3) / 2);
  ctx.closePath();
}

function truncateText(str, maxLen) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 1) + '…';
}

function drawManeuverArrow(ctx, dir, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color || '#FFFFFF';
  ctx.fillStyle = color || '#FFFFFF';
  ctx.lineWidth = Math.max(3, size * 0.17);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const half = size * 0.42;

  if (dir === 'left' || dir === 'sharp_left') {
    // Mũi tên đi lên rồi bẻ sang trái giống ảnh mẫu G Navigation
    ctx.beginPath();
    ctx.moveTo(cx + half * 0.55, cy + half * 0.85);
    ctx.lineTo(cx + half * 0.55, cy - half * 0.25);
    ctx.lineTo(cx - half * 0.75, cy - half * 0.25);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - half * 0.95, cy - half * 0.25);
    ctx.lineTo(cx - half * 0.25, cy - half * 0.82);
    ctx.lineTo(cx - half * 0.25, cy + half * 0.32);
    ctx.closePath();
    ctx.fill();
  } else if (dir === 'right' || dir === 'sharp_right') {
    ctx.beginPath();
    ctx.moveTo(cx - half * 0.55, cy + half * 0.85);
    ctx.lineTo(cx - half * 0.55, cy - half * 0.25);
    ctx.lineTo(cx + half * 0.75, cy - half * 0.25);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + half * 0.95, cy - half * 0.25);
    ctx.lineTo(cx + half * 0.25, cy - half * 0.82);
    ctx.lineTo(cx + half * 0.25, cy + half * 0.32);
    ctx.closePath();
    ctx.fill();
  } else if (dir === 'slight_left') {
    ctx.beginPath();
    ctx.moveTo(cx + half * 0.45, cy + half * 0.8);
    ctx.lineTo(cx - half * 0.55, cy - half * 0.55);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - half * 0.75, cy - half * 0.75);
    ctx.lineTo(cx - half * 0.7, cy + half * 0.05);
    ctx.lineTo(cx + half * 0.05, cy - half * 0.65);
    ctx.closePath();
    ctx.fill();
  } else if (dir === 'slight_right') {
    ctx.beginPath();
    ctx.moveTo(cx - half * 0.45, cy + half * 0.8);
    ctx.lineTo(cx + half * 0.55, cy - half * 0.55);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + half * 0.75, cy - half * 0.75);
    ctx.lineTo(cx + half * 0.7, cy + half * 0.05);
    ctx.lineTo(cx - half * 0.05, cy - half * 0.65);
    ctx.closePath();
    ctx.fill();
  } else if (dir === 'uturn') {
    ctx.beginPath();
    ctx.moveTo(cx + half * 0.5, cy + half * 0.8);
    ctx.lineTo(cx + half * 0.5, cy - half * 0.25);
    ctx.arc(cx, cy - half * 0.25, half * 0.5, 0, Math.PI, true);
    ctx.lineTo(cx - half * 0.5, cy + half * 0.45);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - half * 0.5, cy + half * 0.85);
    ctx.lineTo(cx - half * 0.95, cy + half * 0.25);
    ctx.lineTo(cx - half * 0.05, cy + half * 0.25);
    ctx.closePath();
    ctx.fill();
  } else {
    // Đi thẳng / Mặc định
    ctx.beginPath();
    ctx.moveTo(cx, cy + half * 0.85);
    ctx.lineTo(cx, cy - half * 0.45);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy - half * 0.95);
    ctx.lineTo(cx - half * 0.62, cy - half * 0.2);
    ctx.lineTo(cx + half * 0.62, cy - half * 0.2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawSpeedSignAndCurrent(ctx, cx, topY, limitVal, speedVal, gap) {
  const r = 21;
  const isOver = limitVal > 0 && speedVal > limitVal + 3;

  // 1. Biển giới hạn tốc độ tròn trắng viền đỏ
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, topY, r, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#DC2626';
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(limitVal || 50), cx, topY + 1);

  // 2. Vòng tròn tốc độ hiện tại nền xanh dương (hoặc đỏ khi quá tốc độ)
  const cy2 = topY + r * 2 + (gap || 8);
  ctx.beginPath();
  ctx.arc(cx, cy2, r, 0, Math.PI * 2);
  ctx.fillStyle = isOver ? '#DC2626' : '#2563EB';
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(String(speedVal || 0), cx, cy2 - 4);
  ctx.fillStyle = '#DBEAFE';
  ctx.font = '10px sans-serif';
  ctx.fillText('km/h', cx, cy2 + 10);
  ctx.restore();
}

function drawCityMapLayer(ctx, carX, carY, pxPerM, pts, cams, w, h) {
  // Nền đường phố đô thị tối
  ctx.fillStyle = '#565A62';
  ctx.fillRect(0, 0, w, h);

  // Vẽ các ô tòa nhà hai bên trục đường để tạo không gian bản đồ rõ nét
  ctx.fillStyle = '#2B2E34';
  const blockW = 64;
  for (let row = -3; row <= 3; row++) {
    const by = carY + row * 95 - 75;
    drawRoundedRect(ctx, carX - 24 - blockW, by, blockW, 74, 4);
    ctx.fill();
    drawRoundedRect(ctx, carX + 24, by, blockW, 74, 4);
    ctx.fill();
  }

  // Các đường giao cắt ngang
  ctx.strokeStyle = '#757982';
  ctx.lineWidth = 14;
  let turnScreenY = carY - 125;
  if (pts && pts.length >= 3) {
    turnScreenY = carY + pts[Math.min(2, pts.length - 1)][1] * pxPerM;
  }
  ctx.beginPath();
  ctx.moveTo(0, turnScreenY);
  ctx.lineTo(w, turnScreenY);
  ctx.stroke();

  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, carY + 38);
  ctx.lineTo(w, carY + 38);
  ctx.stroke();

  // Đường lộ trình chính (pts là mảng [eastMeters, forwardNegMeters])
  const routePts =
    pts && pts.length >= 2
      ? pts
      : [
          [0, 55],
          [0, 0],
          [0, -120],
          [-75, -120]
        ];

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Viền trắng ngoài của lộ trình
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 18;
  ctx.beginPath();
  for (let i = 0; i < routePts.length; i++) {
    const sx = carX + routePts[i][0] * pxPerM;
    const sy = carY + routePts[i][1] * pxPerM;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Lõi xanh dương của lộ trình
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 12;
  ctx.beginPath();
  for (let i = 0; i < routePts.length; i++) {
    const sx = carX + routePts[i][0] * pxPerM;
    const sy = carY + routePts[i][1] * pxPerM;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
  ctx.restore();

  // Vẽ điểm Camera phạt nguội trên đường nếu có
  if (cams && cams.length > 0) {
    for (let i = 0; i < cams.length; i++) {
      const cx = carX + cams[i][0] * pxPerM;
      const cy = carY + cams[i][1] * pxPerM;
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#EA580C';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }
  }

  // Vẽ chấm tròn vị trí GPS hiện tại + mũi tên xanh
  ctx.save();
  ctx.beginPath();
  ctx.arc(carX, carY, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.moveTo(carX, carY - 10);
  ctx.lineTo(carX - 7, carY + 7);
  ctx.lineTo(carX, carY + 3);
  ctx.lineTo(carX + 7, carY + 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderNavigationCanvas(ctx, frame) {
  if (!ctx || !frame) return;

  const cfg = frame.cfg || { time: 1, eta: 0, spd: 1, cam: 1, font: 0 };
  const wrist = frame.wrist || 'normal';
  const zoomM = frame.zoomM || 210;
  const fontBoost = cfg.font === 1 ? 2 : 0;

  ctx.clearRect(0, 0, 192, 490);

  if (wrist === 'left' || wrist === 'right') {
    // CHẾ ĐỘ XOAY NGANG (490 x 192) GIỐNG ẢNH 1, 2, 4, 10, 13, 14
    ctx.save();
    if (wrist === 'left') {
      ctx.translate(0, 490);
      ctx.rotate(-Math.PI / 2);
    } else {
      ctx.translate(192, 0);
      ctx.rotate(Math.PI / 2);
    }

    const W = 490;
    const H = 192;
    const carX = 305;
    const carY = 136;
    const pxPerM = 135 / zoomM;

    drawCityMapLayer(ctx, carX, carY, pxPerM, frame.pts, frame.cams, W, H);

    // Panel bên trái phủ mờ chứa mũi tên rẽ + mét màu vàng + tên đường
    ctx.fillStyle = 'rgba(22, 22, 27, 0.82)';
    ctx.fillRect(0, 0, 196, H);

    drawManeuverArrow(ctx, frame.dir || 'left', 70, 48, 38, '#FFFFFF');

    ctx.fillStyle = '#FDE047';
    ctx.font = `bold ${30 + fontBoost}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame.dist || '120 m', 38, 102);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${17 + fontBoost}px sans-serif`;
    ctx.fillText(truncateText(frame.st || 'Lê Thánh Tôn', 13), 38, 138);

    if (cfg.eta && frame.eta) {
      ctx.fillStyle = '#93C5FD';
      ctx.font = '13px sans-serif';
      ctx.fillText(truncateText(frame.eta, 16), 38, 164);
    }

    // Thẻ Camera giữa trên
    if (cfg.cam && frame.cam) {
      ctx.beginPath();
      ctx.arc(228, 38, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#EA580C';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      drawRoundedRect(ctx, 203, 55, 52, 20, 10);
      ctx.fillStyle = 'rgba(17,17,20,0.88)';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${frame.cam} m`, 229, 65);
    }

    // Giờ hiện tại trên đỉnh trục đường
    if (cfg.time && frame.time) {
      drawRoundedRect(ctx, 276, 12, 58, 24, 12);
      ctx.fillStyle = 'rgba(18,18,22,0.86)';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(frame.time, 305, 24);
    }

    // Cột phải: Biển giới hạn tốc độ + tốc độ hiện tại
    if (cfg.spd) {
      drawSpeedSignAndCurrent(ctx, 428, 66, frame.lim || 50, frame.spd || 0, 8);
    }

    ctx.restore();
    return;
  }

  // CHẾ ĐỘ DỌC MẶC ĐỊNH (192 x 490) GIỐNG ẢNH 15, 16, 17
  const W = 192;
  const H = 490;
  const carX = 100;
  const carY = 308;
  const pxPerM = 210 / zoomM;

  drawCityMapLayer(ctx, carX, carY, pxPerM, frame.pts, frame.cams, W, H);

  // Giờ hiện tại trên đỉnh viên thuốc
  if (cfg.time && frame.time) {
    drawRoundedRect(ctx, 64, 14, 64, 24, 12);
    ctx.fillStyle = 'rgba(18,18,22,0.86)';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame.time, 96, 26);
  }

  // Biển giới hạn tốc độ & Tốc độ hiện tại bên trái
  if (cfg.spd) {
    drawSpeedSignAndCurrent(ctx, 34, 78, frame.lim || 50, frame.spd || 0, 8);
  }

  // Thẻ Camera 350 m ngay dưới chấm xe
  if (cfg.cam && frame.cam) {
    drawRoundedRect(ctx, 42, 336, 108, 24, 12);
    ctx.fillStyle = 'rgba(15,15,18,0.92)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Camera ${frame.cam} m`, 96, 348);
  }

  // Panel chỉ dẫn rẽ dưới đáy mặt đồng hồ
  ctx.fillStyle = 'rgba(16, 16, 20, 0.90)';
  ctx.fillRect(0, 372, W, H - 372);

  drawManeuverArrow(ctx, frame.dir || 'left', 44, 400, 32, '#FFFFFF');

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${26 + fontBoost}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(frame.dist || '120 m', 66, 402);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = `bold ${16 + fontBoost}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(truncateText(frame.st || 'Lê Thánh Tôn', 13), 96, 436);

  if (cfg.eta && frame.eta) {
    ctx.fillStyle = '#93C5FD';
    ctx.font = '12px sans-serif';
    ctx.fillText(truncateText(frame.eta, 16), 96, 458);
  }
}
