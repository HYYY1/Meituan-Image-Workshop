import type { MeituanImageKind } from './meituanPrompt'
import type { MeituanStyleDensityMode } from '../types'
import { calculateImageSize, type SizeTier } from './size'

export type MeituanPlannerMode = 'scene' | 'poster'
export type { MeituanStyleDensityMode } from '../types'
export type PosterContentType = 'standard' | 'standard-large' | 'premium' | 'mobile'

export interface MeituanImagePlan {
  slot: string
  label: string
  kind?: MeituanImageKind
  planMarkdown: string
  prompt: string
  negativePrompt: string
}

export interface MeituanPosterPlan {
  slot: string
  label: string
  moduleType: 'activity-poster' | 'merchant-banner' | 'offer-card' | 'detail-card'
  uploadSize: string
  generationSize: string
  planMarkdown: string
  textTitle: string
  textBody: string
  prompt: string
  negativePrompt: string
}

export interface MeituanPosterSpec {
  slot: string
  label: string
  displayLabel: string
  moduleType: MeituanPosterPlan['moduleType']
  uploadWidth: number
  uploadHeight: number
  objective: string
}

export const MEITUAN_IMAGE_SLOTS: Array<{
  slot: string
  label: string
  kind: MeituanImageKind
  uploadSize: string
  objective: string
}> = [
  { slot: 'MAIN', label: '团购主图', kind: 'main', uploadSize: '750x750', objective: '首图突出套餐主体、价格和到店转化理由。' },
  { slot: 'FOOD', label: '菜品食欲图', kind: 'food', uploadSize: '750x750', objective: '用真实食欲感展示核心菜品。' },
  { slot: 'ENV', label: '门店环境图', kind: 'environment', uploadSize: '1125x633', objective: '展示店内环境、氛围和消费场景。' },
  { slot: 'POSTER', label: '活动海报', kind: 'poster', uploadSize: '1125x633', objective: '承接限时、满减、团购或节日活动。' },
  { slot: 'STORE', label: '门店招牌图', kind: 'storefront', uploadSize: '1125x633', objective: '展示门头、招牌和品牌识别。' },
  { slot: 'REVIEW', label: '评价晒图模板', kind: 'review', uploadSize: '750x750', objective: '提供合规的用户体验分享氛围图。' },
  { slot: 'DETAIL', label: '套餐详情图', kind: 'detail', uploadSize: '750x750', objective: '解释套餐内容、细节和服务流程。' },
]

export const MEITUAN_POSTER_SPECS: MeituanPosterSpec[] = [
  {
    slot: 'MP01',
    label: 'Campaign Hero Poster',
    displayLabel: '活动主海报',
    moduleType: 'activity-poster',
    uploadWidth: 1125,
    uploadHeight: 633,
    objective: '用横版主视觉承接团购、满减、秒杀或节日活动。',
  },
  {
    slot: 'MP02',
    label: 'Merchant Banner',
    displayLabel: '商家横幅',
    moduleType: 'merchant-banner',
    uploadWidth: 1125,
    uploadHeight: 633,
    objective: '建立店铺品牌、品类和场景吸引力。',
  },
  {
    slot: 'MP03',
    label: 'Offer Card',
    displayLabel: '优惠卡片',
    moduleType: 'offer-card',
    uploadWidth: 750,
    uploadHeight: 750,
    objective: '突出价格、权益和购买理由。',
  },
  {
    slot: 'MP04',
    label: 'Detail Card',
    displayLabel: '详情说明卡',
    moduleType: 'detail-card',
    uploadWidth: 750,
    uploadHeight: 750,
    objective: '说明套餐内容、预约规则或服务亮点。',
  },
]

const CJK_ON_IMAGE_TEXT_RE = /[\u3400-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/
const STYLE_REFERENCE_GUARD = [
  'Style reference rule:',
  '- The last input image is a hidden style reference selected by the user.',
  '- Use it only for palette, lighting, contrast, material finish, typography feel, and overall visual polish.',
  '- Do not copy placeholder words, exact layout, product arrangement, props, scene, or claims from the style reference board.',
  '- Follow the Meituan image task, offer facts, compliance rules, and selected density mode for actual content.',
].join('\n')

const STYLE_DENSITY_GUIDES: Record<MeituanStyleDensityMode, string> = {
  rich: [
    'Layout density:',
    '- Use a polished, information-rich local-life operation layout when the image benefits from offer explanation.',
    '- Build clear hierarchy with mobile-readable Chinese copy, price block, selling points, food or store hero, and clean activity labels.',
    '- Keep it organized, credible, and suitable for Meituan merchant conversion.',
  ].join('\n'),
  minimal: [
    'Layout density:',
    '- Use a restrained local-life visual layout with fewer callouts, generous spacing, and one dominant benefit.',
    '- Keep dish, price, and store identity clear without clutter.',
  ].join('\n'),
}

export function isMeituanMainSlot(slot?: string | null): boolean {
  return slot?.trim().toUpperCase() === 'MAIN'
}

export function normalizeMeituanOnImageCopy(copy: string): string {
  return copy
    .replace(/\\n/g, '\n')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !CJK_ON_IMAGE_TEXT_RE.test(line))
    .join('\n')
}

