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
  {
    id: 'q-23',
    category: 'philosophy',
    text: 'Waste no more time arguing about what a good man should be. Be one.',
    author: 'Marcus Aurelius',
    hinglishMeaning:
      'Sirf gyaan dene ya debate karne mein time waste mat karo — apne principles ko roz actions mein jeena shuru karo.',
  },
  {
    id: 'q-24',
    category: 'philosophy',
    text: 'Luck is what happens when preparation meets opportunity.',
    author: 'Seneca',
    hinglishMeaning:
      'Jo log isko kismat kehte hain, woh actually sahi time par aapki pehle se ki hui tayyari aur consistency ka result hota hai.',
  },
  {
    id: 'q-25',
    category: 'philosophy',
    text: 'First say to yourself what you would be; and then do what you have to do.',
    author: 'Epictetus',
    hinglishMeaning:
      'Pehle clear karo ki aap kaisa insaan banna chahte ho, phir bina excuse ke woh daily kaam karo jo us identity ko build karta hai.',
  },
  {
    id: 'q-26',
    category: 'philosophy',
    text: 'The unexamined life is not worth living.',
    author: 'Socrates',
    hinglishMeaning:
      'Agar aap kabhi ruk kar apni habits, choices aur direction ko reflect nahi karte, toh life autopilot par nikal jaati hai.',
  },
  {
    id: 'q-27',
    category: 'philosophy',
    text: 'Man conquers the world by conquering himself.',
    author: 'Zeno of Citium',
    hinglishMeaning:
      'Bahar ki har jeet se badi jeet apne aalas, gusse aur impulses par control paana hai. Khud ko jeet liya toh sab possible hai.',
  },
  {
    id: 'q-28',
    category: 'philosophy',
    text: 'You will never be happy if you continue to search for what happiness consists of. You will never live if you are looking for the meaning of life.',
    author: 'Albert Camus',
    hinglishMeaning:
      'Har cheez ko over-analyze karne se khushi nahi milti — life ko full presence ke saath jeene aur experience karne se meaning khud ban jaata hai.',
  },
  {
    id: 'q-29',
    category: 'philosophy',
    text: 'No man is free who is not master of himself.',
    author: 'Epictetus',
    hinglishMeaning:
      'Real freedom bahar ki azadi nahi, balki apni desires, fears aur habits par apna khud ka control hona hai.',
  },
  {
    id: 'q-30',
    category: 'philosophy',
    text: 'Difficulties strengthen the mind, as labor does the body.',
    author: 'Seneca',
    hinglishMeaning:
      'Jaise gym mein weights uthane se body strong hoti hai, waise hi mushkil waqt aur challenges aapke mind ko tough aur resilient banate hain.',
  },
  {
    id: 'q-31',
    category: 'philosophy',
    text: 'To be yourself in a world that is constantly trying to make you something else is the greatest accomplishment.',
    author: 'Ralph Waldo Emerson',
    hinglishMeaning:
      'Duniya har waqt aapko dusron ke mold mein fit karna chahti hai — apne true nature aur values ke saath khade rehna hi asli achievement hai.',
  },
  {
    id: 'q-32',
    category: 'love',
    text: 'Where there is love there is life.',
    author: 'Mahatma Gandhi',
    hinglishMeaning:
      'Jahan genuine care, compassion aur pyaar hota hai, wahin sachhi zindagi aur sukoon mehsoos hota hai.',
  },
  {
    id: 'q-33',
    category: 'love',
    text: 'The best thing to hold onto in life is each other.',
    author: 'Audrey Hepburn',
    hinglishMeaning:
      'Paisa, status aur cheezein aati-jaati rehti hain; sabse bada sahara woh log hote hain jo har season mein aapka haath thaame rakhte hain.',
  },
  {
    id: 'q-34',
    category: 'love',
    text: 'Being deeply loved by someone gives you strength, while loving someone deeply gives you courage.',
    author: 'Lao Tzu',
    hinglishMeaning:
      'Jab koi aapko dil se chahta hai toh aapko strength milti hai, aur jab aap kisi se bina darr ke pyaar karte ho toh aapmein real courage aata hai.',
  },
  {
    id: 'q-35',
    category: 'love',
    text: 'Love is a verb, not just a feeling.',
    author: 'Stephen R. Covey',
    hinglishMeaning:
      'Sirf feel karna ya bolna kaafi nahi — pyaar aapke daily actions, patience, effort aur respect mein dikhna chahiye.',
  },
  {
    id: 'q-36',
    category: 'love',
    text: 'You yourself, as much as anybody in the entire universe, deserve your love and affection.',
    author: 'Gautama Buddha',
    hinglishMeaning:
      'Dusron ke liye kind hona zaroori hai, par utni hi kindness aur forgiveness aap khud ke liye bhi deserve karte ho.',
  },
  {
    id: 'q-37',
    category: 'love',
    text: 'What we have once enjoyed we can never lose. All that we love deeply becomes a part of us.',
    author: 'Helen Keller',
    hinglishMeaning:
      'Jin logon aur moments ko aapne dil se jiya hai, woh waqt ke saath khatam nahi hote — woh hamesha aapki personality ka hissa ban jaate hain.',
  },
  {
    id: 'q-38',
    category: 'love',
    text: 'There is only one happiness in this life, to love and be loved.',
    author: 'George Sand',
    hinglishMeaning:
      'Aakhir mein life ki sabse simple aur gehri khushi yahi hai — khul kar pyaar dena aur utni hi sacchai se pyaar paana.',
  },
  {
    id: 'q-39',
    category: 'love',
    text: 'Real love starts where expectations end.',
    author: 'Anonymous',
    hinglishMeaning:
      'Jab aap har cheez ka hisaab rakhna chhod kar samne wale ko dil se accept karte ho, tabhi asli unconditional pyaar shuru hota hai.',
  },
  {
    id: 'q-40',
    category: 'love',
    text: 'A loving heart is the truest wisdom.',
    author: 'Charles Dickens',
    hinglishMeaning:
      'Dimag se zyada tez hona kaafi nahi; jiske dil mein warmth aur empathy hoti hai, wahi sabse gehri samajh rakhta hai.',
  },
  {
    id: 'q-41',
    category: 'relationships',
    text: 'A single conversation across the table with a wise person is worth a month’s study of books.',
    author: 'Chinese Proverb',
    hinglishMeaning:
      'Ek samajhdar insaan ke saath ki gayi honest baat kabhi-kabhi mahinon ke reading se zyada life perspective de jaati hai.',
  },
  {
    id: 'q-42',
    category: 'relationships',
    text: 'Trust takes years to build, seconds to break, and forever to repair.',
    author: 'Anonymous',
    hinglishMeaning:
      'Bharosa bahut dheere banta hai par ek chhoti si jhooth ya laparwahi se toot sakta hai. Isliye apni credibility aur honesty ko hamesha protect karo.',
  },
  {
    id: 'q-43',
    category: 'relationships',
    text: 'People will forget what you said, people will forget what you did, but people will never forget how you made them feel.',
    author: 'Maya Angelou',
    hinglishMeaning:
      'Log aapke exact words bhool jaate hain, par aapki warmth, respect aur presence unhe hamesha yaad rehti hai.',
  },
  {
    id: 'q-44',
    category: 'relationships',
    text: 'Boundaries are the distance at which I can love you and me simultaneously.',
    author: 'Prentis Hemphill',
    hinglishMeaning:
      'Healthy boundaries rishte todti nahi, balki bachati hain — taaki aap samne wale ki care karte hue apni mental peace bhi safe rakh sako.',
  },
  {
    id: 'q-45',
    category: 'relationships',
    text: 'The quality of your life is the quality of your relationships.',
    author: 'Tony Robbins',
    hinglishMeaning:
      'Aap jin logon ke saath apna waqt aur energy share karte ho, wahi directly aapki khushi, peace aur growth decide karte hain.',
  },
  {
    id: 'q-46',
    category: 'relationships',
    text: 'Apologizing does not always mean you are wrong and the other person is right. It means you value your relationship more than your ego.',
    author: 'Mark Matthews',
    hinglishMeaning:
      'Sorry bolna haar nahi hoti — yeh dikhata hai ki aapke liye woh insaan aur rishta aapke ego se kahin zyada important hai.',
  },
  {
    id: 'q-47',
    category: 'relationships',
    text: 'Surround yourself with those who only lift you higher.',
    author: 'Oprah Winfrey',
    hinglishMeaning:
      'Aise logon ke beech raho jo aapke dreams, honesty aur peace ko respect karein — jo sirf drama aur negativity laayein unse doori hi better hai.',
  },
  {
    id: 'q-48',
    category: 'relationships',
    text: 'When someone shows you who they are, believe them the first time.',
    author: 'Maya Angelou',
    hinglishMeaning:
      'Baaton se zyada patterns aur actions par dhyan do. Pehli baar jo real behavior dikhta hai, usi par trust karna aapko kaafi heartbreak se bacha leta hai.',
  },
  {
    id: 'q-49',
    category: 'relationships',
    text: 'A friend to all is a friend to none.',
    author: 'Aristotle',
    hinglishMeaning:
      'Sabko khush rakhne ke chakkar mein real depth kho jaati hai. Kuch genuine aur loyal rishte bheed se kahin zyada valuable hote hain.',
  },
  {
    id: 'q-50',
    category: 'wisdom',
    text: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln (attributed)',
    hinglishMeaning:
      'Har waqt do choices hoti hain — abhi ka instant comfort ya future ka bada goal. Discipline wahi hai jo long-term goal ko jeetata hai.',
  },
  {
    id: 'q-51',
    category: 'wisdom',
    text: 'A smooth sea never made a skilled sailor.',
    author: 'Franklin D. Roosevelt',
    hinglishMeaning:
      'Aasaan din aapko comfortable banate hain, par mushkil aur unpredictable phases hi aapko sharp, mature aur strong banate hain.',
  },
  {
    id: 'q-52',
    category: 'wisdom',
    text: 'Do the difficult things while they are easy and do the great things while they are small.',
    author: 'Lao Tzu',
    hinglishMeaning:
      'Bade goals ek din mein nahi bante — chhote daily steps aur time par liya gaya action hi badi success ki neev rakhta hai.',
  },
  {
    id: 'q-53',
    category: 'wisdom',
    text: 'You have the right to work, but never to the fruit of work.',
    author: 'Bhagavad Gita',
    hinglishMeaning:
      'Aapka poora focus apne effort, skill aur honesty par hona chahiye. Result ki tension chhodkar kaam karoge toh best output apne aap aayega.',
  },
  {
    id: 'q-54',
    category: 'wisdom',
    text: 'Fall seven times, stand up eight.',
    author: 'Japanese Proverb',
    hinglishMeaning:
      'Galti hona ya girna normal hai — asli farak isse padta hai ki aap har baar kuch seekh kar phir se uthne ki himmat rakhte ho ya nahi.',
  },
  {
    id: 'q-55',
    category: 'wisdom',
    text: 'Silence is sometimes the best answer.',
    author: 'Dalai Lama',
    hinglishMeaning:
      'Har argument jeetna ya har baat ka jawab dena zaroori nahi hota. Kabhi-kabhi shant rehna hi sabse smart aur peaceful response hota hai.',
  },
  {
    id: 'q-56',
    category: 'wisdom',
    text: 'Comparison is the thief of joy.',
    author: 'Theodore Roosevelt',
    hinglishMeaning:
      'Dusron ke highlight reel se apni journey compare karoge toh apni progress kabhi dikhai nahi degi. Apna competition bas kal wale khud se rakho.',
  },
  {
    id: 'q-57',
    category: 'wisdom',
    text: 'The best time to plant a tree was 20 years ago. The second best time is now.',
    author: 'Chinese Proverb',
    hinglishMeaning:
      'Late start hone ka regret karne se koi fayda nahi. Jo habit, skill ya dream aaj shuru karoge, uska fruit future mein zaroor milega.',
  },
  {
    id: 'q-58',
    category: 'wisdom',
    text: 'A wise person learns from the mistakes of others; a fool learns only from his own.',
    author: 'Otto von Bismarck (attributed)',
    hinglishMeaning:
      'Har galti khud karke seekhne ki zaroorat nahi hoti — observe karo, suno, aur dusron ke experiences se smart decisions lo.',
  },
  {
    id: 'q-59',
    category: 'wisdom',
    text: 'Peace comes from within. Do not seek it without.',
    author: 'Gautama Buddha',
    hinglishMeaning:
      'Sukoon kisi nayi cheez, jagah ya insaan mein nahi chhupa hota — jab mind calm aur grateful hota hai, tab peace andar se milti hai.',
  },
  {
    id: 'q-60',
    category: 'wisdom',
    text: 'One day or day one. You decide.',
    author: 'Anonymous',
    hinglishMeaning:
      '"Kal se pakka" kehkar hum saal nikaal dete hain. Ek decision abhi lo — ya toh wait karte raho ya aaj ko Day One bana do.',
  },
]
