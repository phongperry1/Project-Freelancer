import React, { memo, useState } from 'react';
import {
  PRECIPITATE_COLORS,
  SOL_ANIONS,
  SOL_ROWS,
  SOL_SPECIAL_NOTES,
  SOL_STATUS_META,
  SOL_STATUS_ORDER,
  type SolStatus,
} from './chemistryReferenceData';

const DEFAULT_SOL_CELL = { rowIdx: 12, colIdx: 3 }; // AgCl

/**
 * Tab Bảng tính tan axit/bazơ/muối & Màu kết tủa đặc trưng.
 */
export const SolubilityTableTab: React.FC = memo(() => {
  const [solFilter, setSolFilter] = useState<SolStatus | null>(null);
  const [selectedSolCell, setSelectedSolCell] = useState(DEFAULT_SOL_CELL);

  const activeRow = SOL_ROWS[selectedSolCell.rowIdx] || SOL_ROWS[0];
  const activeAnion = SOL_ANIONS[selectedSolCell.colIdx] || SOL_ANIONS[0];
  const activeVal: SolStatus = activeRow.values[selectedSolCell.colIdx] ?? 'T';
  const activeMeta = SOL_STATUS_META[activeVal];
  const detailText = SOL_SPECIAL_NOTES[`${activeRow.cation}|${activeAnion}`] || activeMeta.detail;

  return (
    <>
      <div className="tku-chem-sol-toolbar">
        <div className="tku-chem-sol-legend" role="group" aria-label="Lọc theo tính tan">
          <span className="tku-chem-sol-legend-label">Ký hiệu (nhấn để lọc):</span>
          {SOL_STATUS_ORDER.map((code) => {
            const meta = SOL_STATUS_META[code];
            return (
              <button
                key={code}
                type="button"
                onClick={() => setSolFilter((prev) => (prev === code ? null : code))}
                className={`tku-chem-sol-filter-chip ${solFilter === code ? 'is-active' : ''}`}
              >
                <span className={`tku-chem-sol-badge ${meta.className}`}>{code}</span>
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="tku-chem-table-wrap">
        <table className="tku-chem-sol-table" aria-label="Bảng tính tan các axit, bazơ và muối">
          <thead>
            <tr>
              <th>Cation \ Anion</th>
              {SOL_ANIONS.map((an, cIdx) => (
                <th
                  key={an}
                  className={cIdx === selectedSolCell.colIdx ? 'is-col-focus' : undefined}
                >
                  {an}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SOL_ROWS.map((row, rIdx) => (
              <tr key={row.cation}>
                <th
                  className={`tku-chem-sol-cation ${
                    rIdx === selectedSolCell.rowIdx ? 'is-row-focus' : ''
                  }`}
                >
                  {row.label || row.cation}
                </th>
                {row.values.map((val, cIdx) => {
                  const meta = SOL_STATUS_META[val];
                  const isSelected =
                    rIdx === selectedSolCell.rowIdx && cIdx === selectedSolCell.colIdx;
                  const isCrosshair =
                    rIdx === selectedSolCell.rowIdx || cIdx === selectedSolCell.colIdx;
                  const isDimmed = Boolean(solFilter && val !== solFilter);

                  return (
                    <td
                      key={SOL_ANIONS[cIdx]}
                      className={`${meta.className} ${isCrosshair ? 'is-crosshair' : ''} ${
                        isSelected ? 'is-selected' : ''
                      } ${isDimmed ? 'is-dimmed' : ''}`}
                    >
                      <button
                        type="button"
                        className="tku-chem-sol-cell-btn"
                        onClick={() => setSelectedSolCell({ rowIdx: rIdx, colIdx: cIdx })}
                        title={`${row.cation} + ${SOL_ANIONS[cIdx]}: ${meta.detail}`}
                      >
                        {val}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="tku-chem-sol-inspector">
        <span className={`tku-chem-sol-badge ${activeMeta.className}`}>{activeVal}</span>
        <strong className="tku-chem-sol-pair">
          {activeRow.label || activeRow.cation} + {activeAnion}
        </strong>
        <span className="tku-chem-sol-detail">{detailText}</span>
      </div>

      <div className="tku-chem-sol-quickrules">
        <div className="tku-chem-sol-rulecard">
          <strong>Nhóm muối luôn tan (T)</strong>
          <p>
            Mọi muối của <code>Na⁺, K⁺, NH₄⁺</code>, muối nitrat (<code>NO₃⁻</code>), hiđrocacbonat
            (<code>HCO₃⁻</code>) và đa số muối axetat (<code>CH₃COO⁻</code>).
          </p>
        </div>
        <div className="tku-chem-sol-rulecard">
          <strong>Kết tủa bền trong axit mạnh</strong>
          <p>
            <code>BaSO₄</code>, <code>PbSO₄</code>, <code>AgCl</code>, <code>AgBr</code>,{' '}
            <code>AgI</code>, <code>H₂SiO₃</code> và các sunfua kim loại yếu{' '}
            <code>CuS, Ag₂S, PbS</code>.
          </p>
        </div>
        <div className="tku-chem-sol-rulecard">
          <strong>Hiđroxit lưỡng tính &amp; đặc biệt</strong>
          <p>
            <code>Al(OH)₃</code>, <code>Zn(OH)₂</code>, <code>Cr(OH)₃</code>,{' '}
            <code>Pb(OH)₂</code> tan cả trong axit và kiềm dư; <code>Fe³⁺/Cu²⁺ + I⁻</code> xảy ra
            oxi hóa – khử.
          </p>
        </div>
      </div>

      <div className="tku-chem-precip-section">
        <h4>Màu kết tủa đặc trưng thường gặp khi làm bài tập nhận biết</h4>
        <div className="tku-chem-precipitates">
          {PRECIPITATE_COLORS.map((p) => (
            <div key={p.formula} className="tku-chem-precip-item">
              <span
                className="tku-chem-precip-swatch"
                style={{ background: p.swatch }}
                aria-hidden="true"
              />
              <div className="tku-chem-precip-info">
                <strong>{p.formula}</strong>
                <span className="tku-chem-precip-color">{p.color}</span>
                <small className="tku-chem-precip-note">{p.note}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
});

SolubilityTableTab.displayName = 'SolubilityTableTab';
