import { storeImage } from './db'

export interface StylePreset {
  id: string
  label: string
  description: string
  fileName: string
  palette: string[]
}

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'food-warm',
    label: '暖食诱人',
    description: '暖橙灯光、食物质感突出、温暖氛围，适合火锅、中餐、烤肉等热食类商家。',
    fileName: 'clean-tech.png',
    palette: ['#FFF5EB', '#FBD9B3', '#E86A2C', '#4A2C0F', '#D4A574', '#FF6B6B'],
  },
  {
    id: 'fresh-clean',
    label: '清新干净',
    description: '白亮底色、清爽光线、简洁现代，适合轻食、沙拉、茶饮、烘焙等品类。',
    fileName: 'natural-warm.png',
    palette: ['#FFFFFF', '#E8F5E9', '#81C784', '#2E7D32', '#F5F5F5', '#B2DFDB'],
  },
  {
    id: 'hot-sale',
    label: '促销抢眼',
    description: '冲击力强、价格醒目、限时限量感，适合秒杀、拼团、满减等促销活动图。',
    fileName: 'premium-contrast.png',
    palette: ['#FFF3E0', '#FFCC02', '#E53935', '#B71C1C', '#FFFFFF', '#FF8F00'],
  },
  {
    id: 'premium-feel',
    label: '高端质感',
    description: '暗调光影、精致摆盘、高级感突出，适合高客单餐饮、日料、法餐、精品酒店。',
    fileName: 'bright-retail.png',
    palette: ['#1A1A1A', '#3E3E3E', '#C4A962', '#F5F0EB', '#8B7355', '#FFD700'],
  },
]

export const DEFAULT_STYLE_PRESET_ID = STYLE_PRESETS[0]?.id ?? ''

function getBaseUrl() {
  const base = import.meta.env.BASE_URL || './'
  return base.endsWith('/') ? base : `${base}/`
}

export function getStylePresetById(id: string | null | undefined): StylePreset | null {
  if (!id) return null
  return STYLE_PRESETS.find((preset) => preset.id === id) ?? null
}

export function getStylePresetAssetUrl(preset: Pick<StylePreset, 'fileName'>): string {
  return `${getBaseUrl()}style-presets/${preset.fileName}`
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    const chunk = bytes.subarray(i, i + 0x8000)
    binary += String.fromCharCode(...chunk)
  }
  return `data:${blob.type || 'image/png'};base64,${btoa(binary)}`
}

export async function loadStylePresetDataUrl(presetId: string, signal?: AbortSignal): Promise<string> {
  const preset = getStylePresetById(presetId)
  if (!preset) throw new Error('预设风格不存在')

  const response = await fetch(getStylePresetAssetUrl(preset), {
    cache: 'force-cache',
    signal,
  })
  if (!response.ok) {
    throw new Error(`预设风格图加载失败：HTTP ${response.status}`)
  }
  const blob = await response.blob()
  if (!blob.type.startsWith('image/')) throw new Error('预设风格图不是有效图片')
  return blobToDataUrl(blob)
}

export async function ensureStylePresetImageStored(presetId: string, signal?: AbortSignal): Promise<{
  preset: StylePreset
  imageId: string
  dataUrl: string
}> {
  const preset = getStylePresetById(presetId)
  if (!preset) throw new Error('预设风格不存在')

  const dataUrl = await loadStylePresetDataUrl(preset.id, signal)
  const imageId = await storeImage(dataUrl, 'preset')
  return { preset, imageId, dataUrl }
}
