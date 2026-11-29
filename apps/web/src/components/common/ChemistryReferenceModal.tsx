import React, { useEffect, useMemo, useState } from 'react';
import { Atom, FlaskConical, Search, Table2, X, Zap } from 'lucide-react';
import './chemistryReferenceModal.css';

interface ChemistryReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ChemElement {
  z: number;
  sym: string;
  name: string;
  mass: string;
  config: string;
  valence: string;
  group: 'alkali' | 'alkaline' | 'transition' | 'nonmetal' | 'halogen' | 'noble' | 'metalloid';
}

const CHEM_ELEMENTS: ChemElement[] = [
  { z: 1, sym: 'H', name: 'Hiđro', mass: '1', config: '1s¹', valence: 'I (+1, -1)', group: 'nonmetal' },
  { z: 2, sym: 'He', name: 'Heli', mass: '4', config: '1s²', valence: '0', group: 'noble' },
  { z: 3, sym: 'Li', name: 'Liti', mass: '7', config: '[He] 2s¹', valence: 'I (+1)', group: 'alkali' },
  { z: 4, sym: 'Be', name: 'Beri', mass: '9', config: '[He] 2s²', valence: 'II (+2)', group: 'alkaline' },
  { z: 5, sym: 'B', name: 'Bo', mass: '11', config: '[He] 2s²2p¹', valence: 'III (+3)', group: 'metalloid' },
  { z: 6, sym: 'C', name: 'Cacbon', mass: '12', config: '[He] 2s²2p²', valence: 'IV (-4, +2, +4)', group: 'nonmetal' },
  { z: 7, sym: 'N', name: 'Nitơ', mass: '14', config: '[He] 2s²2p³', valence: 'III, V (-3..+5)', group: 'nonmetal' },
  { z: 8, sym: 'O', name: 'Oxi', mass: '16', config: '[He] 2s²2p⁴', valence: 'II (-2)', group: 'nonmetal' },
  { z: 9, sym: 'F', name: 'Flo', mass: '19', config: '[He] 2s²2p⁵', valence: 'I (-1)', group: 'halogen' },
  { z: 10, sym: 'Ne', name: 'Neon', mass: '20', config: '[He] 2s²2p⁶', valence: '0', group: 'noble' },
  { z: 11, sym: 'Na', name: 'Natri', mass: '23', config: '[Ne] 3s¹', valence: 'I (+1)', group: 'alkali' },
  { z: 12, sym: 'Mg', name: 'Magie', mass: '24', config: '[Ne] 3s²', valence: 'II (+2)', group: 'alkaline' },
  { z: 13, sym: 'Al', name: 'Nhôm', mass: '27', config: '[Ne] 3s²3p¹', valence: 'III (+3)', group: 'transition' },
  { z: 14, sym: 'Si', name: 'Silic', mass: '28', config: '[Ne] 3s²3p²', valence: 'IV (+4)', group: 'metalloid' },
  { z: 15, sym: 'P', name: 'Photpho', mass: '31', config: '[Ne] 3s²3p³', valence: 'III, V (-3, +3, +5)', group: 'nonmetal' },
  { z: 16, sym: 'S', name: 'Lưu huỳnh', mass: '32', config: '[Ne] 3s²3p⁴', valence: 'II, IV, VI (-2, +4, +6)', group: 'nonmetal' },
  { z: 17, sym: 'Cl', name: 'Clo', mass: '35.5', config: '[Ne] 3s²3p⁵', valence: 'I..VII (-1, +1..+7)', group: 'halogen' },
  { z: 18, sym: 'Ar', name: 'Argon', mass: '40', config: '[Ne] 3s²3p⁶', valence: '0', group: 'noble' },
  { z: 19, sym: 'K', name: 'Kali', mass: '39', config: '[Ar] 4s¹', valence: 'I (+1)', group: 'alkali' },
  { z: 20, sym: 'Ca', name: 'Canxi', mass: '40', config: '[Ar] 4s²', valence: 'II (+2)', group: 'alkaline' },
  { z: 24, sym: 'Cr', name: 'Crom', mass: '52', config: '[Ar] 3d⁵4s¹', valence: 'II, III, VI (+2, +3, +6)', group: 'transition' },
  { z: 25, sym: 'Mn', name: 'Mangan', mass: '55', config: '[Ar] 3d⁵4s²', valence: 'II, IV, VII (+2, +4, +7)', group: 'transition' },
  { z: 26, sym: 'Fe', name: 'Sắt', mass: '56', config: '[Ar] 3d⁶4s²', valence: 'II, III (+2, +3)', group: 'transition' },
  { z: 28, sym: 'Ni', name: 'Niken', mass: '59', config: '[Ar] 3d⁸4s²', valence: 'II (+2)', group: 'transition' },
  { z: 29, sym: 'Cu', name: 'Đồng', mass: '64', config: '[Ar] 3d¹⁰4s¹', valence: 'I, II (+1, +2)', group: 'transition' },
  { z: 30, sym: 'Zn', name: 'Kẽm', mass: '65', config: '[Ar] 3d¹⁰4s²', valence: 'II (+2)', group: 'transition' },
  { z: 35, sym: 'Br', name: 'Brom', mass: '80', config: '[Ar] 3d¹⁰4s²4p⁵', valence: 'I (-1, +1, +5)', group: 'halogen' },
  { z: 47, sym: 'Ag', name: 'Bạc', mass: '108', config: '[Kr] 4d¹⁰5s¹', valence: 'I (+1)', group: 'transition' },
  { z: 50, sym: 'Sn', name: 'Thiếc', mass: '119', config: '[Kr] 4d¹⁰5s²5p²', valence: 'II, IV (+2, +4)', group: 'transition' },
  { z: 53, sym: 'I', name: 'Iot', mass: '127', config: '[Kr] 4d¹⁰5s²5p⁵', valence: 'I (-1, +5, +7)', group: 'halogen' },
  { z: 56, sym: 'Ba', name: 'Bari', mass: '137', config: '[Xe] 6s²', valence: 'II (+2)', group: 'alkaline' },
  { z: 79, sym: 'Au', name: 'Vàng', mass: '197', config: '[Xe] 4f¹⁴5d¹⁰6s¹', valence: 'I, III (+1, +3)', group: 'transition' },
  { z: 80, sym: 'Hg', name: 'Thủy ngân', mass: '201', config: '[Xe] 4f¹⁴5d¹⁰6s²', valence: 'I, II (+1, +2)', group: 'transition' },
  { z: 82, sym: 'Pb', name: 'Chì', mass: '207', config: '[Xe] 4f¹⁴5d¹⁰6s²6p²', valence: 'II, IV (+2, +4)', group: 'transition' },
];

