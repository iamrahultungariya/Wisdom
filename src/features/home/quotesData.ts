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
      'Bahar kya ho raha hai yeh tumhare control mein nahi hai, par apni soch aur reaction tumhare haath mein hai. Jis din yeh samajh aa gaya, andar se strong feel karoge.',
  },
  {
    id: 'q-2',
    category: 'philosophy',
    text: 'We suffer more often in imagination than in reality.',
    author: 'Seneca',
    hinglishMeaning:
      'Asal zindagi mein utni problem nahi hoti jitna hum overthinking karke apne dimaag mein dard bana lete hain.',
  },
  {
    id: 'q-3',
    category: 'philosophy',
    text: 'It is not what happens to you, but how you react to it that matters.',
    author: 'Epictetus',
    hinglishMeaning:
      'Zindagi mein kya situation aati hai usse zyada farak is baat se padta hai ki tum usko handle kaise karte ho.',
  },
  {
    id: 'q-4',
    category: 'philosophy',
    text: 'He who has a why to live can bear almost any how.',
    author: 'Friedrich Nietzsche',
    hinglishMeaning:
      'Agar tumhe apni zindagi ka clear purpose pata hai, toh kitni bhi mushkil raaste mein aaye, tum usse paar kar loge.',
  },
  {
    id: 'q-5',
    category: 'philosophy',
    text: 'Knowing yourself is the beginning of all wisdom.',
    author: 'Aristotle',
    hinglishMeaning:
      'Duniya ko samajhne se pehle khud ko samajhna zaroori hai — apni strengths, weaknesses aur values ko pehchanna hi asli samajhdari ki shuruat hai.',
  },
  {
    id: 'q-6',
    category: 'philosophy',
    text: 'Between stimulus and response there is a space. In that space is our power to choose our response.',
    author: 'Viktor Frankl',
    hinglishMeaning:
      'Kisi baat ke hone aur tumhare react karne ke beech ek chhota sa pause hota hai. Usi pause mein tumhari asli freedom hai — gussa karna hai ya shaanti se jawab dena hai.',
  },
  {
    id: 'q-7',
    category: 'love',
    text: 'Love is not about possession. Love is about appreciation.',
    author: 'Osho',
    hinglishMeaning:
      'Saccha pyaar kisi ko control ya qaid karne ka naam nahi hai, balki woh jaise hain unhe waise hi dil se appreciate karne ka naam hai.',
  },
  {
    id: 'q-8',
    category: 'love',
    text: 'Your task is not to seek for love, but merely to seek and find all the barriers within yourself that you have built against it.',
    author: 'Rumi',
    hinglishMeaning:
      'Pyaar bahar dhoondhne ki cheez nahi hai; bas apne andar ke darr, ego aur deewarein hatani hain jo tumne pyaar ke aage khadi kar rakhi hain.',
  },
  {
    id: 'q-9',
    category: 'love',
    text: 'Love one another and you will be happy. It is as simple and as difficult as that.',
    author: 'Michael Leunig',
    hinglishMeaning:
      'Ek dusre se sachcha pyaar aur care rakho, khushi apne aap milegi. Sunne mein simple lagta hai, par roz nibhana hi asli challenge hai.',
  },
  {
    id: 'q-10',
    category: 'love',
    text: 'To love oneself is the beginning of a lifelong romance.',
    author: 'Oscar Wilde',
    hinglishMeaning:
      'Khud ki izzat aur khud se pyaar karna seekho — kyunki poori zindagi sabse lamba saath tumhara khud ke saath hi rehne wala hai.',
  },
  {
    id: 'q-11',
    category: 'love',
    text: 'Love does not consist in gazing at each other, but in looking outward together in the same direction.',
    author: 'Antoine de Saint-Exupéry',
    hinglishMeaning:
      'Pyaar ka matlab sirf ek dusre ko dekhte rehna nahi hai, balki saath milkar ek hi goal aur future ki taraf kadam badhana hai.',
  },
  {
    id: 'q-12',
    category: 'relationships',
    text: 'The most precious gift we can offer others is our presence. When mindfulness embraces those we love, they will bloom like flowers.',
    author: 'Thich Nhat Hanh',
    hinglishMeaning:
      'Kisi ko dene ke liye sabse bada gift mehenga tohfa nahi, balki tumhara poora dhyaan aur waqt hai. Bina phone aur distraction ke saath baithna rishton ko zinda rakhta hai.',
  },
  {
    id: 'q-13',
    category: 'relationships',
    text: 'Most people do not listen with the intent to understand; they listen with the intent to reply.',
    author: 'Stephen R. Covey',
    hinglishMeaning:
      'Zyadatar log samne wale ki baat samajhne ke liye nahi, bas apna jawab dene ki baari ka intezaar karne ke liye sunte hain. Asli connection sunne se banta hai.',
  },
  {
    id: 'q-14',
    category: 'relationships',
    text: 'In relationships, small things done consistently matter far more than grand gestures done rarely.',
    author: 'Alain de Botton',
    hinglishMeaning:
      'Rishton mein kabhi-kabhi bade surprises dene se zyada roz ke chhote-chhote care, respect aur pyaar bhare efforts mayne rakhte hain.',
  },
  {
    id: 'q-15',
    category: 'relationships',
    text: 'Let there be spaces in your togetherness, and let the winds of the heavens dance between you.',
    author: 'Khalil Gibran',
    hinglishMeaning:
      'Saath rehne ka matlab ek dusre par chipak jaana nahi hai. Har rishte mein thoda personal space hona zaroori hai taaki dono khulkar saans le sakein aur grow karein.',
  },
  {
    id: 'q-16',
    category: 'relationships',
    text: 'Speak when you are angry and you will make the best speech you will ever regret.',
    author: 'Ambrose Bierce',
    hinglishMeaning:
      'Gusse mein boli gayi baatein sabse tez lagti hain aur baad mein sabse zyada pachtawa deti hain. Gusse ke waqt chup rehna rishte bacha leta hai.',
  },
  {
    id: 'q-17',
    category: 'wisdom',
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant (on Aristotle)',
    hinglishMeaning:
      'Ek din ki mehnat se kuch nahi badalta; tum roz jo chhote kaam baar-baar karte ho wahi tumhari pehchaan aur success banate hain.',
  },
  {
    id: 'q-18',
    category: 'wisdom',
    text: 'Do not dwell in the past, do not dream of the future, concentrate the mind on the present moment.',
    author: 'Gautama Buddha',
    hinglishMeaning:
      'Beete hue kal ke pachtawe aur aane wale kal ki chinta mein aaj mat kharab karo. Jo abhi tumhare saamne hai, uspar poora focus rakho.',
  },
  {
    id: 'q-19',
    category: 'wisdom',
    text: 'Arise, awake, and stop not until the goal is reached.',
    author: 'Swami Vivekananda',
    hinglishMeaning:
      'Utho, jaago aur jab tak apna target achieve na kar lo tab tak mat ruko. Aalas aur doubt ko chhodkar aage badho.',
  },
  {
    id: 'q-20',
    category: 'wisdom',
    text: 'Nature does not hurry, yet everything is accomplished.',
    author: 'Lao Tzu',
    hinglishMeaning:
      'Kudrat kabhi jaldbaazi nahi karti, phir bhi har kaam apne sahi waqt par poora ho jaata hai. Patience ke saath consistent raho.',
  },
  {
    id: 'q-21',
    category: 'wisdom',
    text: 'Dheere dheere re mana, dheere sab kuch hoye; maali seenche sau ghada, ritu aaye phal hoye.',
    author: 'Sant Kabir',
    hinglishMeaning:
      'Ae mann, sabar rakh — har cheez apne waqt par hoti hai. Maali chahe roz sau ghade paani daal de, phal toh sirf apna mausam aane par hi lagta hai.',
  },
  {
    id: 'q-22',
    category: 'philosophy',
    text: 'The happiness of your life depends upon the quality of your thoughts.',
    author: 'Marcus Aurelius',
    hinglishMeaning:
      'Tumhari zindagi kitni sukoon bhari hogi, yeh is baat par depend karta hai ki tum din bhar apne dimaag mein kaisi soch rakhte ho.',
  },
]
