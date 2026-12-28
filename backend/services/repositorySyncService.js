// 화면에 보일 저장소 정보를 GitHub와 AI로 채운다. 일부가 실패해도 나머지는 보여 줄 수 있다.
import aiServerClient from '../clients/aiServerClient.js';
import githubClient from '../clients/githubClient.js';
import issueModel from '../models/issueModel.js';
import repositoryModel from '../models/repositoryModel.js';

// 여러 작업을 함께 실행하고 실패는 기록만 한다.
async function runAll(fullName, tasks) {
  const results = await Promise.allSettled(Object.values(tasks));
  Object.keys(tasks).forEach((name, index) => {
    if (results[index].status === 'rejected') {
      console.warn(`${fullName} ${name} 정보 실패:`, results[index].reason.message);
    }
  });
}

// info는 githubClient.getRepository의 결과다.
async function syncFromGithub(repoId, info, githubAccessToken) {
  await runAll(info.fullName, {
    언어: syncLanguages(repoId, info, githubAccessToken),
    이슈: syncIssues(repoId, info, githubAccessToken),
    문서: syncDocumentPaths(repoId, info, githubAccessToken),
  });
}

async function syncLanguages(repoId, info, githubAccessToken) {
  const languages = await githubClient.getLanguages(info.fullName, githubAccessToken);
  await repositoryModel.replaceLanguages(repoId, languages);
}

async function syncIssues(repoId, info, githubAccessToken) {
  const { issues, isComplete } = await githubClient.getOpenIssues(
    info.fullName,
    githubAccessToken
  );
  await issueModel.syncOpenIssues(repoId, issues, isComplete);
  if (isComplete) {
    // GitHub의 open_issues_count는 이슈와 PR을 합한 값이다.
    await repositoryModel.updateOpenCounts(repoId, {
      issues: issues.length,
      pullRequests: Math.max(info.openCount - issues.length, 0),
    });
  }
}

async function syncDocumentPaths(repoId, info, githubAccessToken) {
  const [readme, license] = await Promise.all([
    githubClient.getReadmePath(info.fullName, githubAccessToken),
    githubClient.getLicensePath(info.fullName, githubAccessToken),
  ]);
  await repositoryModel.updateDocumentPaths(repoId, { readme, license });
}

// README를 요약하고 설명을 번역한다. 분석에 성공한 뒤에만 부른다. 먼저 만들면 거부한
// 저장소에도 비용이 든다.
async function describe({ repoId, fullName, description, descriptionOriginal }) {
  // 두 값이 다르면 이미 번역한 설명이다.
  const needsTranslation = description && description === descriptionOriginal;
  await runAll(fullName, {
    README: summarizeReadme(repoId, fullName),
    ...(needsTranslation && { 설명: translateDescription(repoId, description) }),
  });
}

async function summarizeReadme(repoId, fullName) {
  const summary = await aiServerClient.summarizeReadme(fullName);
  await repositoryModel.updateReadmeSummary(repoId, summary);
}

async function translateDescription(repoId, description) {
  await repositoryModel.updateDescription(
    repoId,
    await aiServerClient.translate(description)
  );
}

export default { syncFromGithub, describe };
