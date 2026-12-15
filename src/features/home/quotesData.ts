export type QuoteCategory =
  | 'philosophy'
  | 'love'
  | 'relationships'
  | 'wisdom'

export interface WisdomQuote {
  id: string
  category: QuoteCategory
  text: string
  author: string
  hinglishMeaning: string
}

export const QUOTE_CATEGORIES: Array<{
  id: 'all' | QuoteCategory
  label: string
}> = [
  { id: 'all', label: 'All' },
  { id: 'philosophy', label: 'Philosophy' },
  { id: 'love', label: 'Love' },
  { id: 'relationships', label: 'Relationships' },
  { id: 'wisdom', label: 'Wisdom' },
]

export const WISDOM_QUOTES: WisdomQuote[] = [
  {
    id: 'q-1',
    category: 'philosophy',
    text: 'You have power over your mind — not outside events. Realize this, and you will find strength.',
    author: 'Marcus Aurelius',
    hinglishMeaning:
      'Bahar ki situations aapke control mein nahi hain, par apni soch aur reaction aapke haath mein hai. Yeh clarity aate hi andar se real strength milti hai.',
  },
  {
    id: 'q-2',
    category: 'philosophy',
    text: 'We suffer more often in imagination than in reality.',
    author: 'Seneca',
    hinglishMeaning:
      'Reality mein utni problems nahi hoti jitni hum overthinking aur worst-case scenarios sochkar apne mind mein create kar lete hain.',
  },
  {
    id: 'q-3',
    category: 'philosophy',
    text: 'It is not what happens to you, but how you react to it that matters.',
    author: 'Epictetus',
    hinglishMeaning:
      'Life mein kya hota hai usse zyada farak is baat se padta hai ki aap us situation ko kis maturity aur mindset ke saath handle karte ho.',
  },
  {
    id: 'q-4',
    category: 'philosophy',
    text: 'He who has a why to live can bear almost any how.',
    author: 'Friedrich Nietzsche',
    hinglishMeaning:
      'Agar aapka purpose ("why") clear hai, toh raaste mein kitne bhi tough challenges ("how") aayein, aap unhe handle kar lete ho.',
  },
  {
    id: 'q-5',
    category: 'philosophy',
    text: 'Knowing yourself is the beginning of all wisdom.',
    author: 'Aristotle',
    hinglishMeaning:
      'Duniya ko judge karne se pehle apne strengths, triggers aur values ko samajhna — yahi real wisdom ki shuruat hai.',
  },
  {
    id: 'q-6',
    category: 'philosophy',
    text: 'Between stimulus and response there is a space. In that space is our power to choose our response.',
    author: 'Viktor Frankl',
    hinglishMeaning:
      'Kisi baat ke hone aur aapke react karne ke beech ek chhota sa pause hota hai. Usi pause mein aapki power hai — impulsive react karna hai ya thoughtful respond.',
  },
  {
    id: 'q-7',
    category: 'love',
    text: 'Love is not about possession. Love is about appreciation.',
    author: 'Osho',
    hinglishMeaning:
      'Real love kisi ko control ya own karne ka naam nahi hai; yeh samne wale ko bina badalne ki koshish kiye dil se appreciate karne ka naam hai.',
  },
  {
    id: 'q-8',
    category: 'love',
    text: 'Your task is not to seek for love, but merely to seek and find all the barriers within yourself that you have built against it.',
    author: 'Rumi',
    hinglishMeaning:
      'Pyaar bahar dhoondhne se zyada zaroori hai apne andar ke ego, fear aur past walls ko hatana jo aapko pyaar receive karne se rokte hain.',
  },
  {
    id: 'q-9',
    category: 'love',
    text: 'Love one another and you will be happy. It is as simple and as difficult as that.',
    author: 'Michael Leunig',
    hinglishMeaning:
      'Ek dusre ke liye genuine care aur warmth rakhna hi khushi ka sabse simple formula hai — bas ego side rakhkar roz nibhana hi asli test hai.',
  },
  {
    id: 'q-10',
    category: 'love',
    text: 'To love oneself is the beginning of a lifelong romance.',
    author: 'Oscar Wilde',
    hinglishMeaning:
      'Apni self-respect aur self-worth ko value karna seekho, kyunki poori life sabse lamba relationship aapka khud ke saath hi rehne wala hai.',
  },
  {
    id: 'q-11',
    category: 'love',
    text: 'Love does not consist in gazing at each other, but in looking outward together in the same direction.',
    author: 'Antoine de Saint-Exupéry',
    hinglishMeaning:
      'Strong love ka matlab sirf ek dusre mein khoye rehna nahi, balki ek shared vision aur common life goals ki taraf saath aage badhna hai.',
  },
  {
    id: 'q-12',
    category: 'relationships',
    text: 'The most precious gift we can offer others is our presence. When mindfulness embraces those we love, they will bloom like flowers.',
    author: 'Thich Nhat Hanh',
    hinglishMeaning:
      'Kisi ko dene ke liye sabse valuable gift mehengi cheezein nahi, balki aapka undivided attention hai. Bina distractions ke present rehna har rishte ko strong banata hai.',
  },
  {
    id: 'q-13',
    category: 'relationships',
    text: 'Most people do not listen with the intent to understand; they listen with the intent to reply.',
    author: 'Stephen R. Covey',
    hinglishMeaning:
      'Zyadatar log samne wale ko samajhne ke liye nahi, bas apna point rakhne ki baari ka wait karne ke liye sunte hain. Deep connection tabhi banta hai jab aap sach mein sunte ho.',
  },
  {
    id: 'q-14',
    category: 'relationships',
    text: 'In relationships, small things done consistently matter far more than grand gestures done rarely.',
    author: 'Alain de Botton',
    hinglishMeaning:
      'Kabhi-kabhi bade surprises dene se zyada matter karta hai ki aap roz ke chhote moments mein kitni consistency, respect aur care dikhate ho.',
  },
  {
    id: 'q-15',
    category: 'relationships',
    text: 'Let there be spaces in your togetherness, and let the winds of the heavens dance between you.',
    author: 'Khalil Gibran',
    hinglishMeaning:
      'Healthy relationship mein closeness ke saath personal space bhi zaroori hota hai, taaki dono individuals freely grow kar sakein.',
  },
  {
    id: 'q-16',
    category: 'relationships',
    text: 'Speak when you are angry and you will make the best speech you will ever regret.',
    author: 'Ambrose Bierce',
    hinglishMeaning:
      'Gusse mein boli gayi baatein teer ki tarah lagti hain aur baad mein sabse zyada regret deti hain. Heat of the moment mein pause lena rishte bacha leta hai.',
  },
  {
    id: 'q-17',
    category: 'wisdom',
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant (on Aristotle)',
    hinglishMeaning:
      'Ek din ki motivation se bada change nahi aata; jo habits aap roz repeat karte ho, wahi eventually aapki identity aur results define karti hain.',
  },
  {
    id: 'q-18',
    category: 'wisdom',
    text: 'Do not dwell in the past, do not dream of the future, concentrate the mind on the present moment.',
    author: 'Gautama Buddha',
    hinglishMeaning:
      'Past ke regrets aur future ki anxiety mein aaj ka din waste mat karo. Apni poori energy abhi ke present moment aur action par lagao.',
  },
  {
    id: 'q-19',
    category: 'wisdom',
    text: 'Arise, awake, and stop not until the goal is reached.',
    author: 'Swami Vivekananda',
    hinglishMeaning:
      'Comfort zone aur self-doubt se bahar niklo, focused raho, aur jab tak apna goal achieve na ho tab tak consistency mat todo.',
  },
  {
    id: 'q-20',
    category: 'wisdom',
    text: 'Nature does not hurry, yet everything is accomplished.',
    author: 'Lao Tzu',
    hinglishMeaning:
      'Nature kabhi rush nahi karti, phir bhi har cheez apne sahi time par complete hoti hai. Process par trust rakho aur steady pace se kaam karo.',
  },
  {
    id: 'q-21',
    category: 'wisdom',
    text: 'Dheere dheere re mana, dheere sab kuch hoye; maali seenche sau ghada, ritu aaye phal hoye.',
    author: 'Sant Kabir',
    hinglishMeaning:
      'Har effort ka result turant nahi milta — maali roz paani deta hai, par phal apne season par hi aata hai. Patience aur daily effort dono zaroori hain.',
  },
  {
    id: 'q-22',
    category: 'philosophy',
    text: 'The happiness of your life depends upon the quality of your thoughts.',
    author: 'Marcus Aurelius',
    hinglishMeaning:
      'Aapki life ki peace aur quality directly is baat par depend karti hai ki aap roz apne mind ko kis tarah ki thoughts se feed karte ho.',
  },
]
