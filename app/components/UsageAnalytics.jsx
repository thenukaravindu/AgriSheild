'use client';
import { useMemo } from 'react';

export default function UsageAnalytics({ lang = 'si', logs }) {
  const t = {
    si: {
      title: "ඖෂධ භාවිත විශ්ලේෂණය",
      subtitle: "ප්‍රතිජීවක භාවිත වාර ගණන සහ ප්‍රවණතා",
      drugUsage: "ඖෂධ භාවිත වාර ගණන",
      animalUsage: "සත්ව වර්ගය අනුව භාවිතය",
      amrRiskTitle: "⚠️ AMR අවදානම් තක්සේරුව",
      amrRiskLow: "ප්‍රශස්ත මට්ටමක පවතී. ගොවිපළේ ප්‍රතිජීවක භාවිත වාර ගණන සීමිත බැවින් AMR අවදානම අවමයි.",
      amrRiskMedium: "මධ්‍යම අවදානමකි. සමහර ඖෂධ කිහිප වරක් භාවිත කර ඇත. භාවිතය අවම කර ස්වභාවික විකල්ප සලකා බලන්න.",
      amrRiskHigh: "ඉහළ අවදානමකි! එක් ඖෂධයක් වාර 3 කට වඩා භාවිත කර ඇත. මෙය ක්ෂුද්‍ර ජීවී ප්‍රතිරෝධය (AMR) ඇති වීමට ප්‍රධාන හේතුවක් විය හැක.",
      noData: "විශ්ලේෂණය කිරීමට ප්‍රමාණවත් දත්ත නොමැත. කරුණාකර ප්‍රතිකාර සටහන් ඇතුළත් කරන්න.",
      poultry: "කුකුළු පාලනය",
      dairy: "ගව පාලනය",
      times: "වාර"
    },
    en: {
      title: "Usage Analytics & Trends",
      subtitle: "Antibiotic treatment frequencies & patterns",
      drugUsage: "Antibiotic Log Frequencies",
      animalUsage: "Usage by Animal Type",
      amrRiskTitle: "⚠️ AMR Risk Assessment",
      amrRiskLow: "Stewardship is optimal. Minimal antibiotic usage detected, keeping the AMR risk low.",
      amrRiskMedium: "Moderate AMR Risk. Certain antibiotics are being reused. Consider transitioning to natural alternatives.",
      amrRiskHigh: "High AMR Risk Warning! Specific antibiotics have been logged more than 3 times. Risk of resistance is highly elevated.",
      noData: "Insufficient logs to generate analytics. Please add treatment logs first.",
      poultry: "Poultry",
      dairy: "Dairy",
      times: "times"
    }
  };

  const text = t[lang] || t['si'];

  const { chartData, animalStats, riskAssessment } = useMemo(() => {
    if (!logs || logs.length === 0) {
      return {
        chartData: [],
        animalStats: { poultry: 0, dairy: 0 },
        riskAssessment: 'low',
      };
    }

    const counts = {};
    let poultryCount = 0;
    let dairyCount = 0;

    logs.forEach(log => {
      const name = lang === 'si' && log.antibiotics_master?.drug_name_si
        ? log.antibiotics_master.drug_name_si
        : log.antibiotics_master?.drug_name_en || 'Unknown';

      counts[name] = (counts[name] || 0) + 1;

      if (log.animal_type === 'poultry') {
        poultryCount++;
      } else if (log.animal_type === 'dairy') {
        dairyCount++;
      }
    });

    const sortedData = Object.keys(counts)
      .map(name => ({ name, count: counts[name] }))
      .sort((a, b) => b.count - a.count);

    const maxUse = Math.max(...Object.values(counts));
    const risk = maxUse > 3 ? 'high' : maxUse > 1 ? 'medium' : 'low';

    return {
      chartData: sortedData,
      animalStats: { poultry: poultryCount, dairy: dairyCount },
      riskAssessment: risk,
    };
  }, [logs, lang]);

  if (logs.length === 0) {
    return null; // Don't render charts if no data exists
  }

  const maxVal = chartData.length > 0 ? Math.max(...chartData.map(d => d.count)) : 1;
  const totalAnimalCount = animalStats.poultry + animalStats.dairy || 1;
  const poultryPct = Math.round((animalStats.poultry / totalAnimalCount) * 100);
  const dairyPct = Math.round((animalStats.dairy / totalAnimalCount) * 100);

  return (
    <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-emerald-100 dark:border-slate-800 rounded-2xl shadow-xl p-6 transition-all duration-500 hover:shadow-2xl animate-fade-in-up">
      
      {/* Header */}
      <div className="flex items-center space-x-3 mb-6">
        <div className="p-3 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 rounded-xl">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M11 3.055A9.003 9.003 0 1020.945 13H11V3.055z"></path>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z"></path>
          </svg>
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-slate-100 transition-colors">{text.title}</h2>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold tracking-wider uppercase">{text.subtitle}</p>
        </div>
      </div>

      {/* Analytics Layout Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        
        {/* Drug Frequency Chart (7 columns) */}
        <div className="md:col-span-7 space-y-4">
          <h3 className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">{text.drugUsage}</h3>
          
          <div className="space-y-3.5">
            {chartData.map((d, index) => {
              const percentage = (d.count / maxVal) * 100;
              return (
                <div key={index} className="space-y-1 group">
                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-gray-700 dark:text-slate-300 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      {d.name}
                    </span>
                    <span className="text-gray-500 dark:text-slate-500">
                      {d.count} {text.times}
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-slate-800 rounded-full h-3.5 overflow-hidden border border-gray-200/20 dark:border-slate-700/20">
                    <div
                      style={{ width: `${percentage}%` }}
                      className="bg-gradient-to-r from-emerald-500 to-teal-400 dark:from-emerald-600 dark:to-teal-500 h-full rounded-full transition-all duration-1000 origin-left scale-x-100 shadow-md group-hover:brightness-110"
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Animal Split Distribution (5 columns) */}
        <div className="md:col-span-5 space-y-4 border-t md:border-t-0 md:border-l border-gray-100 dark:border-slate-800/80 pt-4 md:pt-0 md:pl-6">
          <h3 className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">{text.animalUsage}</h3>
          
          {/* Double Pill Segment chart */}
          <div className="space-y-4">
            <div className="w-full h-6 bg-gray-100 dark:bg-slate-800 rounded-xl overflow-hidden flex border border-gray-200/20 dark:border-slate-700/20">
              {animalStats.poultry > 0 && (
                <div
                  style={{ width: `${poultryPct}%` }}
                  className="bg-amber-500 hover:brightness-105 transition-all h-full"
                  title={`Poultry: ${poultryPct}%`}
                ></div>
              )}
              {animalStats.dairy > 0 && (
                <div
                  style={{ width: `${dairyPct}%` }}
                  className="bg-blue-500 hover:brightness-105 transition-all h-full"
                  title={`Dairy: ${dairyPct}%`}
                ></div>
              )}
            </div>

            {/* Legend */}
            <div className="space-y-2 text-xs font-bold">
              <div className="flex justify-between items-center p-2 rounded-lg bg-amber-50/50 dark:bg-amber-950/10 border border-amber-100/50 dark:border-amber-900/20">
                <span className="text-amber-800 dark:text-amber-400 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-amber-500 rounded-full"></span>
                  {text.poultry}
                </span>
                <span className="text-gray-500 dark:text-slate-400">{animalStats.poultry} ({poultryPct}%)</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded-lg bg-blue-50/50 dark:bg-blue-950/10 border border-blue-100/50 dark:border-blue-900/20">
                <span className="text-blue-800 dark:text-blue-400 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-blue-500 rounded-full"></span>
                  {text.dairy}
                </span>
                <span className="text-gray-500 dark:text-slate-400">{animalStats.dairy} ({dairyPct}%)</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Bottom: Dynamic AMR Risk Warning Box */}
      <div className={`mt-6 p-4 rounded-xl border transition-all text-xs flex flex-col space-y-1 ${
        riskAssessment === 'high'
          ? 'bg-rose-50/50 dark:bg-rose-950/10 border-rose-100 dark:border-rose-900/30 text-rose-800 dark:text-rose-300'
          : riskAssessment === 'medium'
          ? 'bg-amber-50/50 dark:bg-amber-950/10 border-amber-100 dark:border-amber-900/30 text-amber-800 dark:text-amber-300'
          : 'bg-emerald-50/50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-900/30 text-emerald-800 dark:text-emerald-300'
      }`}>
        <h4 className="font-extrabold flex items-center gap-1.5">
          {text.amrRiskTitle}
          <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase text-white ${
            riskAssessment === 'high' ? 'bg-rose-500 animate-pulse' : riskAssessment === 'medium' ? 'bg-amber-500' : 'bg-emerald-500'
          }`}>
            {riskAssessment === 'high' ? (lang === 'si' ? 'ඉහළ' : 'High') : riskAssessment === 'medium' ? (lang === 'si' ? 'මධ්‍යම' : 'Medium') : (lang === 'si' ? 'අඩු' : 'Low')}
          </span>
        </h4>
        <p className="leading-relaxed font-medium">
          {riskAssessment === 'high' ? text.amrRiskHigh : riskAssessment === 'medium' ? text.amrRiskMedium : text.amrRiskLow}
        </p>
      </div>

    </div>
  );
}
