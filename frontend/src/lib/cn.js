import { twMerge } from 'tailwind-merge';

// 클래스 이름을 합친다. 같은 속성을 다루는 클래스가 겹치면 뒤에 온 것이 이긴다.
export function cn(...classes) {
  return twMerge(classes);
}
