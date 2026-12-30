import {
  Download,
  FileCheck,
  FileText,
  GitCommitHorizontal,
  Search,
  ShieldCheck,
} from 'lucide-react';

// AI가 코드를 살펴보는 과정. 분석과 질문이 함께 쓴다.
const TYPES = {
  start: { icon: GitCommitHorizontal, label: '최신 커밋과 기여 규칙 확인' },
  download: { icon: Download, label: '코드 내려받기' },
  search: { icon: Search, label: '검색' },
  read: { icon: FileText, label: '읽기' },
  check: { icon: FileCheck, label: '수정안 적용' },
  review: { icon: ShieldCheck, label: '수정안 점검' },
};

export const getStepIcon = ({ type }) => TYPES[type].icon;

export const describeStep = ({ type, target }) =>
  target ? `${TYPES[type].label}: ${target}` : TYPES[type].label;
