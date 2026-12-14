import type {
  ManifestMethod,
  ManifestMode,
  ManifestPromptAnswer,
} from '../../types/domain'

export const MANIFEST_METHODS: Array<{
  id: ManifestMethod
  label: string
  purpose: string
  prompts: string[]
}> = [
  {
    id: 'intention',
    label: 'Intention Setting',
    purpose: "Decide today's priorities and mindset",
    prompts: [
      'Who am I becoming?',
      'What am I grateful for today?',
      'What do I want to experience today?',
      'One action I will take towards my vision.',
    ],
  },
  {
    id: 'scripting',
    label: 'Scripting',
    purpose: 'Write clearly about your desired future',
    prompts: [
      'Describe a typical day 6–12 months from now in concrete detail.',
      'What habits and standards made this reality possible?',
    ],
  },
  {
    id: 'gratitude',
    label: 'Gratitude',
    purpose: 'Appreciate existing positive things',
    prompts: [
      'Three specific things I appreciate right now.',
      'One person or opportunity that helped me recently.',
    ],
  },
  {
    id: 'affirmations',
    label: 'Affirmations',
    purpose: 'Reinforce constructive beliefs',
    prompts: [
      'Write 3 grounded beliefs you want to embody today.',
      'What evidence from your past supports these beliefs?',
    ],
  },
  {
    id: 'future_self',
    label: 'Future Self',
    purpose: 'Write a letter to your future self',
    prompts: [
      'What do you want your future self to remember about today?',
      'What promise are you keeping starting this week?',
    ],
  },
  {
    id: 'reflection',
    label: 'Reflection',
    purpose: 'Understand actions and experiences',
    prompts: [
      'What went well today, even if small?',
      'Where did I feel resistance or friction?',
      'What will I adjust tomorrow?',
    ],
  },
  {
    id: 'free_writing',
    label: 'Free Writing',
    purpose: 'Write without restrictions',
    prompts: [],
  },
]

export function getDefaultMethodForMode(mode: ManifestMode): ManifestMethod {
  switch (mode) {
    case 'morning':
      return 'intention'
    case 'night':
      return 'reflection'
    case 'free':
      return 'free_writing'
  }
}

export function buildPromptsForMethod(
  method: ManifestMethod,
): ManifestPromptAnswer[] {
  const found = MANIFEST_METHODS.find((m) => m.id === method)
  if (!found) return []
  return found.prompts.map((question, idx) => ({
    id: `p-${method}-${idx}`,
    question,
    answer: '',
  }))
}

export function countEntryWords(
  prompts: ManifestPromptAnswer[],
  body: string,
): number {
  const combined = [body, ...prompts.map((p) => p.answer)]
    .join(' ')
    .trim()
  if (!combined) return 0
  return combined.split(/\s+/).filter(Boolean).length
}
