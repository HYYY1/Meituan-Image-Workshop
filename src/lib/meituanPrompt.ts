export type MeituanImageKind =
  | 'main'
  | 'food'
  | 'environment'
  | 'poster'
  | 'storefront'
  | 'review'
  | 'detail'

export interface MeituanImagePreset {
  id: MeituanImageKind
  label: string
  shortLabel: string
  goal: string
  guidance: string[]
}

export interface MeituanPromptDraft {
  kind: MeituanImageKind
  storeName: string
  dishName: string
  category: string
  price: string
  originalPrice: string
  sellingPoints: string
  scene: string
  forbidden: string
  audience: string
  activityType: string
  brandColor: string
  brand: string
  color: string
  material: string
  packageIncludes: string
}

export const MEITUAN_IMAGE_PRESETS: MeituanImagePreset[] = [
  {
    id: 'main',
    label: '团购主图',
    shortLabel: 'MAIN',
    goal: '首图强识别，突出套餐主体和到店转化信息',
    guidance: [
      'Use a clean 750x750 square composition for Meituan group-buy listing use.',
      'The product or offer hero should occupy about 60%-80% of the frame.',
      'Make price and core benefit visually prominent while keeping all information truthful.',
      'Use a simple, uncluttered background and avoid dense decorative elements.',
    ],
  },
  {
    id: 'food',
    label: '菜品图',
    shortLabel: 'FOOD',
    goal: '呈现食欲感和菜品真实质感',
    guidance: [
      'Use warm appetizing lighting, natural texture, realistic steam or gloss only when plausible.',
      'Keep the dish recognizable and consistent with the dish name and package contents.',
      'Avoid excessive color grading, fake oversized portions, or misleading ingredients.',
    ],
  },
  {
    id: 'environment',
    label: '环境图',
    shortLabel: 'ENV',
    goal: '展示门店空间、氛围和消费场景',
    guidance: [
      'Show a real-feeling store environment with clear seating, lighting, service, or location context.',
      'Keep the scene clean, credible, and suitable for Meituan merchant operations.',
      'Do not add third-party logos, unrelated brand marks, or fabricated awards.',
    ],
  },
  {
    id: 'poster',
    label: '活动海报',
    shortLabel: 'POSTER',
    goal: '突出限时、满减、团购或节日活动转化',
    guidance: [
      'Create a promotional poster with clear hierarchy for activity type, price, and selling point.',
      'Emphasize urgency only when the activity type supports it, and leave room for valid-date copy.',
      'Use Meituan green as an optional brand accent, not as the only color system.',
    ],
  },
  {
    id: 'storefront',
    label: '门店招牌',
    shortLabel: 'STORE',
    goal: '展示店铺招牌、门头和品牌识别',
    guidance: [
      'Show a clean storefront or signboard view with credible signage and street context.',
      'Keep store name readable if provided, without inventing third-party co-branding.',
      'Avoid watermarks, map UI, platform badges, or unrelated storefront logos.',
    ],
  },
  {
    id: 'review',
    label: '评价晒图',
    shortLabel: 'REVIEW',
    goal: '生成合规的用户体验氛围图模板',
    guidance: [
      'Create a lifestyle or dining moment suitable for review-style sharing without fake review UI.',
      'Do not show star ratings, fabricated screenshots, cash-back claims, or induced-review copy.',
      'Keep the image natural, credible, and focused on real experience cues.',
    ],
  },
  {
    id: 'detail',
    label: '详情图',
    shortLabel: 'DETAIL',
    goal: '说明套餐内容、菜品细节或服务流程',
    guidance: [
      'Use a clear detail composition that explains one package component or service benefit.',
      'Keep text areas readable on mobile if on-image copy is needed.',
      'Avoid unsupported absolute claims, unclear price cuts, or overcrowded layouts.',
    ],
  },
]

export const DEFAULT_MEITUAN_PROMPT_DRAFT: MeituanPromptDraft = {
  kind: 'main',
  storeName: '',
  dishName: '',
  category: '',
  price: '',
  originalPrice: '',
  sellingPoints: '',
  scene: '',
  forbidden: '',
  audience: '',
  activityType: '',
  brandColor: '#00B517',
  brand: '',
  color: '#00B517',
  material: '',
  packageIncludes: '',
}

