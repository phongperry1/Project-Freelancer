import React, { memo, useState } from 'react';
import { Lightbulb, ShieldCheck } from 'lucide-react';
import { ELECTROCHEMICAL_SERIES } from './chemistryReferenceData';

const TREND_ARROWS: ReadonlyArray<{ modifier: string; label: string }> = [
  { modifier: 'is-reducing', label: 'Tính khử của kim loại giảm dần' },
  { modifier: 'is-oxidizing', label: 'Tính oxi hóa của ion kim loại tăng dần' },
];

const DEFAULT_HYDROGEN_INDEX = 11;

/**
 * Tab Bảng dãy điện hóa kim loại (kèm ghi chú thực hành & quy tắc alpha).
 */
export const ElectrochemicalSeriesTab: React.FC = memo(() => {
  const [selectedCoupleIdx, setSelectedCoupleIdx] = useState<number>(DEFAULT_HYDROGEN_INDEX);
  const activeCouple =
    ELECTROCHEMICAL_SERIES[selectedCoupleIdx] || ELECTROCHEMICAL_SERIES[DEFAULT_HYDROGEN_INDEX];

  return (
    <div className="tku-ecs-board">
      <div className="tku-ecs-banner">
        <h4>Bảng dãy điện hóa kim loại</h4>
        <span className="tku-ecs-banner-badge">đầy đủ</span>
      </div>

      <div className="tku-ecs-grid-scroll">
        <div className="tku-ecs-grid" role="table" aria-label="Bảng dãy điện hóa kim loại">
          {ELECTROCHEMICAL_SERIES.map((item, idx) => (
            <button
              key={`${item.ion}-${item.metal}`}
              type="button"
              onClick={() => setSelectedCoupleIdx(idx)}
              className={`tku-ecs-col ${item.isHydrogen ? 'is-h2' : ''} ${
                idx === selectedCoupleIdx ? 'is-selected' : ''
              }`}
              title={`Nhấn để xem lưu ý cặp ${item.ion}/${item.metal}`}
            >
              <div className="tku-ecs-cell-couple">
                <span className="tku-ecs-ion">{item.ion}</span>
                <span className="tku-ecs-slash" aria-hidden="true">/</span>
                <span className="tku-ecs-metal-sub">{item.metal}</span>
              </div>
              <div className="tku-ecs-cell-metal">{item.metal}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="tku-ecs-arrows">
        {TREND_ARROWS.map((arrow) => (
          <div key={arrow.modifier} className={`tku-ecs-arrow-row ${arrow.modifier}`}>
            <span className="tku-ecs-arrow-label">{arrow.label}</span>
            <div className="tku-ecs-arrow-line" aria-hidden="true">
              <span className="tku-ecs-arrow-shaft" />
              <span className="tku-ecs-arrow-head" />
            </div>
          </div>
        ))}
      </div>

      <div className="tku-ecs-active-bar">
        <span className="tku-ecs-active-pill">
          {activeCouple.ion} / {activeCouple.metal}
        </span>
        <p>{activeCouple.note}</p>
      </div>

      <div className="tku-ecs-bottom-grid">
        <div className="tku-ecs-practice-card">
          <div className="tku-ecs-card-head is-practice">
            <span>GHI CHÚ THỰC HÀNH</span>
          </div>
          <ul className="tku-ecs-practice-list">
            <li>
              <span className="tku-ecs-icon-badge is-h2">H₂</span>
              <div>
                <strong>Kim loại đứng trước H</strong> đẩy được H₂ khỏi dung dịch axit{' '}
                <code>HCl</code>, <code>H₂SO₄</code> loãng (trừ Pb tạo muối ít tan).
              </div>
            </li>
            <li>
              <span className="tku-ecs-icon-badge is-shield">
                <ShieldCheck size={16} />
              </span>
              <div>
                <strong>Kim loại mạnh đẩy kim loại yếu</strong> ra khỏi dung dịch muối (từ{' '}
                <code>Mg</code> trở đi; riêng <code>K, Ba, Ca, Na</code> phản ứng với{' '}
                <code>H₂O</code> ở t° thường).
              </div>
            </li>
            <li>
              <span className="tku-ecs-icon-badge is-bulb">
                <Lightbulb size={16} />
              </span>
              <div>
                <strong>Dùng để dự đoán phản ứng oxi hóa – khử</strong> (lưu ý{' '}
                <code>Al, Fe, Cr</code> bị thụ động trong <code>HNO₃</code>,{' '}
                <code>H₂SO₄</code> đặc nguội).
              </div>
            </li>
          </ul>
        </div>

        <div className="tku-ecs-redox-card">
          <div className="tku-ecs-card-head is-redox">
            <span>PHẢN ỨNG OXI HÓA – KHỬ (QUY TẮC α)</span>
          </div>
          <div className="tku-ecs-redox-diagram">
            <div className="tku-ecs-redox-node">
              <span className="tku-ecs-circle is-reducer">M</span>
              <small>(chất khử mạnh)</small>
            </div>
            <div className="tku-ecs-redox-transfer">
              <span className="tku-ecs-e-badge">nhường e⁻</span>
              <div className="tku-ecs-curved-arrow" aria-hidden="true">
                ──────►
              </div>
            </div>
            <div className="tku-ecs-redox-node">
              <span className="tku-ecs-circle is-oxidizer">Nⁿ⁺</span>
              <small>(chất oxi hóa mạnh)</small>
            </div>
          </div>
          <div className="tku-ecs-redox-examples">
            <div>
              <strong>Quy tắc α:</strong> Chất oxi hóa mạnh hơn + chất khử mạnh hơn → cặp oxi hóa
              – khử yếu hơn:
            </div>
            <div className="tku-ecs-example-codes">
              <code>Fe + Cu²⁺ → Fe²⁺ + Cu↓</code>
              <code>Cu + 2Fe³⁺ → Cu²⁺ + 2Fe²⁺</code>
              <code>Fe²⁺ + Ag⁺ → Fe³⁺ + Ag↓</code>
            </div>
            <p className="tku-ecs-extended-note">
              (*) Cặp <strong>Fe³⁺/Fe²⁺</strong> nằm giữa <strong>Cu²⁺/Cu</strong> và{' '}
              <strong>Ag⁺/Ag</strong>; cặp <strong>Cr³⁺/Cr</strong> nằm giữa{' '}
              <strong>Zn²⁺/Zn</strong> và <strong>Fe²⁺/Fe</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});

ElectrochemicalSeriesTab.displayName = 'ElectrochemicalSeriesTab';
