import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Github, Star } from 'lucide-react';
import ConfirmDialog from '../components/confirm-dialog';
import PageHeader from '../components/page-header';
import RepositoryCard from '../components/repository/repository-card';
import SearchInput from '../components/search-input';
import { EmptyState, ErrorMessage, Loading } from '../components/state-message';
import { Button } from '../components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';
import { useFetch } from '../hooks/use-fetch';
import repositoryService from '../services/repository-service';

export default function RepositoriesPage() {
  const { data, error, loading, reload, setData } = useFetch(
    repositoryService.getTracked,
  );
  const [search, setSearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const [deleting, setDeleting] = useState(null);
  const [favoriteError, setFavoriteError] = useState(null);
  const tab = searchParams.get('tab') === 'favorite' ? 'favorite' : 'all';

  const toggleFavorite = async ({ repoId, isFavorite }) => {
    setFavoriteError(null);
    try {
      await repositoryService.updateFavorite(repoId, !isFavorite);
      setData((repositories) =>
        repositories.map((item) =>
          item.repoId === repoId ? { ...item, isFavorite: !isFavorite } : item,
        ),
      );
    } catch (failure) {
      setFavoriteError(failure.message);
    }
  };

  const handleDelete = async () => {
    await repositoryService.remove(deleting.repoId);
    setData((repositories) =>
      repositories.filter((item) => item.repoId !== deleting.repoId),
    );
  };

  if (loading) return <Loading message="저장소를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  const keyword = search.trim().toLowerCase();
  const visible = data.filter(
    (item) =>
      (tab === 'all' || item.isFavorite) &&
      `${item.fullName} ${item.description ?? ''}`
        .toLowerCase()
        .includes(keyword),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="저장소"
        description="분석한 GitHub 저장소를 확인하세요."
      >
        <SearchInput
          label="저장소 검색"
          value={search}
          onChange={setSearch}
          className="w-full sm:w-64"
        />
      </PageHeader>
      <Tabs
        value={tab}
        onValueChange={(value) =>
          setSearchParams({ tab: value }, { replace: true })
        }
      >
        <TabsList>
          <TabsTrigger value="all">모든 저장소</TabsTrigger>
          <TabsTrigger value="favorite">즐겨찾기</TabsTrigger>
        </TabsList>
      </Tabs>
      {favoriteError && (
        <p role="alert" className="text-sm text-destructive">
          {favoriteError}
        </p>
      )}
      {visible.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((repository) => (
            <RepositoryCard
              key={repository.repoId}
              repository={repository}
              onToggleFavorite={toggleFavorite}
              onDelete={setDeleting}
            />
          ))}
        </div>
      ) : (
        <EmptyRepositories hasKeyword={keyword !== ''} tab={tab} />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="저장소 삭제"
        description={`${deleting?.fullName ?? ''}\n내 저장소 목록에서 삭제합니다.`}
        confirmLabel="삭제"
        onConfirm={handleDelete}
      />
    </div>
  );
}

function EmptyRepositories({ hasKeyword, tab }) {
  if (hasKeyword) {
    return (
      <EmptyState
        icon={Github}
        title="검색 결과가 없습니다"
        description="다른 검색어로 다시 시도해보세요."
      />
    );
  }
  if (tab === 'favorite') {
    return (
      <EmptyState
        icon={Star}
        title="즐겨찾기한 저장소가 없습니다"
        description="저장소의 별 아이콘을 눌러 추가하세요."
      />
    );
  }
  return (
    <EmptyState
      icon={Github}
      title="아직 분석한 저장소가 없습니다"
      description="대시보드에서 GitHub 저장소 주소를 입력하면 분석을 시작합니다."
    >
      <Button asChild>
        <Link to="/dashboard">저장소 분석하기</Link>
      </Button>
    </EmptyState>
  );
}
