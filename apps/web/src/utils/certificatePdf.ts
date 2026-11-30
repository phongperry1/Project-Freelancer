export interface CertificatePdfInput {
  studentName: string;
  courseTitle: string;
  teacherName: string;
  completedLessons: number;
  totalLessons: number;
  averageScore: number | null;
  issuedAt: string;
}

const PDF_WIDTH_PT = 841.89; // A4 Landscape width in points
const PDF_HEIGHT_PT = 595.28; // A4 Landscape height in points
const CANVAS_WIDTH = 1754; // ~150 DPI A4 Landscape
const CANVAS_HEIGHT = 1240;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawWrappedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  let y = startY;
  for (const line of lines) {
    ctx.fillText(line, centerX, y);
    y += lineHeight;
  }
  return y;
}

function buildSinglePageJpegPdf(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number,
): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    cursor += bytes.length;
  };
  const pushStr = (text: string) => {
    pushBytes(encoder.encode(text));
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const writeObject = (id: number, body: string | Uint8Array[]) => {
    offsets[id] = cursor;
    pushStr(`${id} 0 obj\n`);
    if (typeof body === 'string') {
      pushStr(body);
    } else {
      for (const part of body) pushBytes(part);
    }
    pushStr('\nendobj\n');
  };

  writeObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  writeObject(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  writeObject(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_WIDTH_PT} ${PDF_HEIGHT_PT}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );
  writeObject(4, [
    encoder.encode(
      `<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
    ),
    jpegBytes,
    encoder.encode('\nendstream'),
  ]);

  const contentStream = `q ${PDF_WIDTH_PT} 0 0 ${PDF_HEIGHT_PT} 0 0 cm /Im0 Do Q`;
  writeObject(
    5,
    `<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream`,
  );

  const xrefOffset = cursor;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
  );

  const output = new Uint8Array(cursor);
  let pos = 0;
  for (const chunk of chunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }

  return new Blob([output], { type: 'application/pdf' });
}

export async function downloadCourseCertificatePdf(cert: CertificatePdfInput): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ tạo tệp PDF.');
  }

  // Base warm academic parchment tint & soft radial accents
  const sheetBgGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  sheetBgGrad.addColorStop(0, '#ffffff');
  sheetBgGrad.addColorStop(0.58, '#fcfbf7');
  sheetBgGrad.addColorStop(1, '#f8f5ec');
  ctx.fillStyle = sheetBgGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Outer card frame
  drawRoundedRect(ctx, 40, 40, CANVAS_WIDTH - 80, CANVAS_HEIGHT - 80, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  // Inner parchment surface + champagne gold academic frame
  drawRoundedRect(ctx, 64, 64, CANVAS_WIDTH - 128, CANVAS_HEIGHT - 128, 22);
  const innerGrad = ctx.createLinearGradient(64, 64, CANVAS_WIDTH - 64, CANVAS_HEIGHT - 64);
  innerGrad.addColorStop(0, '#ffffff');
  innerGrad.addColorStop(0.6, '#fcfbf7');
  innerGrad.addColorStop(1, '#f8f5ec');
  ctx.fillStyle = innerGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  const topRightGlow = ctx.createRadialGradient(
    CANVAS_WIDTH - 120,
    120,
    20,
    CANVAS_WIDTH - 120,
    120,
    640,
  );
  topRightGlow.addColorStop(0, 'rgba(29, 104, 242, 0.065)');
  topRightGlow.addColorStop(1, 'rgba(29, 104, 242, 0)');
  ctx.fillStyle = topRightGlow;
  ctx.fillRect(64, 64, CANVAS_WIDTH - 128, CANVAS_HEIGHT - 128);

  const bottomLeftGlow = ctx.createRadialGradient(140, CANVAS_HEIGHT - 120, 20, 140, CANVAS_HEIGHT - 120, 600);
  bottomLeftGlow.addColorStop(0, 'rgba(217, 119, 6, 0.075)');
  bottomLeftGlow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = bottomLeftGlow;
  ctx.fillRect(64, 64, CANVAS_WIDTH - 128, CANVAS_HEIGHT - 128);

  // Clean top accent bar flush inside inner frame
  const ribbonGrad = ctx.createLinearGradient(64, 64, CANVAS_WIDTH - 64, 64);
  ribbonGrad.addColorStop(0, '#0f172a');
  ribbonGrad.addColorStop(0.52, '#1d68f2');
  ribbonGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = ribbonGrad;
  ctx.fillRect(64, 64, CANVAS_WIDTH - 128, 10);

  // Centered watermark emblem
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 20);
  ctx.rotate(-0.2);
  ctx.beginPath();
  ctx.arc(0, 0, 190, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.035)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 174, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.035)';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.035)';
  ctx.font = '900 84px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  ctx.fillText('TKU', 0, 4);
  ctx.restore();

  ctx.restore();

  // Inner champagne-gold stroke
  drawRoundedRect(ctx, 64, 64, CANVAS_WIDTH - 128, CANVAS_HEIGHT - 128, 22);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(180, 130, 42, 0.4)';
  ctx.stroke();

  // Four ornamental corner brackets
  const cornerLen = 34;
  const cornerOff = 92;
  ctx.strokeStyle = 'rgba(180, 128, 36, 0.72)';
  ctx.lineWidth = 3.5;
  const corners = [
    [cornerOff, cornerOff + cornerLen, cornerOff, cornerOff, cornerOff + cornerLen, cornerOff],
    [
      CANVAS_WIDTH - cornerOff - cornerLen,
      cornerOff,
      CANVAS_WIDTH - cornerOff,
      cornerOff,
      CANVAS_WIDTH - cornerOff,
      cornerOff + cornerLen,
    ],
    [
      cornerOff,
      CANVAS_HEIGHT - cornerOff - cornerLen,
      cornerOff,
      CANVAS_HEIGHT - cornerOff,
      cornerOff + cornerLen,
      CANVAS_HEIGHT - cornerOff,
    ],
    [
      CANVAS_WIDTH - cornerOff - cornerLen,
      CANVAS_HEIGHT - cornerOff,
      CANVAS_WIDTH - cornerOff,
      CANVAS_HEIGHT - cornerOff,
      CANVAS_WIDTH - cornerOff,
      CANVAS_HEIGHT - cornerOff - cornerLen,
    ],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of corners) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  const fontSans = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

  // Top-left logo + organization
  const logoImg = await loadImage('/assets/logo.png');
  const headerY = 122;
  if (logoImg) {
    drawRoundedRect(ctx, 118, headerY, 68, 68, 16);
    ctx.save();
    ctx.clip();
    ctx.drawImage(logoImg, 118, headerY, 68, 68);
    ctx.restore();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();
  }

  const orgTextX = logoImg ? 204 : 118;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 24px ${fontSans}`;
  ctx.fillText('TKU ACADEMY', orgTextX, headerY + 30);
  ctx.fillStyle = '#64748b';
  ctx.font = `600 16px ${fontSans}`;
  ctx.fillText('NỀN TẢNG HỌC TẬP TRỰC TUYẾN', orgTextX, headerY + 56);

  // Top-right verified badge
  const pillW = 344;
  const pillH = 52;
  const pillX = CANVAS_WIDTH - 118 - pillW;
  drawRoundedRect(ctx, pillX, headerY + 8, pillW, pillH, 26);
  const badgeGrad = ctx.createLinearGradient(pillX, headerY + 8, pillX + pillW, headerY + 8 + pillH);
  badgeGrad.addColorStop(0, '#fffbeb');
  badgeGrad.addColorStop(1, '#fef3c7');
  ctx.fillStyle = badgeGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#92400e';
  ctx.font = `700 18px ${fontSans}`;
  ctx.fillText('★  CHỨNG NHẬN CHÍNH THỨC', pillX + pillW / 2, headerY + 41);

  // Main Title
  const centerX = CANVAS_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 46px ${fontSans}`;
  ctx.fillText('CHỨNG NHẬN HOÀN THÀNH KHÓA HỌC', centerX, 290);

  // Flanked English subtitle
  ctx.fillStyle = '#1d4ed8';
  ctx.font = `700 19px ${fontSans}`;
  ctx.fillText('C E R T I F I C A T E   O F   C O M P L E T I O N', centerX, 334);

  const subRuleGradL = ctx.createLinearGradient(centerX - 390, 0, centerX - 280, 0);
  subRuleGradL.addColorStop(0, 'rgba(29, 78, 216, 0)');
  subRuleGradL.addColorStop(1, 'rgba(29, 78, 216, 0.45)');
  ctx.strokeStyle = subRuleGradL;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX - 390, 328);
  ctx.lineTo(centerX - 280, 328);
  ctx.stroke();

  const subRuleGradR = ctx.createLinearGradient(centerX + 280, 0, centerX + 390, 0);
  subRuleGradR.addColorStop(0, 'rgba(29, 78, 216, 0.45)');
  subRuleGradR.addColorStop(1, 'rgba(29, 78, 216, 0)');
  ctx.strokeStyle = subRuleGradR;
  ctx.beginPath();
  ctx.moveTo(centerX + 280, 328);
  ctx.lineTo(centerX + 390, 328);
  ctx.stroke();

  // Recipient section
  ctx.fillStyle = '#475569';
  ctx.font = `500 24px ${fontSans}`;
  ctx.fillText('Trân trọng chứng nhận học viên', centerX, 405);

  ctx.fillStyle = '#0f172a';
  ctx.font = `800 64px ${fontSans}`;
  const afterNameY = drawWrappedCenteredText(
    ctx,
    cert.studentName || 'Học viên TKU Academy',
    centerX,
    488,
    CANVAS_WIDTH - 280,
    74,
  );

  const divGrad = ctx.createLinearGradient(centerX - 180, 0, centerX + 180, 0);
  divGrad.addColorStop(0, 'rgba(29, 104, 242, 0.15)');
  divGrad.addColorStop(0.35, '#1d68f2');
  divGrad.addColorStop(0.7, '#d97706');
  divGrad.addColorStop(1, 'rgba(217, 119, 6, 0.15)');
  drawRoundedRect(ctx, centerX - 180, afterNameY - 28, 360, 5, 3);
  ctx.fillStyle = divGrad;
  ctx.fill();

  ctx.fillStyle = '#475569';
  ctx.font = `500 23px ${fontSans}`;
  ctx.fillText(
    'Đã hoàn thành đầy đủ nội dung giảng dạy và đạt chuẩn đánh giá khóa học',
    centerX,
    afterNameY + 28,
  );

  // Course honor banner
  ctx.font = `800 31px ${fontSans}`;
  const courseTitleText = cert.courseTitle || 'Khóa học TKU Academy';
  const measuredCourseW = Math.min(
    CANVAS_WIDTH - 280,
    Math.max(660, ctx.measureText(courseTitleText).width + 130),
  );
  const courseBannerY = afterNameY + 56;
  const bannerGrad = ctx.createLinearGradient(
    centerX,
    courseBannerY,
    centerX,
    courseBannerY + 98,
  );
  bannerGrad.addColorStop(0, '#eff6ff');
  bannerGrad.addColorStop(1, '#f8fafc');
  drawRoundedRect(ctx, centerX - measuredCourseW / 2, courseBannerY, measuredCourseW, 98, 20);
  ctx.fillStyle = bannerGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.28)';
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('KHÓA HỌC ĐÃ HOÀN THÀNH', centerX, courseBannerY + 34);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = `800 31px ${fontSans}`;
  ctx.fillText(courseTitleText, centerX, courseBannerY + 74);

  // 3 Stat boxes with color top bars
  const statsY = 778;
  const statsGap = 28;
  const statsTotalW = CANVAS_WIDTH - 240;
  const boxW = (statsTotalW - statsGap * 2) / 3;
  const boxH = 112;
  const statsStartX = 120;

  const formattedDate = new Date(cert.issuedAt).toLocaleDateString('vi-VN');
  const statsItems = [
    {
      label: 'Tiến độ giáo trình',
      value: `${cert.completedLessons}/${cert.totalLessons} bài (100%)`,
      accent: '#2563eb',
    },
    {
      label: 'Điểm tổng kết',
      value: cert.averageScore !== null ? `${cert.averageScore} / 10` : 'Đạt chuẩn',
      accent: '#d97706',
    },
    {
      label: 'Ngày cấp',
      value: formattedDate,
      accent: '#059669',
    },
  ];

  statsItems.forEach((item, idx) => {
    const bx = statsStartX + idx * (boxW + statsGap);
    drawRoundedRect(ctx, bx, statsY, boxW, boxH, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#e2e8f0';
    ctx.stroke();

    // Accent strip clipped cleanly on top edge
    ctx.save();
    drawRoundedRect(ctx, bx, statsY, boxW, boxH, 16);
    ctx.clip();
    ctx.fillStyle = item.accent;
    ctx.fillRect(bx, statsY, boxW, 5);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = `600 19px ${fontSans}`;
    ctx.fillText(item.label, bx + boxW / 2, statsY + 42);

    ctx.fillStyle = '#0f172a';
    ctx.font = `800 28px ${fontSans}`;
    ctx.fillText(item.value, bx + boxW / 2, statsY + 84);
  });

  // Footer dashed divider
  const footerLineY = 934;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, footerLineY);
  ctx.lineTo(CANVAS_WIDTH - 120, footerLineY);
  ctx.stroke();
  ctx.restore();

  // Teacher signature left
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `italic 700 29px ${fontSans}`;
  ctx.fillText(cert.teacherName || 'Giảng viên TKU', 120, 1018);

  const signLineGrad = ctx.createLinearGradient(120, 0, 440, 0);
  signLineGrad.addColorStop(0, '#475569');
  signLineGrad.addColorStop(1, '#cbd5e1');
  ctx.strokeStyle = signLineGrad;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(120, 1040);
  ctx.lineTo(440, 1040);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = `600 20px ${fontSans}`;
  ctx.fillText('Giảng viên phụ trách • TKU Academy', 120, 1076);

  // Seal right with ribbons
  const sealX = CANVAS_WIDTH - 190;
  const sealY = 1022;
  const sealR = 58;

  // Dual blue ribbons behind seal
  const drawRibbonTail = (angleRad: number) => {
    ctx.save();
    ctx.translate(sealX, sealY + 34);
    ctx.rotate(angleRad);
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(14, 52);
    ctx.lineTo(0, 38);
    ctx.lineTo(-14, 52);
    ctx.closePath();
    ctx.fillStyle = '#1e3a8a';
    ctx.fill();
    ctx.restore();
  };
  drawRibbonTail(0.24);
  drawRibbonTail(-0.24);

  const sealGrad = ctx.createRadialGradient(
    sealX - 18,
    sealY - 18,
    6,
    sealX,
    sealY,
    sealR,
  );
  sealGrad.addColorStop(0, '#fffbeb');
  sealGrad.addColorStop(0.6, '#fde68a');
  sealGrad.addColorStop(1, '#f59e0b');

  ctx.beginPath();
  ctx.arc(sealX, sealY, sealR, 0, Math.PI * 2);
  ctx.fillStyle = sealGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#b45309';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(sealX, sealY, sealR - 7, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#fffbeb';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(sealX, sealY, sealR - 11, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.35)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#78350f';
  ctx.font = `900 22px ${fontSans}`;
  ctx.fillText('TKU', sealX, sealY + 2);
  ctx.font = `800 13px ${fontSans}`;
  ctx.fillText('CERTIFIED', sealX, sealY + 22);

  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Không thể xuất ảnh chứng nhận.'))),
      'image/jpeg',
      0.95,
    );
  });
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBlob = buildSinglePageJpegPdf(jpegBytes, CANVAS_WIDTH, CANVAS_HEIGHT);

  const safeTitle = (cert.courseTitle || 'Khoa_Hoc')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60);
  const fileName = `Chung_Nhan_TKU_${safeTitle}.pdf`;

  const url = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
