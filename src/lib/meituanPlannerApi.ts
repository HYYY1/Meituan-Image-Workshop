import type { ApiProfile } from '../types'
import { DEFAULT_CHAT_MODEL, DEFAULT_RESPONSES_MODEL, isOfficialDeepSeekPlannerProfile } from './apiProfiles'
import { formatMeituanImageReferenceMaterial, formatMeituanPosterReferenceMaterial } from './meituanKnowledge'
import { buildApiUrl } from './devProxy'
import { getApiErrorMessage } from './imageApiShared'
import type { MeituanPromptDraft } from './meituanPrompt'
import {
  MEITUAN_IMAGE_SLOTS,
  MEITUAN_POSTER_SPECS,
  getMeituanPosterGenerationSize,
  getMeituanPosterUploadSize,
  type MeituanImagePlan,
  type MeituanPlannerMode,
  type MeituanPosterPlan,
} from './meituanPlanner'
import type { SizeTier } from './size'

interface MeituanPlannerApiPayload {
  merchant?: {
    storeName?: string
    dishName?: string
    category?: string
    price?: string
    originalPrice?: string
    activityType?: string
    audience?: string
  }
  sellingPoints?: string[]
  seriesStyleGuide?: string
  imagePlans?: Array<Partial<MeituanImagePlan>>
  posterPlans?: Array<Partial<MeituanPosterPlan>>
}

export interface MeituanPlannerApiResult {
  mode: MeituanPlannerMode
  parsed: {
    title: string
    bullets: string[]
    inferred: Partial<MeituanPromptDraft>
  }
  seriesStyleGuide: string
  plans: MeituanImagePlan[]
  posterPlans: MeituanPosterPlan[]
}

const DEEPSEEK_TEXT_ONLY_PLANNER_GUARD = 'Because DeepSeek cannot receive or understand reference images in this request, do not infer or describe merchant facts that are not explicitly present in the pasted merchant copy or user-provided facts. Do not invent dishes, prices, package contents, storefront details, logos, awards, rankings, sales volume, reviews, or activity validity dates.'

const MERCHANT_REFERENCE_FACTS_ONLY_PLANNER_GUIDE = [
  'Merchant reference image rule:',
  '- Use reference images only to identify real merchant facts: dish appearance, portion, store environment, storefront, package contents, menu evidence, and visual proof.',
  '- Do not use reference images to choose a fixed final aesthetic unless the pasted copy explicitly requests it.',
  '- imagePlans[].prompt and posterPlans[].prompt must preserve merchant facts and avoid unsupported claims, fake reviews, fake sales volume, or invented activity rules.',
].join('\n')

const MERCHANT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    storeName: { type: 'string' },
    dishName: { type: 'string' },
    category: { type: 'string' },
    price: { type: 'string' },
    originalPrice: { type: 'string' },
    activityType: { type: 'string' },
    audience: { type: 'string' },
  },
  required: ['storeName', 'dishName', 'category', 'price', 'originalPrice', 'activityType', 'audience'],
} as const

const SELLING_POINTS_SCHEMA = {
  type: 'array',
  minItems: 1,
  maxItems: 6,
  items: { type: 'string' },
} as const

const CHINESE_LABEL_SCHEMA = {
  type: 'string',
  description: 'Concise Simplified Chinese label for UI display.',
} as const

const ENGLISH_IMAGE_PROMPT_SCHEMA = {
  type: 'string',
  description: 'Professional English image-generation prompt only. Never include Chinese characters.',
} as const

const PLAN_MARKDOWN_SCHEMA = {
  type: 'string',
  description: 'Detailed Simplified Chinese planning write-up for this slot. Markdown is allowed.',
} as const

const NEGATIVE_PROMPT_SCHEMA = {
  type: 'string',
  description: 'English negative prompt for the image model. Never include Chinese characters.',
} as const

