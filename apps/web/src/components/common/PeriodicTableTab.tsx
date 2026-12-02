import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  ACTINIDE_LIST,
  ELEMENT_BY_Z,
  ELEMENT_MAIN_LIST,
  filterPeriodicElementZ,
  LANTHANIDE_LIST,
  PERIODIC_ELEMENTS,
  PERIODIC_GROUP_META,
  type PeriodicElement,
  type PeriodicGroupCategory,
} from './periodicTableData';

const MAIN_PERIODS = [1, 2, 3, 4, 5, 6, 7] as const;

const GROUP_A_HEADERS: ReadonlyArray<{ col: number; label: string }> = [
  { col: 1, label: 'IA' },
  { col: 2, label: 'IIA' },
  { col: 13, label: 'IIIA' },
  { col: 14, label: 'IVA' },
  { col: 15, label: 'VA' },
  { col: 16, label: 'VIA' },
  { col: 17, label: 'VIIA' },
  { col: 18, label: 'VIIIA' },
];

const GROUP_B_HEADERS: ReadonlyArray<{ label: string; span?: number }> = [
  { label: 'IIIB' },
  { label: 'IVB' },
  { label: 'VB' },
  { label: 'VIB' },
  { label: 'VIIB' },
  { label: 'VIIIB', span: 3 },
  { label: 'IB' },
  { label: 'IIB' },
];

const F_BLOCK_ROWS: ReadonlyArray<{
  key: string;
  label: string;
  gridRow: number;
  elements: readonly PeriodicElement[];
}> = [
  { key: 'lanthanides', label: 'Lanthanides (*)', gridRow: 1, elements: LANTHANIDE_LIST },
  { key: 'actinides', label: 'Actinides (**)', gridRow: 2, elements: ACTINIDE_LIST },
];

const SERIES_PLACEHOLDERS: ReadonlyArray<{
  range: string;
  name: string;
  mark: string;
  firstZ: number;
  gridRow: number;
}> = [
  { range: '57 - 71', name: 'Lanthanides', mark: '(*)', firstZ: 57, gridRow: 7 },
  { range: '89 - 103', name: 'Actinides', mark: '(**)', firstZ: 89, gridRow: 8 },
];

const DEFAULT_ELEMENT = ELEMENT_BY_Z.get(26) || PERIODIC_ELEMENTS[0];

interface PeriodicCellProps {
  el: PeriodicElement;
  gridRow: number;
  isSelected: boolean;
  isDimmed: boolean;
  isSearchMatch: boolean;
  onSelect: (el: PeriodicElement) => void;
}

const PeriodicCell: React.FC<PeriodicCellProps> = memo(
  ({ el, gridRow, isSelected, isDimmed, isSearchMatch, onSelect }) => {
    const stairClass = el.stair ? `tku-pt-stair-${el.stair}` : '';
    const tooltip = el.viName
      ? `${el.z} ${el.sym} — ${el.name} (${el.viName}) • M = ${el.mass}`
      : `${el.z} ${el.sym} — ${el.name} • M = ${el.mass}`;

    return (
      <button
        type="button"
        onClick={() => onSelect(el)}
        title={tooltip}
        style={{ gridColumn: el.col + 1, gridRow }}
        className={`tku-pt-cell tku-pt-cell--${el.group} ${stairClass} ${
          isSelected ? 'is-selected' : ''
        } ${isDimmed ? 'is-dimmed' : ''} ${isSearchMatch ? 'is-match' : ''}`}
      >
        <span className="tku-pt-cell__z">{el.z}</span>
        <strong className="tku-pt-cell__sym">{el.sym}</strong>
        <span className="tku-pt-cell__name">{el.name}</span>
        <span className="tku-pt-cell__mass">{el.mass}</span>
      </button>
    );
  },
);

PeriodicCell.displayName = 'PeriodicCell';

/**
 * Tab Bảng tuần hoàn các nguyên tố hóa học (118 nguyên tố chuẩn GDPT mới).
 */
