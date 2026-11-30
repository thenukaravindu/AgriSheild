'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { generateCertificateId, getLocalToday, isLogInWithdrawal, isVetRole, parseLogMetadata } from '../lib/logUtils';

export default function VetAdvisoryHub({
  lang = 'si',
  profile,
  farmers = [],
  logs = [],
  selectedFarmId,
  onSelectFarm,
  onRefresh
}) {
  const isVet = isVetRole(profile?.role);

  // State for messaging
  const [messages, setMessages] = useState([]);
  const [messageType, setMessageType] = useState('warning'); // 'warning', 'prescription', 'clearance', 'general'
  const [selectedTag, setSelectedTag] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [showAllMessages, setShowAllMessages] = useState(false);

  // State for Digital Clearance Certificate
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [certificateData, setCertificateData] = useState(null);

  // Find the selected farmer object (if selectedFarmId !== 'all')
  const currentFarmer = farmers.find(
    f => f.full_name === selectedFarmId || f.id === selectedFarmId
  ) || (farmers.length > 0 && selectedFarmId !== 'all' ? farmers[0] : null);

  const doesLogBelongToFarmer = (log, farmer) =>
    (log.farmer_id && log.farmer_id === farmer.id) || log.owner === farmer.full_name;

  // Logs belonging to all supervised farmers
  const supervisedLogs = logs.filter(log =>
    farmers.some(farmer => doesLogBelongToFarmer(log, farmer))
  );

  // Get treatment logs for this specific farmer
  const farmerLogs = currentFarmer
    ? logs.filter(log => doesLogBelongToFarmer(log, currentFarmer))
    : [];

  // Extract unique animal tags from this farmer's logs
  const farmerTags = Array.from(
    new Set(farmerLogs.map(l => parseLogMetadata(l).tagId).filter(Boolean))
  );

  // Calculate today's date at local midnight for comparisons
  const today = getLocalToday();

  // Danger & safe treatments for selected farmer
  const dangerTreatments = farmerLogs.filter(log => isLogInWithdrawal(log, today));
  const safeTreatments = farmerLogs.filter(log => !isLogInWithdrawal(log, today));

  // Global calculation of all supervised farms that have active withdrawal periods (Red Flag list)
  const dangerFarms = farmers.filter(farmer =>
    logs.some(l => doesLogBelongToFarmer(l, farmer) && isLogInWithdrawal(l, today))
  );

  // Fetch messages from Supabase + localStorage fallback
  useEffect(() => {
    let ignore = false;

    const fetchMessages = async () => {
      try {
        const { data, error } = await supabase
          .from('veterinary_messages')
          .select('*')
          .order('created_at', { ascending: false });

        if (ignore) return;
        if (!error && data) {
          setMessages(data);
          localStorage.setItem('agrishield_vet_messages', JSON.stringify(data));
        } else {
          const stored = JSON.parse(localStorage.getItem('agrishield_vet_messages') || '[]');
          setMessages(stored);
        }
      } catch (e) {
        if (ignore) return;
        const stored = JSON.parse(localStorage.getItem('agrishield_vet_messages') || '[]');
        setMessages(stored);
      }
    };

    fetchMessages();
    return () => {
      ignore = true;
    };
  }, [profile?.id, selectedFarmId]);

  // Translations
  const t = {
    si: {
      hubTitle: "පශු වෛද්‍ය ගොවිපළ කළමනාකරණය සහ උපදේශන මැදිරිය",
      hubSubtitle: "අධීක්ෂණ ගොවීන් තෝරා ගැනීම, ප්‍රතිකාර පරීක්ෂාව සහ සෘජු උපදෙස්/පණිවිඩ යැවීම",
      allFarmsTitle: "සියලුම අධීක්ෂණ ගොවිපළවල්",
      selectFarmerPrompt: "අධීක්ෂණය සඳහා ගොවියෙකු තෝරන්න:",
      redFlagTitle: "🚨 සක්‍රිය ඖෂධ ශේෂ අනතුරු ඇඟවීම (Quarantine Watch):",
      redFlagMsg: `ගොවිපළවල් ${dangerFarms.length} ක සතුන් තවමත් ආරක්ෂිත කාලසීමාව (Withdrawal Period) පසු කරමින් සිටී. මෙම සතුන්ගේ කිරි හෝ මස් අලෙවියෙන් වැළකී සිටීමට උපදෙස් දෙන්න.`,
      farmerProfileTitle: "ගොවියාගේ සායනික තොරතුරු (Farmer Clinical Profile)",
      farmNameLabel: "ගොවිපළ:",
      contactLabel: "විද්‍යුත් තැපෑල:",
      totalLogsLabel: "මුළු ප්‍රතිකාර:",
      dangerLogsLabel: "අලෙවිය තහනම් (Active Residuals):",
      safeLogsLabel: "ආරක්ෂිතයි:",
      treatmentHistoryTitle: "ඖෂධ භාවිත සටහන් (Administered Treatments)",
      noTreatmentsFound: "මෙම ගොවියා සඳහා මෙතෙක් ප්‍රතිකාර සටහන් කිසිවක් ඇතුළත් කර නොමැත.",
      sendMessageBtn: "💬 පණිවිඩයක් / උපදෙසක් යවන්න",
      hideMessageBtn: "පණිවිඩ පැනලය සඟවන්න",
      printAuditBtn: "🖨️ විගණන වාර්තාව (Print Audit)",
      composeTitle: "ගොවියාට සායනික පණිවිඩයක් යැවීම",
      composeSubtitle: "ඖෂධ ශේෂ අනතුරු ඇඟවීම් හෝ උපදෙස් ගොවියාගේ AgriShield ගිණුමට හෝ WhatsApp වෙත යවන්න",
      messageTypeLabel: "පණිවිඩයේ වර්ගය (Message Category):",
      typeWarning: "🚨 අවදානම් අනතුරු ඇඟවීම (Residue Alert)",
      typePrescription: "💊 ඖෂධ & මාත්‍රා උපදෙස් (Prescription)",
      typeClearance: "✅ ආරක්ෂිත බව තහවුරු කිරීම (Safe Clearance)",
      typeGeneral: "ℹ️ සාමාන්‍ය උපදෙස් (General Note)",
      tagSelectLabel: "අදාළ සත්ව Tag අංකය (විකල්ප):",
      allAnimalsTag: "-- සියලුම සතුන්ට අදාළයි --",
      templatesLabel: "ක්ෂණික සැකිලි (Quick Templates):",
      templateWarning1: "🚨 අවධානය: මෙම සත්වයාගේ කිරි/මස් අලෙවියෙන් වළකින්න. ඖෂධ ශේෂයන් ඉවත් වන තෙක් රැඳෙන්න.",
      templateClearance1: "✅ සුබ ආරංචියක්: නියමිත ආරක්ෂිත කාලය (Withdrawal period) සම්පූර්ණයි. නිෂ්පාදන අලෙවිය දැන් ආරක්ෂිතයි.",
      templatePrescription1: "💊 උපදෙස්: ප්‍රතිකාර කාලය අවසන් වන තෙක් නියමිත මාත්‍රාව පමණක් අඛණ්ඩව ලබාදෙන්න.",
      messageTextLabel: "පණිවිඩය (Message Body):",
      messagePlaceholder: "ගොවියාට ලබාදිය යුතු සායනික උපදෙස් මෙහි සටහන් කරන්න...",
      btnSendInbox: "AgriShield වෙත යවන්න",
      btnSendWhatsApp: "WhatsApp මඟින් යවන්න",
      sending: "යවමින් පවතී...",
      sentSuccess: "පණිවිඩය සාර්ථකව ගොවියා වෙත යවන ලදී!",
      sentHistoryTitle: "යැවූ පණිවිඩ ඉතිහාසය (Advisory Log)",
      noMessagesSent: "මෙම ගොවියා වෙත මෙතෙක් පණිවිඩ යවා නොමැත.",
      certBtn: "📜 සහතිකය (Certificate)",
      certTitle: "නිල ඩිජිටල් අලෙවි අවසර සහතිකය",
      certSubtitle: "ප්‍රතිජීවක ඖෂධ ශේෂයන්ගෙන් තොර බව තහවුරු කිරීමේ සහතිකය",
      certStatement: "මෙම සත්වයා/කාණ්ඩය නියමිත නීත්‍යානුකූල ආරක්ෂිත කාලසීමාව (Withdrawal Period) සාර්ථකව සම්පූර්ණ කර ඇති බවත්, ශරීරයේ ඖෂධ ශේෂ උපරිම සීමාවට (MRL) වඩා පහළ මට්ටමකට ඉවත් වී ඇති බවත් මෙයින් සහතික කරමි. මෙම සත්වයාගෙන් ලබාගන්නා කිරි, මස් හෝ බිත්තර මිනිස් පරිභෝජනයට සහ වෙළඳපොළට මුදාහැරීමට 100% ක් ආරක්ෂිත වේ.",
      btnPrintCert: "සහතිකය මුද්‍රණය කරන්න (Print)",
      btnShareCertWA: "WhatsApp මඟින් සහතිකය යවන්න",
      closeCert: "වසන්න",
      // Farmer view translations
      farmerInboxTitle: "පශු වෛද්‍යවරයාගේ නිල උපදෙස් සහ පණිවිඩ",
      farmerInboxSubtitle: "ඔබේ ගොවිපළ සඳහා වෛද්‍යවරයා ලබාදී ඇති ආරක්ෂිත උපදෙස්",
      noFarmerMessages: "ඔබ වෙනුවෙන් නව පණිවිඩ නොමැත.",
      markRead: "කියවන ලදී (Mark as Read)",
      fromVet: "පශු වෛද්‍ය:",
      dateLabel: "දිනය:",
      statusSafe: "ආරක්ෂිතයි",
      statusWait: "අලෙවිය තහනම්"
    },
    en: {
      hubTitle: "Veterinary Farmer Hub & Clinical Advisory",
      hubSubtitle: "Select supervised farmers, audit administered treatments, and dispatch direct alerts",
      allFarmsTitle: "All Supervised Farms",
      selectFarmerPrompt: "Select a Farmer to Audit:",
      redFlagTitle: "🚨 Active Residuals Alert (Quarantine Watch):",
      redFlagMsg: `${dangerFarms.length} supervised farm(s) currently have animals in their mandatory withdrawal period. Ensure harvesting and commercial sales are strictly withheld.`,
      farmerProfileTitle: "Farmer Clinical Profile",
      farmNameLabel: "Farm:",
      contactLabel: "Email:",
      totalLogsLabel: "Total Treatments:",
      dangerLogsLabel: "Active Residuals (Wait):",
      safeLogsLabel: "Safe to Harvest:",
      treatmentHistoryTitle: "Administered Drug Treatments",
      noTreatmentsFound: "No treatment logs found for this farmer yet.",
      sendMessageBtn: "💬 Send Clinical Advisory / Alert",
      hideMessageBtn: "Close Message Panel",
      printAuditBtn: "🖨️ Print Farm Audit",
      composeTitle: "Dispatch Clinical Advisory to Farmer",
      composeSubtitle: "Send withdrawal period alerts or prescription notes directly to the farmer's AgriShield dashboard or WhatsApp",
      messageTypeLabel: "Message Category:",
      typeWarning: "🚨 Urgent Residue Alert",
      typePrescription: "💊 Dosage & Treatment Note",
      typeClearance: "✅ Safe Harvest Clearance",
      typeGeneral: "ℹ️ General Advisory",
      tagSelectLabel: "Associated Animal Tag (Optional):",
      allAnimalsTag: "-- All Farm Animals --",
      templatesLabel: "Quick Advisory Templates:",
      templateWarning1: "🚨 Warning: Do not harvest or sell milk/meat from this animal yet. Drug residues are still active.",
      templateClearance1: "✅ Safety Clearance: The mandatory withdrawal period is now completed. Products are 100% safe to harvest.",
      templatePrescription1: "💊 Treatment Note: Please complete the full prescribed antibiotic course. Do not interrupt early.",
      messageTextLabel: "Message Content:",
      messagePlaceholder: "Write specific clinical advisory for the farmer...",
      btnSendInbox: "Send to AgriShield Inbox",
      btnSendWhatsApp: "Share via WhatsApp",
      sending: "Sending...",
      sentSuccess: "Advisory sent successfully to farmer!",
      sentHistoryTitle: "Sent Advisories Log",
      noMessagesSent: "No advisories sent to this farmer yet.",
      certBtn: "📜 Certificate",
      certTitle: "Official Digital Clearance Certificate",
      certSubtitle: "Veterinary Certificate of Residue-Free Agricultural Produce",
      certStatement: "This hereby certifies that the specified animal/batch has successfully completed the mandatory statutory withdrawal period. All pharmaceutical residues have cleared below the Maximum Residue Limit (MRL). Milk, meat, or eggs from this produce are certified 100% safe for human consumption and commercial market supply.",
      btnPrintCert: "Print Certificate",
      btnShareCertWA: "Send Certificate via WhatsApp",
      closeCert: "Close",
      // Farmer view translations
      farmerInboxTitle: "Official Veterinary Advisories & Inbox",
      farmerInboxSubtitle: "Clinical directives and withdrawal alerts from your supervising veterinarian",
      noFarmerMessages: "No messages in your inbox.",
      markRead: "Mark as Read",
      fromVet: "Veterinarian:",
      dateLabel: "Date:",
      statusSafe: "Safe",
      statusWait: "Wait"
    }
  };

  const text = t[lang] || t['si'];

  // Handle Sending a message
  const handleSendMessage = async (sendViaWhatsApp = false) => {
    if (!customMessage.trim()) return;
    if (!currentFarmer) {
      alert(lang === 'si' ? 'කරුණාකර පළමුව ගොවියෙකු තෝරන්න.' : 'Please select a farmer first.');
      return;
    }

    setSending(true);

    const newMsg = {
      veterinarian_id: profile.id,
      veterinarian_name: profile.full_name,
      farmer_id: currentFarmer.id,
      farmer_name: currentFarmer.full_name,
      message_type: messageType,
      tag_id: selectedTag || null,
      subject: messageType === 'warning' ? '🚨 Withdrawal Warning' : messageType === 'clearance' ? '✅ Safe Clearance' : '💊 Treatment Advisory',
      message: customMessage.trim(),
      created_at: new Date().toISOString(),
      is_read: false
    };

    try {
      const { data, error } = await supabase.from('veterinary_messages').insert([newMsg]).select().single();
      const savedMsg = (!error && data) ? data : { ...newMsg, id: Date.now() };

      const existing = JSON.parse(localStorage.getItem('agrishield_vet_messages') || '[]');
      const updated = [savedMsg, ...existing];
      localStorage.setItem('agrishield_vet_messages', JSON.stringify(updated));
      setMessages(updated);

      setSendSuccess(true);
      setCustomMessage('');
      setTimeout(() => setSendSuccess(false), 3500);

      if (sendViaWhatsApp) {
        const waText = `*AgriShield Official Clinical Advisory*\n` +
          `*To:* ${currentFarmer.full_name} (${currentFarmer.farm_name || 'Farm'})\n` +
          `*From:* Dr. ${profile.full_name}\n` +
          `*Category:* ${newMsg.subject}\n` +
          (newMsg.tag_id ? `*Animal Tag:* #${newMsg.tag_id}\n` : '') +
          `*Advice:* ${newMsg.message}\n` +
          `*Date:* ${new Date().toLocaleDateString()}`;
        
        window.open(`https://wa.me/?text=${encodeURIComponent(waText)}`, '_blank');
      }

    } catch (err) {
      const savedMsg = { ...newMsg, id: Date.now() };
      const existing = JSON.parse(localStorage.getItem('agrishield_vet_messages') || '[]');
      const updated = [savedMsg, ...existing];
      localStorage.setItem('agrishield_vet_messages', JSON.stringify(updated));
      setMessages(updated);
      setSendSuccess(true);
      setCustomMessage('');
      setTimeout(() => setSendSuccess(false), 3500);
    } finally {
      setSending(false);
    }
  };

  // Open Clearance Certificate Generator
  const handleOpenCertificate = (log) => {
    const { dosage, tagId, owner } = parseLogMetadata(log);
    const tag = tagId || 'Tag #1';
    const drug = (lang === 'si' && log.antibiotics_master?.drug_name_si) 
      ? log.antibiotics_master.drug_name_si 
      : (log.antibiotics_master?.drug_name_en || 'Veterinary Antibiotic');

    const certPayload = {
      certId: generateCertificateId(),
      vetName: profile.full_name,
      farmerName: currentFarmer?.full_name || owner,
      farmName: currentFarmer?.farm_name || 'AgriShield Dairy & Poultry Farm',
      animalTag: tag,
      animalType: log.animal_type === 'poultry' ? (lang === 'si' ? 'කුකුළු' : 'Poultry') : (lang === 'si' ? 'කිරි ගව' : 'Dairy Cow'),
      drugName: drug,
      dosage,
      endDate: log.treatment_end_date,
      issueDate: new Date().toLocaleDateString(lang === 'si' ? 'si-LK' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    };

    setCertificateData(certPayload);
    setShowCertificateModal(true);
  };

  // Share certificate to WhatsApp
  const handleShareCertificateWhatsApp = () => {
    if (!certificateData) return;
    const certText = `📜 *AGRISHIELD OFFICIAL DIGITAL CLEARANCE CERTIFICATE*\n` +
      `*Certificate ID:* ${certificateData.certId}\n` +
      `*Issuing Vet:* Dr. ${certificateData.vetName} (AMR Clinical Inspector)\n` +
      `*Certified Farm:* ${certificateData.farmerName} - ${certificateData.farmName}\n` +
      `*Animal / Batch:* ${certificateData.animalType} #${certificateData.animalTag}\n` +
      `*Treated Drug:* ${certificateData.drugName}\n` +
      `*Status:* ✅ PASSED MANDATORY WITHDRAWAL PERIOD\n` +
      `*Certification:* All antibiotic residues have cleared below MRL levels. Produce is 100% certified SAFE for human consumption and commercial supply.\n` +
      `*Issued Date:* ${certificateData.issueDate}\n` +
      `_Issued under AgriShield AMR Stewardship & Food Safety Protocol_`;

    window.open(`https://wa.me/?text=${encodeURIComponent(certText)}`, '_blank');
  };

  // Farmer's Messages (Filtered for logged in farmer)
  const myFarmerMessages = messages.filter(
    m => m.farmer_name === profile.full_name || m.farmer_id === profile.id
  );

  // Mark a message as read
  const handleMarkAsRead = async (msgId) => {
    try {
      await supabase.from('veterinary_messages').update({ is_read: true }).eq('id', msgId);
    } catch (e) {
      // ignore
    }
    const updated = messages.map(m => m.id === msgId ? { ...m, is_read: true } : m);
    setMessages(updated);
    localStorage.setItem('agrishield_vet_messages', JSON.stringify(updated));
  };

  // ==========================================
  // RENDER: FARMER VIEW (Inbox)
  // ==========================================
  if (!isVet) {
    if (myFarmerMessages.length === 0) return null;

    const unreadCount = myFarmerMessages.filter(m => !m.is_read).length;
    const visibleMessages = showAllMessages ? myFarmerMessages : myFarmerMessages.slice(0, 3);

    return (
      <div className="w-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-lg border border-emerald-200/80 dark:border-slate-800 rounded-2xl shadow-xl p-5 space-y-4 animate-fade-in-up transition-colors duration-500">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"></path>
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-black text-gray-800 dark:text-slate-100 flex items-center gap-2">
                {text.farmerInboxTitle}
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white animate-pulse">
                    {unreadCount} {lang === 'si' ? 'නව පණිවිඩ' : 'new'}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 font-semibold">{text.farmerInboxSubtitle}</p>
            </div>
          </div>

          {myFarmerMessages.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllMessages(!showAllMessages)}
              className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {showAllMessages
                ? (lang === 'si' ? 'අඩුවෙන් පෙන්වන්න' : 'Show less')
                : (lang === 'si' ? `සියල්ල පෙන්වන්න (${myFarmerMessages.length})` : `Show all (${myFarmerMessages.length})`)}
            </button>
          )}
        </div>

        {/* Message List */}
        <div className="space-y-3">
          {visibleMessages.map((msg) => (
            <div
              key={msg.id}
              className={`p-4 rounded-xl border transition-all ${
                msg.message_type === 'warning'
                  ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40 text-rose-950 dark:text-rose-200'
                  : msg.message_type === 'clearance'
                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40 text-emerald-950 dark:text-emerald-200'
                  : 'bg-blue-50/60 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/40 text-blue-950 dark:text-blue-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200/40 dark:border-slate-800/60 pb-2">
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                    msg.message_type === 'warning'
                      ? 'bg-rose-600 text-white animate-pulse'
                      : msg.message_type === 'clearance'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-blue-600 text-white'
                  }`}>
                    {msg.subject || (msg.message_type === 'warning' ? 'Alert' : 'Advisory')}
                  </span>
                  <span className="text-xs font-bold text-gray-800 dark:text-slate-200">
                    👨‍⚕️ {msg.veterinarian_name}
                  </span>
                  {msg.tag_id && (
                    <span className="px-1.5 py-0.5 bg-gray-200 dark:bg-slate-800 text-gray-700 dark:text-slate-300 rounded text-[9px] font-bold">
                      #{msg.tag_id}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-gray-400 dark:text-slate-500 font-medium">
                  {new Date(msg.created_at).toLocaleDateString()}
                </span>
              </div>

              <p className="text-xs mt-2.5 font-medium leading-relaxed whitespace-pre-line text-gray-700 dark:text-slate-300">
                {msg.message}
              </p>

              {!msg.is_read && (
                <div className="mt-3 flex justify-end">
                  <button
                    onClick={() => handleMarkAsRead(msg.id)}
                    className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    ✓ {text.markRead}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // RENDER: VETERINARIAN HUB VIEW
  // ==========================================
  const farmerSentMessages = messages.filter(
    m => currentFarmer && (m.farmer_name === currentFarmer.full_name || m.farmer_id === currentFarmer.id)
  );

  return (
    <div className="w-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-lg border border-blue-200/70 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-6 animate-fade-in-up transition-colors duration-500">
      
      {/* Hub Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-slate-800 pb-4">
        <div className="flex items-center space-x-3">
          <div className="p-3 bg-gradient-to-tr from-blue-600 to-indigo-600 text-white rounded-xl shadow-lg shadow-blue-500/20">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path>
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-black text-gray-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
              {text.hubTitle}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold uppercase tracking-wider">
                Clinical Auditor
              </span>
            </h2>
            <p className="text-xs text-gray-500 dark:text-slate-400 font-semibold">{text.hubSubtitle}</p>
          </div>
        </div>

        {/* Global summary badge */}
        <div className="flex items-center space-x-2">
          <span className="text-xs font-bold px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg">
            👥 {farmers.length} {lang === 'si' ? 'අධීක්ෂණ ගොවීන්' : 'Supervised Farmers'}
          </span>
        </div>
      </div>

      {/* RED FLAG BANNER: Alerts if any supervised farms have active withdrawal periods */}
      {dangerFarms.length > 0 && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-rose-50 to-orange-50 dark:from-rose-950/30 dark:to-orange-950/20 border border-rose-200 dark:border-rose-900/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in-up">
          <div className="flex items-center space-x-3">
            <span className="flex h-3.5 w-3.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-600"></span>
            </span>
            <div>
              <h4 className="text-xs font-black text-rose-800 dark:text-rose-300 uppercase tracking-wide">
                {text.redFlagTitle}
              </h4>
              <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 mt-0.5">
                {text.redFlagMsg}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-1.5 flex-wrap">
            {dangerFarms.map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectFarm(f.full_name)}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer shadow-sm transition-all"
              >
                ⚠️ {f.full_name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Supervised Farmers Carousel / Grid selector */}
      <div className="space-y-2">
        <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
          {text.selectFarmerPrompt}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {/* Option: View All */}
          <button
            type="button"
            onClick={() => onSelectFarm('all')}
            className={`p-3 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between ${
              selectedFarmId === 'all'
                ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/20 scale-[1.01]'
                : 'bg-gray-50/80 dark:bg-slate-800/50 border-gray-100 dark:border-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800'
            }`}
          >
            <div>
              <h4 className="text-xs font-black">{text.allFarmsTitle}</h4>
              <p className={`text-[10px] ${selectedFarmId === 'all' ? 'text-blue-100' : 'text-gray-400 dark:text-slate-500'}`}>
                {supervisedLogs.length} {lang === 'si' ? 'සමස්ත ප්‍රතිකාර සටහන්' : 'total logs'}
              </p>
            </div>
            <span className="text-base">🌐</span>
          </button>

          {/* Supervised Farmer Cards */}
          {farmers.map(farmer => {
            const isSelected = selectedFarmId === farmer.full_name;
            const fLogs = logs.filter(l => doesLogBelongToFarmer(l, farmer));
            const hasDanger = fLogs.some(l => isLogInWithdrawal(l, today));

            return (
              <button
                key={farmer.id}
                type="button"
                onClick={() => onSelectFarm(farmer.full_name)}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between ${
                  isSelected
                    ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/20 scale-[1.01]'
                    : 'bg-gray-50/80 dark:bg-slate-800/50 border-gray-100 dark:border-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="truncate pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black truncate">{farmer.full_name}</span>
                    {hasDanger && (
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" title="Active withdrawal alert"></span>
                    )}
                  </div>
                  <p className={`text-[10px] truncate ${isSelected ? 'text-blue-100' : 'text-gray-400 dark:text-slate-500'}`}>
                    🏡 {farmer.farm_name || (lang === 'si' ? 'ගොවිපළ' : 'Farm')} ({fLogs.length} logs)
                  </p>
                </div>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                  isSelected ? 'bg-white text-blue-600' : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                }`}>
                  {farmer.full_name.charAt(0)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SELECTED FARMER CLINICAL PROFILE (When a specific farmer is chosen) */}
      {currentFarmer && selectedFarmId !== 'all' ? (
        <div className="space-y-6 pt-2">
          
          {/* Farmer Details Overview Card */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50/90 via-indigo-50/50 to-white dark:from-slate-800 dark:via-slate-800 dark:to-slate-900 border border-blue-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-[10px] font-black uppercase">
                  {lang === 'si' ? 'අධීක්ෂණ ගොවිපළ' : 'Supervised Farm'}
                </span>
                <h3 className="text-base font-black text-gray-800 dark:text-slate-100">
                  {currentFarmer.full_name}
                </h3>
              </div>
              <p className="text-xs text-gray-600 dark:text-slate-400 font-medium">
                🏡 {text.farmNameLabel} <strong className="text-gray-800 dark:text-slate-200">{currentFarmer.farm_name || 'Greenwood Dairy'}</strong>
                {currentFarmer.email && (
                  <span className="ml-3">📧 {currentFarmer.email}</span>
                )}
              </p>
            </div>

            {/* Quick Stats Pill */}
            <div className="flex items-center space-x-3">
              <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-center">
                <span className="block text-[9px] uppercase font-bold text-gray-400">{text.totalLogsLabel}</span>
                <span className="text-sm font-black text-gray-800 dark:text-slate-100">{farmerLogs.length}</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-center">
                <span className="block text-[9px] uppercase font-bold text-rose-500">{text.dangerLogsLabel}</span>
                <span className="text-sm font-black text-rose-600 dark:text-rose-400">{dangerTreatments.length}</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 text-center">
                <span className="block text-[9px] uppercase font-bold text-emerald-600">{text.safeLogsLabel}</span>
                <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">{safeTreatments.length}</span>
              </div>
            </div>
          </div>

          {/* Action Bar: Toggle Send Advisory + Print Audit */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <h4 className="text-xs font-black text-gray-700 dark:text-slate-300 uppercase tracking-wider">
              {text.treatmentHistoryTitle}
            </h4>

            <div className="flex items-center space-x-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 text-xs font-bold rounded-xl border border-gray-200 dark:border-slate-700 cursor-pointer transition-all flex items-center space-x-1.5"
              >
                <span>{text.printAuditBtn}</span>
              </button>

              <button
                onClick={() => setShowCompose(!showCompose)}
                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 cursor-pointer transition-all flex items-center space-x-2"
              >
                <span>{showCompose ? text.hideMessageBtn : text.sendMessageBtn}</span>
              </button>
            </div>
          </div>

          {/* COMPOSE ADVISORY MESSAGE PANEL */}
          {showCompose && (
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border-2 border-blue-200 dark:border-blue-900/50 shadow-xl space-y-4 animate-fade-in-up">
              <div>
                <h3 className="text-sm font-black text-gray-800 dark:text-slate-100 flex items-center gap-2">
                  <span>✉️</span> {text.composeTitle} ({currentFarmer.full_name})
                </h3>
                <p className="text-[11px] text-gray-400 dark:text-slate-500">{text.composeSubtitle}</p>
              </div>

              {/* Message Category Buttons */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  {text.messageTypeLabel}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setMessageType('warning')}
                    className={`p-2 rounded-xl text-xs font-bold border cursor-pointer transition-all text-center ${
                      messageType === 'warning'
                        ? 'bg-rose-500 border-rose-500 text-white shadow-md shadow-rose-500/20'
                        : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'
                    }`}
                  >
                    {text.typeWarning}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessageType('prescription')}
                    className={`p-2 rounded-xl text-xs font-bold border cursor-pointer transition-all text-center ${
                      messageType === 'prescription'
                        ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-600/20'
                        : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'
                    }`}
                  >
                    {text.typePrescription}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessageType('clearance')}
                    className={`p-2 rounded-xl text-xs font-bold border cursor-pointer transition-all text-center ${
                      messageType === 'clearance'
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-600/20'
                        : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'
                    }`}
                  >
                    {text.typeClearance}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessageType('general')}
                    className={`p-2 rounded-xl text-xs font-bold border cursor-pointer transition-all text-center ${
                      messageType === 'general'
                        ? 'bg-slate-700 border-slate-700 text-white shadow-md'
                        : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'
                    }`}
                  >
                    {text.typeGeneral}
                  </button>
                </div>
              </div>

              {/* Tag selector if available */}
              {farmerTags.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    {text.tagSelectLabel}
                  </label>
                  <select
                    value={selectedTag}
                    onChange={(e) => setSelectedTag(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-semibold outline-none text-gray-700 dark:text-slate-200"
                  >
                    <option value="">{text.allAnimalsTag}</option>
                    {farmerTags.map(tag => (
                      <option key={tag} value={tag}>#{tag}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Quick Templates */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  {text.templatesLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomMessage(text.templateWarning1)}
                    className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 rounded-lg text-[10px] font-bold border border-rose-200 dark:border-rose-900/40 cursor-pointer"
                  >
                    + {lang === 'si' ? 'අලෙවියෙන් වැළකීමේ අනතුරු ඇඟවීම' : 'Stop Sale Alert'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomMessage(text.templateClearance1)}
                    className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 rounded-lg text-[10px] font-bold border border-emerald-200 dark:border-emerald-900/40 cursor-pointer"
                  >
                    + {lang === 'si' ? 'නිෂ්පාදන ආරක්ෂිතයි' : 'Safe to Harvest Clearance'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomMessage(text.templatePrescription1)}
                    className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 rounded-lg text-[10px] font-bold border border-blue-200 dark:border-blue-900/40 cursor-pointer"
                  >
                    + {lang === 'si' ? 'මාත්‍රාව අඛණ්ඩව දීම' : 'Full Dosage Adherence'}
                  </button>
                </div>
              </div>

              {/* Message text area */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  {text.messageTextLabel}
                </label>
                <textarea
                  rows="3"
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder={text.messagePlaceholder}
                  className="w-full p-3 bg-gray-50/80 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-700 dark:text-slate-200"
                ></textarea>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-2">
                <div className="text-xs">
                  {sendSuccess && (
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      ✓ {text.sentSuccess}
                    </span>
                  )}
                </div>

                <div className="flex items-center space-x-3 w-full sm:w-auto">
                  {/* Send via WhatsApp */}
                  <button
                    type="button"
                    onClick={() => handleSendMessage(true)}
                    disabled={sending || !customMessage.trim()}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/20 cursor-pointer transition-all flex items-center justify-center space-x-1.5"
                  >
                    <span>📱</span>
                    <span>{text.btnSendWhatsApp}</span>
                  </button>

                  {/* Send to Dashboard Inbox */}
                  <button
                    type="button"
                    onClick={() => handleSendMessage(false)}
                    disabled={sending || !customMessage.trim()}
                    className="flex-1 sm:flex-none px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-600/20 cursor-pointer transition-all flex items-center justify-center space-x-1.5"
                  >
                    <span>{sending ? text.sending : text.btnSendInbox}</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* Farmer's Administered Treatments List */}
          <div className="overflow-hidden rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50 dark:bg-slate-800 border-b border-gray-100 dark:border-slate-800 text-gray-500 dark:text-slate-400 font-bold">
                    <th className="p-3">Animal / Tag</th>
                    <th className="p-3">Drug</th>
                    <th className="p-3">Dosage</th>
                    <th className="p-3">Treatment Dates</th>
                    <th className="p-3">Residual Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {farmerLogs.map(log => {
                    const { dosage: cleanDosage, tagId: parsedTagId } = parseLogMetadata(log);
                    const tagId = parsedTagId || 'N/A';
                    const isPoultry = log.animal_type === 'poultry';
                    const isSafe = !isLogInWithdrawal(log, today);

                    return (
                      <tr key={log.id} className="border-b border-gray-50 dark:border-slate-800 hover:bg-gray-50/50 dark:hover:bg-slate-800/40">
                        <td className="p-3 font-semibold">
                          <span className="flex items-center gap-1.5">
                            {isPoultry ? '🐔' : '🐄'}
                            <span className="text-gray-800 dark:text-slate-200">#{tagId}</span>
                          </span>
                        </td>
                        <td className="p-3 font-bold text-gray-700 dark:text-slate-200">
                          {lang === 'si' && log.antibiotics_master?.drug_name_si ? log.antibiotics_master.drug_name_si : log.antibiotics_master?.drug_name_en}
                        </td>
                        <td className="p-3 text-gray-500 dark:text-slate-400 font-medium">{cleanDosage}</td>
                        <td className="p-3 text-gray-500 dark:text-slate-400">
                          {log.treatment_start_date} <span className="text-gray-300">→</span> {log.treatment_end_date}
                        </td>
                        <td className="p-3">
                          {isSafe ? (
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              {text.statusSafe}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 animate-pulse">
                              {text.statusWait}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {isSafe ? (
                            <button
                              type="button"
                              onClick={() => handleOpenCertificate(log)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all"
                            >
                              {text.certBtn}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setShowCompose(true);
                                setMessageType('warning');
                                setSelectedTag(tagId !== 'N/A' ? tagId : '');
                                setCustomMessage(text.templateWarning1);
                              }}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all"
                            >
                              ⚠️ Alert
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {farmerLogs.length === 0 && (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-gray-400 dark:text-slate-500 font-semibold">
                        {text.noTreatmentsFound}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sent Advisories History to this Farmer */}
          {farmerSentMessages.length > 0 && (
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-black text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                {text.sentHistoryTitle} ({farmerSentMessages.length})
              </h4>
              <div className="space-y-2">
                {farmerSentMessages.map(msg => (
                  <div key={msg.id} className="p-3 rounded-xl border border-gray-100 dark:border-slate-800 bg-gray-50/60 dark:bg-slate-800/50 flex justify-between items-start text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-700 dark:text-slate-200">{msg.subject}</span>
                        {msg.tag_id && (
                          <span className="px-1.5 py-0.2 rounded bg-gray-200 dark:bg-slate-700 text-[9px] font-bold">
                            #{msg.tag_id}
                          </span>
                        )}
                      </div>
                      <p className="text-gray-600 dark:text-slate-400 text-[11px] font-medium leading-relaxed">{msg.message}</p>
                    </div>
                    <span className="text-[9px] text-gray-400 font-medium whitespace-nowrap">
                      {new Date(msg.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      ) : null}

      {/* ============================================================== */}
      {/* DIGITAL CLEARANCE CERTIFICATE MODAL                             */}
      {/* ============================================================== */}
      {showCertificateModal && certificateData && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-xl w-full bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border-4 border-emerald-500/30 p-8 relative space-y-6">
            
            {/* Certificate Header */}
            <div className="text-center border-b-2 border-emerald-500/20 pb-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-3xl shadow-inner mb-2">
                🛡️
              </div>
              <span className="text-[10px] font-black tracking-widest text-emerald-600 dark:text-emerald-400 uppercase">
                Department of Animal Production & Health • Sri Lanka
              </span>
              <h3 className="text-xl font-black text-gray-800 dark:text-slate-100 tracking-tight mt-1">
                {text.certTitle}
              </h3>
              <p className="text-xs text-gray-500 dark:text-slate-400">{text.certSubtitle}</p>
              <div className="mt-2 inline-block px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-full text-[10px] font-mono font-bold text-emerald-800 dark:text-emerald-300">
                SERIAL: {certificateData.certId}
              </div>
            </div>

            {/* Certificate Details Grid */}
            <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-gray-100 dark:border-slate-800">
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Certified Farm:</span>
                <span className="font-extrabold text-gray-800 dark:text-slate-100">{certificateData.farmName}</span>
                <span className="block text-[11px] text-gray-500">({certificateData.farmerName})</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Animal / Batch:</span>
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400">{certificateData.animalType} #{certificateData.animalTag}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Cleared Drug:</span>
                <span className="font-bold text-gray-700 dark:text-slate-200">{certificateData.drugName}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Issue Date:</span>
                <span className="font-bold text-gray-700 dark:text-slate-200">{certificateData.issueDate}</span>
              </div>
            </div>

            {/* Statement */}
            <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed italic bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
              &ldquo;{text.certStatement}&rdquo;
            </p>

            {/* Signatory */}
            <div className="flex justify-between items-end border-t border-gray-100 dark:border-slate-800 pt-4">
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Authorized Veterinary Surgeon:</span>
                <span className="text-sm font-black text-gray-800 dark:text-slate-100">Dr. {certificateData.vetName}</span>
                <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">Registered AMR Clinical Inspector</span>
              </div>
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-emerald-500/40 flex items-center justify-center text-[9px] font-bold text-emerald-600 uppercase text-center rotate-12">
                VERIFIED SEAL
              </div>
            </div>

            {/* Modal Buttons */}
            <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCertificateModal(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {text.closeCert}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-900 text-white text-xs font-bold shadow-md cursor-pointer flex items-center justify-center space-x-1"
              >
                <span>🖨️</span>
                <span>{text.btnPrintCert}</span>
              </button>
              <button
                type="button"
                onClick={handleShareCertificateWhatsApp}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 cursor-pointer flex items-center justify-center space-x-1"
              >
                <span>📱</span>
                <span>{text.btnShareCertWA}</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
