// The story in Egyptian Arabic: puts the words of story-ar.json into the scenes of story.json,
// and translates the buttons and the little speech bubbles.
import AR from './story-ar.json';

const NAMES = { Narrator: 'الراوي', 'Titi Sherry': 'تيتي شيري', Bakkar: 'بكار', Snohy: 'سنوحي', Fatota: 'فطوطة', Everyone: 'كلهم' };
const WORDS = {
  ...NAMES,
  // buttons
  'Story Time': 'وقت الحكاية', 'The Little Heroes Club': 'نادي الأبطال الصغيرين', 'The Quiz': 'الأسئلة', '◀ Back': 'رجوع ▶', '▶ Start the story': 'ابدأ الحكاية ◀', Next: 'التالي',
  'Read it again': 'اقرأ تاني', 'First Aid Hero': 'بطل الإسعافات الأولية', 'Stay calm! Get help! Be a hero!': 'خليك هادي! اطلب مساعدة! خليك بطل!', 'Story list': 'قائمة الحكاية', Menu: 'القائمة', Hero: 'البطل', You: 'انت', 'You!': 'انت!',
  // speech bubbles
  'Wow!': 'الله!', 'Oops!': 'أوبا!', Family: 'الأهل', Neighbours: 'الجيران', Friends: 'الأصحاب', 'Sniff…': 'إهئ…', '?': '؟', 'HELP!': 'الحقونا!', "I'm coming!": 'جاية حالاً!', '🧒 My name is Snohy': '🧒 أنا اسمي سنوحي',
  '📍 The school garden': '📍 جنينة المدرسة', '🤕 A child is hurt': '🤕 في طفل متعوّر', 'I will fetch him!': 'أنا هنادي عليه!', 'I will stay': 'أنا هفضل معاه', '💥 CRASH!': '💥 بوم!', 'Tell me!': 'قولولي!', '📍 School garden': '📍 جنينة المدرسة',
  '✋ Stay back!': '✋ خليك بعيد!', 'Oh no!': 'يا خبر!', 'Achoo!': 'هاتشي!', '🚫 No blowing': '🚫 ماتنفّش', '🚫 No picking': '🚫 ماتلعبش فيها', 'Cough! Cough!': 'كح! كح!', 'Keep coughing!': 'كمّل كحة!', 'I can breathe!': 'أنا بتنفس!',
  'Grown-ups only': 'للكبار بس', '🚫 Hot!': '🚫 سخن!', '20 minutes': '٢٠ دقيقة', 'Bonk!': 'بوم!', 'Ice in a towel': 'تلج في فوطة', '🚫 Not on skin': '🚫 مش على الجلد', '👩‍⚕️ Doctor': '👩‍⚕️ الدكتورة',
};
export const arabic = (text) => WORDS[text] ?? text;

const written = (text) => text.replace(/\{([^|{}]*)\|[^{}]*\}/g, '$1'); // {written|spoken}
export function arabicStory(story) {
  return {
    note: AR.note,
    missions: story.missions.map((m, i) => ({ ...m, title: AR.missions[i].title, lines: m.lines.map((l, n) => ({ ...l, text: written(AR.missions[i].lines[n]) })) })),
    quiz: AR.quiz.map((q) => ({ ...q, options: q.options.map(written) })),
  };
}
