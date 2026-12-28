import { useAuth } from '../../hooks/use-auth';
import ConfirmDialog from '../confirm-dialog';

export default function LogoutDialog({ open, onClose }) {
  const { logout } = useAuth();

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="로그아웃"
      description={
        '이 서비스에서만 로그아웃하며\nGitHub 계정 연동은 유지됩니다.'
      }
      confirmLabel="로그아웃"
      onConfirm={logout}
    />
  );
}
