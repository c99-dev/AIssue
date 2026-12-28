import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  GitFork,
  Github,
  Star,
  Trash2,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatDate } from '../../utils/format';
import { getLanguageColor } from '../../utils/language';
import { Button } from '../ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../ui/card';

export default function RepositoryCard({
  repository,
  onToggleFavorite,
  onDelete,
}) {
  const { name, isFavorite, primaryLanguage } = repository;

  return (
    <Card className="flex flex-col transition-shadow hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <a
            href={repository.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${name} GitHub에서 보기`}
            className="text-muted-foreground hover:text-foreground"
          >
            <Github className="h-5 w-5" />
          </a>
          <CardTitle className="min-w-0 flex-1 truncate">
            <Link
              to={`/repository/${repository.repoId}`}
              title={repository.fullName}
              className="hover:text-link"
            >
              {name}
            </Link>
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${name} 즐겨찾기`}
            aria-pressed={isFavorite}
            onClick={() => onToggleFavorite(repository)}
          >
            <Star
              className={cn(
                'h-4 w-4',
                isFavorite && 'fill-yellow-400 text-yellow-400',
              )}
            />
          </Button>
        </div>
        <CardDescription className="line-clamp-2 min-h-10">
          {repository.description ?? '설명이 없습니다.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <Stat icon={Star} label="스타" value={repository.star} />
        <Stat icon={GitFork} label="포크" value={repository.fork} />
        <Stat
          icon={AlertCircle}
          label="열린 이슈"
          value={repository.issueTotalCount}
        />
        {primaryLanguage && (
          <span className="flex items-center gap-1.5">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: getLanguageColor(primaryLanguage) }}
            />
            {primaryLanguage}
          </span>
        )}
      </CardContent>
      <CardFooter className="justify-between border-t py-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          마지막 분석 {formatDate(repository.lastAnalyzedAt)}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1 text-destructive"
          onClick={() => onDelete(repository)}
        >
          <Trash2 className="h-4 w-4" />
          삭제
        </Button>
      </CardFooter>
    </Card>
  );
}

export function Stat({ icon: Icon, label, value }) {
  return (
    <span className="flex items-center gap-1" title={label}>
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      {(value ?? 0).toLocaleString()}
    </span>
  );
}
