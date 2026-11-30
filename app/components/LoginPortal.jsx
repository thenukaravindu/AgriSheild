'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { DEMO_ACCOUNTS } from '../lib/demoAccounts';
import { isVetRole, normalizeRole } from '../lib/logUtils';

export default function LoginPortal({ lang = 'si', onLogin }) {
  const [profiles, setProfiles] = useState([]);
  const [vets, setVets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [langOverride, setLangOverride] = useState(null);
  const localLang = langOverride ?? lang;

  // App structure state
  const [role, setRole] = useState('farmer'); // 'farmer' or 'veterinarian'
  const [activeTab, setActiveTab] = useState('login'); // 'login' or 'signup'
  const [selectedProfile, setSelectedProfile] = useState(null);

  // Login inputs
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Signup inputs
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [farmName, setFarmName] = useState('');
  const [prefLang, setPrefLang] = useState('si');
  const [selectedVetId, setSelectedVetId] = useState('');
  const [loginSelectedVetId, setLoginSelectedVetId] = useState('');

  // UI States
  const [errorMsg, setErrorMsg] = useState('');
  const [shake, setShake] = useState(false);

  // Filter profiles based on chosen role
  const roleProfiles = profiles.filter(p => {
    if (role === 'farmer') return p.role === 'farmer';
    return isVetRole(p.role);
  });

  // Load registered profiles from Supabase profiles table
  useEffect(() => {
    let ignore = false;

    const loadDatabaseProfiles = async () => {
      try {
        const { data, error } = await supabase.from('profiles').select('*');
        if (ignore) return;
        const dbProfiles = (!error && data) ? data : [];

        // Combine DB profiles with DEMO_ACCOUNTS ensuring no duplicates
        const merged = [...dbProfiles];
        for (const demo of DEMO_ACCOUNTS) {
          const exists = merged.some(p => p.full_name === demo.full_name || p.id === demo.id);
          if (!exists) {
            merged.push(demo);
          }
        }

        // Enrich profiles with email address stored in localStorage or demo accounts
        const enriched = merged.map(p => {
          let email = localStorage.getItem(`email_for_${p.id}`);
          if (!email) {
            const demo = DEMO_ACCOUNTS.find(d => d.full_name === p.full_name);
            if (demo) email = demo.email;
          }
          return {
            ...p,
            email,
            role: normalizeRole(p.role)
          };
        });
        setProfiles(enriched);

        // Extract veterinarians with guaranteed fallbacks
        const registeredVets = enriched.filter(p => isVetRole(p.role));
        const fallbackVets = DEMO_ACCOUNTS.filter(p => isVetRole(p.role));
        const allVets = registeredVets.length > 0 ? registeredVets : fallbackVets;
        setVets(allVets);
        if (allVets.length > 0) {
          setSelectedVetId(allVets[0].id);
          setLoginSelectedVetId(allVets[0].id);
        }
      } catch (e) {
        if (ignore) return;
        console.error('Error fetching database profiles:', e);
        setProfiles(DEMO_ACCOUNTS);
        setVets(DEMO_ACCOUNTS.filter(p => isVetRole(p.role)));
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadDatabaseProfiles();
    return () => {
      ignore = true;
    };
  }, []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) return;

    setLoggingIn(true);
    setErrorMsg('');

    const email = loginEmail.trim().toLowerCase();
    const password = loginPassword;

    // Check if it's one of the demo accounts for instant zero-friction login
    const demoAccount = DEMO_ACCOUNTS.find(acc => acc.email.toLowerCase() === email);
    if (demoAccount && (password === '123456' || password === 'admin' || password === 'Password123!')) {
      const chosenVet = (role === 'farmer' && loginSelectedVetId) ? loginSelectedVetId : demoAccount.veterinarian_id;
      const activeProf = {
        id: demoAccount.id,
        full_name: demoAccount.full_name,
        farm_name: demoAccount.farm_name,
        preferred_language: demoAccount.preferred_language,
        role: normalizeRole(demoAccount.role),
        veterinarian_id: chosenVet,
        email: demoAccount.email
      };
      localStorage.setItem('activeProfileId', activeProf.id);
      localStorage.setItem('activeProfile', JSON.stringify(activeProf));
      if (chosenVet) {
        localStorage.setItem(`vet_for_${activeProf.id}`, chosenVet);
      }
      setLoggingIn(false);
      onLogin(activeProf);
      return;
    }

    // 1. Attempt to sign in via Supabase Auth
    const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (!authErr && authData?.user) {
      // 2. Fetch profile from database
      const { data: dbProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      if (dbProfile) {
        const chosenVet = (role === 'farmer' && loginSelectedVetId) ? loginSelectedVetId : localStorage.getItem(`vet_for_${dbProfile.id}`);
        const fullProfile = {
          ...dbProfile,
          role: normalizeRole(dbProfile.role),
          veterinarian_id: chosenVet
        };
        if (chosenVet) {
          localStorage.setItem(`vet_for_${dbProfile.id}`, chosenVet);
        }
        localStorage.setItem('activeProfileId', dbProfile.id);
        localStorage.setItem('activeProfile', JSON.stringify(fullProfile));
        setLoggingIn(false);
        onLogin(fullProfile);
        return;
      }
    }

    // 3. Fallback for unconfirmed email: check if a profile already exists for this email
    if (authErr && (authErr.message?.toLowerCase().includes('email not confirmed') || authErr.code === 'email_not_confirmed')) {
      const { data: allProfs } = await supabase.from('profiles').select('*');
      const matched = (allProfs || []).find(p => {
        const storedEmail = localStorage.getItem(`email_for_${p.id}`);
        return storedEmail && storedEmail.toLowerCase() === email;
      });

      if (matched) {
        const fullProfile = {
          ...matched,
          role: normalizeRole(matched.role),
          veterinarian_id: localStorage.getItem(`vet_for_${matched.id}`)
        };
        localStorage.setItem('activeProfileId', matched.id);
        localStorage.setItem('activeProfile', JSON.stringify(fullProfile));
        setLoggingIn(false);
        onLogin(fullProfile);
        return;
      }
    }

    // Real error feedback
    setErrorMsg(authErr?.message || (localLang === 'si' ? 'පිවිසීම අසාර්ථක විය. කරුණාකර තොරතුරු පරීක්ෂා කරන්න.' : 'Login failed. Please check credentials.'));
    setShake(true);
    setLoggingIn(false);
    setTimeout(() => setShake(false), 500);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !signupEmail.trim() || !signupPassword) return;

    if (signupPassword.length < 6) {
      setErrorMsg(localLang === 'si' ? 'මුරපදය අවම වශයෙන් අකුරු 6ක් විය යුතුය.' : 'Password must be at least 6 characters.');
      setShake(true);
      setTimeout(() => setShake(false), 500);
      return;
    }

    setRegistering(true);
    setErrorMsg('');

    try {
      // 1. Sign up user in Supabase Auth
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: signupEmail.trim(),
        password: signupPassword
      });

      if (signUpErr) {
        if (signUpErr.message?.toLowerCase().includes('rate limit')) {
          setErrorMsg(localLang === 'si' ? 'Supabase විද්‍යුත් තැපැල් සීමාව ඉක්මවා ඇත. කරුණාකර සුළු මොහොතකින් උත්සාහ කරන්න හෝ පවතින ඩෙමෝ ගිණුමකින් පිවිසෙන්න.' : 'Email rate limit exceeded. Please try again later or use a demo account.');
        } else {
          setErrorMsg(signUpErr.message);
        }
        setShake(true);
        setRegistering(false);
        setTimeout(() => setShake(false), 500);
        return;
      }

      const userId = signUpData?.user?.id;
      if (!userId) {
        setErrorMsg(localLang === 'si' ? 'ගිණුම සෑදීම අසාර්ථක විය.' : 'Sign up could not be completed.');
        setShake(true);
        setRegistering(false);
        setTimeout(() => setShake(false), 500);
        return;
      }

      // 2. Database constraint: role MUST be 'farmer' or 'vet'
      const dbRole = role === 'veterinarian' ? 'vet' : 'farmer';
      const chosenVet = selectedVetId || (vets[0] ? vets[0].id : '79d11f9e-7221-46a5-b069-9eb63f8907f4');

      const profilePayload = {
        id: userId,
        full_name: fullName.trim(),
        role: dbRole,
        farm_name: role === 'farmer' ? farmName.trim() || 'AgriShield Farm' : null,
        preferred_language: prefLang
      };

      const { data: newProfile, error: profileErr } = await supabase
        .from('profiles')
        .upsert(profilePayload)
        .select()
        .single();

      if (profileErr) {
        console.error('Profile creation error:', profileErr);
        setErrorMsg(profileErr.message);
        setShake(true);
        setRegistering(false);
        setTimeout(() => setShake(false), 500);
        return;
      }

      // Save assignments and credentials in localStorage for persistence
      if (role === 'farmer') {
        localStorage.setItem(`vet_for_${userId}`, chosenVet);
      }
      localStorage.setItem(`email_for_${userId}`, signupEmail.trim());
      localStorage.setItem('activeProfileId', userId);

      const activeProfile = {
        ...(newProfile || profilePayload),
        role: dbRole === 'vet' ? 'veterinarian' : dbRole,
        veterinarian_id: role === 'farmer' ? chosenVet : null,
        email: signupEmail.trim()
      };

      localStorage.setItem('activeProfile', JSON.stringify(activeProfile));

      setRegistering(false);
      onLogin(activeProfile);
    } catch (err) {
      console.error('Registration exception:', err);
      setErrorMsg(err.message || 'An error occurred during registration.');
      setShake(true);
      setRegistering(false);
      setTimeout(() => setShake(false), 500);
    }
  };

  const handleLangToggle = () => {
    const nextLang = localLang === 'si' ? 'en' : 'si';
    setLangOverride(nextLang);
    localStorage.setItem('lang', nextLang);
  };

  const t = {
    si: {
      subtitle: "AI-Powered AMR නිරීක්ෂණ සහ උපදේශක පද්ධතිය",
      farmerPortal: "ගොවි ද්වාරය (Farmer Portal)",
      vetPortal: "පශු වෛද්‍ය ද්වාරය (Veterinary Portal)",
      farmerPortalDesc: "ඖෂධ සටහන් කිරීම, සත්ව සෞඛ්‍යය සහ AI AMR උපදෙස් ලබා ගැනීමට",
      vetPortalDesc: "ගොවිපළවල් විගණනය, ඖෂධ සටහන් අධීක්ෂණය සහ සායනික උපදෙස් සඳහා",
      loginTab: "පිවිසෙන්න (Log In)",
      signupTab: "ලියාපදිංචි වන්න (Sign Up)",
      existingAccounts: "පිවිසීමට ගිණුම තෝරන්න",
      registerTitle: "නව ගිණුමක් සාදන්න",
      fullName: "සම්පූර්ණ නම",
      fullNamePlaceholder: "e.g., නිමල් පෙරේරා",
      farmName: "ගොවිපළේ නම",
      farmNamePlaceholder: "e.g., Greenwood Farm (විකල්ප)",
      prefLang: "ප්‍රියතම භාෂාව",
      emailLabel: "විද්‍යුත් තැපැල් ලිපිනය (Email)",
      emailPlaceholder: "e.g., farmer@agrishield.com",
      passwordLabel: "මුරපදය (Password)",
      passwordPlaceholder: "අවම අකුරු 6ක්",
      pinHint: "ඩෙමෝ ගිණුම් සඳහා සුපුරුදු මුරපදය 123456 වේ.",
      btnLogin: "පිවිසෙන්න",
      btnRegister: "ලියාපදිංචි වී ඇතුළු වන්න",
      loading: "පවතින ගිණුම් පූරණය වෙමින්...",
      creating: "ගිණුම නිර්මාණය කරමින්...",
      noProfiles: "මෙම භූමිකාව සඳහා ගිණුම් කිසිවක් නැත. කරුණාකර ලියාපදිංචි වන්න.",
      badgeFarmer: "ගොවි",
      badgeVet: "පශු වෛද්‍ය",
      selectVet: "අදාළ පශු වෛද්‍යවරයා",
      selectVetPlaceholder: "-- පශු වෛද්‍යවරයා තෝරන්න --",
      changeAccount: "වෙනත් ගිණුමක් තෝරන්න",
      unlocking: "පිවිසෙමින්...",
      enterDetailsTitle: "පිවිසුම් තොරතුරු ඇතුළත් කරන්න",
      securityHeader: "ආරක්ෂිත පිවිසුම"
    },
    en: {
      subtitle: "AI-Powered AMR Monitoring & Advisory Platform",
      farmerPortal: "Farmer Portal",
      vetPortal: "Veterinary Portal",
      farmerPortalDesc: "For logging farm activities, animal health, and accessing AI AMR advisory.",
      vetPortalDesc: "For auditing local farms, monitoring drug logs, and clinical oversight.",
      loginTab: "Log In",
      signupTab: "Sign Up",
      existingAccounts: "Select an Account to Log In",
      registerTitle: "Create a New Profile",
      fullName: "Full Name",
      fullNamePlaceholder: "e.g., John Doe",
      farmName: "Farm Name",
      farmNamePlaceholder: "e.g., Greenwood Farm (Optional)",
      prefLang: "Preferred Language",
      emailLabel: "Email Address",
      emailPlaceholder: "e.g., farmer@agrishield.com",
      passwordLabel: "Password",
      passwordPlaceholder: "Min. 6 characters",
      pinHint: "Default password for demo accounts is 123456.",
      btnLogin: "Unlock & Enter",
      btnRegister: "Register & Login",
      loading: "Loading accounts...",
      creating: "Creating profile...",
      noProfiles: "No accounts found for this role. Please register on the Sign Up tab.",
      badgeFarmer: "Farmer",
      badgeVet: "Veterinarian",
      selectVet: "Assigned Veterinarian",
      selectVetPlaceholder: "-- Select Veterinarian --",
      changeAccount: "Choose another account",
      unlocking: "Unlocking...",
      enterDetailsTitle: "Enter Login Credentials",
      securityHeader: "Secure Access"
    }
  };

  const text = t[localLang] || t['si'];
  const isFarmerRole = role === 'farmer';

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      
      {/* Background Floating Glows */}
      <div className={`absolute top-1/4 left-1/4 w-96 h-96 rounded-full blur-3xl -z-10 animate-float transition-all duration-1000 ${
        isFarmerRole ? 'bg-emerald-500/10' : 'bg-blue-500/10'
      }`}></div>
      <div className={`absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full blur-3xl -z-10 animate-float transition-all duration-1000 ${
        isFarmerRole ? 'bg-emerald-600/5' : 'bg-blue-600/5'
      }`} style={{ animationDelay: '-3s' }}></div>

      {/* Global Header & Language Switcher */}
      <div className="w-full max-w-4xl flex justify-between items-center mb-6 z-10">
        <div className="flex items-center space-x-3">
          <div className={`p-2.5 text-white rounded-2xl shadow-xl transition-all duration-500 ${
            isFarmerRole ? 'bg-emerald-600 shadow-emerald-600/10' : 'bg-blue-600 shadow-blue-600/10'
          }`}>
            <svg className="w-6 h-6 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">AgriShield</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{text.subtitle}</p>
          </div>
        </div>

        <button
          onClick={handleLangToggle}
          className="px-3.5 py-1.5 rounded-xl border border-slate-800 bg-slate-900/80 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-all cursor-pointer shadow-sm flex items-center space-x-1.5"
        >
          <svg className={`w-4 h-4 transition-colors duration-500 ${isFarmerRole ? 'text-emerald-500' : 'text-blue-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 11.37 7.31 16.5 3 19"></path>
          </svg>
          <span>{localLang === 'si' ? 'English' : 'සිංහල'}</span>
        </button>
      </div>

      {/* Role Portal Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-4xl z-10 mb-6 animate-fade-in-up">
        
        {/* Farmer Portal Selector */}
        <button
          type="button"
          onClick={() => {
            setRole('farmer');
            setSelectedProfile(null);
            setLoginEmail('');
            setLoginPassword('');
            setErrorMsg('');
          }}
          className={`p-5 rounded-3xl border text-left transition-all duration-300 relative overflow-hidden group cursor-pointer ${
            isFarmerRole
              ? 'bg-slate-900/90 border-emerald-500/50 shadow-xl shadow-emerald-500/5 ring-1 ring-emerald-500/30'
              : 'bg-slate-900/30 border-slate-800/80 hover:border-slate-700/60 hover:bg-slate-900/50'
          }`}
        >
          {isFarmerRole && (
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl -mr-8 -mt-8"></div>
          )}
          <div className="flex items-start space-x-4">
            <div className={`p-3 rounded-xl transition-all duration-300 ${
              isFarmerRole 
                ? 'bg-emerald-500/20 text-emerald-400' 
                : 'bg-slate-800/60 text-slate-400 group-hover:text-slate-300'
            }`}>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path>
              </svg>
            </div>
            <div>
              <h3 className={`font-black text-sm tracking-wide ${isFarmerRole ? 'text-emerald-400' : 'text-slate-300 group-hover:text-white'}`}>
                {text.farmerPortal}
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {text.farmerPortalDesc}
              </p>
            </div>
          </div>
        </button>

        {/* Vet Portal Selector */}
        <button
          type="button"
          onClick={() => {
            setRole('veterinarian');
            setSelectedProfile(null);
            setLoginEmail('');
            setLoginPassword('');
            setErrorMsg('');
          }}
          className={`p-5 rounded-3xl border text-left transition-all duration-300 relative overflow-hidden group cursor-pointer ${
            !isFarmerRole
              ? 'bg-slate-900/90 border-blue-500/50 shadow-xl shadow-blue-500/5 ring-1 ring-blue-500/30'
              : 'bg-slate-900/30 border-slate-800/80 hover:border-slate-700/60 hover:bg-slate-900/50'
          }`}
        >
          {!isFarmerRole && (
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl -mr-8 -mt-8"></div>
          )}
          <div className="flex items-start space-x-4">
            <div className={`p-3 rounded-xl transition-all duration-300 ${
              !isFarmerRole 
                ? 'bg-blue-500/20 text-blue-400' 
                : 'bg-slate-800/60 text-slate-400 group-hover:text-slate-300'
            }`}>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.683 5.682l-1.422-1.422m-12.8 12.8l-1.422-1.422m12.8-9.956l1.422-1.422M6.883 18.482l1.422-1.422M12 4V2m0 20v-2m8-8h-2M4 12H2m15.364-6.364l-1.414 1.414M6.343 17.657l-1.414 1.414m0-11.314l1.414 1.414m11.314 11.314l-1.414-1.414M12 7a5 5 0 100 10 5 5 0 000-10z"></path>
              </svg>
            </div>
            <div>
              <h3 className={`font-black text-sm tracking-wide ${!isFarmerRole ? 'text-blue-400' : 'text-slate-300 group-hover:text-white'}`}>
                {text.vetPortal}
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {text.vetPortalDesc}
              </p>
            </div>
          </div>
        </button>
      </div>

      {/* Main Login / Register Card Container */}
      <div className={`w-full max-w-4xl bg-slate-900/60 backdrop-blur-xl border rounded-3xl overflow-hidden shadow-2xl z-10 animate-fade-in-up transition-all duration-500 ${
        isFarmerRole ? 'border-slate-800 focus-within:border-emerald-500/20' : 'border-slate-800 focus-within:border-blue-500/20'
      }`}>
        
        {/* Card Tabs */}
        <div className="flex border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setActiveTab('login');
              setErrorMsg('');
            }}
            className={`flex-1 py-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
              activeTab === 'login'
                ? isFarmerRole
                  ? 'text-emerald-400 border-emerald-500 bg-emerald-500/5'
                  : 'text-blue-400 border-blue-500 bg-blue-500/5'
                : 'text-slate-500 border-transparent hover:text-slate-300 hover:bg-slate-950/20'
            }`}
          >
            {text.loginTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('signup');
              setErrorMsg('');
            }}
            className={`flex-1 py-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
              activeTab === 'signup'
                ? isFarmerRole
                  ? 'text-emerald-400 border-emerald-500 bg-emerald-500/5'
                  : 'text-blue-400 border-blue-500 bg-blue-500/5'
                : 'text-slate-500 border-transparent hover:text-slate-300 hover:bg-slate-950/20'
            }`}
          >
            {text.signupTab}
          </button>
        </div>

        {/* Card Content Wrapper */}
        <div className="p-6 sm:p-8 min-h-[420px] flex flex-col justify-center">

          {/* LOADING STATE */}
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <svg className={`animate-spin h-6 w-6 ${isFarmerRole ? 'text-emerald-500' : 'text-blue-500'}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <p className="text-xs text-slate-500 font-semibold">{text.loading}</p>
            </div>
          ) : (
            <>
              {/* TAB 1: LOGIN PORTAL */}
              {activeTab === 'login' && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center w-full">
                  
                  {/* 1A. Select Account Grid (Left 6 Columns) */}
                  <div className="md:col-span-6 space-y-4 animate-fade-in-up">
                    <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider text-center md:text-left mb-4">
                      {text.existingAccounts}
                    </h2>
                    
                    {roleProfiles.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-500 font-medium">
                        {text.noProfiles}
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin">
                        {roleProfiles.map((p) => {
                          return (
                            <button
                              key={p.id}
                              onClick={() => {
                                setSelectedProfile(p);
                                setLoginEmail(p.email || '');
                                setLoginPassword('');
                                setErrorMsg('');
                                const savedVet = localStorage.getItem(`vet_for_${p.id}`) || p.veterinarian_id;
                                if (savedVet) {
                                  setLoginSelectedVetId(savedVet);
                                }
                              }}
                              className={`w-full p-3.5 rounded-2xl bg-slate-950/40 hover:bg-slate-950 border transition-all duration-300 flex items-center justify-between text-left cursor-pointer group shadow-sm ${
                                selectedProfile?.id === p.id
                                  ? isFarmerRole ? 'border-emerald-500 ring-1 ring-emerald-500/20' : 'border-blue-500 ring-1 ring-blue-500/20'
                                  : isFarmerRole ? 'border-slate-800 hover:border-emerald-500/30' : 'border-slate-800 hover:border-blue-500/30'
                              }`}
                            >
                              <div className="flex items-center space-x-3">
                                <div className={`w-9 h-9 rounded-full font-black text-xs flex items-center justify-center transition-all duration-300 ${
                                  isFarmerRole 
                                    ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-900/30 group-hover:bg-emerald-900/30' 
                                    : 'bg-blue-950/60 text-blue-400 border border-blue-900/30 group-hover:bg-blue-900/30'
                                }`}>
                                  {p.full_name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <h3 className={`text-xs font-bold text-slate-200 transition-colors group-hover:text-white`}>
                                    {p.full_name}
                                  </h3>
                                  <p className="text-[10px] text-slate-500">
                                    {isFarmerRole ? (p.farm_name || 'AgriShield Farm') : 'Clinical Inspector'}
                                  </p>
                                </div>
                              </div>
                              
                              <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wide border transition-all ${
                                isFarmerRole 
                                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-900/20' 
                                  : 'bg-blue-950/60 text-blue-400 border-blue-900/20'
                              }`}>
                                {isFarmerRole ? text.badgeFarmer : text.badgeVet}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 1B. Credentials Form (Right 6 Columns) */}
                  <div className="md:col-span-6 md:border-l md:border-slate-800 md:pl-8">
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        {text.enterDetailsTitle}
                      </span>
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest flex items-center space-x-1">
                        <svg className={`w-3.5 h-3.5 ${isFarmerRole ? 'text-emerald-500' : 'text-blue-500'}`} fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd"></path>
                        </svg>
                        <span>{text.securityHeader}</span>
                      </span>
                    </div>

                    {/* Login Form with Shake on Error */}
                    <form onSubmit={handleLoginSubmit} className={`space-y-4 ${shake ? 'animate-shake' : ''}`}>
                      
                      {/* Email input */}
                      <div className="space-y-1.5 animate-fade-in-up">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                          {text.emailLabel}
                        </label>
                        <input
                          type="email"
                          required
                          placeholder={text.emailPlaceholder}
                          value={loginEmail}
                          onChange={(e) => {
                            setLoginEmail(e.target.value);
                            if (errorMsg) setErrorMsg('');
                          }}
                          className={`w-full p-3 bg-slate-950 border rounded-xl focus:ring-2 transition-all text-xs font-semibold outline-none text-slate-200 ${
                            errorMsg 
                              ? 'border-rose-500 focus:ring-rose-500/10' 
                              : isFarmerRole 
                                ? 'border-slate-800 focus:ring-emerald-500/20 focus:border-emerald-500' 
                                : 'border-slate-800 focus:ring-blue-500/20 focus:border-blue-500'
                          }`}
                        />
                      </div>

                      {/* Password input */}
                      <div className="space-y-1.5 animate-fade-in-up">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                          {text.passwordLabel}
                        </label>
                        <input
                          type="password"
                          required
                          placeholder={text.passwordPlaceholder}
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginPassword(e.target.value);
                            if (errorMsg) setErrorMsg('');
                          }}
                          className={`w-full p-3 bg-slate-950 border rounded-xl focus:ring-2 transition-all text-xs font-semibold outline-none text-slate-200 ${
                            errorMsg 
                              ? 'border-rose-500 focus:ring-rose-500/10' 
                              : isFarmerRole 
                                ? 'border-slate-800 focus:ring-emerald-500/20 focus:border-emerald-500' 
                                : 'border-slate-800 focus:ring-blue-500/20 focus:border-blue-500'
                          }`}
                        />
                      </div>

                      {/* If Logging in as Farmer: Select Supervising Veterinarian */}
                      {isFarmerRole && vets.length > 0 && (
                        <div className="space-y-1.5 animate-fade-in-up">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                            <span>{text.selectVet}</span>
                            <span className="text-[9px] text-emerald-400 font-bold">✓ {localLang === 'si' ? 'අධීක්ෂක වෛද්‍යවරයා' : 'Supervising Vet'}</span>
                          </label>
                          <select
                            value={loginSelectedVetId}
                            onChange={(e) => setLoginSelectedVetId(e.target.value)}
                            className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs font-bold outline-none text-emerald-400 cursor-pointer"
                          >
                            {vets.map((v) => (
                              <option key={v.id} value={v.id} className="bg-slate-900 text-slate-200">
                                👨‍⚕️ {v.full_name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Error Message */}
                      {errorMsg && (
                        <p className="text-xs text-rose-400 font-bold text-center md:text-left animate-fade-in-up">
                          {errorMsg}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={loggingIn}
                        className={`w-full py-3.5 px-4 rounded-xl text-white font-bold text-xs shadow-lg hover:scale-[1.01] transition-all cursor-pointer flex items-center justify-center space-x-2 mt-4 ${
                          isFarmerRole 
                            ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/10 hover:shadow-emerald-600/20' 
                            : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/10 hover:shadow-blue-600/20'
                        } disabled:opacity-50 disabled:scale-100 disabled:cursor-not-allowed`}
                      >
                        {loggingIn ? (
                          <>
                            <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <span>{text.unlocking}</span>
                          </>
                        ) : (
                          <span>{text.btnLogin}</span>
                        )}
                      </button>

                      <p className="text-[9px] text-slate-500 font-medium text-center md:text-left">
                        {text.pinHint}
                      </p>
                    </form>
                  </div>

                </div>
              )}

              {/* TAB 2: SIGN UP PORTAL */}
              {activeTab === 'signup' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-4 max-w-lg mx-auto w-full animate-fade-in-up">
                  <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider text-center mb-4">
                    {text.registerTitle} ({isFarmerRole ? text.badgeFarmer : text.badgeVet})
                  </h2>

                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{text.fullName}</label>
                    <input
                      type="text"
                      required
                      placeholder={text.fullNamePlaceholder}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs outline-none text-slate-200 font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Email Input */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{text.emailLabel}</label>
                      <input
                        type="email"
                        required
                        placeholder="farmer@domain.com"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs outline-none text-slate-200 font-semibold"
                      />
                    </div>

                    {/* Password Input */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{text.passwordLabel}</label>
                      <input
                        type="password"
                        required
                        placeholder="Min. 6 characters"
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs outline-none text-slate-200 font-semibold"
                      />
                    </div>
                  </div>

                  {/* Farm Details (Only for Farmer Portal) */}
                  {isFarmerRole && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Farm Name */}
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{text.farmName}</label>
                        <input
                          type="text"
                          placeholder={text.farmNamePlaceholder}
                          value={farmName}
                          onChange={(e) => setFarmName(e.target.value)}
                          className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs outline-none text-slate-200 font-semibold"
                        />
                      </div>

                      {/* Supervising Vet */}
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{text.selectVet}</label>
                        <select
                          required
                          value={selectedVetId}
                          onChange={(e) => setSelectedVetId(e.target.value)}
                          className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs outline-none text-slate-300 font-bold"
                        >
                          <option value="">{text.selectVetPlaceholder}</option>
                          {vets.map(vet => (
                            <option key={vet.id} value={vet.id}>{vet.full_name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Language Preference */}
                  <div className="space-y-1.5 max-w-xs">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{text.prefLang}</label>
                    <select
                      value={prefLang}
                      onChange={(e) => setPrefLang(e.target.value)}
                      className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs outline-none text-slate-300 font-bold"
                    >
                      <option value="si">සිංහල (Sinhala)</option>
                      <option value="en">English</option>
                    </select>
                  </div>

                  {/* Error Message */}
                  {errorMsg && (
                    <p className="text-xs text-rose-400 font-bold text-center animate-fade-in-up">
                      {errorMsg}
                    </p>
                  )}

                  {/* Register Submit Button */}
                  <button
                    type="submit"
                    disabled={registering}
                    className={`w-full py-3.5 px-4 rounded-xl text-white font-bold text-xs shadow-lg hover:scale-[1.01] transition-all cursor-pointer flex items-center justify-center space-x-2 mt-4 ${
                      isFarmerRole 
                        ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/10 hover:shadow-emerald-600/20' 
                        : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/10 hover:shadow-blue-600/20'
                    }`}
                  >
                    {registering ? (
                      <>
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>{text.creating}</span>
                      </>
                    ) : (
                      <span>{text.btnRegister}</span>
                    )}
                  </button>
                </form>
              )}
            </>
          )}

        </div>
      </div>
    </div>
  );
}