function formatPromptBlock(options: {
  prompt: string
  negativePrompt?: string
  seriesStyleGuide?: string | null
  styleReferenceAttached?: boolean
  styleDensityMode?: MeituanStyleDensityMode
  selectedVisualStyle?: {
    label: string
    description: string
    palette: string[]
  } | null
}) {
  const selectedVisualStyle = options.styleReferenceAttached ? options.selectedVisualStyle : null
  const selectedStyleBlock = selectedVisualStyle
    ? [
      'Selected visual style (highest priority):',
      `- Style reference: ${selectedVisualStyle.label}.`,
      `- Style direction: ${selectedVisualStyle.description}`,
      selectedVisualStyle.palette.length ? `- Palette anchors: ${selectedVisualStyle.palette.join(', ')}.` : '',
      '- This selected visual style controls background, palette, typography, lighting, decorative accents, material finish, and layout polish.',
    ].filter(Boolean).join('\n')
    : ''
  const seriesStyleGuideLabel = selectedStyleBlock
    ? 'Series style guide (lower priority than the selected visual style):'
    : 'Series style guide:'
  const sections = [
    options.prompt.trim(),
    selectedStyleBlock,
    options.seriesStyleGuide?.trim()
      ? `${seriesStyleGuideLabel}\n${options.seriesStyleGuide.trim()}`
      : '',
    options.styleReferenceAttached ? STYLE_DENSITY_GUIDES[options.styleDensityMode ?? 'rich'] : '',
    options.negativePrompt?.trim()
      ? `Negative prompt:\n${options.negativePrompt.trim()}`
      : '',
    options.styleReferenceAttached ? STYLE_REFERENCE_GUARD : '',
  ].filter(Boolean)

  return sections.join('\n\n')
}

export function buildMeituanPlanPrompt(plan: Pick<MeituanImagePlan, 'prompt' | 'negativePrompt'> & {
  seriesStyleGuide?: string | null
  styleReferenceAttached?: boolean
  styleDensityMode?: MeituanStyleDensityMode
  selectedVisualStyle?: {
    label: string
    description: string
    palette: string[]
  } | null
}): string {
  return formatPromptBlock(plan)
}

function getSafeRatio(width: number, height: number): string {
  const ratio = width / height
  if (ratio > 3) return '3:1'
  if (ratio < 1 / 3) return '1:3'
  return `${width}:${height}`
}

function getGenerationSizeFromDimensions(width: number, height: number, tier: SizeTier): string {
  return calculateImageSize(tier, getSafeRatio(width, height)) ?? (tier === '4K' ? '2880x2880' : '2048x2048')
}

export function findMeituanPosterSpec(slot: string): MeituanPosterSpec | undefined {
  return MEITUAN_POSTER_SPECS.find((spec) => spec.slot === slot)
}

export function getMeituanPosterDisplayName(plan: Pick<MeituanPosterPlan, 'slot' | 'moduleType'> | Pick<MeituanPosterSpec, 'slot' | 'moduleType'>): string {
  const spec = findMeituanPosterSpec(plan.slot)
  if (spec) return spec.displayLabel
  switch (plan.moduleType) {
    case 'activity-poster':
      return '活动主海报'
    case 'merchant-banner':
      return '商家横幅'
    case 'offer-card':
      return '优惠卡片'
    case 'detail-card':
      return '详情说明卡'
    default:
      return '美团海报'
  }
}

export function getMeituanPosterEnglishName(plan: Pick<MeituanPosterPlan, 'slot' | 'label' | 'moduleType'> | Pick<MeituanPosterSpec, 'slot' | 'label' | 'moduleType'>): string {
  return findMeituanPosterSpec(plan.slot)?.label ?? plan.label ?? plan.moduleType
}

export function getMeituanPosterUploadSize(spec: Pick<MeituanPosterSpec, 'uploadWidth' | 'uploadHeight'>): string {
  return `${spec.uploadWidth}x${spec.uploadHeight}`
}

export function getMeituanPosterGenerationSize(spec: Pick<MeituanPosterSpec, 'uploadWidth' | 'uploadHeight'>, tier: SizeTier): string {
  return getGenerationSizeFromDimensions(spec.uploadWidth, spec.uploadHeight, tier)
}

export function getMeituanPosterPlanGenerationSize(plan: Pick<MeituanPosterPlan, 'slot' | 'uploadSize'>, tier: SizeTier): string {
  const spec = findMeituanPosterSpec(plan.slot)
  if (spec) return getMeituanPosterGenerationSize(spec, tier)

  const match = plan.uploadSize.match(/^(\d+)x(\d+)$/)
  if (!match) return tier === '4K' ? '2880x2880' : '2048x2048'
  return getGenerationSizeFromDimensions(Number(match[1]), Number(match[2]), tier)
}

export function withMeituanPosterGenerationSizes(plans: MeituanPosterPlan[], tier: SizeTier): MeituanPosterPlan[] {
  return plans.map((plan) => ({
    ...plan,
    generationSize: getMeituanPosterPlanGenerationSize(plan, tier),
  }))
}

export function buildMeituanPosterPlanPrompt(plan: Pick<MeituanPosterPlan, 'prompt' | 'negativePrompt'> & {
  seriesStyleGuide?: string | null
  styleReferenceAttached?: boolean
  styleDensityMode?: MeituanStyleDensityMode
  selectedVisualStyle?: {
    label: string
    description: string
    palette: string[]
  } | null
}): string {
  return formatPromptBlock(plan)
}

export const getPosterModuleSpecs = (_type?: PosterContentType) => MEITUAN_POSTER_SPECS
export const getPosterModuleUploadSize = getMeituanPosterUploadSize
export const getPosterModuleGenerationSize = getMeituanPosterGenerationSize
export const getPosterContentTypeLabel = (_type?: PosterContentType) => '活动海报'
export const isPosterTextModule = (_module?: unknown) => true
export const formatPosterModuleText = (plan: Pick<MeituanPosterPlan, 'textTitle' | 'textBody'>): string =>
  [plan.textTitle.trim(), plan.textBody.trim()].filter(Boolean).join('\n\n')
export const isMeituanMeituanMainSlot = isMeituanMainSlot
