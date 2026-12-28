import licenseModel from '../models/licenseModel.js';
import repositoryModel from '../models/repositoryModel.js';
import trackedRepositoryModel from '../models/trackedRepositoryModel.js';
import { AppError, notFound } from '../utils/errors.js';

const NEWLY_ANALYZED_LIMIT = 10;

async function getRepository(repoId) {
  const repository = await repositoryModel.findById(repoId);
  if (!repository) {
    throw notFound('저장소를 찾을 수 없습니다.', 'REPOSITORY_NOT_FOUND');
  }
  return repository;
}

// AI 기능을 쓸 수 있는 저장소를 찾는다. 다시 분석하는 동안에도 이전 결과가 있으면 쓸 수 있다.
async function getAnalyzedRepository(repoId) {
  const repository = await getRepository(repoId);
  if (!repository.lastAnalyzedAt) {
    throw new AppError(
      409,
      'ANALYSIS_REQUIRED',
      '저장소 분석이 끝난 뒤에 이용할 수 있습니다.'
    );
  }
  return repository;
}

async function getDetails(userId, repoId) {
  const repository = await getRepository(repoId);
  const [tracking, languages, license] = await Promise.all([
    trackedRepositoryModel.findOne(userId, repoId),
    repositoryModel.findLanguages(repoId),
    licenseModel.findBySpdxId(repository.licenseSpdxId),
    trackedRepositoryModel.updateLastViewed(userId, repoId),
  ]);
  return { ...repository, ...tracking, languages, license };
}

const getTracked = (userId) => trackedRepositoryModel.findAnalyzed(userId);

const getNewlyAnalyzed = (userId) =>
  trackedRepositoryModel.findNewlyAnalyzed(userId, NEWLY_ANALYZED_LIMIT);

async function removeTracked(userId, repoId) {
  assertTracked(await trackedRepositoryModel.remove(userId, repoId));
}

async function updateFavorite(userId, repoId, isFavorite) {
  assertTracked(await trackedRepositoryModel.updateFavorite(userId, repoId, isFavorite));
}

function assertTracked(isTracked) {
  if (!isTracked) throw notFound('내 저장소 목록에 없습니다.', 'REPOSITORY_NOT_FOUND');
}

export default {
  getRepository,
  getAnalyzedRepository,
  getDetails,
  getTracked,
  getNewlyAnalyzed,
  removeTracked,
  updateFavorite,
};
