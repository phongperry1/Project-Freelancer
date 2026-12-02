import React, { useEffect, useState } from 'react';

interface CertificateQrCodeProps {
  certificateCode: string;
  size?: number;
  className?: string;
}

export const CertificateQrCode: React.FC<CertificateQrCodeProps> = ({
  certificateCode,
  size = 76,
  className = '',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!certificateCode) return;
    let active = true;
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : '';
    const verifyUrl = `${origin}/verify-certificate/${encodeURIComponent(certificateCode)}`;

    import('qrcode')
      .then((mod) => {
        const qrApi = (mod.default ?? mod) as {
          toDataURL?: (text: string, opts: Record<string, unknown>) => Promise<string>;
        };
        if (typeof qrApi.toDataURL !== 'function') return null;
        return qrApi.toDataURL(verifyUrl, {
          width: size * 2,
          margin: 1,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        });
      })
      .then((url) => {
        if (active && url) setDataUrl(url);
      })
      .catch(() => {
        // ignore if qr rendering fails
      });

    return () => {
      active = false;
    };
  }, [certificateCode, size]);

  if (!dataUrl) {
    return (
      <div
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: 8,
          background: '#f1f5f9',
        }}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`Mã QR xác thực chứng nhận ${certificateCode}`}
      width={size}
      height={size}
      className={className}
    />
  );
};

export default CertificateQrCode;