const MEITUAN_SCENE_PLANNER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    merchant: MERCHANT_SCHEMA,
    sellingPoints: SELLING_POINTS_SCHEMA,
    seriesStyleGuide: {
      type: 'string',
      description: 'English visual style guide to keep the Meituan operation image set coherent.',
    },
    imagePlans: {
      type: 'array',
      minItems: MEITUAN_IMAGE_SLOTS.length,
      maxItems: MEITUAN_IMAGE_SLOTS.length,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          slot: { type: 'string', enum: MEITUAN_IMAGE_SLOTS.map((slot) => slot.slot) },
          label: CHINESE_LABEL_SCHEMA,
          planMarkdown: PLAN_MARKDOWN_SCHEMA,
          prompt: ENGLISH_IMAGE_PROMPT_SCHEMA,
          negativePrompt: NEGATIVE_PROMPT_SCHEMA,
        },
        required: ['slot', 'label', 'planMarkdown', 'prompt', 'negativePrompt'],
      },
    },
  },
  required: ['merchant', 'sellingPoints', 'seriesStyleGuide', 'imagePlans'],
} as const

const MEITUAN_POSTER_PLANNER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    merchant: MERCHANT_SCHEMA,
    sellingPoints: SELLING_POINTS_SCHEMA,
    seriesStyleGuide: {
      type: 'string',
      description: 'English visual style guide to keep the Meituan activity poster set coherent.',
    },
    posterPlans: {
      type: 'array',
      minItems: MEITUAN_POSTER_SPECS.length,
      maxItems: MEITUAN_POSTER_SPECS.length,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          slot: { type: 'string', enum: MEITUAN_POSTER_SPECS.map((spec) => spec.slot) },
          label: CHINESE_LABEL_SCHEMA,
          moduleType: { type: 'string', enum: Array.from(new Set(MEITUAN_POSTER_SPECS.map((spec) => spec.moduleType))) },
          planMarkdown: PLAN_MARKDOWN_SCHEMA,
          textTitle: { type: 'string' },
          textBody: { type: 'string' },
          prompt: ENGLISH_IMAGE_PROMPT_SCHEMA,
          negativePrompt: NEGATIVE_PROMPT_SCHEMA,
        },
        required: ['slot', 'label', 'moduleType', 'planMarkdown', 'textTitle', 'textBody', 'prompt', 'negativePrompt'],
      },
    },
  },
  required: ['merchant', 'sellingPoints', 'seriesStyleGuide', 'posterPlans'],
} as const

function extractResponseText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const record = payload as Record<string, unknown>
  if (typeof record.output_text === 'string') return record.output_text

  const choices = Array.isArray(record.choices) ? record.choices : []
  const chatChunks: string[] = []
  for (const choice of choices) {
    if (!choice || typeof choice !== 'object') continue
    const message = (choice as Record<string, unknown>).message
    if (!message || typeof message !== 'object') continue
    const content = (message as Record<string, unknown>).content
    if (typeof content === 'string') chatChunks.push(content)
    else if (Array.isArray(content)) {
      for (const part of content) {
        if (part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string') {
          chatChunks.push((part as Record<string, string>).text)
        }
      }
    }
  }
  if (chatChunks.length) return chatChunks.join('\n').trim()

  const output = Array.isArray(record.output) ? record.output : []
  const chunks: string[] = []
  for (const item of output) {
    if (!item || typeof item !== 'object') continue
    const content = Array.isArray((item as Record<string, unknown>).content)
      ? (item as Record<string, unknown>).content as unknown[]
      : []
    for (const part of content) {
      if (part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string') {
        chunks.push((part as Record<string, string>).text)
      }
    }
  }
  return chunks.join('\n').trim()
}

function parsePlannerPayload(text: string): MeituanPlannerApiPayload {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim()
  return JSON.parse(trimmed) as MeituanPlannerApiPayload
}

async function readPlannerResponseText(response: Response): Promise<string> {
  const payload = await response.json().catch(async () => {
    const raw = await response.text()
    return JSON.parse(raw)
  })
  const text = extractResponseText(payload)
  if (!text) throw new Error('AI planner response did not include text content.')
  return text
}

