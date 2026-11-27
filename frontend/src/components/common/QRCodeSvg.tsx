import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QRCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
  /**
   * If true or by default when in browser, encodes a full reachable URL so native phone cameras (iOS/Android)
   * can scan and immediately navigate to the asset detail in Safari/Chrome.
   */
  encodeAsUrl?: boolean;
}

export const QRCodeSvg: React.FC<QRCodeSvgProps> = ({
  value,
  size = 64,
  className = '',
  encodeAsUrl = true,
}) => {
  const [svgString, setSvgString] = useState<string>('');

  useEffect(() => {
    if (!value) {
      setSvgString('');
      return;
    }

    let payload = value;
    // If encodeAsUrl is enabled and value is an asset or room code, construct full URL
    if (encodeAsUrl && typeof window !== 'undefined' && !value.startsWith('http://') && !value.startsWith('https://')) {
      const origin = window.location.origin;
      payload = `${origin}/assets?query=${encodeURIComponent(value)}`;
    }

    QRCode.toString(payload, {
      type: 'svg',
      margin: 1,
      width: size,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((svg) => {
        setSvgString(svg);
      })
      .catch((err) => {
        console.error('Failed to generate standard QR code:', err);
      });
  }, [value, size, encodeAsUrl]);

  if (!svgString) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`bg-slate-100 dark:bg-slate-800 rounded animate-pulse flex items-center justify-center ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center overflow-hidden rounded bg-white p-0.5 shadow-2xs ${className}`}
      dangerouslySetInnerHTML={{ __html: svgString }}
    />
  );
};
