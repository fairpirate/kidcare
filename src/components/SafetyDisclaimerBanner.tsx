import React from 'react';
import { MANDATORY_SAFETY_DISCLAIMER } from '../constants/safety';

interface Props {
  compact?: boolean;
}

export const SafetyDisclaimerBanner: React.FC<Props> = ({ compact }) => {
  return (
    <div className="kc-disclaimer-box" role="note" aria-label="Safety Disclaimer">
      <strong>Safety Notice:</strong> {MANDATORY_SAFETY_DISCLAIMER}
      {!compact && (
        <div style={{ marginTop: '6px', fontSize: '0.78rem', opacity: 0.85 }}>
          Emergency (India): <strong>112</strong> · Childline: <strong>1098</strong> · Ambulance:{' '}
          <strong>108</strong>
        </div>
      )}
    </div>
  );
};
