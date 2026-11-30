'use client';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from './lib/supabaseClient';
import AntibioticForm from './components/AntibioticForm';
import UsageAnalytics from './components/UsageAnalytics';
import WithdrawalTracker from './components/WithdrawalTracker';
import AiAdvisory from './components/AiAdvisory';
import LoginPortal from './components/LoginPortal';
import VetAdvisoryHub from './components/VetAdvisoryHub';
import { DEMO_ACCOUNTS } from './lib/demoAccounts';
import { FALLBACK_DB_USER_ID, isValidUuid, isVetRole, normalizeRole, parseLogMetadata } from './lib/logUtils';

export default function Home() {
  const [profile, setProfile] = useState(null);
  const [logs, setLogs] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('all'); // Holds virtual owner full_name or 'all'
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [theme, setTheme] = useState('light');
  const [lang, setLang] = useState('si'); // Default to Sinhala
  const [databaseProfileId, setDatabaseProfileId] = useState('');
  const [dbProfileIds, setDbProfileIds] = useState([]);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [vets, setVets] = useState([]);

  // Fetch dashboard logs and profiles
  const fetchDashboardData = useCallback(async (activeProfile) => {
    setLoading(true);
    try {
      const { data: dbProfiles, error: profErr } = await supabase.from('profiles').select('*');
      const liveProfiles = (!profErr && dbProfiles) ? dbProfiles : [];
      setDbProfileIds(liveProfiles.map(p => p.id));

      const mergedProfiles = [...liveProfiles];
      for (const demo of DEMO_ACCOUNTS) {
        const exists = mergedProfiles.some(p => p.id === demo.id || p.full_name === demo.full_name);
        if (!exists) mergedProfiles.push(demo);
      }

      const allFarmers = mergedProfiles
        .filter(p => p.role === 'farmer')
        .map(f => ({
          ...f,
          veterinarian_id: localStorage.getItem(`vet_for_${f.id}`) || f.veterinarian_id || null
        }));

      const allVets = mergedProfiles.filter(p => isVetRole(p.role));
      setVets(allVets);

      let virtualFarmers = allFarmers;
      if (isVetRole(activeProfile.role)) {
        const assigned = allFarmers.filter(
          p => p.veterinarian_id === activeProfile.id ||
            (!p.veterinarian_id && isVetRole(activeProfile.role))
        );
        virtualFarmers = assigned.length > 0 ? assigned : allFarmers;
      }
      setFarmers(virtualFarmers);

      const { data: logData, error: logErr } = await supabase.from('antibiotic_logs').select(`
        *,
        antibiotics_master ( 
          id,
          drug_name_en, 
          drug_name_si, 
          withdrawal_days_meat,
          withdrawal_days_milk,
          withdrawal_days_eggs
        )
      `);

      if (!logErr) {
        const parsedLogs = (logData || []).map(log => ({
          ...log,
          owner: parseLogMetadata(log).owner
        })).sort((a, b) => b.id - a.id);

        setLogs(parsedLogs);
      }
    } catch (e) {
      console.error('Error fetching dashboard data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  // 1. Initial configuration and session load
  useEffect(() => {
    let ignore = false;

    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    const savedLang = localStorage.getItem('lang') || 'si';

    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (ignore) return;

      setTheme(savedTheme);
      setLang(savedLang);

      if (session?.user) {
        const { data: dbProfile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();

        if (ignore) return;
        if (dbProfile) {
          const savedVetId = localStorage.getItem(`vet_for_${dbProfile.id}`);
          const fullProfile = {
            ...dbProfile,
            role: normalizeRole(dbProfile.role),
            veterinarian_id: savedVetId
          };
          setProfile(fullProfile);
          setDatabaseProfileId(dbProfile.id);
          setLang(dbProfile.preferred_language || savedLang);
          await fetchDashboardData(fullProfile);
        } else {
          await supabase.auth.signOut();
          setProfile(null);
          setLoading(false);
        }
      } else {
        const savedProfileId = localStorage.getItem('activeProfileId');
        if (savedProfileId) {
          const { data: dbProfile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', savedProfileId)
            .single();

          if (ignore) return;
          if (dbProfile) {
            const savedVetId = localStorage.getItem(`vet_for_${dbProfile.id}`);
            const fullProfile = {
              ...dbProfile,
              role: normalizeRole(dbProfile.role),
              veterinarian_id: savedVetId
            };
            setProfile(fullProfile);
            setDatabaseProfileId(dbProfile.id);
            setLang(dbProfile.preferred_language || savedLang);
            await fetchDashboardData(fullProfile);
          } else {
            const cached = localStorage.getItem('activeProfile');
            if (cached) {
              try {
                const parsed = JSON.parse(cached);
                if (parsed) {
                  const validProfile = {
                    ...parsed,
                    role: normalizeRole(parsed.role),
                    id: isValidUuid(parsed.id) ? parsed.id : FALLBACK_DB_USER_ID
                  };
                  setProfile(validProfile);
                  setDatabaseProfileId(validProfile.id);
                  setLang(validProfile.preferred_language || savedLang);
                  await fetchDashboardData(validProfile);
                } else {
                  setLoading(false);
                }
              } catch (e) {
                setLoading(false);
              }
            } else {
              setLoading(false);
            }
          }
        } else {
          setLoading(false);
        }
      }
    };

    checkSession();
    return () => {
      ignore = true;
    };
  }, [refreshKey, fetchDashboardData]);

  const handleLogin = (selectedProfile) => {
    const validProfile = {
      ...selectedProfile,
      role: normalizeRole(selectedProfile.role),
      id: isValidUuid(selectedProfile.id) ? selectedProfile.id : FALLBACK_DB_USER_ID
    };
    setProfile(validProfile);
    setDatabaseProfileId(validProfile.id);
    setLang(validProfile.preferred_language || 'si');
    localStorage.setItem('activeProfileId', validProfile.id);
    localStorage.setItem('activeProfile', JSON.stringify(validProfile));
    fetchDashboardData(validProfile);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setLogs([]);
    setFarmers([]);
    setSelectedFarmId('all');
    localStorage.removeItem('activeProfileId');
    localStorage.removeItem('activeProfile');
  };

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleLanguageToggle = () => {
    const nextLang = lang === 'si' ? 'en' : 'si';
    setLang(nextLang);
    localStorage.setItem('lang', nextLang);
  };

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  // Filter logs for display based on role and active veterinarian filter selection
  const displayedLogs = logs.filter(log => {
    if (!isVetRole(profile.role)) {
      return (log.farmer_id && log.farmer_id === profile.id) || log.owner === profile.full_name;
    } else {
      // Veterinarian view: filter by selected virtual owner full_name or show all
      if (selectedFarmId === 'all') {
        // Show logs only for farmers assigned to this veterinarian
        return farmers.some(farmer => (log.farmer_id && farmer.id === log.farmer_id) || farmer.full_name === log.owner);
      }
      return log.owner === selectedFarmId || (log.farmer_id && farmers.some(f => f.full_name === selectedFarmId && f.id === log.farmer_id));
    }
  });

  // Translation tokens
  const t = {
    si: {
      subHeader: 'AMR අවදානම් කළමනාකරණ සහ උපදේශක පද්ධතිය',
      monitoring: 'සජීවී නිරීක්ෂණය සක්‍රියයි',
      unspecifiedFarm: 'Greenwood ගොවිපළ (පරික්ෂණ ගොවිපළ)',
      roleFarmer: 'ගොවි',
      roleVet: 'පශු වෛද්‍ය',
      preferredLang: 'සිංහල',
      logout: 'පද්ධතියෙන් ඉවත් වන්න',
      auditLabel: "ගොවිපළ විගණනය (Farm Audit)",
      allFarmsOption: "-- සියලුම ගොවිපළවල් --"
    },
    en: {
      subHeader: 'AI-Powered AMR Monitoring & Advisory',
      monitoring: 'Live Monitoring Active',
      unspecifiedFarm: 'Greenwood Farm (Demo Farm)',
      roleFarmer: 'Farmer',
      roleVet: 'Veterinarian',
      preferredLang: 'English',
      logout: 'Log Out',
      auditLabel: "Filter Farm Data",
      allFarmsOption: "-- All Farms --"
    }
  };

  const text = t[lang] || t['si'];

  // 3. Render Login Portal if not logged in
  if (!profile) {
    return <LoginPortal lang={lang} onLogin={handleLogin} />;
  }

  const isVet = isVetRole(profile.role);

  return (
    <main className="min-h-screen bg-slate-50/50 dark:bg-slate-950 transition-colors duration-500 pb-12">
      {/* Premium Header */}
      <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-emerald-100/50 dark:border-slate-800/50 sticky top-0 z-50 transition-colors duration-500">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
          
          {/* Logo Brand */}
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-lg shadow-emerald-600/20">
              <svg className="w-6 h-6 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
                AgriShield <span className="text-xs bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">V2.0</span>
              </h1>
              <p className="text-[10px] text-gray-400 dark:text-slate-500 font-semibold uppercase tracking-wider">{text.subHeader}</p>
            </div>
          </div>
          
          {/* Right Header: Toggle options */}
          <div className="flex items-center space-x-3">
            {/* Language Toggle Button */}
            <button
              onClick={handleLanguageToggle}
              className="px-3.5 py-2.5 rounded-xl border border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800 text-xs font-bold text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 transition-all cursor-pointer shadow-sm flex items-center space-x-1.5"
              aria-label="Toggle language"
            >
              <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 11.37 7.31 16.5 3 19"></path>
              </svg>
              <span>{lang === 'si' ? 'English' : 'සිංහල'}</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-xl border border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 transition-all cursor-pointer shadow-sm"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path>
                </svg>
              ) : (
                <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m12.728 12.728l.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z"></path>
                </svg>
              )}
            </button>

            {/* Status indicator */}
            <div className="flex items-center space-x-1.5 pl-1.5 border-l border-gray-100 dark:border-slate-800">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider hidden sm:inline">{text.monitoring}</span>
            </div>
          </div>

        </div>
      </header>

      {/* Main Container */}
      <div className="max-w-6xl mx-auto px-4 mt-8 space-y-8">
        
        {/* ============================================================== */}
        {/* VETERINARIAN DEDICATED COMMAND CENTER (When logged in as Vet)  */}
        {/* ============================================================== */}
        {isVet ? (
          <div className="space-y-8">
            {/* Top Bar: Profile quick summary + New Prescription Button */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-blue-100 dark:border-slate-800 rounded-2xl p-4 shadow-md flex flex-col sm:flex-row justify-between items-center gap-4 transition-colors duration-500">
              <div className="flex items-center space-x-3.5">
                <div className="w-11 h-11 font-black text-base rounded-full flex items-center justify-center bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 shadow-inner">
                  {profile.full_name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-sm font-black text-gray-800 dark:text-slate-100 flex items-center gap-2">
                    {profile.full_name}
                    <span className="text-[9px] bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded font-black uppercase">
                      {text.roleVet}
                    </span>
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-slate-400">AMR Clinical Inspector & Supervisory Veterinarian</p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                {/* Optional Prescription Modal Opener */}
                <button
                  onClick={() => setShowPrescriptionModal(true)}
                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 cursor-pointer transition-all flex items-center space-x-1.5"
                >
                  <span>➕</span>
                  <span>{lang === 'si' ? 'නිල ප්‍රතිකාරයක් සටහන් කරන්න' : 'Issue Prescription'}</span>
                </button>

                {/* Logout Button */}
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-xl text-rose-500 hover:text-white hover:bg-rose-500 border border-rose-100 dark:border-rose-950/40 hover:border-transparent transition-all cursor-pointer shadow-sm"
                  title={text.logout}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path>
                  </svg>
                </button>
              </div>
            </div>

            {/* Vet Advisory Hub (Supervised farmers, treatments audit, and messaging) */}
            <VetAdvisoryHub
              lang={lang}
              profile={profile}
              farmers={farmers}
              logs={logs}
              selectedFarmId={selectedFarmId}
              onSelectFarm={(farmId) => setSelectedFarmId(farmId)}
              onRefresh={handleRefresh}
            />

            {/* Withdrawal Tracker logs table (Full Width for easy reading) */}
            <WithdrawalTracker lang={lang} logs={displayedLogs} loading={loading} onLogDeleted={handleRefresh} />
          </div>
        ) : (
          /* ============================================================== */
          /* FARMER VIEW (Logging Form + Tracker + Analytics + Inbox)       */
          /* ============================================================== */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Form + User info (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              
              {/* Active Profile Card */}
              <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-emerald-100/50 dark:border-slate-800/50 rounded-2xl p-5 shadow-xl flex flex-col space-y-4 animate-fade-in-up transition-colors duration-500">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-12 h-12 font-black text-lg rounded-full flex items-center justify-center shadow-inner bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      {profile.full_name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-gray-800 dark:text-slate-100">{profile.full_name}</h3>
                      <p className="text-xs text-gray-500 dark:text-slate-400">{profile.farm_name || text.unspecifiedFarm}</p>
                      <div className="flex items-center space-x-2 mt-1">
                        <span className="text-[9px] px-2 py-0.5 rounded font-black uppercase tracking-wide bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                          {text.roleFarmer}
                        </span>
                        <span className="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded font-black uppercase">{text.preferredLang}</span>
                      </div>
                    </div>
                  </div>

                  {/* Logout Button */}
                  <button
                    onClick={handleLogout}
                    className="p-2 rounded-xl text-rose-500 hover:text-white hover:bg-rose-500 border border-rose-100 dark:border-rose-950/40 hover:border-transparent transition-all cursor-pointer shadow-sm"
                    title={text.logout}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path>
                    </svg>
                  </button>
                </div>

                {/* Farmer Only: Supervising Veterinarian Selector */}
                {vets.length > 0 && (
                  <div className="border-t border-emerald-100/60 dark:border-slate-800/80 pt-3 space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center justify-between">
                      <span>{lang === 'si' ? '👨‍⚕️ අධීක්ෂණ පශු වෛද්‍යවරයා:' : '👨‍⚕️ Supervising Veterinarian:'}</span>
                      <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                        ✓ {lang === 'si' ? 'සම්බන්ධයි' : 'Linked'}
                      </span>
                    </label>
                    <select
                      value={profile.veterinarian_id || (vets[0] ? vets[0].id : '')}
                      onChange={(e) => {
                        const newVetId = e.target.value;
                        localStorage.setItem(`vet_for_${profile.id}`, newVetId);
                        const updatedProfile = { ...profile, veterinarian_id: newVetId };
                        setProfile(updatedProfile);
                        localStorage.setItem('activeProfile', JSON.stringify(updatedProfile));
                        handleRefresh();
                      }}
                      className="w-full p-2.5 bg-emerald-50/50 dark:bg-slate-800 border border-emerald-200/50 dark:border-slate-700/60 rounded-xl text-xs font-bold text-emerald-800 dark:text-emerald-300 outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
                    >
                      {vets.map(vet => (
                        <option key={vet.id} value={vet.id}>
                          👨‍⚕️ {vet.full_name}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-gray-400 dark:text-slate-500 font-medium">
                      {lang === 'si' 
                        ? 'ඔබේ ඖෂධ සටහන් සහ ආහාර ආරක්ෂාව මෙම වෛද්‍යවරයා විසින් අධීක්ෂණය කරනු ලැබේ.' 
                        : 'Your treatment logs and food safety are monitored by this doctor.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Antibiotic Log Form (Only for Farmers) */}
              <AntibioticForm 
                lang={lang} 
                role={profile.role} 
                farmers={farmers} 
                currentProfileName={profile.full_name}
                databaseProfileId={databaseProfileId}
                dbProfileIds={dbProfileIds}
                onLogAdded={handleRefresh} 
              />
            </div>

            {/* Right Column: Farmer Inbox + AI Advisory + Usage Analytics + Tracker logs (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              <VetAdvisoryHub
                lang={lang}
                profile={profile}
                farmers={farmers}
                logs={logs}
                selectedFarmId={selectedFarmId}
                onSelectFarm={(farmId) => setSelectedFarmId(farmId)}
                onRefresh={handleRefresh}
              />
              <AiAdvisory lang={lang} logs={displayedLogs} />
              <UsageAnalytics lang={lang} logs={displayedLogs} />
              <WithdrawalTracker lang={lang} logs={displayedLogs} loading={loading} onLogDeleted={handleRefresh} />
            </div>
          </div>
        )}

      </div>

      {/* Optional Prescription Modal for Veterinarians */}
      {isVet && showPrescriptionModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-slate-800 p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowPrescriptionModal(false)}
              className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 rounded-xl"
            >
              ✕
            </button>
            <AntibioticForm
              lang={lang}
              role={profile.role}
              farmers={farmers}
              currentProfileName={profile.full_name}
              databaseProfileId={databaseProfileId}
              dbProfileIds={dbProfileIds}
              onLogAdded={() => {
                handleRefresh();
                setShowPrescriptionModal(false);
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
}
