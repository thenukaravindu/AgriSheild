'use client';
import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { getLocalToday, getSafeDate, isLogInWithdrawal, parseLogMetadata } from '../lib/logUtils';

export default function WithdrawalTracker({ lang = 'si', logs, loading, onLogDeleted }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAnimal, setFilterAnimal] = useState('all');

  const t = {
    si: {
      loading: "දත්ත ලෝඩ් වෙමින් පවතී...",
      totalLogs: "මුළු සටහන්",
      dangerLogs: "අලෙවිය තහනම්",
      safeLogs: "ආරක්ෂිතයි",
      title: "වත්මන් සටහන් සහ අවදානම් මට්ටම",
      searchPlaceholder: "ඖෂධය හෝ Tag ID සොයන්න...",
      allAnimals: "සියලුම සතුන්",
      poultry: "කුකුළු පාලනය",
      dairy: "ගව පාලනය",
      thAnimal: "සත්වයා / Tag",
      thDrug: "ඖෂධය",
      thEndDate: "ප්‍රතිකාර අවසානය",
      thSafety: "නිෂ්පාදන ආරක්ෂාව",
      thAction: "ක්‍රියාමාර්ග",
      confirmDelete: "මෙම සටහන ඉවත් කිරීමට අවශ්‍ය බව තහවුරු කරන්න?",
      deleteFailed: "ඉවත් කිරීම අසාර්ථකයි: ",
      noLogs: "සටහන් කිසිවක් සොයාගත නොහැක.",
      lblMeat: "🥩 මස්:",
      lblMilk: "🥛 කිරි:",
      lblEggs: "🥚 බිත්තර:",
      badgeSafe: "ආරක්ෂිතයි",
      badgeWait: "රැඳෙන්න"
    },
    en: {
      loading: "Loading logs...",
      totalLogs: "Total Logs",
      dangerLogs: "Danger (Wait)",
      safeLogs: "Safe to Harvest",
      title: "Treatment Logs & Safety Status",
      searchPlaceholder: "Search drug or Tag ID...",
      allAnimals: "All Animals",
      poultry: "Poultry",
      dairy: "Dairy",
      thAnimal: "Animal / Tag",
      thDrug: "Drug",
      thEndDate: "End Date",
      thSafety: "Safety Metrics",
      thAction: "Action",
      confirmDelete: "Are you sure you want to delete this log?",
      deleteFailed: "Delete failed: ",
      noLogs: "No treatment logs found.",
      lblMeat: "🥩 Meat:",
      lblMilk: "🥛 Milk:",
      lblEggs: "🥚 Eggs:",
      badgeSafe: "Safe",
      badgeWait: "Wait"
    }
  };

  const text = t[lang] || t['si'];

  const handleDelete = async (id) => {
    if (confirm(text.confirmDelete)) {
      const { error } = await supabase.from('antibiotic_logs').delete().eq('id', id);
      if (!error) {
        if (onLogDeleted) onLogDeleted();
      } else {
        alert(text.deleteFailed + error.message);
      }
    }
  };

  const getSafetyStatus = (endDateStr, withdrawalDays) => {
    if (withdrawalDays === undefined || withdrawalDays === null) return { dateStr: 'N/A', isSafe: true };
    const safeDate = getSafeDate(endDateStr, withdrawalDays);
    if (!safeDate) return { dateStr: 'N/A', isSafe: true };
    const today = getLocalToday();
    return { 
      dateStr: safeDate.toLocaleDateString(lang === 'si' ? 'si-LK' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }), 
      isSafe: today >= safeDate 
    };
  };

  const getStats = () => {
    const today = getLocalToday();
    let total = logs.length;
    let safeCount = 0;
    let warningCount = 0;

    logs.forEach(log => {
      if (isLogInWithdrawal(log, today)) {
        warningCount++;
      } else {
        safeCount++;
      }
    });

    return { total, safeCount, warningCount };
  };

  const { total, safeCount, warningCount } = getStats();

  const filteredLogs = logs.filter(log => {
    const drugName = (log.antibiotics_master?.drug_name_en || '').toLowerCase();
    const drugNameSi = (log.antibiotics_master?.drug_name_si || '').toLowerCase();
    
    // Parse tag, dosage, and owner
    const { tagId, owner } = parseLogMetadata(log);
    const tagLower = (tagId || '').toLowerCase();
    const ownerLower = (owner || '').toLowerCase();
    
    const query = searchTerm.toLowerCase();
    const matchesSearch = 
      drugName.includes(query) || 
      drugNameSi.includes(query) || 
      tagLower.includes(query) ||
      ownerLower.includes(query);
      
    const matchesAnimal = filterAnimal === 'all' || log.animal_type === filterAnimal;
    return matchesSearch && matchesAnimal;
  });

  if (loading && logs.length === 0) {
    return (
      <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-emerald-100 dark:border-slate-800 rounded-2xl shadow-xl p-8 flex flex-col items-center justify-center space-y-4">
        <svg className="animate-spin h-8 w-8 text-emerald-600 dark:text-emerald-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <p className="text-sm font-semibold text-gray-500 dark:text-slate-400">{text.loading}</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-fade-in-up">
      {/* Mini Stats Dashboard */}
      <div className="grid grid-cols-3 gap-3">
        {/* Total Card */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-emerald-100/50 dark:border-slate-800/50 rounded-xl p-3 shadow-md flex flex-col justify-between transition-all">
          <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase">{text.totalLogs}</span>
          <div className="flex justify-between items-baseline mt-1">
            <span className="text-2xl font-black text-gray-700 dark:text-slate-100">{total}</span>
            <span className="text-xs text-gray-400 dark:text-slate-500 font-bold">{lang === 'si' ? 'සටහන්' : 'logs'}</span>
          </div>
        </div>
        
        {/* Danger Card */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-red-100/50 dark:border-red-950/30 rounded-xl p-3 shadow-md flex flex-col justify-between transition-all">
          <span className="text-[10px] font-bold text-red-500 dark:text-red-400 uppercase">{text.dangerLogs}</span>
          <div className="flex justify-between items-baseline mt-1">
            <span className="text-2xl font-black text-red-600 dark:text-red-400">{warningCount}</span>
            <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-ping"></span>
          </div>
        </div>

        {/* Safe Card */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-emerald-100/50 dark:border-emerald-950/30 rounded-xl p-3 shadow-md flex flex-col justify-between transition-all">
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">{text.safeLogs}</span>
          <div className="flex justify-between items-baseline mt-1">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{safeCount}</span>
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></span>
          </div>
        </div>
      </div>

      {/* Main List Box */}
      <div className="w-full p-6 bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-emerald-100 dark:border-slate-800 rounded-2xl shadow-xl space-y-4 transition-all">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <h2 className="text-lg font-bold text-gray-800 dark:text-slate-100">{text.title}</h2>
          
          {/* Quick Filters */}
          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <input
              type="text"
              placeholder={text.searchPlaceholder}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-3 py-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-gray-700 dark:text-slate-200 w-full sm:w-44 transition-all"
            />
            <select
              value={filterAnimal}
              onChange={(e) => setFilterAnimal(e.target.value)}
              className="px-2 py-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-gray-600 dark:text-slate-300 font-semibold"
            >
              <option value="all">{text.allAnimals}</option>
              <option value="poultry">{text.poultry}</option>
              <option value="dairy">{text.dairy}</option>
            </select>
          </div>
        </div>

        {/* Desktop and Mobile list view */}
        <div className="overflow-hidden rounded-xl border border-gray-50 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-800/80 border-b border-gray-100 dark:border-slate-800 text-gray-500 dark:text-slate-400 font-bold">
                  <th className="p-3">{text.thAnimal}</th>
                  <th className="p-3">{text.thDrug}</th>
                  <th className="p-3">{text.thEndDate}</th>
                  <th className="p-3">{text.thSafety}</th>
                  <th className="p-3 text-right">{text.thAction}</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  const isPoultry = log.animal_type === 'poultry';
                  
                  const meatSafety = getSafetyStatus(log.treatment_end_date, log.antibiotics_master?.withdrawal_days_meat || 0);
                  const milkSafety = isPoultry ? null : getSafetyStatus(log.treatment_end_date, log.antibiotics_master?.withdrawal_days_milk || 0);
                  const eggsSafety = isPoultry ? getSafetyStatus(log.treatment_end_date, log.antibiotics_master?.withdrawal_days_eggs || 0) : null;

                  const { dosage, tagId, owner } = parseLogMetadata(log);

                  return (
                    <tr key={log.id} className="border-b border-gray-50 dark:border-slate-800 hover:bg-gray-50/50 dark:hover:bg-slate-800/40 transition-colors text-gray-600 dark:text-slate-300">
                      <td className="p-3 font-semibold capitalize">
                        <div className="flex flex-col space-y-1.5 items-start">
                          {isPoultry ? (
                            <span className="p-1 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 rounded-md text-[10px] font-bold">
                              {lang === 'si' ? '🐔 කුකුළු' : '🐔 Poultry'}
                            </span>
                          ) : (
                            <span className="p-1 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 rounded-md text-[10px] font-bold">
                              {lang === 'si' ? '🐄 ගව' : '🐄 Dairy'}
                            </span>
                          )}
                          <div className="flex flex-wrap gap-1 items-center">
                            {tagId && (
                              <span className="px-1.5 py-0.5 bg-gray-100/80 dark:bg-slate-800/80 text-gray-600 dark:text-slate-300 rounded border border-gray-200/40 dark:border-slate-700/40 text-[9px] font-black tracking-wider uppercase">
                                #{tagId}
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 bg-emerald-50/80 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 rounded border border-emerald-100/30 dark:border-emerald-900/30 text-[9px] font-bold flex items-center gap-0.5">
                              👤 {owner.replace('Farmer ', '')}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 font-medium">
                        <div className="font-semibold text-gray-800 dark:text-slate-100">
                          {log.antibiotics_master?.drug_name_en}
                        </div>
                        {log.antibiotics_master?.drug_name_si && (
                          <div className="text-[10px] text-gray-400 dark:text-slate-500">
                            {log.antibiotics_master?.drug_name_si} ({dosage})
                          </div>
                        )}
                      </td>
                      <td className="p-3 font-medium text-gray-500 dark:text-slate-400">{log.treatment_end_date}</td>
                      <td className="p-3 space-y-2">
                        {/* Meat Safety Pill */}
                        <div className="flex items-center justify-between space-x-4 max-w-[240px]">
                          <span className="font-bold text-[10px] text-gray-400 dark:text-slate-500">{text.lblMeat}</span>
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[10px] text-gray-500 dark:text-slate-400 font-semibold">{meatSafety.dateStr}</span>
                            {meatSafety.isSafe ? (
                              <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide animate-glow-green">{text.badgeSafe}</span>
                            ) : (
                              <span className="bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide animate-glow-red animate-pulse">{text.badgeWait}</span>
                            )}
                          </div>
                        </div>

                        {/* Milk Safety Pill (For Dairy) */}
                        {milkSafety && (
                          <div className="flex items-center justify-between space-x-4 max-w-[240px]">
                            <span className="font-bold text-[10px] text-gray-400 dark:text-slate-500">{text.lblMilk}</span>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-[10px] text-gray-500 dark:text-slate-400 font-semibold">{milkSafety.dateStr}</span>
                              {milkSafety.isSafe ? (
                                <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide">{text.badgeSafe}</span>
                              ) : (
                                <span className="bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide animate-pulse">{text.badgeWait}</span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Eggs Safety Pill (For Poultry) */}
                        {eggsSafety && (
                          <div className="flex items-center justify-between space-x-4 max-w-[240px]">
                            <span className="font-bold text-[10px] text-gray-400 dark:text-slate-500">{text.lblEggs}</span>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-[10px] text-gray-500 dark:text-slate-400 font-semibold">{eggsSafety.dateStr}</span>
                              {eggsSafety.isSafe ? (
                                <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide">{text.badgeSafe}</span>
                              ) : (
                                <span className="bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide animate-pulse">{text.badgeWait}</span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleDelete(log.id)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer transition-all"
                          title="Delete log"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                          </svg>
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan="5" className="p-8 text-center text-gray-400 dark:text-slate-500 font-semibold text-xs">
                      {text.noLogs}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
