export type PeriodicGroupCategory = 'metal' | 'nonmetal' | 'noble';

export interface PeriodicElement {
  z: number;
  sym: string;
  name: string;
  viName?: string;
  mass: string;
  period: number;
  col: number; // 1..18 on main grid (4..18 for Lanthanides/Actinides)
  series?: 'lanthanide' | 'actinide';
  group: PeriodicGroupCategory;
  groupCode: string;
  config: string;
  valence: string;
  stair?: 't' | 'l' | 'tr';
}

export const PERIODIC_GROUP_META: Record<
  PeriodicGroupCategory,
  { label: string; badgeClass: string }
> = {
  metal: { label: 'Kim loại', badgeClass: 'is-metal' },
  nonmetal: { label: 'Phi kim', badgeClass: 'is-nonmetal' },
  noble: { label: 'Khí hiếm', badgeClass: 'is-noble' },
};

/**
 * 118 nguyên tố Hóa học theo Bảng tuần hoàn chương trình GDPT mới (tên IUPAC & nguyên tử khối làm tròn).
 */
export const PERIODIC_ELEMENTS: readonly PeriodicElement[] = [
  // Chu kì 1
  { z: 1, sym: 'H', name: 'Hydrogen', viName: 'Hiđro', mass: '1', period: 1, col: 1, group: 'nonmetal', groupCode: 'IA / VIIA', config: '1s¹', valence: 'I (+1, -1)' },
  { z: 2, sym: 'He', name: 'Helium', viName: 'Heli', mass: '4', period: 1, col: 18, group: 'noble', groupCode: 'VIIIA', config: '1s²', valence: '0' },

  // Chu kì 2
  { z: 3, sym: 'Li', name: 'Lithium', viName: 'Liti', mass: '7', period: 2, col: 1, group: 'metal', groupCode: 'IA', config: '[He] 2s¹', valence: 'I (+1)' },
  { z: 4, sym: 'Be', name: 'Beryllium', viName: 'Beri', mass: '9', period: 2, col: 2, group: 'metal', groupCode: 'IIA', config: '[He] 2s²', valence: 'II (+2)' },
  { z: 5, sym: 'B', name: 'Boron', viName: 'Bo', mass: '11', period: 2, col: 13, group: 'nonmetal', groupCode: 'IIIA', config: '[He] 2s²2p¹', valence: 'III (+3)' },
  { z: 6, sym: 'C', name: 'Carbon', viName: 'Cacbon', mass: '12', period: 2, col: 14, group: 'nonmetal', groupCode: 'IVA', config: '[He] 2s²2p²', valence: 'IV (-4, +2, +4)' },
  { z: 7, sym: 'N', name: 'Nitrogen', viName: 'Nitơ', mass: '14', period: 2, col: 15, group: 'nonmetal', groupCode: 'VA', config: '[He] 2s²2p³', valence: 'III, V (-3..+5)' },
  { z: 8, sym: 'O', name: 'Oxygen', viName: 'Oxi', mass: '16', period: 2, col: 16, group: 'nonmetal', groupCode: 'VIA', config: '[He] 2s²2p⁴', valence: 'II (-2)' },
  { z: 9, sym: 'F', name: 'Fluorine', viName: 'Flo', mass: '19', period: 2, col: 17, group: 'nonmetal', groupCode: 'VIIA', config: '[He] 2s²2p⁵', valence: 'I (-1)' },
  { z: 10, sym: 'Ne', name: 'Neon', mass: '20', period: 2, col: 18, group: 'noble', groupCode: 'VIIIA', config: '[He] 2s²2p⁶', valence: '0' },

  // Chu kì 3
  { z: 11, sym: 'Na', name: 'Sodium', viName: 'Natri', mass: '23', period: 3, col: 1, group: 'metal', groupCode: 'IA', config: '[Ne] 3s¹', valence: 'I (+1)' },
  { z: 12, sym: 'Mg', name: 'Magnesium', viName: 'Magie', mass: '24', period: 3, col: 2, group: 'metal', groupCode: 'IIA', config: '[Ne] 3s²', valence: 'II (+2)' },
  { z: 13, sym: 'Al', name: 'Aluminium', viName: 'Nhôm', mass: '27', period: 3, col: 13, group: 'metal', groupCode: 'IIIA', config: '[Ne] 3s²3p¹', valence: 'III (+3)', stair: 't' },
  { z: 14, sym: 'Si', name: 'Silicon', viName: 'Silic', mass: '28', period: 3, col: 14, group: 'nonmetal', groupCode: 'IVA', config: '[Ne] 3s²3p²', valence: 'IV (+4, -4)', stair: 'l' },
  { z: 15, sym: 'P', name: 'Phosphorus', viName: 'Photpho', mass: '31', period: 3, col: 15, group: 'nonmetal', groupCode: 'VA', config: '[Ne] 3s²3p³', valence: 'III, V (-3, +3, +5)' },
  { z: 16, sym: 'S', name: 'Sulfur', viName: 'Lưu huỳnh', mass: '32', period: 3, col: 16, group: 'nonmetal', groupCode: 'VIA', config: '[Ne] 3s²3p⁴', valence: 'II, IV, VI (-2, +4, +6)' },
  { z: 17, sym: 'Cl', name: 'Chlorine', viName: 'Clo', mass: '35.5', period: 3, col: 17, group: 'nonmetal', groupCode: 'VIIA', config: '[Ne] 3s²3p⁵', valence: 'I..VII (-1, +1..+7)' },
  { z: 18, sym: 'Ar', name: 'Argon', mass: '40', period: 3, col: 18, group: 'noble', groupCode: 'VIIIA', config: '[Ne] 3s²3p⁶', valence: '0' },

  // Chu kì 4
  { z: 19, sym: 'K', name: 'Potassium', viName: 'Kali', mass: '39', period: 4, col: 1, group: 'metal', groupCode: 'IA', config: '[Ar] 4s¹', valence: 'I (+1)' },
  { z: 20, sym: 'Ca', name: 'Calcium', viName: 'Canxi', mass: '40', period: 4, col: 2, group: 'metal', groupCode: 'IIA', config: '[Ar] 4s²', valence: 'II (+2)' },
  { z: 21, sym: 'Sc', name: 'Scandium', mass: '45', period: 4, col: 3, group: 'metal', groupCode: 'IIIB', config: '[Ar] 3d¹4s²', valence: 'III (+3)' },
  { z: 22, sym: 'Ti', name: 'Titanium', viName: 'Titan', mass: '48', period: 4, col: 4, group: 'metal', groupCode: 'IVB', config: '[Ar] 3d²4s²', valence: 'II, III, IV (+4)' },
  { z: 23, sym: 'V', name: 'Vanadium', mass: '51', period: 4, col: 5, group: 'metal', groupCode: 'VB', config: '[Ar] 3d³4s²', valence: 'II..V (+5)' },
  { z: 24, sym: 'Cr', name: 'Chromium', viName: 'Crom', mass: '52', period: 4, col: 6, group: 'metal', groupCode: 'VIB', config: '[Ar] 3d⁵4s¹', valence: 'II, III, VI (+2, +3, +6)' },
  { z: 25, sym: 'Mn', name: 'Manganese', viName: 'Mangan', mass: '55', period: 4, col: 7, group: 'metal', groupCode: 'VIIB', config: '[Ar] 3d⁵4s²', valence: 'II, IV, VII (+2, +4, +7)' },
  { z: 26, sym: 'Fe', name: 'Iron', viName: 'Sắt', mass: '56', period: 4, col: 8, group: 'metal', groupCode: 'VIIIB', config: '[Ar] 3d⁶4s²', valence: 'II, III (+2, +3)' },
  { z: 27, sym: 'Co', name: 'Cobalt', viName: 'Coban', mass: '59', period: 4, col: 9, group: 'metal', groupCode: 'VIIIB', config: '[Ar] 3d⁷4s²', valence: 'II, III (+2, +3)' },
  { z: 28, sym: 'Ni', name: 'Nickel', viName: 'Niken', mass: '59', period: 4, col: 10, group: 'metal', groupCode: 'VIIIB', config: '[Ar] 3d⁸4s²', valence: 'II (+2)' },
  { z: 29, sym: 'Cu', name: 'Copper', viName: 'Đồng', mass: '64', period: 4, col: 11, group: 'metal', groupCode: 'IB', config: '[Ar] 3d¹⁰4s¹', valence: 'I, II (+1, +2)' },
  { z: 30, sym: 'Zn', name: 'Zinc', viName: 'Kẽm', mass: '65', period: 4, col: 12, group: 'metal', groupCode: 'IIB', config: '[Ar] 3d¹⁰4s²', valence: 'II (+2)' },
  { z: 31, sym: 'Ga', name: 'Gallium', mass: '70', period: 4, col: 13, group: 'metal', groupCode: 'IIIA', config: '[Ar] 3d¹⁰4s²4p¹', valence: 'III (+3)' },
  { z: 32, sym: 'Ge', name: 'Germanium', mass: '73', period: 4, col: 14, group: 'metal', groupCode: 'IVA', config: '[Ar] 3d¹⁰4s²4p²', valence: 'II, IV (+4)', stair: 't' },
  { z: 33, sym: 'As', name: 'Arsenic', viName: 'Asen', mass: '75', period: 4, col: 15, group: 'nonmetal', groupCode: 'VA', config: '[Ar] 3d¹⁰4s²4p³', valence: 'III, V (-3, +3, +5)', stair: 'l' },
  { z: 34, sym: 'Se', name: 'Selenium', viName: 'Selen', mass: '79', period: 4, col: 16, group: 'nonmetal', groupCode: 'VIA', config: '[Ar] 3d¹⁰4s²4p⁴', valence: 'II, IV, VI (-2, +4, +6)' },
  { z: 35, sym: 'Br', name: 'Bromine', viName: 'Brom', mass: '80', period: 4, col: 17, group: 'nonmetal', groupCode: 'VIIA', config: '[Ar] 3d¹⁰4s²4p⁵', valence: 'I (-1, +1, +5)' },
  { z: 36, sym: 'Kr', name: 'Krypton', mass: '84', period: 4, col: 18, group: 'noble', groupCode: 'VIIIA', config: '[Ar] 3d¹⁰4s²4p⁶', valence: '0' },

  // Chu kì 5
  { z: 37, sym: 'Rb', name: 'Rubidium', mass: '85', period: 5, col: 1, group: 'metal', groupCode: 'IA', config: '[Kr] 5s¹', valence: 'I (+1)' },
  { z: 38, sym: 'Sr', name: 'Strontium', mass: '88', period: 5, col: 2, group: 'metal', groupCode: 'IIA', config: '[Kr] 5s²', valence: 'II (+2)' },
  { z: 39, sym: 'Y', name: 'Yttrium', mass: '89', period: 5, col: 3, group: 'metal', groupCode: 'IIIB', config: '[Kr] 4d¹5s²', valence: 'III (+3)' },
  { z: 40, sym: 'Zr', name: 'Zirconium', mass: '91', period: 5, col: 4, group: 'metal', groupCode: 'IVB', config: '[Kr] 4d²5s²', valence: 'IV (+4)' },
  { z: 41, sym: 'Nb', name: 'Niobium', mass: '93', period: 5, col: 5, group: 'metal', groupCode: 'VB', config: '[Kr] 4d⁴5s¹', valence: 'V (+5)' },
  { z: 42, sym: 'Mo', name: 'Molybdenum', mass: '96', period: 5, col: 6, group: 'metal', groupCode: 'VIB', config: '[Kr] 4d⁵5s¹', valence: 'IV, VI (+6)' },
  { z: 43, sym: 'Tc', name: 'Technetium', mass: '99', period: 5, col: 7, group: 'metal', groupCode: 'VIIB', config: '[Kr] 4d⁵5s²', valence: 'IV, VII (+7)' },
  { z: 44, sym: 'Ru', name: 'Ruthenium', mass: '101', period: 5, col: 8, group: 'metal', groupCode: 'VIIIB', config: '[Kr] 4d⁷5s¹', valence: 'III, IV, VIII' },
  { z: 45, sym: 'Rh', name: 'Rhodium', mass: '103', period: 5, col: 9, group: 'metal', groupCode: 'VIIIB', config: '[Kr] 4d⁸5s¹', valence: 'III (+3)' },
  { z: 46, sym: 'Pd', name: 'Palladium', mass: '106', period: 5, col: 10, group: 'metal', groupCode: 'VIIIB', config: '[Kr] 4d¹⁰', valence: 'II, IV (+2)' },
  { z: 47, sym: 'Ag', name: 'Silver', viName: 'Bạc', mass: '108', period: 5, col: 11, group: 'metal', groupCode: 'IB', config: '[Kr] 4d¹⁰5s¹', valence: 'I (+1)' },
  { z: 48, sym: 'Cd', name: 'Cadmium', viName: 'Cađimi', mass: '112', period: 5, col: 12, group: 'metal', groupCode: 'IIB', config: '[Kr] 4d¹⁰5s²', valence: 'II (+2)' },
  { z: 49, sym: 'In', name: 'Indium', mass: '115', period: 5, col: 13, group: 'metal', groupCode: 'IIIA', config: '[Kr] 4d¹⁰5s²5p¹', valence: 'III (+3)' },
  { z: 50, sym: 'Sn', name: 'Tin', viName: 'Thiếc', mass: '119', period: 5, col: 14, group: 'metal', groupCode: 'IVA', config: '[Kr] 4d¹⁰5s²5p²', valence: 'II, IV (+2, +4)' },
  { z: 51, sym: 'Sb', name: 'Antimony', mass: '122', period: 5, col: 15, group: 'metal', groupCode: 'VA', config: '[Kr] 4d¹⁰5s²5p³', valence: 'III, V (+3, +5)', stair: 't' },
  { z: 52, sym: 'Te', name: 'Tellurium', mass: '128', period: 5, col: 16, group: 'nonmetal', groupCode: 'VIA', config: '[Kr] 4d¹⁰5s²5p⁴', valence: 'II, IV, VI (-2, +4, +6)', stair: 'l' },
  { z: 53, sym: 'I', name: 'Iodine', viName: 'Iot', mass: '127', period: 5, col: 17, group: 'nonmetal', groupCode: 'VIIA', config: '[Kr] 4d¹⁰5s²5p⁵', valence: 'I (-1, +5, +7)' },
  { z: 54, sym: 'Xe', name: 'Xenon', mass: '131', period: 5, col: 18, group: 'noble', groupCode: 'VIIIA', config: '[Kr] 4d¹⁰5s²5p⁶', valence: '0' },

  // Chu kì 6 (Lanthanides tách dòng)
  { z: 55, sym: 'Cs', name: 'Caesium', viName: 'Xesi', mass: '133', period: 6, col: 1, group: 'metal', groupCode: 'IA', config: '[Xe] 6s¹', valence: 'I (+1)' },
  { z: 56, sym: 'Ba', name: 'Barium', viName: 'Bari', mass: '137', period: 6, col: 2, group: 'metal', groupCode: 'IIA', config: '[Xe] 6s²', valence: 'II (+2)' },
  { z: 72, sym: 'Hf', name: 'Hafnium', mass: '179', period: 6, col: 4, group: 'metal', groupCode: 'IVB', config: '[Xe] 4f¹⁴5d²6s²', valence: 'IV (+4)' },
  { z: 73, sym: 'Ta', name: 'Tantalum', mass: '181', period: 6, col: 5, group: 'metal', groupCode: 'VB', config: '[Xe] 4f¹⁴5d³6s²', valence: 'V (+5)' },
  { z: 74, sym: 'W', name: 'Tungsten', viName: 'Vonfram', mass: '184', period: 6, col: 6, group: 'metal', groupCode: 'VIB', config: '[Xe] 4f¹⁴5d⁴6s²', valence: 'VI (+6)' },
  { z: 75, sym: 'Re', name: 'Rhenium', mass: '186', period: 6, col: 7, group: 'metal', groupCode: 'VIIB', config: '[Xe] 4f¹⁴5d⁵6s²', valence: 'IV, VII (+7)' },
  { z: 76, sym: 'Os', name: 'Osmium', mass: '190', period: 6, col: 8, group: 'metal', groupCode: 'VIIIB', config: '[Xe] 4f¹⁴5d⁶6s²', valence: 'IV, VIII' },
  { z: 77, sym: 'Ir', name: 'Iridium', mass: '192', period: 6, col: 9, group: 'metal', groupCode: 'VIIIB', config: '[Xe] 4f¹⁴5d⁷6s²', valence: 'III, IV' },
  { z: 78, sym: 'Pt', name: 'Platinum', viName: 'Bạch kim', mass: '195', period: 6, col: 10, group: 'metal', groupCode: 'VIIIB', config: '[Xe] 4f¹⁴5d⁹6s¹', valence: 'II, IV (+2, +4)' },
  { z: 79, sym: 'Au', name: 'Gold', viName: 'Vàng', mass: '197', period: 6, col: 11, group: 'metal', groupCode: 'IB', config: '[Xe] 4f¹⁴5d¹⁰6s¹', valence: 'I, III (+1, +3)' },
  { z: 80, sym: 'Hg', name: 'Mercury', viName: 'Thủy ngân', mass: '201', period: 6, col: 12, group: 'metal', groupCode: 'IIB', config: '[Xe] 4f¹⁴5d¹⁰6s²', valence: 'I, II (+1, +2)' },
  { z: 81, sym: 'Tl', name: 'Thallium', mass: '204', period: 6, col: 13, group: 'metal', groupCode: 'IIIA', config: '[Xe] 4f¹⁴5d¹⁰6s²6p¹', valence: 'I, III (+1, +3)' },
  { z: 82, sym: 'Pb', name: 'Lead', viName: 'Chì', mass: '207', period: 6, col: 14, group: 'metal', groupCode: 'IVA', config: '[Xe] 4f¹⁴5d¹⁰6s²6p²', valence: 'II, IV (+2, +4)' },
  { z: 83, sym: 'Bi', name: 'Bismuth', viName: 'Bitmut', mass: '209', period: 6, col: 15, group: 'metal', groupCode: 'VA', config: '[Xe] 4f¹⁴5d¹⁰6s²6p³', valence: 'III, V (+3)' },
  { z: 84, sym: 'Po', name: 'Polonium', mass: '209', period: 6, col: 16, group: 'metal', groupCode: 'VIA', config: '[Xe] 4f¹⁴5d¹⁰6s²6p⁴', valence: 'II, IV (+2, +4)', stair: 't' },
  { z: 85, sym: 'At', name: 'Astatine', mass: '210', period: 6, col: 17, group: 'nonmetal', groupCode: 'VIIA', config: '[Xe] 4f¹⁴5d¹⁰6s²6p⁵', valence: 'I (-1, +1)', stair: 'l' },
  { z: 86, sym: 'Rn', name: 'Radon', mass: '222', period: 6, col: 18, group: 'noble', groupCode: 'VIIIA', config: '[Xe] 4f¹⁴5d¹⁰6s²6p⁶', valence: '0' },

  // Chu kì 7 (Actinides tách dòng)
  { z: 87, sym: 'Fr', name: 'Francium', mass: '223', period: 7, col: 1, group: 'metal', groupCode: 'IA', config: '[Rn] 7s¹', valence: 'I (+1)' },
  { z: 88, sym: 'Ra', name: 'Radium', mass: '226', period: 7, col: 2, group: 'metal', groupCode: 'IIA', config: '[Rn] 7s²', valence: 'II (+2)' },
  { z: 104, sym: 'Rf', name: 'Rutherfordium', mass: '267', period: 7, col: 4, group: 'metal', groupCode: 'IVB', config: '[Rn] 5f¹⁴6d²7s²', valence: 'IV (+4)' },
  { z: 105, sym: 'Db', name: 'Dubnium', mass: '268', period: 7, col: 5, group: 'metal', groupCode: 'VB', config: '[Rn] 5f¹⁴6d³7s²', valence: 'V (+5)' },
  { z: 106, sym: 'Sg', name: 'Seaborgium', mass: '271', period: 7, col: 6, group: 'metal', groupCode: 'VIB', config: '[Rn] 5f¹⁴6d⁴7s²', valence: 'VI (+6)' },
  { z: 107, sym: 'Bh', name: 'Bohrium', mass: '272', period: 7, col: 7, group: 'metal', groupCode: 'VIIB', config: '[Rn] 5f¹⁴6d⁵7s²', valence: 'VII (+7)' },
  { z: 108, sym: 'Hs', name: 'Hassium', mass: '270', period: 7, col: 8, group: 'metal', groupCode: 'VIIIB', config: '[Rn] 5f¹⁴6d⁶7s²', valence: 'VIII' },
  { z: 109, sym: 'Mt', name: 'Meitnerium', mass: '276', period: 7, col: 9, group: 'metal', groupCode: 'VIIIB', config: '[Rn] 5f¹⁴6d⁷7s²', valence: 'III' },
  { z: 110, sym: 'Ds', name: 'Darmstadtium', mass: '281', period: 7, col: 10, group: 'metal', groupCode: 'VIIIB', config: '[Rn] 5f¹⁴6d⁸7s²', valence: '—' },
  { z: 111, sym: 'Rg', name: 'Roentgenium', mass: '280', period: 7, col: 11, group: 'metal', groupCode: 'IB', config: '[Rn] 5f¹⁴6d⁹7s²', valence: '—' },
  { z: 112, sym: 'Cn', name: 'Copernicium', mass: '285', period: 7, col: 12, group: 'metal', groupCode: 'IIB', config: '[Rn] 5f¹⁴6d¹⁰7s²', valence: 'II' },
  { z: 113, sym: 'Nh', name: 'Nihonium', mass: '286', period: 7, col: 13, group: 'metal', groupCode: 'IIIA', config: '[Rn] 5f¹⁴6d¹⁰7s²7p¹', valence: 'I, III' },
  { z: 114, sym: 'Fl', name: 'Flerovium', mass: '289', period: 7, col: 14, group: 'metal', groupCode: 'IVA', config: '[Rn] 5f¹⁴6d¹⁰7s²7p²', valence: 'II' },
  { z: 115, sym: 'Mc', name: 'Moscovium', mass: '289', period: 7, col: 15, group: 'metal', groupCode: 'VA', config: '[Rn] 5f¹⁴6d¹⁰7s²7p³', valence: 'I, III' },
  { z: 116, sym: 'Lv', name: 'Livermorium', mass: '293', period: 7, col: 16, group: 'metal', groupCode: 'VIA', config: '[Rn] 5f¹⁴6d¹⁰7s²7p⁴', valence: 'II' },
  { z: 117, sym: 'Ts', name: 'Tennessine', mass: '293', period: 7, col: 17, group: 'metal', groupCode: 'VIIA', config: '[Rn] 5f¹⁴6d¹⁰7s²7p⁵', valence: '—', stair: 'tr' },
  { z: 118, sym: 'Og', name: 'Oganesson', mass: '295', period: 7, col: 18, group: 'noble', groupCode: 'VIIIA', config: '[Rn] 5f¹⁴6d¹⁰7s²7p⁶', valence: '0' },

  // Hàng Lanthanides (57 - 71)
  { z: 57, sym: 'La', name: 'Lanthanum', mass: '139', period: 6, col: 4, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 5d¹6s²', valence: 'III (+3)' },
  { z: 58, sym: 'Ce', name: 'Cerium', mass: '140', period: 6, col: 5, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f¹5d¹6s²', valence: 'III, IV' },
  { z: 59, sym: 'Pr', name: 'Praseodymium', mass: '141', period: 6, col: 6, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f³6s²', valence: 'III (+3)' },
  { z: 60, sym: 'Nd', name: 'Neodymium', mass: '144', period: 6, col: 7, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f⁴6s²', valence: 'III (+3)' },
  { z: 61, sym: 'Pm', name: 'Promethium', mass: '147', period: 6, col: 8, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f⁵6s²', valence: 'III (+3)' },
  { z: 62, sym: 'Sm', name: 'Samarium', mass: '150', period: 6, col: 9, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f⁶6s²', valence: 'II, III' },
  { z: 63, sym: 'Eu', name: 'Europium', mass: '152', period: 6, col: 10, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f⁷6s²', valence: 'II, III' },
  { z: 64, sym: 'Gd', name: 'Gadolinium', mass: '157', period: 6, col: 11, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f⁷5d¹6s²', valence: 'III (+3)' },
  { z: 65, sym: 'Tb', name: 'Terbium', mass: '159', period: 6, col: 12, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f⁹6s²', valence: 'III (+3)' },
  { z: 66, sym: 'Dy', name: 'Dysprosium', mass: '163', period: 6, col: 13, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f¹⁰6s²', valence: 'III (+3)' },
  { z: 67, sym: 'Ho', name: 'Holmium', mass: '165', period: 6, col: 14, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f¹¹6s²', valence: 'III (+3)' },
  { z: 68, sym: 'Er', name: 'Erbium', mass: '167', period: 6, col: 15, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f¹²6s²', valence: 'III (+3)' },
  { z: 69, sym: 'Tm', name: 'Thulium', mass: '169', period: 6, col: 16, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f¹³6s²', valence: 'III (+3)' },
  { z: 70, sym: 'Yb', name: 'Ytterbium', mass: '173', period: 6, col: 17, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f¹⁴6s²', valence: 'II, III' },
  { z: 71, sym: 'Lu', name: 'Lutetium', mass: '175', period: 6, col: 18, series: 'lanthanide', group: 'metal', groupCode: 'IIIB', config: '[Xe] 4f¹⁴5d¹6s²', valence: 'III (+3)' },

  // Hàng Actinides (89 - 103)
  { z: 89, sym: 'Ac', name: 'Actinium', mass: '227', period: 7, col: 4, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 6d¹7s²', valence: 'III (+3)' },
  { z: 90, sym: 'Th', name: 'Thorium', mass: '232', period: 7, col: 5, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 6d²7s²', valence: 'IV (+4)' },
  { z: 91, sym: 'Pa', name: 'Protactinium', mass: '231', period: 7, col: 6, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f²6d¹7s²', valence: 'V (+5)' },
  { z: 92, sym: 'U', name: 'Uranium', viName: 'Urani', mass: '238', period: 7, col: 7, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f³6d¹7s²', valence: 'IV, VI (+6)' },
  { z: 93, sym: 'Np', name: 'Neptunium', mass: '237', period: 7, col: 8, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f⁴6d¹7s²', valence: 'III..VI' },
  { z: 94, sym: 'Pu', name: 'Plutonium', mass: '244', period: 7, col: 9, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f⁶7s²', valence: 'III, IV' },
  { z: 95, sym: 'Am', name: 'Americium', mass: '243', period: 7, col: 10, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f⁷7s²', valence: 'III (+3)' },
  { z: 96, sym: 'Cm', name: 'Curium', mass: '247', period: 7, col: 11, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f⁷6d¹7s²', valence: 'III (+3)' },
  { z: 97, sym: 'Bk', name: 'Berkelium', mass: '247', period: 7, col: 12, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f⁹7s²', valence: 'III, IV' },
  { z: 98, sym: 'Cf', name: 'Californium', mass: '251', period: 7, col: 13, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f¹⁰7s²', valence: 'III (+3)' },
  { z: 99, sym: 'Es', name: 'Einsteinium', mass: '252', period: 7, col: 14, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f¹¹7s²', valence: 'III (+3)' },
  { z: 100, sym: 'Fm', name: 'Fermium', mass: '257', period: 7, col: 15, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f¹²7s²', valence: 'III (+3)' },
  { z: 101, sym: 'Md', name: 'Mendelevium', mass: '258', period: 7, col: 16, group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f¹³7s²', valence: 'II, III' },
  { z: 102, sym: 'No', name: 'Nobelium', mass: '259', period: 7, col: 17, series: 'actinide', group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f¹⁴7s²', valence: 'II, III' },
  { z: 103, sym: 'Lr', name: 'Lawrencium', mass: '262', period: 7, col: 18, group: 'metal', groupCode: 'IIIB', config: '[Rn] 5f¹⁴7s²7p¹', valence: 'III (+3)' },
];

export const ELEMENT_MAIN_LIST = PERIODIC_ELEMENTS.filter((el) => !el.series);
export const LANTHANIDE_LIST = PERIODIC_ELEMENTS.filter((el) => el.series === 'lanthanide');
export const ACTINIDE_LIST = PERIODIC_ELEMENTS.filter((el) => el.series === 'actinide');

export const ELEMENT_BY_Z: ReadonlyMap<number, PeriodicElement> = new Map(
  PERIODIC_ELEMENTS.map((el) => [el.z, el]),
);

const SEARCH_INDEX = PERIODIC_ELEMENTS.map((el) => ({
  z: el.z,
  zStr: String(el.z),
  sym: el.sym.toLowerCase(),
  name: el.name.toLowerCase(),
  viName: el.viName ? el.viName.toLowerCase() : '',
  group: el.group,
}));

/**
 * Lọc danh sách số hiệu nguyên tử (Z) theo từ khóa tìm kiếm và/hoặc nhóm nguyên tố.
 * Trả về `null` nếu không có bộ lọc nào đang bật.
 */
export function filterPeriodicElementZ(
  query: string,
  groupFilter: PeriodicGroupCategory | null,
): Set<number> | null {
  const q = query.trim().toLowerCase();
  if (!q && !groupFilter) return null;

  const matched = new Set<number>();
  for (const item of SEARCH_INDEX) {
    if (groupFilter && item.group !== groupFilter) continue;
    if (q) {
      const hit =
        item.sym.includes(q) ||
        item.name.includes(q) ||
        (item.viName ? item.viName.includes(q) : false) ||
        item.zStr === q;
      if (!hit) continue;
    }
    matched.add(item.z);
  }
  return matched;
}
