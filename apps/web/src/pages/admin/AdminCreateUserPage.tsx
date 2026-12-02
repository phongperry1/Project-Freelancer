import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Mail,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  User,
  UserPlus,
} from 'lucide-react';
import { adminService } from '../../services/admin.service';
import { toast } from '../../context/toastService';
import { getInitials, validateAndNormalizePhone } from '../../utils/userDisplay';
import './adminCreateUser.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_TEACHER_PASSWORD = 'Giangvien@123';

const formatPreviewDate = (isoDate: string): string => {
  if (!isoDate) return 'Chưa chọn ngày sinh';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
};

const validateDobYearAndBounds = (date: Date, useUtc: boolean): string | null => {
  if (Number.isNaN(date.getTime())) {
    return 'Ngày sinh không hợp lệ.';
  }
  if (date > new Date()) {
    return 'Ngày sinh không được vượt quá ngày hiện tại.';
  }
  const year = useUtc ? date.getUTCFullYear() : date.getFullYear();
  if (year < 1920) {
    return 'Năm sinh không hợp lệ.';
  }
  return null;
};

const parseExcelDob = (rawVal: unknown): { dateStr: string | null; error: string | null } => {
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
    return { dateStr: null, error: 'Thiếu ngày sinh' };
  }
  let d: Date | null = null;
  if (rawVal instanceof Date) {
    d = rawVal;
  } else if (typeof rawVal === 'number' && rawVal > 0) {
    const totalMs = Math.round((rawVal - 25569) * 86400 * 1000);
    d = new Date(totalMs);
  } else {
    const str = String(rawVal).trim();
    const ddmmyyyy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (ddmmyyyy) {
      const day = parseInt(ddmmyyyy[1], 10);
      const month = parseInt(ddmmyyyy[2], 10) - 1;
      const year = parseInt(ddmmyyyy[3], 10);
      const testD = new Date(Date.UTC(year, month, day));
      if (!Number.isNaN(testD.getTime())) {
        d = testD;
      }
    } else {
      const testD = new Date(str);
      if (!Number.isNaN(testD.getTime())) {
        d = testD;
      }
    }
  }

  if (!d || Number.isNaN(d.getTime())) {
    return {
      dateStr: null,
      error: `Ngày sinh "${String(rawVal).trim()}" không đúng định dạng (ví dụ: 20/10/1985)`,
    };
  }
  const boundsErr = validateDobYearAndBounds(d, true);
  if (boundsErr) {
    return { dateStr: null, error: boundsErr.replace(/\.$/, '') };
  }
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dayStr = String(d.getUTCDate()).padStart(2, '0');
  return { dateStr: `${y}-${m}-${dayStr}`, error: null };
};

interface ExcelColumnKeys {
  nameKey?: string;
  emailKey?: string;
  phoneKey?: string;
  dobKey?: string;
}

const resolveExcelColumnKeys = (sampleRow: Record<string, unknown>): ExcelColumnKeys => {
  const result: ExcelColumnKeys = {};
  for (const key of Object.keys(sampleRow)) {
    const normalized = key.trim().toLowerCase();
    if (
      !result.nameKey &&
      (normalized.includes('họ') || normalized.includes('tên') || normalized.includes('name'))
    ) {
      result.nameKey = key;
    } else if (!result.emailKey && (normalized.includes('email') || normalized.includes('thư'))) {
      result.emailKey = key;
    } else if (
      !result.phoneKey &&
      (normalized.includes('thoại') ||
        normalized.includes('phone') ||
        normalized.includes('sđt') ||
        normalized.includes('tel'))
    ) {
      result.phoneKey = key;
    } else if (
      !result.dobKey &&
      (normalized.includes('sinh') || normalized.includes('birth') || normalized.includes('dob'))
    ) {
      result.dobKey = key;
    }
  }
  return result;
};

