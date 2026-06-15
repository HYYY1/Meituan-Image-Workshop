const MEITUAN_IMAGE_NOTES = [
  'Source summary: Meituan local-life merchant operation image rules for planning judgment, not a fixed creative template.',
  'Recommended image clarity: use sharp, non-stretched images. Common operation sizes include 750x750 square listing images and 1125x633 campaign posters.',
  'Group-buy main images should make the dish or package hero occupy about 60%-80% of the frame with a simple background and clear price hierarchy.',
  'Food images should look appetizing but truthful: no fake oversized portions, no misleading ingredients, no excessive color grading.',
  'Environment images should show credible store atmosphere, seating, lighting, storefront, or service context without unrelated logos or fabricated awards.',
  'Activity posters can emphasize limited-time, full-reduction, group-buy, new-customer, or holiday messages only when these offers are real and verifiable.',
  'Price, discount, original price, package contents, and campaign validity must match the real merchant activity.',
  'Do not use induced-review content such as cash back for positive reviews, five-star screenshot rewards, or wording that asks users to leave good reviews.',
  'Do not fabricate sales volume, ranking, sold count, award, certification, or customer review screenshots.',
  'Avoid absolute claims such as lowest across the web, best, number one, top, permanent validity, or other unverifiable superlatives.',
  'Do not include third-party trademarks, competitor platform marks, unrelated brand logos, watermarks, QR codes, map UI, or fake platform interface elements.',
  'Keep on-image copy mobile-readable, concise, and away from important dish details or price edges.',
  'For time-limited activity images, reserve a clear area for real validity dates if they are known.',
]

const MEITUAN_POSTER_NOTES = [
  'Activity poster planning should define the main offer, audience, selling point, urgency, and visual hierarchy before generating assets.',
  'The poster can use Meituan green #00B517 as an accent, but should also use category-appropriate food, hospitality, entertainment, or service colors.',
  'Do not create fake coupons, fake platform badges, misleading countdowns, or unsupported scarcity claims.',
  'Good poster structures usually include one hero dish or scene, one primary price/benefit block, one supporting selling point area, and a clean merchant identity area.',
]

function formatReferenceMaterial(title: string, notes: readonly string[]) {
  return [
    title,
    ...notes.map((note) => `- ${note}`),
  ].join('\n')
}

export function formatMeituanImageReferenceMaterial() {
  return formatReferenceMaterial('Meituan operation image reference material for the planner:', MEITUAN_IMAGE_NOTES)
}

export function formatMeituanPosterReferenceMaterial() {
  return formatReferenceMaterial('Meituan activity poster reference material for the planner:', MEITUAN_POSTER_NOTES)
}

