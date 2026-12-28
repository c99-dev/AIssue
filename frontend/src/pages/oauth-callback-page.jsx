import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorMessage, Loading } from '../components/state-message';
import { useAuth } from '../hooks/use-auth';

// GitHub 로그인 화면에서 돌아온 주소. code는 한 번만 쓸 수 있다.
export default function OAuthCallback() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isRequested = useRef(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isRequested.current) return;
    isRequested.current = true;

    if (!searchParams.get('code')) {
      setError(new Error('GitHub 로그인이 취소되었습니다.'));
      return;
    }
    login(searchParams.get('code'), searchParams.get('state'))
      .then(() => navigate('/dashboard', { replace: true }))
      .catch(setError);
  }, [login, navigate, searchParams]);

  if (!error) return <Loading message="로그인하는 중..." />;
  return (
    <div className="text-center">
      <ErrorMessage error={error} />
      <Link to="/login" className="text-link hover:underline">
        로그인 화면으로
      </Link>
    </div>
  );
}
