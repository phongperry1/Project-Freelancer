import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';

interface ProfileAuthGateProps {
  redirectPath: string;
  description: string;
}

export const ProfileAuthGate: React.FC<ProfileAuthGateProps> = ({
  redirectPath,
  description,
}) => {
  const navigate = useNavigate();

  return (
    <div className="tku-profile-page-wrapper">
      <main className="tku-profile-page-main">
        <div className="tku-profile-content-container tku-profile-auth-gate-wrap">
          <div className="tku-profile-auth-gate">
            <div className="tku-profile-auth-gate__icon">
              <Lock size={30} />
            </div>
            <h2 className="tku-profile-auth-gate__title">Yêu cầu đăng nhập</h2>
            <p className="tku-profile-auth-gate__desc">{description}</p>
            <div className="tku-profile-auth-gate__actions">
              <button
                type="button"
                onClick={() =>
                  navigate(`/login?redirect=${encodeURIComponent(redirectPath)}`)
                }
                className="tku-btn-academic-primary"
              >
                Đăng nhập ngay
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="tku-btn-academic-secondary"
              >
                Về trang chủ
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
