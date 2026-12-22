import type { AppData, Category } from './types'
import { categories, normalizeData } from './types'
import type { CareerCitySource } from '../career-city/generation/generateCareerCity'
import type { GitHubCityData } from '../dev-city/api/githubClient'

export interface ParsedBackup {
  data: AppData
  careerCity?: CareerCitySource | null
  devCity?: GitHubCityData | null
}

const categorySet = new Set<Category>(categories)
const text = (value: unknown): value is string => typeof value === 'string'
const category = (value: unknown): value is Category => categorySet.has(value as Category)
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

export function parseBackupWithCities(raw: string): ParsedBackup {
  const backup: unknown = JSON.parse(raw)
  if (!object(backup) || (backup.version !== 1 && backup.version !== 2) || !object(backup.data)) {
    throw new Error('This is not a Know You backup.')
  }
  const data = backup.data
  if (!object(data.profile) || !text(data.profile.name) || !Array.isArray(data.questions) || !Array.isArray(data.replies) || !Array.isArray(data.assets)) {
    throw new Error('This backup is missing required information.')
  }
  if (!data.questions.every((q: unknown) => object(q) && text(q.id) && text(q.title) && text(q.body) && category(q.category) && text(q.author) && text(q.createdAt))) {
    throw new Error('A question in this backup is invalid.')
  }
  if (!data.replies.every((r: unknown) => object(r) && text(r.id) && text(r.questionId) && text(r.body) && text(r.author) && text(r.createdAt))) {
    throw new Error('A reply in this backup is invalid.')
  }
  if (!data.assets.every((a: unknown) => object(a) && text(a.id) && text(a.title) && category(a.category) && text(a.description) && text(a.experience) && text(a.technology) && text(a.createdAt) && text(a.updatedAt))) {
    throw new Error('An asset in this backup is invalid.')
  }
  if (data.messages !== undefined && (!Array.isArray(data.messages) || !data.messages.every((m: unknown) => object(m) && text(m.id) && text(m.room) && (m.room === 'General' || category(m.room)) && text(m.body) && text(m.author) && text(m.createdAt)))) {
    throw new Error('A chat message in this backup is invalid.')
  }

  // Optional v2 city cache snapshots (v1 backups stay fully compatible).
  const careerRaw = backup.careerCity
  const careerCity =
    careerRaw !== undefined && object(careerRaw) && (careerRaw.mode === 'csv' || careerRaw.mode === 'manual')
      ? (careerRaw as unknown as CareerCitySource)
      : undefined

  const devRaw = backup.devCity
  const devCity =
    devRaw !== undefined && object(devRaw) && object(devRaw.user) && Array.isArray(devRaw.repos)
      ? (devRaw as unknown as GitHubCityData)
      : undefined

  return {
    data: normalizeData(data as unknown as AppData),
    careerCity,
    devCity,
  }
}

export function parseBackup(raw: string): AppData {
  return parseBackupWithCities(raw).data
}

export function downloadBackup(
  data: AppData,
  cities?: { careerCity?: CareerCitySource | null; devCity?: GitHubCityData | null },
): void {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    data,
    ...(cities?.careerCity ? { careerCity: cities.careerCity } : {}),
    ...(cities?.devCity ? { devCity: cities.devCity } : {}),
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `know-you-backup-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