const ELECTROCHEMICAL_SERIES: Array<{ pair: string; highlight?: 'h2' | 'fe3' }> = [
  { pair: 'K⁺/K' },
  { pair: 'Ba²⁺/Ba' },
  { pair: 'Ca²⁺/Ca' },
  { pair: 'Na⁺/Na' },
  { pair: 'Mg²⁺/Mg' },
  { pair: 'Al³⁺/Al' },
  { pair: 'Zn²⁺/Zn' },
  { pair: 'Cr³⁺/Cr' },
  { pair: 'Fe²⁺/Fe' },
  { pair: 'Ni²⁺/Ni' },
  { pair: 'Sn²⁺/Sn' },
  { pair: 'Pb²⁺/Pb' },
  { pair: '2H⁺/H₂', highlight: 'h2' },
  { pair: 'Cu²⁺/Cu' },
  { pair: 'Fe³⁺/Fe²⁺', highlight: 'fe3' },
  { pair: 'Ag⁺/Ag' },
  { pair: 'Hg²⁺/Hg' },
  { pair: 'Au³⁺/Au' },
];

const SOL_ANIONS = ['OH⁻', 'Cl⁻', 'NO₃⁻', 'SO₄²⁻', 'CO₃²⁻', 'S²⁻', 'PO₄³⁻'];
const SOL_ROWS: Array<{ cation: string; values: Array<'T' | 'K' | 'I' | '-'> }> = [
  { cation: 'Na⁺, K⁺, NH₄⁺', values: ['T', 'T', 'T', 'T', 'T', 'T', 'T'] },
  { cation: 'Ba²⁺', values: ['T', 'T', 'T', 'K', 'K', 'T', 'K'] },
  { cation: 'Ca²⁺', values: ['I', 'T', 'T', 'I', 'K', 'T', 'K'] },
  { cation: 'Mg²⁺', values: ['K', 'T', 'T', 'T', 'K', '-', 'K'] },
  { cation: 'Al³⁺', values: ['K', 'T', 'T', 'T', '-', '-', 'K'] },
  { cation: 'Fe²⁺', values: ['K', 'T', 'T', 'T', 'K', 'K', 'K'] },
  { cation: 'Fe³⁺', values: ['K', 'T', 'T', 'T', '-', '-', 'K'] },
  { cation: 'Cu²⁺', values: ['K', 'T', 'T', 'T', 'K', 'K', 'K'] },
  { cation: 'Ag⁺', values: ['-', 'K', 'T', 'I', 'K', 'K', 'K'] },
];

