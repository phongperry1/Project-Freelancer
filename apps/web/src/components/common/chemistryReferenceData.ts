export interface ElectrochemicalCouple {
  ion: string;
  metal: string;
  isHydrogen?: boolean;
  note: string;
}

export const ELECTROCHEMICAL_SERIES: ReadonlyArray<ElectrochemicalCouple> = [
  { ion: 'K⁺', metal: 'K', note: 'Kim loại kiềm • Phản ứng mãnh liệt với H₂O ở nhiệt độ thường tạo KOH + H₂↑' },
  { ion: 'Ba²⁺', metal: 'Ba', note: 'Kim loại kiềm thổ • Tác dụng với H₂O ở nhiệt độ thường tạo Ba(OH)₂ + H₂↑' },
  { ion: 'Ca²⁺', metal: 'Ca', note: 'Kim loại kiềm thổ • Tác dụng với H₂O ở nhiệt độ thường tạo Ca(OH)₂ + H₂↑' },
  { ion: 'Na⁺', metal: 'Na', note: 'Kim loại kiềm • Tác dụng mạnh với H₂O ở nhiệt độ thường tạo NaOH + H₂↑' },
  { ion: 'Mg²⁺', metal: 'Mg', note: 'Đứng trước H₂ • Đẩy H₂ khỏi HCl/H₂SO₄ loãng; khử được ion kim loại đứng sau từ Zn²⁺ trở đi' },
  { ion: 'Al³⁺', metal: 'Al', note: 'Đứng trước H₂ • Lưỡng tính; bị thụ động hóa trong HNO₃ đặc nguội và H₂SO₄ đặc nguội' },
  { ion: 'Zn²⁺', metal: 'Zn', note: 'Đứng trước H₂ • Đẩy được H₂ khỏi HCl/H₂SO₄ loãng (lưu ý cặp Cr³⁺/Cr đứng giữa Zn²⁺/Zn và Fe²⁺/Fe)' },
  { ion: 'Fe²⁺', metal: 'Fe', note: 'Đứng trước H₂ • Tác dụng HCl tạo muối Fe²⁺; bị thụ động hóa trong HNO₃, H₂SO₄ đặc nguội; có cặp Fe³⁺/Fe²⁺ nằm giữa Cu²⁺/Cu và Ag⁺/Ag' },
  { ion: 'Ni²⁺', metal: 'Ni', note: 'Đứng trước H₂ • Tác dụng với dung dịch axit loãng giải phóng H₂' },
  { ion: 'Sn²⁺', metal: 'Sn', note: 'Đứng trước H₂ • Đẩy được H₂ khỏi axit HCl/H₂SO₄ loãng' },
  { ion: 'Pb²⁺', metal: 'Pb', note: 'Đứng trước H₂ nhưng phản ứng chậm với HCl/H₂SO₄ loãng do tạo lớp muối PbCl₂/PbSO₄ ít tan bao bọc' },
  { ion: '2H⁺', metal: 'H₂', isHydrogen: true, note: 'Mốc chuẩn (E° = 0,00 V) phân chia kim loại hoạt động đẩy được H₂ khỏi dung dịch axit và kim loại kém hoạt động' },
  { ion: 'Cu²⁺', metal: 'Cu', note: 'Đứng sau H₂ • Không tác dụng với HCl/H₂SO₄ loãng; tan được trong HNO₃, H₂SO₄ đặc nóng và dung dịch FeCl₃' },
  { ion: 'Hg²⁺', metal: 'Hg', note: 'Đứng sau H₂ • Kim loại ở thể lỏng điều kiện thường; không đẩy được H₂ khỏi dung dịch axit loãng' },
  { ion: 'Ag⁺', metal: 'Ag', note: 'Đứng sau H₂ • Tính oxi hóa của Ag⁺ rất mạnh; có thể oxi hóa Fe²⁺ thành Fe³⁺ (Fe²⁺ + Ag⁺ → Fe³⁺ + Ag↓)' },
  { ion: 'Pt²⁺', metal: 'Pt', note: 'Kim loại quý đứng sau H₂ • Không phản ứng với axit thông thường, chỉ tan trong nước cường toan' },
  { ion: 'Au³⁺', metal: 'Au', note: 'Kim loại có tính khử yếu nhất • Ion Au³⁺ có tính oxi hóa mạnh nhất dãy; chỉ tan trong nước cường toan' },
];