function normalizePlan(plan: Partial<MeituanImagePlan> | undefined, index: number): MeituanImagePlan {
  const spec = MEITUAN_IMAGE_SLOTS[index]
  if (!spec) throw new Error('Meituan image slot spec is missing.')
  return {
    slot: plan?.slot || spec.slot,
    label: plan?.label || spec.label,
    kind: plan?.kind || spec.kind,
    planMarkdown: plan?.planMarkdown || '',
    prompt: plan?.prompt || '',
    negativePrompt: plan?.negativePrompt || '',
  }
}

function normalizeParsedMerchant(payload: MeituanPlannerApiPayload): MeituanPlannerApiResult['parsed'] {
  const merchant = payload.merchant ?? {}
  const sellingPoints = Array.isArray(payload.sellingPoints)
    ? payload.sellingPoints.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).slice(0, 6)
    : []
  const title = [merchant.storeName, merchant.dishName].filter((item) => item?.trim()).join(' - ')
  if (!title) throw new Error('AI planning result is missing store name or dish name.')

  return {
    title,
    bullets: sellingPoints,
    inferred: {
      storeName: merchant.storeName?.trim() ?? '',
      dishName: merchant.dishName?.trim() ?? '',
      category: merchant.category?.trim() ?? '',
      price: merchant.price?.trim() ?? '',
      originalPrice: merchant.originalPrice?.trim() ?? '',
      activityType: merchant.activityType?.trim() ?? '',
      audience: merchant.audience?.trim() ?? '',
      sellingPoints: sellingPoints.join('\n'),
    },
  }
}

function normalizeSeriesStyleGuide(payload: MeituanPlannerApiPayload): string {
  return typeof payload.seriesStyleGuide === 'string' ? payload.seriesStyleGuide.trim() : ''
}

function normalizeScenePlannerPayload(payload: MeituanPlannerApiPayload): MeituanPlannerApiResult {
  const parsed = normalizeParsedMerchant(payload)
  const rawPlans = Array.isArray(payload.imagePlans) ? payload.imagePlans : []
  const plans = MEITUAN_IMAGE_SLOTS.map((spec, index) => {
    const bySlot = rawPlans.find((plan) => plan?.slot === spec.slot)
    return normalizePlan(bySlot ?? rawPlans[index], index)
  })
  const emptyPrompt = plans.find((plan) => !plan.prompt.trim())
  if (emptyPrompt) throw new Error(`AI planning result is missing prompt for ${emptyPrompt.slot}.`)
  const emptyPlan = plans.find((plan) => !plan.planMarkdown.trim())
  if (emptyPlan) throw new Error(`AI planning result is missing planMarkdown for ${emptyPlan.slot}.`)
  return {
    mode: 'scene',
    parsed,
    seriesStyleGuide: normalizeSeriesStyleGuide(payload),
    plans,
    posterPlans: [],
  }
}

function normalizePosterPlan(plan: Partial<MeituanPosterPlan> | undefined, index: number, tier: SizeTier): MeituanPosterPlan {
  const spec = MEITUAN_POSTER_SPECS[index]
  if (!spec) throw new Error('Meituan poster spec is missing.')
  return {
    slot: plan?.slot || spec.slot,
    label: plan?.label || spec.label,
    moduleType: plan?.moduleType || spec.moduleType,
    uploadSize: getMeituanPosterUploadSize(spec),
    generationSize: getMeituanPosterGenerationSize(spec, tier),
    planMarkdown: plan?.planMarkdown || '',
    textTitle: plan?.textTitle || '',
    textBody: plan?.textBody || '',
    prompt: plan?.prompt || '',
    negativePrompt: plan?.negativePrompt || '',
  }
}