export const PeriodicTableTab: React.FC = memo(() => {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<PeriodicGroupCategory | null>(null);
  const [selectedElement, setSelectedElement] = useState<PeriodicElement>(DEFAULT_ELEMENT);
  const fBlockRef = useRef<HTMLDivElement>(null);

  const hasTextQuery = query.trim().length > 0;
  const matchedZSet = useMemo(
    () => filterPeriodicElementZ(query, groupFilter),
    [query, groupFilter],
  );

  const handleSelectElement = useCallback((el: PeriodicElement) => {
    setSelectedElement(el);
  }, []);

  const handleToggleGroupFilter = useCallback((grp: PeriodicGroupCategory) => {
    setGroupFilter((prev) => (prev === grp ? null : grp));
  }, []);

  const handleJumpToSeries = useCallback((firstZ: number) => {
    const firstEl = ELEMENT_BY_Z.get(firstZ);
    if (firstEl) {
      setSelectedElement(firstEl);
    }
    fBlockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  const renderCells = (elements: readonly PeriodicElement[], fixedRow?: number) =>
    elements.map((el) => {
      const isMatch = Boolean(matchedZSet?.has(el.z));
      const isDimmed = Boolean(matchedZSet && !isMatch);
      return (
        <PeriodicCell
          key={el.z}
          el={el}
          gridRow={fixedRow ?? el.period + 1}
          isSelected={selectedElement.z === el.z}
          isDimmed={isDimmed}
          isSearchMatch={hasTextQuery && isMatch}
          onSelect={handleSelectElement}
        />
      );
    });

  return (
    <>
      <div className="tku-chem-search-row">
        <div className="tku-chem-search-box">
          <Search size={15} className="tku-chem-search-icon" />
          <input
            type="text"
            className="tku-chem-search-input"
            placeholder="Tìm nguyên tố (VD: Fe, Iron, Sắt, 26, Chlorine...)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="tku-chem-search-clear"
              onClick={() => setQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="tku-chem-group-legend" role="group" aria-label="Lọc theo phân loại nguyên tố">
          {(Object.keys(PERIODIC_GROUP_META) as PeriodicGroupCategory[]).map((grp) => {
            const meta = PERIODIC_GROUP_META[grp];
            return (
              <button
                key={grp}
                type="button"
                onClick={() => handleToggleGroupFilter(grp)}
                className={`tku-chem-group-chip ${groupFilter === grp ? 'is-active' : ''}`}
                title={`Nhấn để lọc / bỏ lọc nhóm ${meta.label}`}
              >
                <span className={`tku-chem-group-dot ${meta.badgeClass}`} />
                <span>{meta.label}</span>
              </button>
            );
          })}
          {matchedZSet && (
            <span className="tku-pt-match-count">Khớp {matchedZSet.size} nguyên tố</span>
          )}
        </div>
      </div>

      {selectedElement && (
        <div className="tku-chem-el-detail">
          <div className={`tku-chem-el-spotlight tku-pt-cell--${selectedElement.group}`}>
            <span className="tku-chem-el-spotlight__z">Z = {selectedElement.z}</span>
            <strong className="tku-chem-el-spotlight__sym">{selectedElement.sym}</strong>
            <span className="tku-chem-el-spotlight__mass">M = {selectedElement.mass}</span>
          </div>

          <div className="tku-chem-el-meta-grid">
            <div className="tku-chem-el-meta-cell">
              <span>Nguyên tố ({PERIODIC_GROUP_META[selectedElement.group].label})</span>
              <strong>
                {selectedElement.name}
                {selectedElement.viName ? ` (${selectedElement.viName})` : ''}
              </strong>
            </div>
            <div className="tku-chem-el-meta-cell">
              <span>Vị trí (Chu kì • Nhóm)</span>
              <strong>
                Chu kì {selectedElement.period} • Nhóm {selectedElement.groupCode}
              </strong>
            </div>
            <div className="tku-chem-el-meta-cell">
              <span>Nguyên tử khối (*)</span>
              <strong>{selectedElement.mass} amu (g/mol)</strong>
            </div>
            <div className="tku-chem-el-meta-cell">
              <span>Cấu hình e • Hóa trị</span>
              <strong>
                {selectedElement.config} • {selectedElement.valence}
              </strong>
            </div>
          </div>
        </div>
      )}

      {matchedZSet && matchedZSet.size === 0 ? (
        <div className="tku-chem-empty">
          Không tìm thấy nguyên tố khớp với &ldquo;{query.trim()}&rdquo;. Thử nhập ký hiệu (Fe, Na), tên
          IUPAC (Iron, Chlorine), tên tiếng Việt (Sắt, Clo) hoặc số hiệu Z.
        </div>
      ) : (
        <div className="tku-pt-scroll-wrap">
          <div className="tku-pt-board">
            <div className="tku-pt-main-grid" role="grid" aria-label="Bảng tuần hoàn 118 nguyên tố hóa học">
              <div className="tku-pt-corner" style={{ gridColumn: 1, gridRow: 1 }}>
                <span>Nhóm</span>
                <span>Chu kì</span>
              </div>

              {GROUP_A_HEADERS.map((gh) => (
                <div
                  key={gh.label}
                  className="tku-pt-group-head"
                  style={{ gridColumn: gh.col + 1, gridRow: 1 }}
                >
                  {gh.label}
                </div>
              ))}

              <div className="tku-pt-board-title" style={{ gridColumn: '4 / 14', gridRow: 1 }}>
                BẢNG TUẦN HOÀN CÁC NGUYÊN TỐ HÓA HỌC — CHƯƠNG TRÌNH GDPT MỚI
              </div>

              {MAIN_PERIODS.map((p) => (
                <div
                  key={p}
                  className="tku-pt-period-label"
                  style={{ gridColumn: 1, gridRow: p + 1 }}
                >
                  {p}
                </div>
              ))}

              <div className="tku-pt-anatomy-callout" style={{ gridColumn: '4 / 14', gridRow: '2 / 4' }}>
                <div className="tku-pt-anatomy-sample">
                  <span className="tku-pt-cell__z">12</span>
                  <strong className="tku-pt-cell__sym">Mg</strong>
                  <span className="tku-pt-cell__name">Magnesium</span>
                  <span className="tku-pt-cell__mass">24</span>
                </div>
                <ul className="tku-pt-anatomy-notes">
                  <li>
                    <strong>12</strong>: Số hiệu nguyên tử (Z)
                  </li>
                  <li>
                    <strong>Mg</strong>: Kí hiệu nguyên tố hóa học
                  </li>
                  <li>
                    <strong>Magnesium</strong>: Tên nguyên tố (IUPAC)
                  </li>
                  <li>
                    <strong>24</strong>: Khối lượng nguyên tử (*) làm tròn
                  </li>
                </ul>
              </div>

              <div className="tku-pt-group-b-strip" style={{ gridColumn: '4 / 14', gridRow: 4 }}>
                {GROUP_B_HEADERS.map((gb) => (
                  <div
                    key={gb.label}
                    className="tku-pt-group-b-head"
                    style={gb.span ? { gridColumn: `span ${gb.span}` } : undefined}
                  >
                    {gb.label}
                  </div>
                ))}
              </div>

              <div
                className="tku-pt-h-ref"
                style={{ gridColumn: 18, gridRow: 2 }}
                title="Hydrogen cũng có tính chất tương đồng nhóm VIIA"
              >
                (H)
              </div>

              {SERIES_PLACEHOLDERS.map((item) => (
                <button
                  key={item.firstZ}
                  type="button"
                  className="tku-pt-series-placeholder tku-pt-cell--metal"
                  style={{ gridColumn: 4, gridRow: item.gridRow }}
                  onClick={() => handleJumpToSeries(item.firstZ)}
                  title={`Xem dãy ${item.name} (${item.range}) bên dưới`}
                >
                  <strong>{item.range}</strong>
                  <span>{item.name}</span>
                  <small>{item.mark}</small>
                </button>
              ))}

              {renderCells(ELEMENT_MAIN_LIST)}
            </div>

            <div ref={fBlockRef} className="tku-pt-fblock-grid">
              {F_BLOCK_ROWS.map((row) => (
                <React.Fragment key={row.key}>
                  <div
                    className="tku-pt-fblock-label"
                    style={{ gridColumn: '2 / 5', gridRow: row.gridRow }}
                  >
                    <span>{row.label}</span>
                  </div>
                  {renderCells(row.elements, row.gridRow)}
                </React.Fragment>
              ))}
            </div>

            <div className="tku-pt-footnote">
              <span>
                <i className="tku-pt-stair-legend" aria-hidden="true" />
                Đường zíc-zắc đỏ phân ranh giới giữa <strong>Kim loại</strong> (trái/dưới) và{' '}
                <strong>Phi kim</strong> (phải/trên).
              </span>
              <span>(*) Khối lượng nguyên tử được làm tròn theo chuẩn SGK GDPT mới.</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
});

PeriodicTableTab.displayName = 'PeriodicTableTab';