export const AdminCreateUserPage: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const activeReaderRef = useRef<FileReader | null>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (activeReaderRef.current && activeReaderRef.current.readyState === FileReader.LOADING) {
        activeReaderRef.current.abort();
      }
    };
  }, []);

  const [activeTab, setActiveTab] = useState<'MANUAL' | 'EXCEL'>('MANUAL');
  const [copiedDefaultPass, setCopiedDefaultPass] = useState<boolean>(false);

  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [dateOfBirth, setDateOfBirth] = useState<string>('');
  const [isManualSubmitting, setIsManualSubmitting] = useState<boolean>(false);
  const [manualErrors, setManualErrors] = useState<{
    fullName?: string;
    email?: string;
    phoneNumber?: string;
    dateOfBirth?: string;
  }>({});

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);

  const handleCopyDefaultPassword = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(DEFAULT_TEACHER_PASSWORD);
      setCopiedDefaultPass(true);
      toast.success('Đã sao chép mật khẩu mặc định.');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedDefaultPass(false);
        }
      }, 2000);
    } catch {
      toast.error('Không thể sao chép mật khẩu lúc này.');
    }
  }, []);

  const handleResetManualForm = useCallback(() => {
    setFullName('');
    setEmail('');
    setPhoneNumber('');
    setDateOfBirth('');
    setManualErrors({});
  }, []);

  const resetFileInput = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const validateField = useCallback(
    (field: 'fullName' | 'email' | 'phoneNumber' | 'dateOfBirth', val: string) => {
      const trimmed = val.trim();
      if (field === 'fullName') {
        if (!trimmed) return 'Vui lòng nhập họ và tên giảng viên.';
        if (trimmed.length < 2) return 'Họ và tên phải có tối thiểu 2 ký tự.';
        return '';
      }
      if (field === 'email') {
        if (!trimmed) return 'Vui lòng nhập email đăng nhập.';
        if (!EMAIL_REGEX.test(trimmed)) return 'Địa chỉ email không đúng định dạng.';
        return '';
      }
      if (field === 'phoneNumber') {
        if (!trimmed) return 'Vui lòng nhập số điện thoại giảng viên.';
        return validateAndNormalizePhone(trimmed).error || '';
      }
      if (field === 'dateOfBirth') {
        if (!trimmed) return 'Vui lòng chọn ngày sinh giảng viên.';
        return validateDobYearAndBounds(new Date(trimmed), false) || '';
      }
      return '';
    },
    [],
  );

  const handleTabChange = useCallback((tab: 'MANUAL' | 'EXCEL') => {
    setActiveTab(tab);
    setManualErrors({});
  }, []);

  const handleFieldChange = useCallback(
    (
      field: 'fullName' | 'email' | 'phoneNumber' | 'dateOfBirth',
      setter: React.Dispatch<React.SetStateAction<string>>,
      value: string,
    ) => {
      setter(value);
      setManualErrors((prev) => {
        if (!prev[field]) return prev;
        const err = validateField(field, value);
        return { ...prev, [field]: err || undefined };
      });
    },
    [validateField],
  );

  const handleManualSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      const nameErr = validateField('fullName', fullName);
      const emailErr = validateField('email', email);
      const phoneErr = validateField('phoneNumber', phoneNumber);
      const dobErr = validateField('dateOfBirth', dateOfBirth);

      const errors: {
        fullName?: string;
        email?: string;
        phoneNumber?: string;
        dateOfBirth?: string;
      } = {};
      if (nameErr) errors.fullName = nameErr;
      if (emailErr) errors.email = emailErr;
      if (phoneErr) errors.phoneNumber = phoneErr;
      if (dobErr) errors.dateOfBirth = dobErr;

      if (Object.keys(errors).length > 0) {
        setManualErrors(errors);
        toast.error('Vui lòng kiểm tra lại thông tin biểu mẫu.');
        if (errors.fullName) {
          document.getElementById('teacher-fullname')?.focus();
        } else if (errors.email) {
          document.getElementById('teacher-email')?.focus();
        } else if (errors.phoneNumber) {
          document.getElementById('teacher-phone')?.focus();
        } else if (errors.dateOfBirth) {
          document.getElementById('teacher-dob')?.focus();
        }
        return;
      }

      const normalizedPhone = validateAndNormalizePhone(phoneNumber).phoneStr || phoneNumber.trim();

      setIsManualSubmitting(true);
      try {
        await adminService.createUser({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password: DEFAULT_TEACHER_PASSWORD,
          role: 'TEACHER',
          status: 'ACTIVE',
          phoneNumber: normalizedPhone,
          dateOfBirth: dateOfBirth,
        });

        toast.success(`Đã tạo thành công tài khoản giảng viên cho ${fullName.trim()}!`);
        navigate('/admin/users');
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể tạo tài khoản lúc này.';
        toast.error(msg);
        if (msg.toLowerCase().includes('email')) {
          setManualErrors((prev) => ({ ...prev, email: msg }));
          document.getElementById('teacher-email')?.focus();
        }
      } finally {
        if (isMountedRef.current) {
          setIsManualSubmitting(false);
        }
      }
    },
    [fullName, email, phoneNumber, dateOfBirth, validateField, navigate],
  );

  const handleDownloadSampleExcel = useCallback(async () => {
    try {
      const XLSX = await import('xlsx');
      const headers = ['Họ và tên', 'Email đăng nhập', 'Số điện thoại', 'Ngày sinh'];
      const sampleData = [
        ['PGS. TS. Trần Đức Hòa', 'tran.duchoa@tku.edu.vn', '0912345678', '20/10/1980'],
        ['TS. Lê Thị Mai', 'le.thimai@tku.edu.vn', '0987654321', '15/05/1985'],
        ['ThS. Nguyễn Quốc Huy', 'nguyen.quochuy@tku.edu.vn', '0903123456', '08/12/1990'],
      ];

      const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData]);

      ws['!cols'] = [
        { wch: 28 },
        { wch: 32 },
        { wch: 18 },
        { wch: 18 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Danh_sach_giang_vien');

      XLSX.writeFile(wb, 'Danh_sach_giang_vien_mau.xlsx');
      toast.success('Đã tải xuống tệp mẫu Danh_sach_giang_vien_mau.xlsx thành công!');
    } catch {
      toast.error('Không thể tạo file mẫu Excel lúc này.');
    }
  }, []);

  const processAndImportFile = useCallback(
    async (file: File) => {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!['xlsx', 'xls', 'csv'].includes(ext || '')) {
        toast.error('Định dạng tệp không được hỗ trợ. Vui lòng chọn tệp .xlsx, .xls hoặc .csv.');
        resetFileInput();
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        toast.error('Dung lượng tệp vượt quá giới hạn cho phép (tối đa 5MB).');
        resetFileInput();
        return;
      }

      setIsImporting(true);

      const reader = new FileReader();
      activeReaderRef.current = reader;

      const finishWithReset = () => {
        if (isMountedRef.current) {
          setIsImporting(false);
        }
        resetFileInput();
      };

      reader.onload = async (e) => {
        if (activeReaderRef.current === reader) {
          activeReaderRef.current = null;
        }
        if (!isMountedRef.current) return;

        try {
          const buffer = e.target?.result;
          if (!buffer) {
            toast.error('Không thể đọc dữ liệu tệp tin.');
            finishWithReset();
            return;
          }

          const XLSX = await import('xlsx');
          if (!isMountedRef.current) return;

          const wb = XLSX.read(buffer, { type: 'array' });
          const firstSheetName = wb.SheetNames[0];
          if (!firstSheetName) {
            toast.error('Tệp Excel không chứa trang dữ liệu nào.');
            finishWithReset();
            return;
          }

          const ws = wb.Sheets[firstSheetName];
          const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
            defval: '',
          });

          if (rawRows.length === 0) {
            toast.error('Tệp Excel không có dòng dữ liệu nào.');
            finishWithReset();
            return;
          }

          const colKeys = resolveExcelColumnKeys(rawRows[0]);
          const rowValidationErrors: string[] = [];
          const emailSet = new Set<string>();
          const validUsers: {
            fullName: string;
            email: string;
            password: string;
            role: 'TEACHER';
            status: 'ACTIVE';
            phoneNumber: string;
            dateOfBirth: string;
          }[] = [];

          rawRows.forEach((row, idx) => {
            const rowNumber = idx + 2;
            let rowName = colKeys.nameKey ? String(row[colKeys.nameKey] ?? '').trim() : '';
            let rowEmail = colKeys.emailKey ? String(row[colKeys.emailKey] ?? '').trim() : '';
            let rowPhone: unknown = colKeys.phoneKey ? row[colKeys.phoneKey] : '';
            let rowDob: unknown = colKeys.dobKey ? row[colKeys.dobKey] : '';

            if (!rowName && !rowEmail && !colKeys.nameKey && !colKeys.emailKey) {
              const values = Object.values(row);
              if (values.length >= 2) {
                rowName = String(values[0] ?? '').trim();
                rowEmail = String(values[1] ?? '').trim();
                rowPhone = values[2];
                rowDob = values[3];
              }
            }

            const trimmedName = rowName.trim();
            const trimmedEmail = rowEmail.trim().toLowerCase();
            if (!trimmedName && !trimmedEmail && !rowPhone && !rowDob) {
              return;
            }

            let hasRowError = false;

            const nameErr = validateField('fullName', trimmedName);
            if (nameErr) {
              rowValidationErrors.push(`Dòng ${rowNumber}: ${nameErr}`);
              hasRowError = true;
            }

            const emailErr = validateField('email', trimmedEmail);
            if (emailErr) {
              rowValidationErrors.push(
                `Dòng ${rowNumber}: ${
                  !trimmedEmail
                    ? emailErr
                    : `Email "${trimmedEmail}" không đúng định dạng.`
                }`,
              );
              hasRowError = true;
            } else if (emailSet.has(trimmedEmail)) {
              rowValidationErrors.push(
                `Dòng ${rowNumber}: Email "${trimmedEmail}" bị trùng lặp trong tệp.`,
              );
              hasRowError = true;
            }

            const phoneRes = validateAndNormalizePhone(rowPhone);
            if (!phoneRes.phoneStr) {
              rowValidationErrors.push(`Dòng ${rowNumber}: ${phoneRes.error}`);
              hasRowError = true;
            }

            const dobRes = parseExcelDob(rowDob);
            if (!dobRes.dateStr) {
              rowValidationErrors.push(`Dòng ${rowNumber}: ${dobRes.error}.`);
              hasRowError = true;
            }

            if (!hasRowError && phoneRes.phoneStr && dobRes.dateStr) {
              emailSet.add(trimmedEmail);
              validUsers.push({
                fullName: trimmedName,
                email: trimmedEmail,
                password: DEFAULT_TEACHER_PASSWORD,
                role: 'TEACHER',
                status: 'ACTIVE',
                phoneNumber: phoneRes.phoneStr,
                dateOfBirth: dobRes.dateStr,
              });
            }
          });

          if (rowValidationErrors.length > 0) {
            const preview = rowValidationErrors.slice(0, 2).join(' | ');
            const more =
              rowValidationErrors.length > 2
                ? ` (và ${rowValidationErrors.length - 2} lỗi khác)`
                : '';
            toast.error(`Dữ liệu tệp Excel chưa hợp lệ: ${preview}${more}`);
            finishWithReset();
            return;
          }

          if (validUsers.length === 0) {
            toast.error('Tệp không chứa bản ghi giảng viên hợp lệ nào để tạo tài khoản.');
            finishWithReset();
            return;
          }

          const res = await adminService.bulkCreateUsers({ users: validUsers });
          if (!isMountedRef.current) return;

          if (res.successCount > 0) {
            if (res.failedCount === 0) {
              toast.success(`Đã tạo thành công toàn bộ ${res.successCount} tài khoản giảng viên!`);
            } else {
              toast.warning(
                `Đã tạo thành công ${res.successCount} tài khoản (${res.failedCount} bản ghi bị bỏ qua do trùng lặp hoặc lỗi).`,
              );
            }
            navigate('/admin/users');
          } else {
            const errorReason =
              res.errors[0]?.reason || 'Không thể tạo tài khoản nào từ tệp đã chọn.';
            toast.error(`Không thể tạo tài khoản: ${errorReason}`);
            finishWithReset();
          }
        } catch (err: unknown) {
          if (!isMountedRef.current) return;
          const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi xử lý tệp.';
          toast.error(`Không thể tạo tài khoản: ${msg}`);
          finishWithReset();
        }
      };

      reader.onerror = () => {
        if (activeReaderRef.current === reader) {
          activeReaderRef.current = null;
        }
        if (!isMountedRef.current) return;
        toast.error('Có lỗi xảy ra trong quá trình đọc file.');
        finishWithReset();
      };

      reader.readAsArrayBuffer(file);
    },
    [navigate, resetFileInput, validateField],
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        processAndImportFile(file);
      }
      e.target.value = '';
    },
    [processAndImportFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        processAndImportFile(file);
      }
    },
    [processAndImportFile],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const fieldChecks = useMemo(() => {
    const isNameValid = !validateField('fullName', fullName);
    const isEmailValid = !validateField('email', email);
    const isPhoneValid = !validateField('phoneNumber', phoneNumber);
    const isDobValid = !validateField('dateOfBirth', dateOfBirth);
    const completedCount = [isNameValid, isEmailValid, isPhoneValid, isDobValid].filter(Boolean).length;
    return { isNameValid, isEmailValid, isPhoneValid, isDobValid, completedCount };
  }, [fullName, email, phoneNumber, dateOfBirth, validateField]);

  const hasAnyManualInput = Boolean(
    fullName.trim() || email.trim() || phoneNumber.trim() || dateOfBirth.trim(),
  );

  return (
    <div className="tku-create-user-page">
      <header className="tku-create-user-header">
        <div className="tku-create-user-breadcrumbs">
          <Link to="/admin">Admin</Link>
          <span className="tku-create-user-breadcrumbs__sep">/</span>
          <Link to="/admin/users">Quản lý người dùng</Link>
          <span className="tku-create-user-breadcrumbs__sep">/</span>
          <span className="tku-create-user-breadcrumbs__current">
            Thêm tài khoản giảng viên
          </span>
        </div>

        {/* Royal-Blue Banner đồng bộ giao diện Admin */}
        <div className="tku-create-user-banner">
          <div className="tku-create-user-banner__content">
            <span className="tku-create-user-banner__pill">
              <Sparkles size={13} />
              <span>Quản trị nhân sự giảng dạy</span>
            </span>
            <h1 className="tku-create-user-banner__title">
              Thêm tài khoản giảng viên
            </h1>
            <p className="tku-create-user-banner__desc">
              Khởi tạo tài khoản giảng viên mới hoặc nhập hàng loạt từ Excel để phân công phụ trách khóa học, quản lý học liệu và hỗ trợ học viên trên hệ thống.
            </p>
          </div>

          <button
            type="button"
            className="tku-create-user-banner__btn"
            onClick={() => navigate('/admin/users')}
          >
            <ArrowLeft size={16} />
            <span>Quay lại danh sách</span>
          </button>
        </div>
      </header>

      <div className="tku-create-user-content">
        {/* Thanh chuyển chế độ + Thông tin mật khẩu mặc định */}
        <div className="tku-create-user-toolbar">
          <div className="tku-tabs-nav" role="tablist" aria-label="Chế độ tạo tài khoản giảng viên">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'MANUAL'}
              className={`tku-tab-btn ${activeTab === 'MANUAL' ? 'tku-tab-btn--active' : ''}`}
              onClick={() => handleTabChange('MANUAL')}
            >
              <UserPlus size={16} />
              <span>Tạo thủ công</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'EXCEL'}
              className={`tku-tab-btn ${activeTab === 'EXCEL' ? 'tku-tab-btn--active' : ''}`}
              onClick={() => handleTabChange('EXCEL')}
            >
              <FileSpreadsheet size={16} />
              <span>Nhập từ file Excel</span>
              <span className="tku-tab-badge">Hàng loạt</span>
            </button>
          </div>

          <div className="tku-default-pass-chip">
            <KeyRound size={15} className="tku-default-pass-chip__icon" />
            <span className="tku-default-pass-chip__label">Mật khẩu khởi tạo:</span>
            <code className="tku-default-pass-chip__code">{DEFAULT_TEACHER_PASSWORD}</code>
            <button
              type="button"
              className="tku-default-pass-chip__copy"
              onClick={handleCopyDefaultPassword}
              title="Sao chép mật khẩu mặc định"
            >
              {copiedDefaultPass ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedDefaultPass ? 'Đã chép' : 'Sao chép'}</span>
            </button>
          </div>
        </div>

        {/* Bố cục 2 cột tối ưu cho màn hình quản trị */}
        <div className="tku-create-user-layout">
          {/* Cột trái: Form khởi tạo hoặc Import Excel */}
          <div className="tku-create-user-col-main">
            {activeTab === 'MANUAL' ? (
              <div className="tku-card">
                <div className="tku-card-header">
                  <div className="tku-card-badge">
                    <UserPlus size={20} />
                  </div>
                  <div className="tku-card-info">
                    <h2 className="tku-card-title">Thông tin giảng viên</h2>
                    <p className="tku-card-subtitle">
                      Nhập đầy đủ họ tên, email công vụ, số điện thoại và ngày sinh để khởi tạo tài khoản
                    </p>
                  </div>
                </div>

                <form onSubmit={handleManualSubmit} noValidate>
                  <div className="tku-card-body">
                    <div className="tku-form-grid">
                      <div className="tku-form-group">
                        <label htmlFor="teacher-fullname" className="tku-label">
                          Họ và tên giảng viên <span className="tku-required">*</span>
                        </label>
                        <div className="tku-input-wrap">
                          <User size={16} className="tku-input-icon" />
                          <input
                            id="teacher-fullname"
                            type="text"
                            className={`tku-input ${manualErrors.fullName ? 'tku-input--error' : ''}`}
                            placeholder="Ví dụ: PGS. TS. Trần Đức Hòa"
                            value={fullName}
                            onChange={(e) => handleFieldChange('fullName', setFullName, e.target.value)}
                            disabled={isManualSubmitting}
                          />
                        </div>
                        {manualErrors.fullName && (
                          <span className="tku-error-msg">{manualErrors.fullName}</span>
                        )}
                      </div>

                      <div className="tku-form-group">
                        <label htmlFor="teacher-email" className="tku-label">
                          Email đăng nhập học thuật <span className="tku-required">*</span>
                        </label>
                        <div className="tku-input-wrap">
                          <Mail size={16} className="tku-input-icon" />
                          <input
                            id="teacher-email"
                            type="email"
                            className={`tku-input ${manualErrors.email ? 'tku-input--error' : ''}`}
                            placeholder="Ví dụ: tran.duchoa@tku.edu.vn"
                            value={email}
                            onChange={(e) => handleFieldChange('email', setEmail, e.target.value)}
                            disabled={isManualSubmitting}
                          />
                        </div>
                        {manualErrors.email && (
                          <span className="tku-error-msg">{manualErrors.email}</span>
                        )}
                      </div>

                      <div className="tku-form-group">
                        <label htmlFor="teacher-phone" className="tku-label">
                          Số điện thoại <span className="tku-required">*</span>
                        </label>
                        <div className="tku-input-wrap">
                          <Phone size={16} className="tku-input-icon" />
                          <input
                            id="teacher-phone"
                            type="tel"
                            className={`tku-input ${manualErrors.phoneNumber ? 'tku-input--error' : ''}`}
                            placeholder="Ví dụ: 0912 345 678"
                            value={phoneNumber}
                            onChange={(e) => handleFieldChange('phoneNumber', setPhoneNumber, e.target.value)}
                            disabled={isManualSubmitting}
                          />
                        </div>
                        {manualErrors.phoneNumber && (
                          <span className="tku-error-msg">{manualErrors.phoneNumber}</span>
                        )}
                      </div>

                      <div className="tku-form-group">
                        <label htmlFor="teacher-dob" className="tku-label">
                          Ngày sinh <span className="tku-required">*</span>
                        </label>
                        <div className="tku-input-wrap">
                          <Calendar size={16} className="tku-input-icon" />
                          <input
                            id="teacher-dob"
                            type="date"
                            className={`tku-input ${manualErrors.dateOfBirth ? 'tku-input--error' : ''}`}
                            value={dateOfBirth}
                            onChange={(e) => handleFieldChange('dateOfBirth', setDateOfBirth, e.target.value)}
                            disabled={isManualSubmitting}
                          />
                        </div>
                        {manualErrors.dateOfBirth && (
                          <span className="tku-error-msg">{manualErrors.dateOfBirth}</span>
                        )}
                      </div>
                    </div>

                    {/* Khối cấu hình mặc định khi tạo */}
                    <div className="tku-role-fixed-card">
                      <div className="tku-role-fixed-icon">
                        <GraduationCap size={18} />
                      </div>
                      <div className="tku-role-fixed-content">
                        <span className="tku-role-fixed-badge">
                          Vai trò mặc định: Giảng viên (TEACHER) • Trạng thái: Đang hoạt động
                        </span>
                        <p className="tku-role-fixed-note">
                          Tài khoản sau khi khởi tạo có thể đăng nhập ngay bằng email công vụ và mật khẩu mặc định{' '}
                          <strong>{DEFAULT_TEACHER_PASSWORD}</strong> để truy cập Không gian giảng dạy.
                        </p>
                      </div>
                    </div>

                    <div className="tku-form-actions">
                      <div className="tku-form-actions__left">
                        <button
                          type="button"
                          className="tku-btn-secondary"
                          onClick={() => navigate('/admin/users')}
                          disabled={isManualSubmitting}
                        >
                          Hủy bỏ
                        </button>
                        {hasAnyManualInput && (
                          <button
                            type="button"
                            className="tku-btn-ghost"
                            onClick={handleResetManualForm}
                            disabled={isManualSubmitting}
                          >
                            <RotateCcw size={15} />
                            <span>Làm mới</span>
                          </button>
                        )}
                      </div>
                      <button
                        type="submit"
                        className="tku-btn-primary"
                        disabled={isManualSubmitting}
                      >
                        <UserPlus size={16} />
                        <span>{isManualSubmitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản giảng viên'}</span>
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            ) : (
              <div className="tku-card">
                <div className="tku-card-header">
                  <div className="tku-card-badge tku-card-badge--green">
                    <FileSpreadsheet size={20} />
                  </div>
                  <div className="tku-card-info">
                    <h2 className="tku-card-title">Nhập danh sách từ Excel</h2>
                    <p className="tku-card-subtitle">
                      Tải file Excel mẫu, điền danh sách giảng viên và tải lên hệ thống để khởi tạo hàng loạt
                    </p>
                  </div>
                </div>

                <div className="tku-card-body">
                  <div className="tku-template-box">
                    <div className="tku-template-top">
                      <div className="tku-template-icon">
                        <Download size={22} />
                      </div>
                      <div className="tku-template-info">
                        <span className="tku-step-tag">Bước 1</span>
                        <h3 className="tku-template-title">Tải biểu mẫu Excel chuẩn (.xlsx)</h3>
                        <p className="tku-template-desc">
                          Hệ thống đã chuẩn hóa biểu mẫu gồm 4 cột: Họ và tên, Email đăng nhập, Số điện thoại, Ngày sinh. Mật khẩu mặc định sẽ được gán là{' '}
                          <strong>{DEFAULT_TEACHER_PASSWORD}</strong>.
                        </p>
                      </div>
                    </div>

                    <div className="tku-template-actions">
                      <button
                        type="button"
                        className="tku-btn-download"
                        onClick={handleDownloadSampleExcel}
                      >
                        <Download size={15} />
                        <span>Tải file Excel mẫu (.xlsx)</span>
                      </button>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                    disabled={isImporting}
                  />

                  <div className="tku-excel-step-label">
                    <span className="tku-step-tag tku-step-tag--blue">Bước 2</span>
                    <span>Tải lên tệp danh sách giảng viên đã hoàn thiện</span>
                  </div>

                  {isImporting ? (
                    <div className="tku-importing-card">
                      <div className="tku-admin-spinner" />
                      <div className="tku-importing-info">
                        <span className="tku-importing-title">
                          Đang xử lý tệp và tạo tài khoản...
                        </span>
                        <span className="tku-importing-desc">
                          Vui lòng đợi trong giây lát, hệ thống sẽ tự động chuyển về trang danh sách sau khi tạo xong.
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`tku-dropzone ${isDragging ? 'tku-dropzone--active' : ''}`}
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <div className="tku-dropzone-icon">
                        <UploadCloud size={28} />
                      </div>
                      <h4 className="tku-dropzone-title">
                        Kéo thả file Excel vào đây hoặc bấm để chọn tệp
                      </h4>
                      <p className="tku-dropzone-desc">
                        Hỗ trợ các định dạng .xlsx, .xls, .csv (Dung lượng tối đa 5MB)
                      </p>
                      <button
                        type="button"
                        className="tku-dropzone-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                      >
                        <FileSpreadsheet size={15} />
                        <span>Chọn tệp từ máy tính</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Cột phải: Xem trước hồ sơ / Cấu trúc dữ liệu & Quy định cấp phát */}
          <aside className="tku-create-user-col-side">
            {activeTab === 'MANUAL' ? (
              <div className="tku-side-card">
                <div className="tku-side-card-header">
                  <div className="tku-side-card-icon">
                    <User size={18} />
                  </div>
                  <div className="tku-side-card-heading">
                    <h3 className="tku-side-card-title">Xem trước hồ sơ giảng viên</h3>
                    <span className="tku-preview-progress-text">
                      Hoàn thiện {fieldChecks.completedCount}/4 trường thông tin
                    </span>
                  </div>
                </div>

                <div className="tku-preview-profile">
                  <div className="tku-preview-avatar" aria-hidden="true">
                    {getInitials(fullName, 'GV')}
                  </div>
                  <div className="tku-preview-identity">
                    <span className="tku-preview-name">
                      {fullName.trim() || 'Chưa nhập họ và tên'}
                    </span>
                    <div className="tku-preview-badges">
                      <span className="tku-preview-badge tku-preview-badge--role">
                        Giảng viên
                      </span>
                      <span className="tku-preview-badge tku-preview-badge--status">
                        Hoạt động
                      </span>
                    </div>
                  </div>
                </div>

                <div className="tku-preview-meta-list">
                  <div className="tku-preview-meta-row">
                    <Mail size={14} className="tku-preview-meta-icon" />
                    <span className="tku-preview-meta-val">
                      {email.trim() ? email.trim().toLowerCase() : 'Chưa nhập email học thuật'}
                    </span>
                    {fieldChecks.isEmailValid && (
                      <CheckCircle2 size={14} className="tku-preview-valid-icon" />
                    )}
                  </div>
                  <div className="tku-preview-meta-row">
                    <Phone size={14} className="tku-preview-meta-icon" />
                    <span className="tku-preview-meta-val">
                      {phoneNumber.trim() || 'Chưa nhập số điện thoại'}
                    </span>
                    {fieldChecks.isPhoneValid && (
                      <CheckCircle2 size={14} className="tku-preview-valid-icon" />
                    )}
                  </div>
                  <div className="tku-preview-meta-row">
                    <Calendar size={14} className="tku-preview-meta-icon" />
                    <span className="tku-preview-meta-val">
                      {formatPreviewDate(dateOfBirth)}
                    </span>
                    {fieldChecks.isDobValid && (
                      <CheckCircle2 size={14} className="tku-preview-valid-icon" />
                    )}
                  </div>
                </div>

                <div className="tku-preview-bar" aria-hidden="true">
                  <div
                    className="tku-preview-bar__fill"
                    style={{ width: `${(fieldChecks.completedCount / 4) * 100}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="tku-side-card">
                <div className="tku-side-card-header">
                  <div className="tku-side-card-icon tku-side-card-icon--green">
                    <FileSpreadsheet size={18} />
                  </div>
                  <div className="tku-side-card-heading">
                    <h3 className="tku-side-card-title">Cấu trúc cột tệp Excel</h3>
                    <span className="tku-preview-progress-text">
                      Áp dụng cho Sheet đầu tiên của tệp
                    </span>
                  </div>
                </div>

                <div className="tku-excel-schema-list">
                  <div className="tku-excel-schema-item">
                    <span className="tku-excel-col-tag">Cột A</span>
                    <div className="tku-excel-col-info">
                      <strong>Họ và tên</strong>
                      <span>Tối thiểu 2 ký tự (VD: PGS. TS. Trần Đức Hòa)</span>
                    </div>
                  </div>
                  <div className="tku-excel-schema-item">
                    <span className="tku-excel-col-tag">Cột B</span>
                    <div className="tku-excel-col-info">
                      <strong>Email đăng nhập</strong>
                      <span>Duy nhất trên hệ thống (VD: ten@tku.edu.vn)</span>
                    </div>
                  </div>
                  <div className="tku-excel-schema-item">
                    <span className="tku-excel-col-tag">Cột C</span>
                    <div className="tku-excel-col-info">
                      <strong>Số điện thoại</strong>
                      <span>Định dạng 10 số Việt Nam (0... hoặc +84...)</span>
                    </div>
                  </div>
                  <div className="tku-excel-schema-item">
                    <span className="tku-excel-col-tag">Cột D</span>
                    <div className="tku-excel-col-info">
                      <strong>Ngày sinh</strong>
                      <span>Định dạng dd/mm/yyyy (VD: 20/10/1980)</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="tku-side-card">
              <div className="tku-side-card-header">
                <div className="tku-side-card-icon tku-side-card-icon--amber">
                  <ShieldCheck size={18} />
                </div>
                <div className="tku-side-card-heading">
                  <h3 className="tku-side-card-title">Nghiệp vụ &amp; Quyền hạn Giảng viên</h3>
                </div>
              </div>

              <ul className="tku-side-list">
                <li className="tku-side-item">
                  <BookOpen size={15} className="tku-side-item-icon" />
                  <span>
                    Được phân công phụ trách khóa học, xây dựng chương mục, video bài giảng, flashcard và đề thi trắc nghiệm.
                  </span>
                </li>
                <li className="tku-side-item">
                  <CheckCircle2 size={15} className="tku-side-item-icon" />
                  <span>
                    Theo dõi tiến độ học viên, phản hồi bài giảng và ghim lời giải chuẩn xác trong khu vực Hỏi đáp.
                  </span>
                </li>
                <li className="tku-side-item">
                  <KeyRound size={15} className="tku-side-item-icon" />
                  <span>
                    Khuyến nghị giảng viên đăng nhập với mật khẩu mặc định và đổi mật khẩu cá nhân ngay tại lần truy cập đầu tiên.
                  </span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default AdminCreateUserPage;