function normalizePosterPlannerPayload(payload: MeituanPlannerApiPayload, tier: SizeTier): MeituanPlannerApiResult {
  const parsed = normalizeParsedMerchant(payload)
  const rawPlans = Array.isArray(payload.posterPlans) ? payload.posterPlans : []
  const posterPlans = MEITUAN_POSTER_SPECS.map((spec, index) => {
    const bySlot = rawPlans.find((plan) => plan?.slot === spec.slot)
    return normalizePosterPlan(bySlot ?? rawPlans[index], index, tier)
  })
  const emptyPrompt = posterPlans.find((plan) => !plan.prompt.trim())
  if (emptyPrompt) throw new Error(`AI poster planning result is missing prompt for ${emptyPrompt.slot}.`)
  const emptyPlan = posterPlans.find((plan) => !plan.planMarkdown.trim())
  if (emptyPlan) throw new Error(`AI poster planning result is missing planMarkdown for ${emptyPlan.slot}.`)
  return {
    mode: 'poster',
    parsed,
    seriesStyleGuide: normalizeSeriesStyleGuide(payload),
    plans: [],
    posterPlans,
  }
}

function formatDraftFact(label: string, value: string) {
  const trimmed = value.trim()
  return trimmed ? `- ${label}: ${trimmed}` : ''
}

function buildUserMerchantFactsText(baseDraft: MeituanPromptDraft) {
  const facts = [
    formatDraftFact('Store name', baseDraft.storeName),
    formatDraftFact('Dish or package name', baseDraft.dishName),
    formatDraftFact('Category', baseDraft.category),
    formatDraftFact('Activity type', baseDraft.activityType),
    formatDraftFact('Current price', baseDraft.price),
    formatDraftFact('Original price', baseDraft.originalPrice),
    formatDraftFact('Target audience', baseDraft.audience),
    formatDraftFact('Key selling points', baseDraft.sellingPoints),
    formatDraftFact('Do not show / avoid', baseDraft.forbidden),
  ].filter(Boolean)

  return facts.length
    ? ['User-provided merchant facts. Treat these as authoritative and do not contradict them:', ...facts].join('\n')
    : ''
}

function buildScenePlannerInstructions(baseDraft: MeituanPromptDraft) {
  return [
    'You are a Meituan local-life operation image-planning agent. The user provides merchant copy and optional reference images.',
    `Create a complete visual plan for exactly ${MEITUAN_IMAGE_SLOTS.length} Meituan image slots in this order: ${MEITUAN_IMAGE_SLOTS.map((slot) => `${slot.slot} ${slot.label}`).join('; ')}.`,
    'The application fixes only the slot count and order. You decide strategy, composition, copy hierarchy, visual treatment, prompt content, and negative prompt content.',
    formatMeituanImageReferenceMaterial(),
    MERCHANT_REFERENCE_FACTS_ONLY_PLANNER_GUIDE,
    'For each slot, write planMarkdown in Simplified Chinese as a detailed operations plan, then write a Chinese image prompt and Chinese negative prompt for image generation. The image model you are calling is a Chinese-native model that understands Chinese prompts better than English ones.',
    'Each prompt should plan the finished Meituan operation image: composition, merchant evidence, mobile-readable on-image Chinese text when useful (keep price text as numbers like ¥128), food/store hero, and rendering style.',
    'Return one seriesStyleGuide string in Chinese for cross-image consistency. Keep it compatible with user-selected style references.',
    'Field language rules: all output fields (planMarkdown, seriesStyleGuide, prompt, negativePrompt, label) must be Simplified Chinese. No English except brand names and price numbers when needed.',
    'Do not generate images. Only return JSON matching the schema.',
    baseDraft.category ? `Known Meituan category: ${baseDraft.category}` : '',
  ].filter(Boolean).join('\n')
}