const PRECIPITATE_COLORS = [
  { formula: 'AgCl / BaSO₄ / CaCO₃', color: 'Kết tủa trắng' },
  { formula: 'AgBr', color: 'Vàng nhạt' },
  { formula: 'AgI / Ag₃PO₄', color: 'Vàng đậm' },
  { formula: 'Cu(OH)₂', color: 'Xanh lam' },
  { formula: 'Fe(OH)₂', color: 'Trắng xanh → nâu đỏ' },
  { formula: 'Fe(OH)₃', color: 'Nâu đỏ' },
  { formula: 'Al(OH)₃ / Zn(OH)₂', color: 'Keo trắng (lưỡng tính)' },
  { formula: 'CuS / FeS / Ag₂S / PbS', color: 'Kết tủa đen' },
];

export const ChemistryReferenceModal: React.FC<ChemistryReferenceModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'periodic' | 'electrochemical' | 'solubility'>('periodic');
  const [query, setQuery] = useState('');
  const [selectedElement, setSelectedElement] = useState<ChemElement>(CHEM_ELEMENTS[22]); // Fe default

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const filteredElements = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CHEM_ELEMENTS;
    return CHEM_ELEMENTS.filter(
      (el) =>
        el.sym.toLowerCase().includes(q) ||
        el.name.toLowerCase().includes(q) ||
        String(el.z) === q,
    );
  }, [query]);

  if (!isOpen) return null;

  return (
    <div className="tku-chem-backdrop" onClick={onClose}>
      <div className="tku-chem-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tku-chem-head">
          <div className="tku-chem-title">
            <FlaskConical size={22} />
            <div>
              <h3>Sổ tay Tra cứu Hóa học nhanh</h3>
              <p>Tra cứu tức thì ngay trong phòng học & phòng thi không cần rời tab</p>
            </div>
          </div>
          <button
            type="button"
            className="tku-chem-close"
            onClick={onClose}
            aria-label="Đóng sổ tay Hóa học"
          >
            <X size={18} />
          </button>
        </div>

        <div className="tku-chem-tabs" role="tablist">
          <button
            type="button"
            className={`tku-chem-tab ${activeTab === 'periodic' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('periodic')}
          >
            <Atom size={15} />
            <span>Bảng tuần hoàn & Nguyên tử khối</span>
          </button>
          <button
            type="button"
            className={`tku-chem-tab ${activeTab === 'electrochemical' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('electrochemical')}
          >
            <Zap size={15} />
            <span>Dãy điện hóa kim loại</span>
          </button>
          <button
            type="button"
            className={`tku-chem-tab ${activeTab === 'solubility' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('solubility')}
          >
            <Table2 size={15} />
            <span>Bảng tính tan & Màu kết tủa</span>
          </button>
        </div>

        <div className="tku-chem-body">
          {activeTab === 'periodic' && (
            <>
              <div className="tku-chem-search-row">
                <div className="tku-chem-search-box">
                  <Search size={15} />
                  <input
                    type="text"
                    className="tku-chem-search-input"
                    placeholder="Tìm nguyên tố (ví dụ: Fe, Sắt, 26, Cl...)"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
                  Bấm vào ô nguyên tố để xem cấu hình e & hóa trị chi tiết
                </span>
              </div>

              {selectedElement && (
                <div className="tku-chem-el-detail">
                  <div>
                    <span>Nguyên tố đang chọn</span>
                    <strong>
                      {selectedElement.sym} — {selectedElement.name} (Z = {selectedElement.z})
                    </strong>
                  </div>
                  <div>
                    <span>Nguyên tử khối (M)</span>
                    <strong>{selectedElement.mass} đvC (g/mol)</strong>
                  </div>
                  <div>
                    <span>Cấu hình electron</span>
                    <strong>{selectedElement.config}</strong>
                  </div>
                  <div>
                    <span>Hóa trị / Số oxi hóa</span>
                    <strong>{selectedElement.valence}</strong>
                  </div>
                </div>
              )}

              <div className="tku-chem-elements-grid">
                {filteredElements.map((el) => (
                  <button
                    key={el.z}
                    type="button"
                    className={`tku-chem-el-card tku-chem-el-card--${el.group} ${
                      selectedElement.z === el.z ? 'is-selected' : ''
                    }`}
                    onClick={() => setSelectedElement(el)}
                  >
                    <div className="tku-chem-el-z">
                      <span>{el.z}</span>
                      <span>{el.mass}</span>
                    </div>
                    <div className="tku-chem-el-sym">{el.sym}</div>
                    <div className="tku-chem-el-name">{el.name}</div>
                  </button>
                ))}
              </div>
            </>
          )}

          {activeTab === 'electrochemical' && (
            <>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  fontSize: 13,
                  color: '#1e3a8a',
                  lineHeight: 1.5,
                }}
              >
                <strong>Quy luật Dãy điện hóa (trái → phải):</strong> Tính oxi hóa của ion kim loại{' '}
                <strong>tăng dần</strong> • Tính khử của kim loại <strong>giảm dần</strong>.
                <br />
                <strong>Quy tắc α:</strong> Chất oxi hóa mạnh hơn tác dụng với chất khử mạnh hơn sinh
                ra cặp oxi hóa – khử yếu hơn (VD: <code>Cu + 2Fe³⁺ → Cu²⁺ + 2Fe²⁺</code>;{' '}
                <code>Fe²⁺ + Ag⁺ → Fe³⁺ + Ag↓</code>).
              </div>

              <div className="tku-chem-ecs-strip">
                {ELECTROCHEMICAL_SERIES.map((item) => (
                  <div
                    key={item.pair}
                    className={`tku-chem-ecs-pair ${
                      item.highlight === 'h2'
                        ? 'is-h2'
                        : item.highlight === 'fe3'
                          ? 'is-fe3'
                          : ''
                    }`}
                  >
                    {item.pair}
                  </div>
                ))}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: 10,
                  fontSize: 12.5,
                  color: '#334155',
                }}
              >
                <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <strong>• Kim loại tác dụng với H₂O (t° thường):</strong> K, Na, Ca, Ba (kiềm / kiềm thổ tan).
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <strong>• Kim loại tác dụng axit HCl / H₂SO₄ loãng:</strong> Kim loại đứng trước <code>H₂</code> (trừ Pb tạo lớp muối ít tan).
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <strong>• Lưu ý thụ động hóa:</strong> Al, Fe, Cr bị thụ động trong HNO₃ đặc nguội và H₂SO₄ đặc nguội.
                </div>
              </div>
            </>
          )}

          {activeTab === 'solubility' && (
            <>
              <div style={{ fontSize: 12.5, color: '#475569', fontWeight: 600 }}>
                Ký hiệu: <span className="tku-sol-T" style={{ padding: '2px 6px', borderRadius: 4 }}>T</span> Tan •{' '}
                <span className="tku-sol-K" style={{ padding: '2px 6px', borderRadius: 4 }}>K</span> Kết tủa (Không tan) •{' '}
                <span className="tku-sol-I" style={{ padding: '2px 6px', borderRadius: 4 }}>I</span> Ít tan •{' '}
                <span className="tku-sol-X" style={{ padding: '2px 6px', borderRadius: 4 }}>-</span> Không tồn tại / bị thủy phân
              </div>

              <div className="tku-chem-table-wrap">
                <table className="tku-chem-sol-table">
                  <thead>
                    <tr>
                      <th>Cation \ Anion</th>
                      {SOL_ANIONS.map((an) => (
                        <th key={an}>{an}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {SOL_ROWS.map((row) => (
                      <tr key={row.cation}>
                        <th style={{ textAlign: 'left' }}>{row.cation}</th>
                        {row.values.map((val, idx) => (
                          <td
                            key={idx}
                            className={
                              val === 'T'
                                ? 'tku-sol-T'
                                : val === 'K'
                                  ? 'tku-sol-K'
                                  : val === 'I'
                                    ? 'tku-sol-I'
                                    : 'tku-sol-X'
                            }
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h4 style={{ margin: '4px 0 8px', fontSize: 13.5, color: '#0f172a' }}>
                  Màu kết tủa đặc trưng thường gặp khi làm bài tập nhận biết:
                </h4>
                <div className="tku-chem-precipitates">
                  {PRECIPITATE_COLORS.map((p) => (
                    <div key={p.formula} className="tku-chem-precip-item">
                      <strong>{p.formula}</strong>
                      <span style={{ color: '#475569', fontSize: 12 }}>{p.color}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChemistryReferenceModal;
