'use client';
import { useState, useMemo } from 'react';
import { getLocalToday, isLogInWithdrawal } from '../lib/logUtils';

const FAQ_SI = [
  {
    q: 'ප්‍රතිජීවක ප්‍රතිරෝධය (AMR) යනු කුමක්ද?',
    a: 'ප්‍රතිජීවක ප්‍රතිරෝධය (Antimicrobial Resistance - AMR) යනු බැක්ටීරියා වැනි ක්ෂුද්‍ර ජීවීන් ඒවා විනාශ කිරීමට සාදන ලද ඖෂධවලට ඔරොත්තු දීමට පටන් ගැනීමයි. මෙයට ප්‍රධානතම හේතුව සතුන් සඳහා අධික ලෙස හෝ වැරදි ලෙස ප්‍රතිජීවක භාවිත කිරීමයි. මෙයින් සතුන්ගේ ශරීර තුළ බිහිවන ප්‍රතිරෝධී බැක්ටීරියා, ආහාර මාර්ගයෙන් මිනිසාට ද වැළඳිය හැක.'
  },
  {
    q: 'ආරක්ෂිත කාලය (Withdrawal Period) යනු කුමක්ද?',
    a: 'සතෙකුට අවසන් වරට ප්‍රතිජීවක ලබා දුන් දින සිට එම සත්වයාගේ මස්, කිරි හෝ බිත්තර මිනිස් පරිභෝජනය සඳහා වෙළඳපොළට මුදා හැරීමට පෙර බලා සිටිය යුතු ආරක්ෂිත කාලයයි. මෙම කාලය තුළ ඖෂධ සිරුරෙන් ඉවත් වන අතර, ආහාරවල ප්‍රතිජීවක ඉතිරි වීම (residues) වළක්වයි.'
  },
  {
    q: 'ප්‍රතිජීවක වෙනුවට ඇති සත්ව සෞඛ්‍ය විකල්ප මොනවාද?',
    a: '1. ජෛව ආරක්ෂණය (Biosecurity) ඉහළ නැංවීම.\n2. ප්‍රෝබයෝටික (Probiotics) සහ විටමින් භාවිතය.\n3. පිරිසිදු පානීය ජලය සහ පෝෂ්‍යදායී ආහාර ලබා දීම.\n4. සුදුළූණු, ඉඟුරු වැනි ස්වභාවික ප්‍රතිශක්තිකරණ වර්ධක සත්ව ආහාර සඳහා එක් කිරීම.'
  },
  {
    q: 'කිරි සහ බිත්තර සඳහා වෙනමම withdrawal දින ඇත්තේ ඇයි?',
    a: 'විවිධ ඖෂධ සත්ව සිරුරෙන් බැහැර වන ආකාරය වෙනස් වේ. සමහර ඖෂධ වැඩි වශයෙන් කිරිවලට හෝ බිත්තර කහ මදයට එකතු වේ. එබැවින් මස් සඳහා දින 14ක් වුවද, කිරි සඳහා දින 3ක් හෝ 5ක් වැනි වෙනස් කාලසීමාවන් නියම කර ඇත. මෙය ඉතා නිවැරදිව පිළිපැදිය යුතුය.'
  }
];

const FAQ_EN = [
  {
    q: 'What is Antimicrobial Resistance (AMR)?',
    a: 'Antimicrobial Resistance (AMR) occurs when bacteria and other microbes evolve to resist the drugs designed to kill them. This is primarily caused by misuse or overuse of antibiotics in livestock, creating resistant superbugs that can spread to humans via food chains.'
  },
  {
    q: 'What is a Veterinary Withdrawal Period?',
    a: 'A withdrawal period is the mandatory waiting time between the last dose of an antibiotic given to an animal and the point when its meat, milk, or eggs can be safely harvested for human consumption. This ensures no harmful drug residues remain in food.'
  },
  {
    q: 'What are some natural alternatives to antibiotics?',
    a: '1. Strict biosecurity measures.\n2. Using probiotics and vitamins to build animal gut health.\n3. Clean, chlorinated drinking water and nutritional feed.\n4. Adding natural immune-boosters like garlic or ginger extract to feed.'
  },
  {
    q: 'Why are there separate withdrawal days for milk and eggs?',
    a: 'Different drugs metabolize and exit organs differently. Some group in fatty tissues (meat), whereas others filter rapidly into breast milk or egg yolk. Thus, a drug might have a 14-day withdrawal for meat but only 3 days for milk.'
  }
];