export type SolStatus = 'T' | 'K' | 'I' | '-';

export const SOL_STATUS_ORDER: readonly SolStatus[] = ['T', 'K', 'I', '-'];

export const SOL_STATUS_META: Record<
  SolStatus,
  { label: string; className: string; detail: string }
> = {
  T: {
    label: 'Tan',
    className: 'tku-sol-T',
    detail: 'Tan tốt trong nước',
  },
  K: {
    label: 'Kết tủa (Không tan)',
    className: 'tku-sol-K',
    detail: 'Không tan (tạo kết tủa trong nước)',
  },
  I: {
    label: 'Ít tan',
    className: 'tku-sol-I',
    detail: 'Ít tan trong nước (tạo kết tủa khi nồng độ đủ lớn)',
  },
  '-': {
    label: 'Không tồn tại / thủy phân',
    className: 'tku-sol-X',
    detail: 'Không tồn tại / bị thủy phân hoàn toàn hoặc oxi hóa – khử',
  },
};

export const SOL_ANIONS = [
  'OH⁻',
  'NO₃⁻',
  'CH₃COO⁻',
  'Cl⁻',
  'Br⁻',
  'I⁻',
  'SO₄²⁻',
  'SO₃²⁻',
  'CO₃²⁻',
  'PO₄³⁻',
  'S²⁻',
  'SiO₃²⁻',
] as const;

export const SOL_ROWS: ReadonlyArray<{
  cation: string;
  label?: string;
  values: readonly SolStatus[];
}> = [
  { cation: 'H⁺', label: 'H⁺ (Axit)', values: ['-', 'T', 'T', 'T', 'T', 'T', 'T', 'T', 'T', 'T', 'I', 'K'] },
  { cation: 'Na⁺, K⁺, NH₄⁺', values: ['T', 'T', 'T', 'T', 'T', 'T', 'T', 'T', 'T', 'T', 'T', 'T'] },
  { cation: 'Ba²⁺', values: ['T', 'T', 'T', 'T', 'T', 'T', 'K', 'K', 'K', 'K', 'T', 'K'] },
  { cation: 'Ca²⁺', values: ['I', 'T', 'T', 'T', 'T', 'T', 'I', 'K', 'K', 'K', 'T', 'K'] },
  { cation: 'Mg²⁺', values: ['K', 'T', 'T', 'T', 'T', 'T', 'T', 'I', 'K', 'K', '-', 'K'] },
  { cation: 'Al³⁺', values: ['K', 'T', 'T', 'T', 'T', 'T', 'T', '-', '-', 'K', '-', 'K'] },
  { cation: 'Zn²⁺', values: ['K', 'T', 'T', 'T', 'T', 'T', 'T', 'K', 'K', 'K', 'K', 'K'] },
  { cation: 'Cr³⁺', values: ['K', 'T', 'T', 'T', 'T', 'T', 'T', '-', '-', 'K', '-', 'K'] },
  { cation: 'Fe²⁺', values: ['K', 'T', 'T', 'T', 'T', 'T', 'T', 'K', 'K', 'K', 'K', 'K'] },
  { cation: 'Fe³⁺', values: ['K', 'T', 'T', 'T', 'T', '-', 'T', '-', '-', 'K', '-', 'K'] },
  { cation: 'Pb²⁺', values: ['K', 'T', 'T', 'I', 'I', 'K', 'K', 'K', 'K', 'K', 'K', 'K'] },
  { cation: 'Cu²⁺', values: ['K', 'T', 'T', 'T', 'T', '-', 'T', '-', 'K', 'K', 'K', 'K'] },
  { cation: 'Ag⁺', values: ['-', 'T', 'I', 'K', 'K', 'K', 'I', 'K', 'K', 'K', 'K', 'K'] },
];