function normalizeLines(value: string) {
  return value
    .split(/\r?\n|[;；]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function formatOptionalLine(label: string, value: string) {
  const trimmed = value.trim()
  return trimmed ? `- ${label}: ${trimmed}` : ''
}

export function getMeituanPreset(kind: MeituanImageKind) {
  return MEITUAN_IMAGE_PRESETS.find((preset) => preset.id === kind) ?? MEITUAN_IMAGE_PRESETS[0]
}

export function buildMeituanPrompt(draft: MeituanPromptDraft) {
  const preset = getMeituanPreset(draft.kind)
  const sellingPoints = normalizeLines(draft.sellingPoints)
  const forbidden = normalizeLines(draft.forbidden)

  const merchantFacts = [
    formatOptionalLine('Store name', draft.storeName),
    formatOptionalLine('Dish or package name', draft.dishName),
    formatOptionalLine('Meituan business category', draft.category),
    formatOptionalLine('Activity type', draft.activityType),
    formatOptionalLine('Current price', draft.price),
    formatOptionalLine('Original price', draft.originalPrice),
    formatOptionalLine('Target audience', draft.audience),
    formatOptionalLine('Brand color', draft.brandColor),
  ].filter(Boolean)

  const scene = draft.scene.trim()

  return [
    'Create a professional Meituan merchant operation image for local-life conversion.',
    '',
    'Merchant and offer facts:',
    merchantFacts.length ? merchantFacts.join('\n') : '- Store name: [fill in merchant name]',
    ...(sellingPoints.length ? ['', 'Key selling points to communicate visually:', ...sellingPoints.map((item) => `- ${item}`)] : []),
    '',
    `Image type: ${preset.label} (${preset.goal}).`,
    ...preset.guidance.map((item) => `- ${item}`),
    scene ? `Scene direction: ${scene}` : '',
    '',
    'Meituan compliance guard:',
    '- Keep dish, package, price, discount, store, and activity information truthful and verifiable.',
    '- Do not imply fake sales volume, fake reviews, five-star screenshots, cash-back for reviews, or induced positive reviews.',
    '- Do not use third-party logos, watermarks, map UI, platform badges, or competitor marketplace marks.',
    '- Avoid absolute claims such as best, first, lowest across the web, permanent validity, or unverifiable top ranking.',
    '- Mark time-limited activity validity only when the real campaign dates are known.',
    ...(forbidden.length ? ['- Exclude these specific elements or risks:', ...forbidden.map((item) => `  - ${item}`)] : []),
    '',
    'Rendering requirements:',
    '- Commercial Chinese local-life advertising quality, sharp details, clean hierarchy, mobile-readable layout, no artifacts.',
    '- Preserve exact merchant, dish, package, and reference-image facts; do not invent extra dishes, coupons, awards, or claims.',
  ].filter(Boolean).join('\n')
}

export function getMeituanComplianceChecks(draft: MeituanPromptDraft, size: string, referenceImageCount: number) {
  const isMain = draft.kind === 'main'
  return [
    {
      label: '店铺/菜品',
      status: draft.storeName.trim() || draft.dishName.trim() ? 'ready' : 'missing',
      detail: draft.storeName.trim() || draft.dishName.trim() ? '已填写核心信息' : '需要填写店铺名称或菜品名称',
    },
    {
      label: '图片规格',
      status: /^(1024|2048|4096)x(1024|2048|4096)$|1125x633|633x1125/.test(size) ? 'ready' : 'warning',
      detail: size || '建议选择方图或横版活动图',
    },
    {
      label: '主图清晰度',
      status: !isMain || draft.sellingPoints.trim() ? 'ready' : 'warning',
      detail: isMain ? '主图建议突出套餐主体、价格和核心利益点' : '非主图可侧重场景或细节',
    },
    {
      label: '参考图',
      status: referenceImageCount > 0 ? 'ready' : 'warning',
      detail: referenceImageCount > 0 ? `${referenceImageCount} 张参考图` : '建议上传菜品或门店实拍参考图',
    },
    {
      label: '合规风险',
      status: 'ready',
      detail: '已加入价格真实、禁诱导好评、禁虚假夸大和禁第三方水印约束',
    },
  ]
}
