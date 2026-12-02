import React, { useEffect, useState } from 'react';
import { Atom, FlaskConical, Table2, X, Zap } from 'lucide-react';
import { ElectrochemicalSeriesTab } from './ElectrochemicalSeriesTab';
import { PeriodicTableTab } from './PeriodicTableTab';
import { SolubilityTableTab } from './SolubilityTableTab';
import './chemistryReferenceModal.css';

interface ChemistryReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ChemTabId = 'periodic' | 'electrochemical' | 'solubility';

const CHEM_TABS: ReadonlyArray<{
  id: ChemTabId;
  label: string;
  Icon: React.FC<{ size?: number }>;
}> = [
  { id: 'periodic', label: 'Bảng tuần hoàn & Nguyên tử khối', Icon: Atom },
  { id: 'electrochemical', label: 'Dãy điện hóa kim loại', Icon: Zap },
  { id: 'solubility', label: 'Bảng tính tan & Màu kết tủa', Icon: Table2 },
];

/**
 * Sổ tay tra cứu Hóa học nhanh (Bảng tuần hoàn GDPT mới, Dãy điện hóa & Bảng tính tan).
 */
export const ChemistryReferenceModal: React.FC<ChemistryReferenceModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ChemTabId>('periodic');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="tku-chem-backdrop" onClick={onClose}>
      <div
        className="tku-chem-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Sổ tay Tra cứu Hóa học nhanh"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tku-chem-head">
          <div className="tku-chem-title">
            <span className="tku-chem-title-icon" aria-hidden="true">
              <FlaskConical size={20} />
            </span>
            <div>
              <h3>Sổ tay Tra cứu Hóa học nhanh</h3>
              <p>Bảng tuần hoàn chuẩn GDPT mới (118 nguyên tố), dãy điện hóa &amp; bảng tính tan</p>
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
          {CHEM_TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              className={`tku-chem-tab ${activeTab === id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="tku-chem-body">
          {activeTab === 'periodic' && <PeriodicTableTab />}
          {activeTab === 'electrochemical' && <ElectrochemicalSeriesTab />}
          {activeTab === 'solubility' && <SolubilityTableTab />}
        </div>
      </div>
    </div>
  );
};

export default ChemistryReferenceModal;