function buildPosterPlannerInstructions(baseDraft: MeituanPromptDraft) {
  return [
    'You are a Meituan local-life activity poster planning agent. The user provides merchant copy, activity notes, and optional reference images.',
    `Create exactly ${MEITUAN_POSTER_SPECS.length} poster modules in this order: ${MEITUAN_POSTER_SPECS.map((spec) => `${spec.slot} ${spec.label} ${getMeituanPosterUploadSize(spec)}px`).join('; ')}.`,
    'The application fixes the module order, module type, upload size, and generation size. You decide the creative strategy, composition, copy hierarchy, prompt content, and negative prompt content.',
    formatMeituanPosterReferenceMaterial(),
    MERCHANT_REFERENCE_FACTS_ONLY_PLANNER_GUIDE,
    'For each poster module, write planMarkdown in Simplified Chinese as a detailed operations plan, then write a Chinese image prompt and Chinese negative prompt for image generation. The image model is a Chinese-native model that works best with Chinese prompts.',
    'For modules that need reusable external text, write textTitle and textBody in natural Simplified Chinese. Otherwise return empty strings.',
    'Do not invent fake coupons, fake countdowns, fake sales volume, fake reviews, unsupported awards, or unverifiable scarcity.',
    'Return one seriesStyleGuide string in Chinese for cross-module consistency. Keep it compatible with user-selected style references.',
    'Do not generate images. Only return JSON matching the schema.',
    baseDraft.category ? `Known Meituan category: ${baseDraft.category}` : '',
  ].filter(Boolean).join('\n')
}

function buildPlannerInstructions(baseDraft: MeituanPromptDraft, mode: MeituanPlannerMode, options: { textOnlyReferenceGuard?: boolean } = {}) {
  return [
    mode === 'poster' ? buildPosterPlannerInstructions(baseDraft) : buildScenePlannerInstructions(baseDraft),
    options.textOnlyReferenceGuard ? DEEPSEEK_TEXT_ONLY_PLANNER_GUARD : '',
  ].filter(Boolean).join('\n\n')
}

function buildPlannerInputText(
  merchantText: string,
  mode: MeituanPlannerMode,
  options: { includeReferenceImageInstruction?: boolean; userMerchantFacts?: string } = {},
) {
  const referenceImageInstruction = options.includeReferenceImageInstruction
    ? 'If reference images are attached, use them to understand real dish appearance, package contents, storefront, and store environment.'
    : ''
  const userMerchantFacts = options.userMerchantFacts?.trim()
  return [
    mode === 'poster'
      ? 'Parse this Meituan merchant and activity copy, then produce the activity poster module plan.'
      : 'Parse this Meituan merchant copy, then produce the full operation image plan.',
    'If a field is uncertain, infer conservatively from the pasted copy and user facts.',
    referenceImageInstruction,
    userMerchantFacts,
    '',
    merchantText,
  ].filter((item) => item !== '').join('\n')
}

function buildChatPlannerUserContent(text: string, referenceImageDataUrls: string[]) {
  if (!referenceImageDataUrls.length) return text
  return [
    { type: 'text', text },
    ...referenceImageDataUrls.map((url) => ({
      type: 'image_url',
      image_url: { url },
    })),
  ]
}

function buildResponsesPlannerInput(text: string, referenceImageDataUrls: string[]) {
  return [
    {
      role: 'user',
      content: [
        { type: 'input_text', text },
        ...referenceImageDataUrls.map((url) => ({
          type: 'input_image',
          image_url: url,
        })),
      ],
    },
  ]
}

function buildChatPlannerSchemaGuide(mode: MeituanPlannerMode) {
  if (mode === 'poster') {
    return [
      'Return JSON with: merchant { storeName, dishName, category, price, originalPrice, activityType, audience }, sellingPoints string[], seriesStyleGuide string, posterPlans array.',
      `posterPlans must contain exactly ${MEITUAN_POSTER_SPECS.length} items in this order: ${MEITUAN_POSTER_SPECS.map((spec) => spec.slot).join(', ')}.`,
      'Each posterPlans item must include: slot, label, moduleType, planMarkdown, textTitle, textBody, prompt, negativePrompt.',
    ].join('\n')
  }
  return [
    'Return JSON with: merchant { storeName, dishName, category, price, originalPrice, activityType, audience }, sellingPoints string[], seriesStyleGuide string, imagePlans array.',
    `imagePlans must contain exactly ${MEITUAN_IMAGE_SLOTS.length} items in this order: ${MEITUAN_IMAGE_SLOTS.map((slot) => slot.slot).join(', ')}.`,
    'Each imagePlans item must include: slot, label, planMarkdown, prompt, negativePrompt.',
  ].join('\n')
}

