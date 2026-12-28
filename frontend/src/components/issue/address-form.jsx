import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toPagePath } from '../../lib/github-address';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

// 이슈 주소면 이슈 화면으로, 저장소 주소면 이슈를 고르는 화면으로 간다.
export default function AddressForm() {
  const navigate = useNavigate();
  const [address, setAddress] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const path = toPagePath(address);
    if (path) navigate(path);
    else setError('GitHub 이슈나 저장소의 주소가 아닙니다.');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          required
          inputMode="url"
          aria-label="GitHub 이슈 또는 저장소 주소"
          placeholder="https://github.com/owner/repository/issues/123"
          value={address}
          onChange={(event) => {
            setAddress(event.target.value);
            setError(null);
          }}
        />
        <Button type="submit" className="shrink-0">
          이슈 열기
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
