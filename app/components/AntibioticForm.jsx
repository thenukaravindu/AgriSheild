'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { FALLBACK_DB_USER_ID, isValidUuid, isVetRole } from '../lib/logUtils';

export default function AntibioticForm({ lang = 'si', role = 'farmer', farmers = [], onLogAdded, currentProfileName, databaseProfileId, dbProfileIds = [] }) {
  const [antibiotics, setAntibiotics] = useState([]);
  const [selectedFarmerId, setSelectedFarmerId] = useState('');
  const [formData, setFormData] = useState({
    animal_type: 'poultry',
    tag_id: '',
    antibiotic_id: '',
    dosage: '',
    treatment_start_date: '',
    treatment_end_date: ''
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const isVet = isVetRole(role);

  useEffect(() => {
    async function fetchAntibiotics() {
      const { data, error } = await supabase.from('antibiotics_master').select('id, drug_name_en, drug_name_si');
      if (!error) setAntibiotics(data);
    }
    fetchAntibiotics();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);

    if (!databaseProfileId) {
      alert("Error: Database profile ID not found.");
      setLoading(false);
      return;
    }

    if (formData.treatment_start_date && formData.treatment_end_date && formData.treatment_end_date < formData.treatment_start_date) {
      alert(text.dateOrderAlert);
      setLoading(false);
      return;
    }

    // Determine virtual owner name and target farmer ID
    let ownerName = '';
    let targetFarmerId = null;
    if (isVet) {
      const selectedFarmer = farmers.find(f => f.id === selectedFarmerId);
      if (!selectedFarmer) {
        alert(text.farmerSelectAlert);
        setLoading(false);
        return;
      }
      ownerName = selectedFarmer.full_name;
      targetFarmerId = selectedFarmer.id;
    } else {
      ownerName = currentProfileName || 'Farmer John';
      targetFarmerId = databaseProfileId;
    }

    const cleanDosage = formData.dosage.trim();
    const tagValue = formData.tag_id.trim() || null;

    const hasDbList = Array.isArray(dbProfileIds) && dbProfileIds.length > 0;
    const isSeededProfile = (id) => isValidUuid(id) && (!hasDbList || dbProfileIds.includes(id));

    // Resolve a valid FK UUID that actually exists in Supabase profiles/auth.users
    const validFarmerId = isSeededProfile(targetFarmerId)
      ? targetFarmerId
      : (hasDbList ? dbProfileIds[0] : FALLBACK_DB_USER_ID);

    const validUserId = isSeededProfile(databaseProfileId)
      ? databaseProfileId
      : validFarmerId;

    const insertWithFallback = async (userIdForInsert) => {
      // 1. Primary insert: use dedicated relational columns
      const payloadWithColumns = {
        user_id: userIdForInsert,
        animal_type: formData.animal_type,
        antibiotic_id: parseInt(formData.antibiotic_id, 10),
        dosage: cleanDosage,
        tag_id: tagValue,
        farmer_id: validFarmerId,
        recorded_by: ownerName,
        treatment_start_date: formData.treatment_start_date,
        treatment_end_date: formData.treatment_end_date,
      };

      const primaryRes = await supabase.from('antibiotic_logs').insert([payloadWithColumns]);
      let err = primaryRes.error;

      // 2. Graceful fallback: If the database columns don't exist yet, fallback to legacy packed dosage
      if (err && (err.code === '42703' || err.message?.includes('tag_id') || err.message?.includes('recorded_by') || err.message?.includes('farmer_id') || err.message?.includes('column'))) {
        const ownerTag = ` [Owner: ${ownerName}]`;
        const legacyDosage = tagValue
          ? `${cleanDosage} [Tag: ${tagValue}]${ownerTag}`
          : `${cleanDosage}${ownerTag}`;

        const legacyPayload = {
          user_id: userIdForInsert,
          animal_type: formData.animal_type,
          antibiotic_id: parseInt(formData.antibiotic_id, 10),
          dosage: legacyDosage,
          treatment_start_date: formData.treatment_start_date,
          treatment_end_date: formData.treatment_end_date,
        };

        const fallbackRes = await supabase.from('antibiotic_logs').insert([legacyPayload]);
        err = fallbackRes.error;
      }

      return err;
    };

    let error = await insertWithFallback(validUserId);

    // 3. FK fallback: if logged-in user_id isn't in auth.users/profiles, retry using target farmer / fallback DB user
    if (error && (error.code === '23503' || error.message?.includes('antibiotic_logs_user_id_fkey'))) {
      const retryId = validUserId !== validFarmerId ? validFarmerId : FALLBACK_DB_USER_ID;
      if (retryId !== validUserId) {
        error = await insertWithFallback(retryId);
      }
    }

    setLoading(false);
    if (error) {
      alert(text.errorAlert + error.message);
    } else {
      setSuccess(true);
      setFormData({
        animal_type: formData.animal_type,
        tag_id: '',
        antibiotic_id: '',
        dosage: '',
        treatment_start_date: '',
        treatment_end_date: ''
      });
      if (isVet) setSelectedFarmerId('');
      if (onLogAdded) onLogAdded();
      setTimeout(() => setSuccess(false), 3000);
    }
  };

  const t = {
    si: {
      title: isVet ? "පශු වෛද්‍ය ප්‍රතිකාර සටහන" : "ප්‍රතිජීවක භාවිතය සටහන් කිරීම",
      subtitle: isVet ? "ගොවීන් සඳහා ප්‍රතිකාර ලොග් කිරීමේ පැනලය" : "ඖෂධ ශේෂයන්ගෙන් තොර ආරක්ෂිත ආහාර නිෂ්පාදනයක් උදෙසා",
      farmerLabel: "අදාළ ගොවියා තෝරන්න",
      selectFarmerPlaceholder: "-- ගොවියා තෝරන්න --",
      animalType: "සත්ව වර්ගය",
      poultry: "කුකුළු පාලනය",
      dairy: "ගව පාලනය",
      tagId: "සත්ව ටැග් අංකය / කාණ්ඩය",
      tagPlaceholderPoultry: "e.g., Batch B-4, කූඩුව 12",
      tagPlaceholderDairy: "e.g., Cow #23, Tag 104",
      antibioticName: "ඖෂධයේ නම",
      selectDrug: "ඖෂධය තෝරන්න",
      dosage: "මාත්‍රාව",
      startDate: "ආරම්භක දිනය",
      endDate: "අවසාන දිනය",
      saving: "සුරකිමින්...",
      success: "සාර්ථකව ඇතුළත් කරන ලදී!",
      submit: isVet ? "ප්‍රතිකාරය ලොග් කරන්න" : "දත්ත ඇතුළත් කරන්න",
      farmerSelectAlert: "කරුණාකර ප්‍රථමයෙන් ගොවියෙකු තෝරන්න.",
      dateOrderAlert: "අවසාන දිනය ආරම්භක දිනයට වඩා පෙර විය නොහැක.",
      errorAlert: "දත්ත ඇතුළත් කිරීම අසාර්ථකයි: "
    },
    en: {
      title: isVet ? "Veterinary Treatment Log" : "Log Antibiotic Treatment",
      subtitle: isVet ? "Record treatments on behalf of supervised farmers" : "Keep food supplies safe from drug residues",
      farmerLabel: "Select Farmer",
      selectFarmerPlaceholder: "-- Select Farmer --",
      animalType: "Animal Type",
      poultry: "Poultry",
      dairy: "Dairy",
      tagId: "Animal Tag ID / Batch",
      tagPlaceholderPoultry: "e.g., Batch B-4, Cage 12",
      tagPlaceholderDairy: "e.g., Cow #23, Tag 104",
      antibioticName: "Antibiotic Name",
      selectDrug: "Select Drug",
      dosage: "Dosage",
      startDate: "Start Date",
      endDate: "End Date",
      saving: "Saving...",
      success: "Saved Successfully!",
      submit: isVet ? "Log Veterinary Record" : "Submit Log",
      farmerSelectAlert: "Please select a farmer first.",
      dateOrderAlert: "End date cannot be earlier than start date.",
      errorAlert: "Data insertion failed: "
    }
  };

  const text = t[lang] || t['si'];

  return (
    <form onSubmit={handleSubmit} className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-emerald-100 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-5 transition-all duration-500 hover:shadow-2xl animate-fade-in-up">
      <div className="text-center">
        <h2 className="text-xl font-extrabold text-gray-800 dark:text-slate-100 tracking-tight transition-colors">{text.title}</h2>
        <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{text.subtitle}</p>
      </div>

      {/* Veterinarian Only: Farmer Selector Dropdown */}
      {isVet && (
        <div>
          <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{text.farmerLabel}</label>
          <select
            required
            value={selectedFarmerId}
            onChange={(e) => setSelectedFarmerId(e.target.value)}
            className="w-full p-3 bg-emerald-50/50 dark:bg-slate-800 border border-emerald-100 dark:border-slate-700/50 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm outline-none text-emerald-800 dark:text-emerald-300 font-bold"
          >
            <option value="" className="text-gray-400 dark:text-slate-500">{text.selectFarmerPlaceholder}</option>
            {farmers.map((farmer) => (
              <option key={farmer.id} value={farmer.id} className="text-gray-700 dark:text-slate-200 dark:bg-slate-800">
                {farmer.full_name} {farmer.farm_name ? `(${farmer.farm_name})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Animal Selection Cards */}
      <div>
        <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-2">{text.animalType}</label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setFormData({ ...formData, animal_type: 'poultry' })}
            className={`p-4 rounded-xl border flex flex-col items-center justify-center space-y-2 cursor-pointer transition-all duration-300 ${
              formData.animal_type === 'poultry'
                ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-800 dark:text-emerald-300 scale-[1.02] ring-2 ring-emerald-500/20 shadow-md shadow-emerald-500/10'
                : 'bg-gray-50/50 dark:bg-slate-800/40 border-gray-100 dark:border-slate-800 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:border-gray-200 dark:hover:border-slate-700'
            }`}
          >
            <svg className={`w-8 h-8 transition-transform duration-500 ${formData.animal_type === 'poultry' ? 'scale-110 rotate-3' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a4 4 0 0 0-4 4v2a4 4 0 0 0 4 4 4 4 0 0 0 4-4V6a4 4 0 0 0-4-4Z" />
              <path d="M18 8h1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-1" />
              <path d="M6 8H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h1" />
              <path d="M9 18h6" />
              <path d="M10 18v4" />
              <path d="M14 18v4" />
              <path d="M12 12v3" />
            </svg>
            <span className="text-xs font-bold">{text.poultry}</span>
          </button>

          <button
            type="button"
            onClick={() => setFormData({ ...formData, animal_type: 'dairy' })}
            className={`p-4 rounded-xl border flex flex-col items-center justify-center space-y-2 cursor-pointer transition-all duration-300 ${
              formData.animal_type === 'dairy'
                ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-800 dark:text-emerald-300 scale-[1.02] ring-2 ring-emerald-500/20 shadow-md shadow-emerald-500/10'
                : 'bg-gray-50/50 dark:bg-slate-800/40 border-gray-100 dark:border-slate-800 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:border-gray-200 dark:hover:border-slate-700'
            }`}
          >
            <svg className={`w-8 h-8 transition-transform duration-500 ${formData.animal_type === 'dairy' ? 'scale-110 -rotate-3' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 18a4 4 0 0 1-8 0" />
              <path d="M3 10c0-3.87 3.13-7 7-7h4c3.87 0 7 3.13 7 7v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4Z" />
              <circle cx="9" cy="10" r="1" />
              <circle cx="15" cy="10" r="1" />
              <path d="M2 5a2 2 0 0 1 2-2h1" />
              <path d="M22 5a2 2 0 0 0-2-2h-1" />
            </svg>
            <span className="text-xs font-bold">{text.dairy}</span>
          </button>
        </div>
      </div>

      {/* Animal Tag ID / Batch Input */}
      <div>
        <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{text.tagId}</label>
        <input
          type="text"
          placeholder={formData.animal_type === 'poultry' ? text.tagPlaceholderPoultry : text.tagPlaceholderDairy}
          value={formData.tag_id}
          onChange={(e) => setFormData({ ...formData, tag_id: e.target.value })}
          className="w-full p-3 bg-gray-50/80 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm outline-none text-gray-700 dark:text-slate-200 font-medium"
        />
      </div>

      {/* Drug Selector */}
      <div className="relative">
        <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{text.antibioticName}</label>
        <select
          required
          value={formData.antibiotic_id}
          onChange={(e) => setFormData({ ...formData, antibiotic_id: e.target.value })}
          className="w-full p-3 bg-gray-50/80 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm outline-none text-gray-700 dark:text-slate-200 font-medium"
        >
          <option value="" className="text-gray-400 dark:text-slate-500">{text.selectDrug}</option>
          {antibiotics.map((drug) => (
            <option key={drug.id} value={drug.id} className="text-gray-700 dark:text-slate-200 dark:bg-slate-800">
              {lang === 'si' && drug.drug_name_si ? drug.drug_name_si : drug.drug_name_en}
            </option>
          ))}
        </select>
      </div>

      {/* Dosage input */}
      <div>
        <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{text.dosage}</label>
        <input
          type="text"
          required
          placeholder="e.g., 5ml, 200mg"
          value={formData.dosage}
          onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
          className="w-full p-3 bg-gray-50/80 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm outline-none text-gray-700 dark:text-slate-200 font-medium"
        />
      </div>

      {/* Dates Grid */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{text.startDate}</label>
          <input
            type="date"
            required
            value={formData.treatment_start_date}
            onChange={(e) => setFormData({ ...formData, treatment_start_date: e.target.value })}
            className="w-full p-3 bg-gray-50/80 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm outline-none text-gray-700 dark:text-slate-200 font-medium"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{text.endDate}</label>
          <input
            type="date"
            required
            value={formData.treatment_end_date}
            onChange={(e) => setFormData({ ...formData, treatment_end_date: e.target.value })}
            className="w-full p-3 bg-gray-50/80 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm outline-none text-gray-700 dark:text-slate-200 font-medium"
          />
        </div>
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={loading}
        className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white shadow-lg cursor-pointer transition-all duration-300 flex items-center justify-center space-x-2 ${
          success 
            ? 'bg-teal-500 shadow-teal-500/20' 
            : 'bg-emerald-600 hover:bg-emerald-700 hover:scale-[1.01] hover:shadow-emerald-600/30'
        }`}
      >
        {loading ? (
          <>
            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>{text.saving}</span>
          </>
        ) : success ? (
          <>
            <svg className="w-5 h-5 text-white animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path>
            </svg>
            <span>{text.success}</span>
          </>
        ) : (
          <span>{text.submit}</span>
        )}
      </button>
    </form>
  );
}
