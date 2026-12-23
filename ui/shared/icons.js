// Emoji shown beside words that name something you can picture.
const GROUPS = {
  '❤️': 'love heart hearts loving lover pyaar pyar ishq dil mohabbat', '💔': 'heartbreak heartbroken broken', '🔥': 'fire flame flames burn burning burns lit aag',
  '🌧️': 'rain raining rainy baarish barish', '⛈️': 'storm thunder lightning', '☀️': 'sun sunshine sunny sunlight suraj', '🌙': 'moon moonlight midnight chaand chand', '⭐': 'star stars starlight sitara',
  '🌊': 'ocean sea wave waves water', '🌅': 'morning sunrise dawn sunset subah', '🌃': 'night nights tonight raat', '🏙️': 'city town downtown', '🪟': 'window windows', '🚪': 'door doors',
  '🏠': 'home house ghar', '🚗': 'car cars drive driving ride', '🛣️': 'road highway street streets', '✈️': 'plane airplane fly flying flight', '🚀': 'rocket', '🚂': 'train',
  '💃': 'dance dancing dancer dances naach', '🎶': 'music song songs melody sing singing', '🎸': 'guitar', '🥁': 'drum drums beat', '🎹': 'piano', '🎤': 'microphone mic', '📻': 'radio',
  '👀': 'eyes eye look looking see aankhein', '👋': 'goodbye bye wave', '🤝': 'hand hands together', '💋': 'kiss kisses lips', '😢': 'cry crying tears tear', '😊': 'smile smiling happy', '😴': 'sleep sleeping asleep', '💭': 'dream dreams dreaming khwab sapna',
  '💎': 'diamond diamonds', '🏆': 'gold golden champion', '💰': 'money cash rich paisa', '👑': 'king queen crown', '💍': 'ring marry', '🌹': 'rose roses', '🌸': 'flower flowers', '🌳': 'tree trees', '🍂': 'autumn leaves', '❄️': 'snow winter ice cold', '🌈': 'rainbow',
  '🐺': 'wolf wolves', '🦋': 'butterfly butterflies', '🐦': 'bird birds wings', '🦁': 'lion', '🐍': 'snake', '👻': 'ghost ghosts', '👼': 'angel angels', '😈': 'devil demon demons', '☕': 'coffee', '🍷': 'wine drunk drink', '🍾': 'champagne',
  '📞': 'phone call calling', '💌': 'letter letters', '📸': 'photo picture photograph', '⏰': 'clock time hour hours', '⏳': 'waiting wait forever', '🔑': 'key keys', '⚡': 'electric power', '🌍': 'world earth duniya', '⛰️': 'mountain mountains', '🏃': 'run running', '🧊': 'frozen freeze', '💡': 'light lights', '🎉': 'party', '🗡️': 'knife sword', '🩸': 'blood', '🕊️': 'peace free freedom', '🤫': 'whisper secret secrets quiet', '🗼': 'paris', '🌴': 'paradise island', '🏖️': 'beach summer',
};
const INDEX = new Map();
for (const [icon, words] of Object.entries(GROUPS)) for (const w of words.split(' ')) if (!INDEX.has(w)) INDEX.set(w, icon);
export function iconFor(word) {
  const w = word.toLowerCase().replace(/[’']s$/, '').replace(/[^\p{L}\p{M}]/gu, '');
  return INDEX.get(w) || null;
}