function buildChatPlannerSystemPrompt(baseDraft: MeituanPromptDraft, mode: MeituanPlannerMode, options: { textOnlyReferenceGuard?: boolean } = {}) {
  return [
    buildPlannerInstructions(baseDraft, mode, options),
    'Return a valid JSON object only. Do not output Markdown fences, comments, or any text outside the JSON object.',
    buildChatPlannerSchemaGuide(mode),
  ].join('\n\n')
}

export async function callMeituanPlannerApi(options: {
  listingText?: string
  sceneText?: string
  baseDraft: MeituanPromptDraft
  profile: ApiProfile
  referenceImageDataUrls?: string[]
  model?: string
  mode?: MeituanPlannerMode
  posterType?: string
  posterGenerationTier?: SizeTier
  signal?: AbortSignal
}): Promise<MeituanPlannerApiResult> {
  const model = options.model?.trim() || options.profile.model.trim() || (options.profile.apiMode === 'chat' ? DEFAULT_CHAT_MODEL : DEFAULT_RESPONSES_MODEL)
  const mode = options.mode ?? 'scene'
  const posterGenerationTier = options.posterGenerationTier ?? '2K'
  const schema = mode === 'poster' ? MEITUAN_POSTER_PLANNER_SCHEMA : MEITUAN_SCENE_PLANNER_SCHEMA
  const useChatCompletions = options.profile.apiMode === 'chat'
  const isDeepSeekPlannerProfile = isOfficialDeepSeekPlannerProfile(options.profile)
  const inputText = buildPlannerInputText(options.listingText ?? options.sceneText ?? '', mode, {
    includeReferenceImageInstruction: !isDeepSeekPlannerProfile,
    userMerchantFacts: isDeepSeekPlannerProfile ? buildUserMerchantFactsText(options.baseDraft) : '',
  })
  const referenceImageDataUrls = isDeepSeekPlannerProfile ? [] : options.referenceImageDataUrls ?? []
  const response = await fetch(
    useChatCompletions
      ? buildApiUrl(options.profile.baseUrl, 'chat/completions', null, false, { prefixV1: false })
      : buildApiUrl(options.profile.baseUrl, 'responses'),
    {
      method: 'POST',
      signal: options.signal,
      headers: {
        Authorization: `Bearer ${options.profile.apiKey}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      body: JSON.stringify(useChatCompletions
        ? {
            model,
            messages: [
              {
                role: 'system',
                content: buildChatPlannerSystemPrompt(options.baseDraft, mode, {
                  textOnlyReferenceGuard: isDeepSeekPlannerProfile,
                }),
              },
              {
                role: 'user',
                content: buildChatPlannerUserContent(inputText, referenceImageDataUrls),
              },
            ],
            response_format: { type: 'json_object' },
            stream: false,
          }
        : {
            model,
            instructions: buildPlannerInstructions(options.baseDraft, mode, {
              textOnlyReferenceGuard: isDeepSeekPlannerProfile,
            }),
            input: buildResponsesPlannerInput(inputText, referenceImageDataUrls),
            text: {
              format: {
                type: 'json_schema',
                name: mode === 'poster' ? 'meituan_activity_poster_plan' : 'meituan_operation_image_plan',
                strict: true,
                schema,
              },
            },
            stream: false,
          }),
    },
  )

  if (!response.ok) {
    const message = await getApiErrorMessage(response)
    throw new Error(`HTTP ${response.status}: ${message}`)
  }
  const text = await readPlannerResponseText(response)
  const payload = parsePlannerPayload(text)
  return mode === 'poster'
    ? normalizePosterPlannerPayload(payload, posterGenerationTier)
    : normalizeScenePlannerPayload(payload)
}