export default function AiAdvisory({ lang = 'si', logs }) {
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [typing, setTyping] = useState(false);

  // Custom question states
  const [customQuestion, setCustomQuestion] = useState('');
  const [chatAnswer, setChatAnswer] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const t = {
    si: {
      title: "AgriShield AI උපදේශක",
      subtitle: "සජීවී AMR අවදානම් විශ්ලේෂණය",
      scoreLabel: "Stewardship ලකුණ",
      scoreSub: "ගොවිපළේ ආරක්ෂිත තත්ත්වය",
      riskLabel: "AMR අවදානම",
      riskSub: "ඖෂධ ශේෂයන්ගේ මට්ටම",
      adviceTitle: "💡 AI සජීවී උපදෙස්",
      adviceLow: "සියලුම සතුන් ආරක්ෂිත කාලසීමාවන්ගෙන් බාහිරව පවතී. කිරි, මස් හෝ බිත්තර අලෙවිය සම්පූර්ණයෙන්ම ආරක්ෂිතයි. ජෛව ආරක්ෂණ පියවර අඛණ්ඩව පවත්වා ගන්න!",
      adviceMedium: "අවධානය යොමු කරන්න! දැනට එක් සතෙකු ප්‍රතිකාර අවසන්ව ආරක්ෂිත කාල සීමාව පසු කරමින් සිටී. එම නිෂ්පාදන වෙළඳපොළට මුදා හැරීමෙන් වළකින්න.",
      adviceHigh: "අවදානම් තත්ත්වයකි! සතුන් කිහිප දෙනෙකුම තවමත් ඖෂධ ශේෂ කාලසීමාවන් (withdrawal periods) පසු කරමින් සිටී. මෙම සතුන්ගෙන් ලබාගන්නා ද්‍රව්‍ය අලෙවි කිරීම සපුරා තහනම්ය.",
      faqTitle: "නිතර අසන ප්‍රශ්න (Gemini සක්‍රීයයි)",
      chatLabel: "AI උපදේශකගෙන් සෘජුව ප්‍රශ්නයක් අසන්න",
      chatPlaceholder: "e.g., Amoxicillin භාවිතයෙන් පසු බිත්තර කන්න පුළුවන්ද?",
      chatResponseTitle: "🤖 AI පිළිතුර:",
      analyzing: "විශ්ලේෂණය කරමින් පවතී...",
      customError: "කරුණාකර නැවත උත්සාහ කරන්න. Gemini API දෝෂයකි.",
      connectionError: "සබැඳිය දෝෂ සහිතයි. කරුණාකර ජාල සම්බන්ධතාවය පරීක්ෂා කරන්න.",
      riskLow: "අඩුයි",
      riskMedium: "මධ්‍යම",
      riskHigh: "ඉහළයි"
    },
    en: {
      title: "AgriShield AI Advisor",
      subtitle: "Real-Time AMR Insights",
      scoreLabel: "Stewardship Score",
      scoreSub: "Farm Safety Rating",
      riskLabel: "AMR Risk Level",
      riskSub: "Active Residual Alert",
      adviceTitle: "💡 AI Live Advice",
      adviceLow: "All animals are outside the withdrawal periods. Harvesting or selling milk, meat, or eggs is fully safe. Maintain bio-security measures!",
      adviceMedium: "Caution! An animal is currently in its withdrawal period. Do not harvest or sell its products until the safety period ends.",
      adviceHigh: "High Risk! Multiple animals are in their active withdrawal periods. Selling or consuming their products is strictly prohibited.",
      faqTitle: "Frequently Asked Questions (Gemini Powered)",
      chatLabel: "Ask a Custom Question to AI Advisor",
      chatPlaceholder: "e.g., Can we eat eggs after treating chickens with Amoxicillin?",
      chatResponseTitle: "🤖 AI Response:",
      analyzing: "Analyzing...",
      customError: "Please try again. Gemini API error.",
      connectionError: "Connection failed. Please check your network.",
      riskLow: "Low",
      riskMedium: "Medium",
      riskHigh: "High"
    }
  };

  const text = t[lang] || t['si'];
  const faqList = lang === 'si' ? FAQ_SI : FAQ_EN;

  const { stewardshipScore, riskLevel } = useMemo(() => {
    if (!logs || logs.length === 0) {
      return { stewardshipScore: 'A+', riskLevel: 'Low' };
    }
    const today = getLocalToday();
    const activeWarnings = logs.filter(log => isLogInWithdrawal(log, today)).length;
    if (activeWarnings === 0) return { stewardshipScore: 'A', riskLevel: 'Low' };
    if (activeWarnings === 1) return { stewardshipScore: 'B', riskLevel: 'Medium' };
    return { stewardshipScore: 'C', riskLevel: 'High' };
  }, [logs]);

  // Run typing animation effect
  const animateText = (fullText) => {
    setTypedAnswer('');
    setTyping(true);
    let i = 0;
    const interval = setInterval(() => {
      if (i < fullText.length) {
        setTypedAnswer((prev) => prev + fullText.charAt(i));
        i++;
      } else {
        clearInterval(interval);
        setTyping(false);
      }
    }, 10);
  };

  const handleQuestionClick = async (index) => {
    if (activeQuestion === index) {
      setActiveQuestion(null);
      setTypedAnswer('');
      return;
    }
    setActiveQuestion(index);
    setTypedAnswer(lang === 'si' ? 'AI උපදේශක විශ්ලේෂණය කරමින් පවතී...' : 'AI is analyzing...');
    setTyping(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: faqList[index].q, logs, lang })
      });
      const data = await res.json();
      if (data.reply) {
        animateText(data.reply);
      } else {
        animateText(faqList[index].a); // fallback
      }
    } catch (e) {
      animateText(faqList[index].a); // fallback on network error
    }
  };

  const handleCustomQuestionSubmit = async (e) => {
    e.preventDefault();
    if (!customQuestion.trim()) return;
    setChatLoading(true);
    setChatAnswer(lang === 'si' ? 'ප්‍රශ්නය විශ්ලේෂණය කරමින් පවතී. කරුණාකර රැඳී සිටින්න...' : 'Analyzing question, please wait...');
    setActiveQuestion(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: customQuestion, logs, lang })
      });
      const data = await res.json();
      if (data.reply) {
        setChatAnswer(data.reply);
      } else {
        setChatAnswer(text.customError);
      }
    } catch (error) {
      setChatAnswer(text.connectionError);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-emerald-100 dark:border-slate-800 rounded-2xl shadow-xl p-6 transition-all duration-500 hover:shadow-2xl">
      <div className="flex items-center space-x-3 mb-6">
        <div className="p-3 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 rounded-xl animate-pulse">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
          </svg>
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-slate-100 transition-colors">{text.title}</h2>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold tracking-wider uppercase">{text.subtitle}</p>
        </div>
      </div>

      {/* Advisory Metric Badge Cards */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/10 dark:to-teal-950/10 border border-emerald-100/50 dark:border-slate-800/50 flex flex-col items-center justify-center text-center">
          <span className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase">{text.scoreLabel}</span>
          <span className={`text-3xl font-extrabold mt-1 tracking-tight ${
            stewardshipScore.startsWith('A') ? 'text-emerald-600' : stewardshipScore.startsWith('B') ? 'text-amber-500' : 'text-rose-500'
          }`}>
            {stewardshipScore}
          </span>
          <span className="text-[10px] text-gray-400 dark:text-slate-500 mt-1">{text.scoreSub}</span>
        </div>
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/10 dark:to-teal-950/10 border border-emerald-100/50 dark:border-slate-800/50 flex flex-col items-center justify-center text-center">
          <span className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase">{text.riskLabel}</span>
          <span className={`text-sm font-bold mt-2 px-3 py-0.5 rounded-full text-white shadow-sm ${
            riskLevel === 'Low' ? 'bg-emerald-500' : riskLevel === 'Medium' ? 'bg-amber-500' : 'bg-rose-500 animate-pulse'
          }`}>
            {riskLevel === 'Low' ? text.riskLow : riskLevel === 'Medium' ? text.riskMedium : text.riskHigh}
          </span>
          <span className="text-[10px] text-gray-400 dark:text-slate-500 mt-2">{text.riskSub}</span>
        </div>
      </div>

      {/* Dynamic Recommendation Panel */}
      <div className="mb-6 p-4 rounded-xl bg-emerald-950 dark:bg-slate-800 text-emerald-100/90 dark:text-slate-200 text-sm space-y-2 relative overflow-hidden shadow-inner border dark:border-slate-700">
        <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-700/20 rounded-full blur-2xl transform translate-x-6 -translate-y-6"></div>
        <h4 className="font-bold flex items-center text-emerald-400 dark:text-emerald-300">
          {text.adviceTitle}
        </h4>
        <p className="leading-relaxed text-xs text-slate-200 dark:text-slate-200">
          {riskLevel === 'Low' ? text.adviceLow : riskLevel === 'Medium' ? text.adviceMedium : text.adviceHigh}
        </p>
      </div>

      {/* Q&A Section */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-gray-700 dark:text-slate-300 flex items-center">
          <svg className="w-4 h-4 mr-1.5 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          {text.faqTitle}
        </h3>
        <div className="space-y-2">
          {faqList.map((qa, index) => (
            <div key={index} className="border border-gray-100 dark:border-slate-800 rounded-lg overflow-hidden transition-all duration-300">
              <button
                onClick={() => handleQuestionClick(index)}
                className={`w-full text-left p-3 text-xs font-semibold flex justify-between items-center transition-all ${
                  activeQuestion === index 
                    ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300' 
                    : 'bg-gray-50/50 dark:bg-slate-800/40 text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 hover:border-gray-200 dark:hover:border-slate-700'
                }`}
              >
                <span>{qa.q}</span>
                <svg
                  className={`w-4 h-4 transform transition-transform duration-300 ${activeQuestion === index ? 'rotate-180 text-emerald-600 dark:text-emerald-400' : 'text-gray-400'}`}
                  fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7"></path>
                </svg>
              </button>
              {activeQuestion === index && (
                <div className="p-3 bg-white dark:bg-slate-900 text-xs text-gray-600 dark:text-slate-300 border-t border-emerald-50 dark:border-slate-800 leading-relaxed min-h-[50px] relative whitespace-pre-line">
                  <p>{typedAnswer}</p>
                  {typing && (
                    <span className="inline-block w-1.5 h-3 bg-emerald-500 ml-1 animate-pulse"></span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Custom Question Form */}
        <div className="pt-2 border-t border-gray-100 dark:border-slate-800/50">
          <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-2">{text.chatLabel}</label>
          <form onSubmit={handleCustomQuestionSubmit} className="flex gap-2">
            <input
              type="text"
              required
              placeholder={text.chatPlaceholder}
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              className="flex-1 px-3 py-2 bg-gray-50 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-gray-700 dark:text-slate-200 transition-all placeholder-gray-400"
            />
            <button
              type="submit"
              disabled={chatLoading}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-all shadow-md hover:shadow-emerald-600/20 flex items-center justify-center animate-fade-in-up"
            >
              {chatLoading ? (
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <svg className="w-4 h-4 transform rotate-45" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path>
                </svg>
              )}
            </button>
          </form>

          {/* Custom Answer Panel */}
          {chatAnswer && (
            <div className="mt-4 p-4 bg-emerald-50/50 dark:bg-slate-800/50 border border-emerald-100/50 dark:border-slate-800 rounded-xl text-xs text-gray-700 dark:text-slate-200 leading-relaxed whitespace-pre-line relative overflow-hidden transition-all animate-fade-in-up">
              <div className="font-bold text-emerald-700 dark:text-emerald-400 mb-1.5 flex items-center gap-1.5">
                <span>{text.chatResponseTitle}</span>
                {chatLoading && <span className="text-[10px] text-gray-400 font-normal">{text.analyzing}</span>}
              </div>
              <p>{chatAnswer}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