export const SOL_SPECIAL_NOTES: Readonly<Record<string, string>> = {
  'H⁺|OH⁻': 'H₂O — Nước nguyên chất (môi trường dung môi)',
  'H⁺|SO₃²⁻': 'H₂SO₃ — Tan nhưng không bền, dễ phân hủy thành SO₂↑ + H₂O',
  'H⁺|CO₃²⁻': 'H₂CO₃ — Tan nhưng không bền, dễ phân hủy thành CO₂↑ + H₂O',
  'H⁺|S²⁻': 'H₂S — Ít tan trong nước, axit rất yếu (khí mùi trứng thối)',
  'H⁺|SiO₃²⁻': 'H₂SiO₃ — Kết tủa dạng keo trắng, không tan trong nước và axit',
  'Ba²⁺|SO₄²⁻': 'BaSO₄ — Kết tủa trắng, bền vững (không tan trong axit và kiềm)',
  'Ba²⁺|SO₃²⁻': 'BaSO₃ — Kết tủa trắng, tan được trong dung dịch axit HCl/HNO₃ giải phóng SO₂↑',
  'Ba²⁺|CO₃²⁻': 'BaCO₃ — Kết tủa trắng, tan trong axit giải phóng khí CO₂↑',
  'Ca²⁺|OH⁻': 'Ca(OH)₂ — Ít tan (nước vôi trong); độ tan giảm khi tăng nhiệt độ',
  'Ca²⁺|SO₄²⁻': 'CaSO₄ — Ít tan (thành phần chính của thạch cao)',
  'Ca²⁺|CO₃²⁻': 'CaCO₃ — Kết tủa trắng (đá vôi), tan trong axit và nước chứa CO₂',
  'Mg²⁺|OH⁻': 'Mg(OH)₂ — Kết tủa trắng, không có tính lưỡng tính',
  'Mg²⁺|S²⁻': 'MgS — Bị thủy phân hoàn toàn trong nước tạo Mg(OH)₂↓ + H₂S↑',
  'Al³⁺|OH⁻': 'Al(OH)₃ — Kết tủa keo trắng lưỡng tính, tan trong axit mạnh và kiềm dư',
  'Al³⁺|CO₃²⁻': 'Al₂(CO₃)₃ — Không tồn tại trong nước, thủy phân tạo Al(OH)₃↓ + CO₂↑',
  'Al³⁺|S²⁻': 'Al₂S₃ — Thủy phân hoàn toàn trong nước tạo Al(OH)₃↓ + H₂S↑',
  'Zn²⁺|OH⁻': 'Zn(OH)₂ — Kết tủa keo trắng lưỡng tính, tan trong kiềm dư và dung dịch NH₃',
  'Zn²⁺|S²⁻': 'ZnS — Kết tủa trắng duy nhất trong nhóm sunfua thường gặp; tan trong HCl',
  'Cr³⁺|OH⁻': 'Cr(OH)₃ — Kết tủa màu xanh lục xám lưỡng tính, tan trong NaOH đặc dư',
  'Fe²⁺|OH⁻': 'Fe(OH)₂ — Kết tủa trắng hơi xanh, dễ hóa nâu đỏ ngoài không khí ẩm',
  'Fe²⁺|S²⁻': 'FeS — Kết tủa màu đen, tan dễ dàng trong dung dịch axit HCl giải phóng H₂S↑',
  'Fe³⁺|OH⁻': 'Fe(OH)₃ — Kết tủa màu nâu đỏ, tan trong axit tạo muối sắt(III)',
  'Fe³⁺|I⁻': 'FeI₃ không tồn tại — Xảy ra phản ứng oxi hóa – khử: 2Fe³⁺ + 2I⁻ → 2Fe²⁺ + I₂',
  'Fe³⁺|CO₃²⁻': 'Fe₂(CO₃)₃ — Thủy phân hoàn toàn tạo Fe(OH)₃↓ nâu đỏ + khí CO₂↑',
  'Fe³⁺|S²⁻': 'Thủy phân & oxi hóa – khử tạo kết tủa FeS / S↓ + khí H₂S↑',
  'Pb²⁺|Cl⁻': 'PbCl₂ — Ít tan trong nước lạnh, tan nhiều hơn trong nước nóng',
  'Pb²⁺|I⁻': 'PbI₂ — Kết tủa màu vàng tươi (tan trong nước nóng, kết tinh lại dạng vảy vàng)',
  'Pb²⁺|SO₄²⁻': 'PbSO₄ — Kết tủa trắng không tan (gây thụ động bề mặt chì trong H₂SO₄ loãng)',
  'Pb²⁺|S²⁻': 'PbS — Kết tủa màu đen, không tan trong axit HCl/H₂SO₄ loãng',
  'Cu²⁺|OH⁻': 'Cu(OH)₂ — Kết tủa màu xanh lam, tan trong NH₃ dư tạo phức [Cu(NH₃)₄]²⁺ xanh thẫm',
  'Cu²⁺|I⁻': 'CuI₂ không tồn tại — Tự oxi hóa – khử: 2Cu²⁺ + 4I⁻ → 2CuI↓ + I₂',
  'Cu²⁺|S²⁻': 'CuS — Kết tủa màu đen, không tan trong dung dịch HCl/H₂SO₄ loãng',
  'Ag⁺|OH⁻': 'AgOH không bền — Phân hủy ngay thành kết tủa Ag₂O màu nâu đen + H₂O',
  'Ag⁺|Cl⁻': 'AgCl — Kết tủa trắng, hóa đen ngoài ánh sáng, tan trong dung dịch NH₃ dư',
  'Ag⁺|Br⁻': 'AgBr — Kết tủa vàng nhạt, không tan trong axit HNO₃',
  'Ag⁺|I⁻': 'AgI — Kết tủa vàng đậm, không tan trong axit HNO₃ và NH₃',
  'Ag⁺|SO₄²⁻': 'Ag₂SO₄ — Ít tan trong nước (khoảng 0,8 g/100g nước ở 20°C)',
  'Ag⁺|PO₄³⁻': 'Ag₃PO₄ — Kết tủa màu vàng đậm, tan được trong dung dịch axit HNO₃',
  'Ag⁺|S²⁻': 'Ag₂S — Kết tủa màu đen, không tan trong dung dịch axit HCl/H₂SO₄ loãng',
};

