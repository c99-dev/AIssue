import { useState } from 'react';
import adminService from '../../services/admin-service';
import { Switch } from '../ui/switch';

// 운영자가 분석 결과를 로그인 없이 볼 수 있는 예시로 공개하거나 내린다.
export default function ExampleSwitch({ issueId, isExample, onChange }) {
  const [error, setError] = useState(null);

  const handleChange = async (checked) => {
    setError(null);
    try {
      await adminService.updateExample(issueId, checked);
      onChange(checked);
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <Switch
        checked={isExample}
        onCheckedChange={handleChange}
        aria-label="예시로 공개"
      />
      로그인하지 않아도 볼 수 있는 예시로 공개
      {error && (
        <span role="alert" className="text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
