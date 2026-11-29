import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  courseService,
  type VerifyCertificateResponse,
} from '../../services/course.service';
import './verifyCertificate.css';

export const VerifyCertificatePage: React.FC = () => {
  const { code: routeCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState<string>(routeCode || '');
  const [result, setResult] = useState<VerifyCertificateResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(routeCode));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestSeqRef = useRef<number>(0);

  const executeVerifyRequest = useCallback((targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    const seq = ++requestSeqRef.current;
    courseService
      .verifyCertificateByCode(clean)
      .then((res) => {
        if (seq !== requestSeqRef.current) return;
        setResult(res);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if (seq !== requestSeqRef.current) return;
        setResult(null);
        setErrorMessage(
          err instanceof Error ? err.message : 'Không thể xác thực chứng nhận vào lúc này.',
        );
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    if (!routeCode) return;
    executeVerifyRequest(routeCode);
    return () => {
      requestSeqRef.current += 1;
    };
  }, [routeCode, executeVerifyRequest]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputCode.trim().toUpperCase();
    if (!clean) return;
    setInputCode(clean);
    setIsLoading(true);
    setErrorMessage(null);
    if (clean !== (routeCode || '').trim().toUpperCase()) {
      navigate(`/verify-certificate/${encodeURIComponent(clean)}`);
    } else {
      executeVerifyRequest(clean);
    }
  };

  return (
    <div className="tku-verify-page">
      <div className="tku-verify-container">
        <header className="tku-verify-hero">
          <span className="tku-verify-hero__badge">
            <ShieldCheck size={14} />
            <span>TKU ACADEMY VERIFICATION PORTAL</span>
          </span>
          <h1 className="tku-verify-hero__title">Xác thực Chứng nhận Khóa học</h1>
          <p className="tku-verify-hero__desc">
            Nhập mã chứng nhận (ví dụ <code>TKU-CERT-XXXXXX</code>) hoặc quét mã QR trên văn bằng để kiểm tra tính hợp lệ trực tiếp từ cơ sở dữ liệu TKU Academy.
          </p>
        </header>

        <section className="tku-verify-search-card">
          <form className="tku-verify-form" onSubmit={handleSubmit}>
            <div className="tku-verify-input-wrap">
              <Search size={17} />
              <input
                type="text"
                className="tku-verify-input"
                placeholder="Nhập mã chứng nhận (ví dụ: TKU-CERT-9F3B772F)..."
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="tku-verify-btn"
              disabled={isLoading || !inputCode.trim()}
            >
              {isLoading ? (
                <Loader2 size={16} className="tku-verify-spin" />
              ) : (
                <ShieldCheck size={16} />
              )}
              <span>Xác thực ngay</span>
            </button>
          </form>
        </section>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
            <Loader2 size={28} className="tku-verify-spin" />
            <p style={{ margin: '10px 0 0', fontSize: 14 }}>
              Đang kiểm tra mã văn bằng trên hệ thống...
            </p>
          </div>
        ) : errorMessage ? (
          <section className="tku-verify-result-card tku-verify-result-card--invalid">
            <div className="tku-verify-status-banner">
              <XCircle size={22} />
              <div>
                <strong>Không thể xác thực</strong>
                <div style={{ fontSize: 13 }}>{errorMessage}</div>
              </div>
            </div>
          </section>
        ) : result ? (
          result.valid && result.certificate ? (
            <section className="tku-verify-result-card">
              <div className="tku-verify-status-banner">
                <CheckCircle2 size={24} />
                <div>
                  <strong style={{ fontSize: 15.5 }}>
                    Chứng nhận hợp lệ — Đã xác thực chính thức
                  </strong>
                  <div style={{ fontSize: 13 }}>{result.message}</div>
                </div>
              </div>

              <div className="tku-verify-details-grid">
                <div className="tku-verify-detail-box">
                  <span>Học viên được cấp</span>
                  <strong>{result.certificate.studentName}</strong>
                </div>
                <div className="tku-verify-detail-box">
                  <span>Mã xác thực văn bằng</span>
                  <strong>
                    <code>{result.certificate.certificateCode}</code>
                  </strong>
                </div>
                <div className="tku-verify-detail-box">
                  <span>Khóa học hoàn thành</span>
                  <strong>{result.certificate.courseTitle}</strong>
                </div>
                <div className="tku-verify-detail-box">
                  <span>Giảng viên phụ trách</span>
                  <strong>{result.certificate.teacherName}</strong>
                </div>
                <div className="tku-verify-detail-box">
                  <span>Tiến độ hoàn thành</span>
                  <strong>
                    {result.certificate.completedLessons}/
                    {result.certificate.totalLessons} bài giảng (100%)
                  </strong>
                </div>
                <div className="tku-verify-detail-box">
                  <span>Điểm tổng kết & Ngày cấp</span>
                  <strong>
                    {result.certificate.averageScore !== null
                      ? `${result.certificate.averageScore} / 10`
                      : 'Đạt chuẩn'}{' '}
                    •{' '}
                    {new Date(result.certificate.issuedAt).toLocaleDateString('vi-VN')}
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#059669', fontWeight: 600 }}>
                  <Award size={15} />
                  <span>Cấp bởi TKU Academy Online Learning Platform</span>
                </span>
                <Link
                  to={`/courses/${result.certificate.courseId}`}
                  style={{ fontSize: 13, fontWeight: 700, color: '#1d68f2', textDecoration: 'none' }}
                >
                  Xem thông tin khóa học →
                </Link>
              </div>
            </section>
          ) : (
            <section className="tku-verify-result-card tku-verify-result-card--invalid">
              <div className="tku-verify-status-banner">
                <XCircle size={24} />
                <div>
                  <strong style={{ fontSize: 15.5 }}>
                    Mã chứng nhận không hợp lệ hoặc không tồn tại
                  </strong>
                  <div style={{ fontSize: 13 }}>{result.message}</div>
                </div>
              </div>
            </section>
          )
        ) : null}
      </div>
    </div>
  );
};

export default VerifyCertificatePage;