export interface PrecipitateItem {
  formula: string;
  color: string;
  note: string;
  swatch: string;
}

export const PRECIPITATE_COLORS: ReadonlyArray<PrecipitateItem> = [
  { formula: 'BaSO₄ / PbSO₄', color: 'Trắng bền', note: 'Không tan trong axit HNO₃, HCl', swatch: '#ffffff' },
  { formula: 'AgCl', color: 'Trắng', note: 'Hóa đen ngoài sáng, tan trong NH₃', swatch: '#f8fafc' },
  { formula: 'CaCO₃ / BaCO₃ / BaSO₃ / ZnS', color: 'Kết tủa trắng', note: 'Tan trong dung dịch HCl loãng', swatch: '#f1f5f9' },
  { formula: 'Al(OH)₃ / Zn(OH)₂ / H₂SiO₃', color: 'Keo trắng', note: 'Al(OH)₃, Zn(OH)₂ lưỡng tính tan trong NaOH', swatch: '#e2e8f0' },
  { formula: 'AgBr', color: 'Vàng nhạt', note: 'Không tan trong HNO₃', swatch: '#fef08a' },
  { formula: 'AgI / Ag₃PO₄ / PbI₂', color: 'Vàng đậm / Vàng tươi', note: 'Ag₃PO₄ tan trong HNO₃; AgI không tan', swatch: '#eab308' },
  { formula: 'Cu(OH)₂', color: 'Xanh lam', note: 'Tạo phức [Cu(NH₃)₄]²⁺ xanh thẫm với NH₃', swatch: '#2563eb' },
  { formula: 'Cr(OH)₃', color: 'Xanh lục xám', note: 'Lưỡng tính, tan trong kiềm đặc dư', swatch: '#4d7c0f' },
  {
    formula: 'Fe(OH)₂',
    color: 'Trắng xanh → Nâu đỏ',
    note: 'Dễ bị O₂ không khí oxi hóa thành Fe(OH)₃',
    swatch: 'linear-gradient(135deg, #bbf7d0 50%, #991b1b 50%)',
  },
  { formula: 'Fe(OH)₃', color: 'Nâu đỏ', note: 'Tạo bởi ion Fe³⁺ + dung dịch kiềm', swatch: '#991b1b' },
  { formula: 'Cu₂O', color: 'Đỏ gạch', note: 'Glucozơ / anđehit + Cu(OH)₂/OH⁻, t°', swatch: '#dc2626' },
  { formula: 'CuS / FeS / Ag₂S / PbS / Ag₂O', color: 'Kết tủa đen / nâu đen', note: 'CuS, Ag₂S, PbS không tan trong HCl loãng', swatch: '#1e293b' },
];
