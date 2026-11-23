import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';
import AdminPanel from './AdminPanel';
import HomePage from './components/HomePage';
import WaitingPage from './components/WaitingPage';
import ResultPage from './components/ResultPage';
import QuestionMultipleChoice from './components/QuestionMultipleChoice';
import QuestionInstructionSet from './components/QuestionInstructionSet';
import QuestionMatchingTask from './components/QuestionMatchingTask';
import QuestionSimulatedUI from './components/QuestionSimulatedUI';
import FaceRegistrationModal from './components/FaceRegistrationModal';
import FaceProctoringWidget from './components/FaceProctoringWidget';
import AntiScreenCaptureShield from './components/AntiScreenCaptureShield';
import AdminLoginModal from './components/AdminLoginModal';
import { examQuestions as q1 } from './1-level.js';
import { examQuestions as q2 } from './2-level.js';
import { examQuestions as q3 } from './3-level.js';
import { examQuestions as q1Ru } from './1-level-ru.js';
import { examQuestions as q2Ru } from './2-level-ru.js';
import { examQuestions as q3Ru } from './3-level-ru.js';


const getInitialSession = () => {
  try {
    const isAdminAuth = typeof window !== 'undefined' 
      ? sessionStorage.getItem('ic3_admin_auth') === 'true' 
      : false;
    const saved = typeof window !== 'undefined' ? localStorage.getItem('ic3_session') : null;
    const parsed = saved ? JSON.parse(saved) : null;

    // URL orqali to'g'ridan-to'g'ri bo'limlarga kirishni bloklash:
    if (typeof window !== 'undefined' && window.location.hash) {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('admin') && isAdminAuth) {
        return { appState: 'ADMIN', ...(parsed || {}) };
      }
      try {
        window.history.replaceState(null, '', window.location.pathname);
      } catch (e) {}
    }

    // Faqat haqiqiy faol imtihon sessiyasi bo'lsa (F5 yangilanganda tiklanadi)
    if (parsed && parsed.appState === 'EXAM' && parsed.sessionId && parsed.registration?.email) {
      return parsed;
    }

    if (isAdminAuth) {
      return { appState: 'ADMIN' };
    }
  } catch (e) {
    console.error("Session restore failed:", e);
  }
  return null;
};

function App() {
  const initialSession = getInitialSession();
  const [sessionId, setSessionId] = useState(initialSession?.sessionId || null);
  const [questions, setQuestions] = useState(initialSession?.questions || []);
  const [currentIndex, setCurrentIndex] = useState(initialSession?.currentIndex ?? 0);
  const [openDropdownId, setOpenDropdownId] = useState(null); 
  const [appState, setAppState] = useState(initialSession?.appState || 'HOME'); // 'HOME', 'WAITING', 'ADMIN', 'EXAM', 'RESULT'
  
  const [language, setLanguage] = useState(() => {
    try {
      if (initialSession?.registration?.language) return initialSession.registration.language;
      const saved = localStorage.getItem('ic3_exam_language');
      if (saved === 'ru' || saved === 'en') return saved;
    } catch (e) {}
    return 'en'; // Boshlang'ich default til: ingliz tili
  });

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    try {
      localStorage.setItem('ic3_exam_language', newLang);
    } catch (e) {}
    setRegistration(prev => ({
      ...prev,
      language: newLang
    }));
  };

  const isMatchingRequest = (r, lvl, lang) => {
    if (!r) return false;
    const rLevel = (r.level || '').trim();
    const targetWithLang = `${lvl} (${lang.toUpperCase()})`;
    if (rLevel === targetWithLang) return true;
    if (r.language && r.language.toLowerCase() === lang.toLowerCase() && (rLevel === lvl || rLevel.startsWith(lvl))) return true;
    if (lang === 'en' && rLevel === lvl) return true;
    return false;
  };

  const [registration, setRegistration] = useState(initialSession?.registration || { firstName: '', lastName: '', email: '', level: '', language: 'en' });
  
  const [registrationErrors, setRegistrationErrors] = useState({ firstName: false, lastName: false, email: false, level: false });
  const [requestId, setRequestId] = useState(initialSession?.requestId || null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showFaceModal, setShowFaceModal] = useState(false);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(initialSession?.showAdminLogin || false);
  const [modalMode, setModalMode] = useState('ENROLL'); // 'ENROLL' | 'VERIFY'
  const [adminApprovedPhoto, setAdminApprovedPhoto] = useState(null);
  const [adminApprovedDescriptor, setAdminApprovedDescriptor] = useState(null);


  const [adminCreds, setAdminCreds] = useState({ firstName: 'admin', email: '0807' });
  const [showInactiveModal, setShowInactiveModal] = useState(false);
  const [mobileSidebar, setMobileSidebar] = useState(null);
  const [selectedSourceId, setSelectedSourceId] = useState(null);

  const currentNavBtnRef = useRef(null);

  // Faol savol o'zgarganda navigatsiyada avtomatik ko'rsatish
  useEffect(() => {
    if (currentNavBtnRef.current) {
      try {
        currentNavBtnRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (e) {}
    }
  }, [currentIndex]);

  // Save session to localStorage on active state change
  useEffect(() => {
    if (appState === 'EXAM' || appState === 'WAITING' || appState === 'RESULT') {
      localStorage.setItem('ic3_session', JSON.stringify({
        sessionId,
        requestId,
        appState,
        questions,
        currentIndex,
        registration
      }));
    } else if (appState === 'ADMIN') {
      sessionStorage.setItem('ic3_admin_auth', 'true');
    } else if (appState === 'HOME') {
      localStorage.removeItem('ic3_session');
      sessionStorage.removeItem('ic3_admin_auth');
      localStorage.removeItem('ic3_admin_auth');
    }
  }, [appState, sessionId, requestId, questions, currentIndex, registration]);

  // URL orqali bo'limlarga kirishni bloklash va URL manzilini toza root (/) da saqlash
  useEffect(() => {
    if (appState === 'ADMIN') {
      sessionStorage.setItem('ic3_admin_auth', 'true');
    } else {
      // EXAM, WAITING, RESULT yoki HOME holatida URL manzilida hech qanday ssilka ko'rsatilmaydi
      // Bu foydalanuvchilar ssilkani nusxalab yoki URL orqali kirishiga yo'l qo'ymaydi
      if (typeof window !== 'undefined' && window.location.hash) {
        try {
          window.history.replaceState(null, '', window.location.pathname);
        } catch (e) {}
      }
    }
  }, [appState]);

  // Listen for browser navigation (URL o'zgarishi va orqaga/oldinga tugmalarini tutish)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = (window.location.hash || '').toLowerCase();
      const isAdminAuth = sessionStorage.getItem('ic3_admin_auth') === 'true';

      // Faqat avtorizatsiyadan o'tgan admingagina ruxsat
      if (hash.includes('admin') && isAdminAuth) {
        setAppState('ADMIN');
        setShowAdminLoginModal(false);
        return;
      }

      // Ruxsatsiz har qanday URL urinishini (masalan #/exam, #/waiting, #/result, #/admin) darhol tozalaymiz
      try {
        window.history.replaceState(null, '', window.location.pathname);
      } catch (err) {}

      // Faqat haqiqiy faol va tasdiqlangan imtihon sessiyasi bo'lsagina EXAM holatida qoladi
      const saved = localStorage.getItem('ic3_session');
      if (saved) {
        try {
          const p = JSON.parse(saved);
          if (p.appState === 'EXAM' && p.sessionId && p.registration?.email) {
            setAppState('EXAM');
            return;
          }
        } catch (err) {}
      }

      // Boshqa barcha URL orqali kirish urinishlari qat'iy bloklanadi va HOME ga o'tkaziladi
      setShowAdminLoginModal(false);
      setAppState('HOME');
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Anti-cheat protection — faqat EXAM holatida ishlaydi
  useEffect(() => {
    if (appState !== 'EXAM') return;

    const handleKeyDown = (e) => {
      // Prevent F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U, Ctrl+P, Ctrl+S, Ctrl+C
      if (
        e.key === 'F12' || 
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J')) || 
        (e.ctrlKey && (e.key === 'U' || e.key === 'u' || e.key === 'p' || e.key === 'P' || e.key === 's' || e.key === 'S' || e.key === 'c' || e.key === 'C'))
      ) {
        e.preventDefault();
      }
      // Clear clipboard if PrintScreen is pressed
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault();
        if (navigator.clipboard) navigator.clipboard.writeText('');
      }
      // Mac screenshot shortcuts
      if (e.metaKey && e.shiftKey && (e.key === '3' || e.key === '4' || e.key === '5')) {
        e.preventDefault();
      }
    };

    const handleContextMenu = (e) => e.preventDefault();

    const handleCopy = (e) => {
      e.preventDefault();
      if (e.clipboardData) e.clipboardData.setData('text/plain', '');
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCopy);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCopy);
    };
  }, [appState]);

  const [levelsStatus, setLevelsStatus] = useState({ '1-Level': true, '2-Level': true, '3-Level': true });

  useEffect(() => {
    async function loadSettings() {
      try {
        const { data, error } = await supabase.from('settings').select('*');
        if (error) {
          console.warn("Could not load settings from database:", error);
          return;
        }
        if (data) {
          const levels = data.find(d => d.key === 'levels_status');
          const admin = data.find(d => d.key === 'admin_creds');
          if (levels && levels.value) setLevelsStatus(levels.value);
          if (admin && admin.value) setAdminCreds(admin.value);
        }
      } catch (err) {
        console.warn("loadSettings error:", err);
      }
    }
    loadSettings();
  }, []);

  useEffect(() => {
    if (appState === 'HOME') {
      localStorage.removeItem('ic3_session');
      setQuestions([]);
      setCurrentIndex(0);
      setSessionId(null);
      setRequestId(null);
    }
  }, [appState]);

  useEffect(() => {
    if (sessionId && appState !== 'HOME' && appState !== 'ADMIN') {
      const timer = setTimeout(async () => {
        try {
          // Xotirani 98% tejash: bazaga savollar matni va variantlari emas, faqat holati va tanlangan javoblari saqlanadi
          const compactQuestions = (questions || []).map(q => ({
            id: q.id,
            status: q.status || 'Not Started',
            userAnswers: q.userAnswers || null
          }));

          const cleanReg = registration ? {
            firstName: registration.firstName,
            lastName: registration.lastName,
            email: registration.email,
            level: registration.level,
            language: registration.language
          } : null;

          await supabase.from('exam_sessions').update({
            questions: compactQuestions,
            current_index: currentIndex,
            app_state: appState,
            registration: cleanReg
          }).eq('id', sessionId);
        } catch (e) {
          console.error("Session sync error:", e);
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [questions, currentIndex, appState, registration, sessionId]);

  useEffect(() => {
    async function loadQuestions() {
      if (appState === 'EXAM' && questions.length === 0) {
        let levelNum = 1;
        const lvlStr = registration.level || '';
        if (lvlStr.startsWith('1-Level')) levelNum = 1;
        else if (lvlStr.startsWith('2-Level')) levelNum = 2;
        else if (lvlStr.startsWith('3-Level')) levelNum = 3;

        const isRussian = (registration.language === 'ru') || (language === 'ru') || lvlStr.includes('(RU)');

        let rawQuestions = [];

        // Savollarni tanlangan til va darajaga qarab yuklaymiz
        if (levelNum === 1) rawQuestions = isRussian ? q1Ru : q1;
        else if (levelNum === 2) rawQuestions = isRussian ? q2Ru : q2;
        else rawQuestions = isRussian ? q3Ru : q3;

        const shuffleArray = (arr) => {
          if (!Array.isArray(arr)) return arr;
          const clone = [...arr];
          for (let i = clone.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [clone[i], clone[j]] = [clone[j], clone[i]];
          }
          return clone;
        };

        const initial = rawQuestions.map((q, idx) => {
          let normalizedQ = JSON.parse(JSON.stringify(q));
          normalizedQ.id = idx + 1;
          
          if (normalizedQ.type === 'SINGLE CHOICE') {
            normalizedQ.type = 'MULTIPLE CHOICE';
          }

          if (normalizedQ.type === 'MATCHING') {
            if (normalizedQ.options && normalizedQ.options.some(opt => opt.text && opt.text.includes('->'))) {
              normalizedQ.type = 'MATCHING TASK';
              normalizedQ.sourceItems = [];
              normalizedQ.targetAreas = [];
              
              normalizedQ.options.forEach((opt) => {
                const parts = opt.text.split('->');
                const leftText = parts[0].trim();
                const rightText = parts.slice(1).join('->').trim();
                const srcId = `src_${opt.id}`;
                const tgtId = `tgt_${opt.id}`;
                normalizedQ.targetAreas.push({ id: tgtId, label: rightText || leftText, correctAnswer: srcId });
              });

              const shuffledOptions = shuffleArray(normalizedQ.options);
              shuffledOptions.forEach((opt) => {
                const parts = opt.text.split('->');
                const leftText = parts[0].trim();
                const srcId = `src_${opt.id}`;
                normalizedQ.sourceItems.push({ id: srcId, text: leftText });
              });

              delete normalizedQ.options;
              delete normalizedQ.correctAnswers;
            } else {
              normalizedQ.type = 'MULTIPLE CHOICE';
            }
          }
          
          if (normalizedQ.type === 'TRUE_FALSE_MATRIX' || normalizedQ.type === 'YES_NO_MATRIX') {
            normalizedQ.type = 'INSTRUCTION SET';
            normalizedQ.statements = (normalizedQ.options || []).map((opt, i) => ({
              id: opt.id || `s${i}`,
              text: opt.text,
              options: q.type === 'TRUE_FALSE_MATRIX' 
                ? (isRussian ? ['Верно', 'Неверно'] : ['True', 'False']) 
                : (isRussian ? ['Да', 'Нет'] : ['Yes', 'No']),
              correctAnswer: opt.answer || opt.correctAnswer
            }));
          }

          if (normalizedQ.options && Array.isArray(normalizedQ.options)) {
            normalizedQ.options = shuffleArray(normalizedQ.options);
          }

          if (normalizedQ.statements && Array.isArray(normalizedQ.statements)) {
            normalizedQ.statements = shuffleArray(normalizedQ.statements);
          }

          if (normalizedQ.sourceItems && Array.isArray(normalizedQ.sourceItems)) {
            normalizedQ.sourceItems = shuffleArray(normalizedQ.sourceItems);
          }

          return {
            ...normalizedQ,
            userAnswers: (normalizedQ.type === 'INSTRUCTION SET' || normalizedQ.type === 'MATCHING TASK') ? {} : [],
            status: 'Not Started' 
          };
        });

        setQuestions(initial);
        setCurrentIndex(0);
      }
    }
    loadQuestions();
  }, [appState, registration.level, registration.language, language, questions.length]);

  useEffect(() => {
    let intervalId;
    if (appState === 'WAITING' && requestId) {
      intervalId = setInterval(async () => {
        try {
          // Ortiqcha trafikni 99% tejash: kutish paytida har 3 soniyada butun rasm emas, faqat 'status' tekshiriladi
          const { data: statusCheck, error: statusErr } = await supabase
            .from('requests')
            .select('status')
            .eq('id', requestId)
            .single();
            
          if (statusErr) {
            console.warn("Polling request check warning:", statusErr.message);
            return;
          }

          if (statusCheck) {
            if (statusCheck.status === 'approved') {
              clearInterval(intervalId);
              
              // Faqat admin tasdiqlagandagina to'liq ma'lumotlar bir marta olinadi
              const { data } = await supabase
                .from('requests')
                .select('*')
                .eq('id', requestId)
                .single();

              if (!data) return;

              setQuestions([]);
              setCurrentIndex(0);
              const approvedLang = data.language || (data.level?.includes('(RU)') ? 'ru' : 'en');
              const approvedCredentials = {
                firstName: data.firstName,
                lastName: data.lastName,
                email: (data.email || '').trim().toLowerCase(),
                level: data.level,
                language: approvedLang,
                photo: data.photo
              };
              setLanguage(approvedLang);
              setRegistration(approvedCredentials);
              const { data: newSession } = await supabase
                .from('exam_sessions')
                .insert([{ 
                  email: approvedCredentials.email, 
                  registration: {
                    firstName: approvedCredentials.firstName,
                    lastName: approvedCredentials.lastName,
                    email: approvedCredentials.email,
                    level: approvedCredentials.level,
                    language: approvedCredentials.language
                  }, 
                  app_state: 'EXAM' 
                }])
                .select();
              if (newSession && newSession.length > 0) {
                setSessionId(newSession[0].id);
              }
              setAppState('EXAM');
            } else if (statusCheck.status === 'rejected') {
              alert('Sizning so\'rovingiz admin tomonidan rad etildi.');
              setAppState('HOME');
              clearInterval(intervalId);
            }
          }
        } catch (err) {
          console.warn("Polling interval unexpected error:", err);
        }
      }, 3000);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [appState, requestId, registration]);

  if (appState === 'EXAM' && questions.length === 0) return (
    <div className="min-h-screen flex items-center justify-center bg-[#e6ebf0] font-semibold text-[#1a446b]">
      <div className="flex items-center gap-3 bg-white px-6 py-4 rounded-sm shadow-md">
        <svg className="w-6 h-6 animate-spin text-[#1a446b]" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
        Loading Exam Workspace...
      </div>
    </div>
  );

  const currentQ = questions[currentIndex] || null;
  
  const startedCount = questions.filter(q => q.status !== 'Not Started').length;
  const correctCount = questions.filter(q => q.status === 'Correct').length;
  const reviewCount = questions.filter(q => q.status === 'Review').length;
  const progressPercent = questions.length > 0 ? Math.round((startedCount / questions.length) * 100) : 0;

  // --- Handlers for MULTIPLE CHOICE ---
  const toggleOption = (optId) => {
    if (!currentQ || currentQ.status === 'Correct' || currentQ.status === 'Review') return;
    if (currentQ.type !== 'MULTIPLE CHOICE' && currentQ.type !== 'SIMULATED_UI') return;

    let newAnswers = [...(currentQ.userAnswers || [])];
    const isSelected = newAnswers.includes(optId);
    const requiredCount = currentQ.answersRequired || 1;
    
    if (isSelected) {
      newAnswers = newAnswers.filter(id => id !== optId);
    } else {
      if (newAnswers.length < requiredCount) {
        newAnswers.push(optId);
      } else if (requiredCount === 1) {
        newAnswers = [optId];
      } else {
        newAnswers = [...newAnswers.slice(1), optId];
      }
    }
    
    setQuestions(prev => prev.map((q, i) => {
      if (i === currentIndex) {
        return { 
          ...q, 
          userAnswers: newAnswers,
          status: newAnswers.length > 0 ? 'In Progress' : 'Not Started'
        };
      }
      return q;
    }));
  };

  // --- Handlers for INSTRUCTION SET ---
  const handleSelectAnswer = (stmtId, value) => {
    if (!currentQ || currentQ.status === 'Correct' || currentQ.status === 'Review') return;

    const newAnswers = { ...(currentQ.userAnswers || {}), [stmtId]: value };
    const answeredCount = Object.keys(newAnswers).length;
    
    setQuestions(prev => prev.map((q, i) => {
      if (i === currentIndex) {
        return {
          ...q,
          userAnswers: newAnswers,
          status: answeredCount > 0 ? 'In Progress' : 'Not Started'
        };
      }
      return q;
    }));
    setOpenDropdownId(null);
  };

  // --- Handlers for MATCHING TASK ---
  const handleSourceClick = (sourceId) => {
    if (!currentQ || currentQ.status === 'Correct' || currentQ.status === 'Review') return;
    if (selectedSourceId === sourceId) {
      setSelectedSourceId(null);
    } else {
      setSelectedSourceId(sourceId);
    }
  };

  const handleTargetClick = (targetId) => {
    if (!currentQ || currentQ.status === 'Correct' || currentQ.status === 'Review') return;
    if (!selectedSourceId) return;

    const newAnswers = { ...(currentQ.userAnswers || {}) };
    for (const [key, val] of Object.entries(newAnswers)) {
      if (val === selectedSourceId) {
        delete newAnswers[key];
      }
    }
    newAnswers[targetId] = selectedSourceId;
    
    const answeredCount = Object.keys(newAnswers).length;
    setQuestions(prev => prev.map((q, i) => {
      if (i === currentIndex) {
        return {
          ...q,
          userAnswers: newAnswers,
          status: answeredCount > 0 ? 'In Progress' : 'Not Started'
        };
      }
      return q;
    }));
    
    setSelectedSourceId(null);
  };

  const handleDragStart = (e, sourceId) => {
    if (!currentQ || currentQ.status === 'Correct' || currentQ.status === 'Review') {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('sourceId', sourceId);
  };

  const handleDrop = (e, targetId) => {
    e.preventDefault();
    if (!currentQ || currentQ.status === 'Correct' || currentQ.status === 'Review') return;
    const sourceId = e.dataTransfer.getData('sourceId');
    if (!sourceId) return;

    const newAnswers = { ...(currentQ.userAnswers || {}) };
    for (const [key, val] of Object.entries(newAnswers)) {
      if (val === sourceId) {
        delete newAnswers[key];
      }
    }
    newAnswers[targetId] = sourceId;
    
    const answeredCount = Object.keys(newAnswers).length;
    setQuestions(prev => prev.map((q, i) => {
      if (i === currentIndex) {
        return {
          ...q,
          userAnswers: newAnswers,
          status: answeredCount > 0 ? 'In Progress' : 'Not Started'
        };
      }
      return q;
    }));
  };

  const handleClearTarget = (targetId) => {
    if (!currentQ || currentQ.status === 'Correct' || currentQ.status === 'Review') return;
    const newAnswers = { ...(currentQ.userAnswers || {}) };
    delete newAnswers[targetId];
    
    const answeredCount = Object.keys(newAnswers).length;
    setQuestions(prev => prev.map((q, i) => {
      if (i === currentIndex) {
        return {
          ...q,
          userAnswers: newAnswers,
          status: answeredCount > 0 ? 'In Progress' : 'Not Started'
        };
      }
      return q;
    }));
  };

  // --- Navigation & Submission ---
  const handleNext = async () => {
    setOpenDropdownId(null);
    setMobileSidebar(null);
    setSelectedSourceId(null);
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setAppState('RESULT'); 
      
      const finalCorrectCount = questions.filter(q => q.status === 'Correct').length;
      const finalScore = Math.round((finalCorrectCount / (questions.length || 1)) * 100);
      let levelNum = 1;
      const regLevel = String(registration.level || '');
      if (regLevel.startsWith('1-Level')) levelNum = 1;
      else if (regLevel.startsWith('2-Level')) levelNum = 2;
      else if (regLevel.startsWith('3-Level')) levelNum = 3;
      
      try {
        await supabase.from('leaderboard').insert([{
          username: `${registration.firstName || ''} ${registration.lastName || ''}`.trim() || 'Student',
          level_num: levelNum,
          score: finalScore
        }]);
      } catch (err) {
        console.error("Failed to save score to leaderboard:", err);
      }
    }
  };

  const handlePrev = () => {
    setOpenDropdownId(null);
    setMobileSidebar(null);
    setSelectedSourceId(null);
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  };

  const isSubmitReady = currentQ && (
    ((currentQ.type === 'MULTIPLE CHOICE' || currentQ.type === 'SIMULATED_UI') && (currentQ.userAnswers || []).length === (currentQ.answersRequired || 1)) ||
    (currentQ.type === 'INSTRUCTION SET' && Object.keys(currentQ.userAnswers || {}).length === (currentQ.statements || []).length) ||
    (currentQ.type === 'MATCHING TASK' && Object.keys(currentQ.userAnswers || {}).length === (currentQ.targetAreas || []).length)
  );

  const handleSubmitTask = () => {
    if (isSubmitReady && currentQ) {
      let isCorrect = false;

      if (currentQ.type === 'MULTIPLE CHOICE' || currentQ.type === 'SIMULATED_UI') {
        const userAns = currentQ.userAnswers || [];
        const correctList = currentQ.correctAnswers || [];
        isCorrect = 
          userAns.length === correctList.length &&
          userAns.every(ans => correctList.includes(ans));
      } else if (currentQ.type === 'INSTRUCTION SET') {
        const normalizeAnswer = (val) => {
          if (!val) return '';
          const s = String(val).trim().toLowerCase();
          if (s === 'true' || s === 'верно' || s === 'правда') return 'true';
          if (s === 'false' || s === 'неверно' || s === 'ложь') return 'false';
          if (s === 'yes' || s === 'да') return 'yes';
          if (s === 'no' || s === 'нет') return 'no';
          return s;
        };

        const stmts = currentQ.statements || [];
        const userAns = currentQ.userAnswers || {};
        isCorrect = stmts.every(stmt => {
          const u = normalizeAnswer(userAns[stmt.id]);
          const c = normalizeAnswer(stmt.correctAnswer || stmt.answer);
          return u === c;
        });
      } else if (currentQ.type === 'MATCHING TASK') {
        const tgts = currentQ.targetAreas || [];
        const userAns = currentQ.userAnswers || {};
        isCorrect = tgts.every(tgt => {
          const userPlacedSourceId = userAns[tgt.id];
          if (!userPlacedSourceId) return false;
          if (userPlacedSourceId === tgt.correctAnswer) return true;
          const matchingEquivalent = tgts.find(t => t.correctAnswer === userPlacedSourceId);
          return matchingEquivalent && matchingEquivalent.label === tgt.label;
        });
      }

      setQuestions(prev => prev.map((q, i) => {
        if (i === currentIndex) {
          return { ...q, status: isCorrect ? 'Correct' : 'Review' };
        }
        return q;
      }));
    }
  };

  const isEvaluated = currentQ && (currentQ.status === 'Correct' || currentQ.status === 'Review');
  const firstUnansweredIndex = questions.findIndex(q => q.status !== 'Correct' && q.status !== 'Review');
  const maxAllowedIndex = firstUnansweredIndex === -1 ? questions.length - 1 : firstUnansweredIndex;

  const handleRestartExam = async () => {
    if (sessionId) {
      try {
        await supabase.from('exam_sessions').delete().eq('id', sessionId);
      } catch (e) {
        console.error("Session deletion error:", e);
      }
    }
    localStorage.removeItem('ic3_session');
    setQuestions([]);
    setCurrentIndex(0);
    setSessionId(null);
    setRequestId(null);
    setRegistration({ firstName: '', lastName: '', email: '', level: '', language: 'en' });
    setLanguage('en');
    try { window.history.replaceState(null, '', window.location.pathname); } catch (e) {}
    setAppState('HOME');
  };

  const handleGoHome = () => {
    if (appState === 'EXAM') {
      const confirmExit = window.confirm("Imtihon davom etmoqda. Rostdan ham bosh sahifaga qaytmoqchimisiz?");
      if (!confirmExit) return;
    }
    handleRestartExam();
  };

  const handleConfirmRestart = () => {
    const confirmRestart = window.confirm("Rostdan ham imtihonni qaytadan boshlamoqchimisiz? Barcha javoblaringiz o'chiriladi.");
    if (confirmRestart) {
      handleRestartExam();
    }
  };

  const handleStartExam = async () => {
    if (isSubmitting) return;

    const trimmedFirstName = (registration.firstName || '').trim();
    const trimmedLastName = (registration.lastName || '').trim();
    const trimmedEmail = (registration.email || '').trim().toLowerCase();
    const selectedLevel = registration.level;

    const isFirstNameValid = trimmedFirstName.length > 0;
    const isLastNameValid = trimmedLastName.length > 0;
    const isEmailValid = /^[^\s@]+@gmail\.com$/.test(trimmedEmail);
    const isLevelValid = selectedLevel !== '';
    
    // Check if Admin
    const targetAdminFirstName = (adminCreds.firstName || 'admin').trim().toLowerCase();
    const targetAdminEmail = (adminCreds.email || '0807').trim().toLowerCase();

    if (
      trimmedFirstName.toLowerCase() === targetAdminFirstName &&
      trimmedEmail === targetAdminEmail
    ) {
      sessionStorage.setItem('ic3_admin_auth', 'true');
      const currentTab = localStorage.getItem('ic3_admin_tab') || 'dashboard';
      window.location.hash = `#/admin?tab=${currentTab}`;
      setAppState('ADMIN');
      setShowAdminLoginModal(false);
      return;
    }

    // Admin tasdig'isiz to'g'ridan to'g'ri testga kiruvchi maxsus foydalanuvchi (m, m, m@gmail.com)
    const isDirectUser = 
      trimmedFirstName.toLowerCase() === 'm' &&
      trimmedLastName.toLowerCase() === 'm' &&
      trimmedEmail === 'm@gmail.com';

    if (isDirectUser) {
      if (!isLevelValid) {
        setRegistrationErrors({
          firstName: false,
          lastName: false,
          email: false,
          level: true
        });
        return;
      }

      if (!levelsStatus[selectedLevel]) {
        setShowInactiveModal(true);
        return;
      }

      setQuestions([]);
      setCurrentIndex(0);
      setRegistration({
        firstName: trimmedFirstName,
        lastName: trimmedLastName,
        email: trimmedEmail,
        level: selectedLevel,
        language: language
      });
      try { window.history.replaceState(null, '', window.location.pathname); } catch (e) {}
      setAppState('EXAM');
      return;
    }

    if (isFirstNameValid && isLastNameValid && isEmailValid && isLevelValid) {
      if (!levelsStatus[selectedLevel]) {
        setShowInactiveModal(true);
        return;
      }

      setIsSubmitting(true);
      try {
        // Query all requests for this email
        const { data, error } = await supabase
          .from('requests')
          .select('*')
          .ilike('email', trimmedEmail)
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          // 1. Check if user has an APPROVED record for this specific level and language
          const approved = data.find(r => r.status === 'approved' && isMatchingRequest(r, selectedLevel, language));
          if (approved) {
            // STRICT VALIDATION OF APPROVED CREDENTIALS:

            // A) Ism tekshiruvi (firstName):
            const approvedFirst = (approved.firstName || '').trim().toLowerCase();
            if (trimmedFirstName.toLowerCase() !== approvedFirst) {
              alert(`Xatolik: Kiritilgan ism ("${trimmedFirstName}") admin tasdiqlagan ism ("${approved.firstName}") bilan bir xil bo'lishi shart!`);
              setIsSubmitting(false);
              return;
            }

            // B) Familiya tekshiruvi (lastName):
            const approvedLast = (approved.lastName || '').trim().toLowerCase();
            if (trimmedLastName.toLowerCase() !== approvedLast) {
              alert(`Xatolik: Kiritilgan familiya ("${trimmedLastName}") admin tasdiqlagan familiya ("${approved.lastName}") bilan bir xil bo'lishi shart!`);
              setIsSubmitting(false);
              return;
            }

            if (!approved.photo) {
              alert(`Xatolik: "${approved.email}" uchun admin tasdiqlagan fotosurat mavjud emas! Iltimos, admindan qayta ro'yxatdan o'tkazishni so'rang.`);
              setIsSubmitting(false);
              return;
            }

            // C) YUZ (FACE ID) TEKSHIRUVI:
            setRegistration({
              firstName: approved.firstName,
              lastName: approved.lastName,
              email: approved.email,
              level: approved.level,
              language: approved.language || language,
              photo: approved.photo,
              descriptor: approved.descriptor || null
            });
            setModalMode('VERIFY');
            setAdminApprovedPhoto(approved.photo);
            setAdminApprovedDescriptor(approved.descriptor || null);
            setRequestId(approved.id);
            setShowFaceModal(true);
            setIsSubmitting(false);
            return;
          }

          // 2. Check if user is PENDING admin approval for this specific level and language
          const pending = data.find(r => r.status === 'pending' && isMatchingRequest(r, selectedLevel, language));
          if (pending) {
            setRequestId(pending.id);
            setIsSubmitting(false);
            const displayLvl = pending.level || `${selectedLevel} (${language.toUpperCase()})`;
            alert(`Sizning "${displayLvl}" uchun ro'yxatdan o'tish so'rovingiz (${pending.firstName} ${pending.lastName}) yuborilgan, ammo admin tomonidan hali tasdiqlanmagan. Iltimos, admin tasdiqlashini kuting.`);
            setAppState('WAITING');
            return;
          }
        }

        // 3. New candidate: Biometric Face Registration (ENROLL)
        setModalMode('ENROLL');
        setAdminApprovedPhoto(null);
        setAdminApprovedDescriptor(null);
        setShowFaceModal(true);
      } catch (err) {
        console.error("Error checking user approval status:", err);
        setModalMode('ENROLL');
        setAdminApprovedPhoto(null);
        setAdminApprovedDescriptor(null);
        setShowFaceModal(true);
      } finally {
        setIsSubmitting(false);
      }

    } else {
      let emailErrorMsg = false;
      if (!trimmedEmail) {
        emailErrorMsg = 'Please enter email.';
      } else if (!isEmailValid) {
        emailErrorMsg = "Email @gmail.com bo'lishi kerak (masalan: example@gmail.com)";
      }

      setRegistrationErrors({
        firstName: !isFirstNameValid,
        lastName: !isLastNameValid,
        email: emailErrorMsg,
        level: !isLevelValid
      });
    }
  };

  // Face Unlock verification success (Only admin-approved face can enter)
  const handleVerifiedFace = async (verifiedPhoto) => {
    setIsSubmitting(true);
    const trimmedFirstName = (registration.firstName || '').trim();
    const trimmedLastName = (registration.lastName || '').trim();
    const trimmedEmail = (registration.email || '').trim().toLowerCase();
    const selectedLevel = registration.level;

    try {
      const { data: sessionData } = await supabase
        .from('exam_sessions')
        .select('*')
        .ilike('email', trimmedEmail)
        .order('updated_at', { ascending: false });
        
      const activeSession = sessionData?.find(s => {
        const lvl = s.registration?.level || s.level;
        const lang = s.registration?.language || (lvl && lvl.includes('(RU)') ? 'ru' : 'en');
        return isMatchingRequest({ level: lvl, language: lang }, selectedLevel, language) && s.app_state !== 'RESULT';
      });

      if (activeSession) {
        setSessionId(activeSession.id);
        const savedQList = activeSession.questions || [];
        // Agar eski formatdagi to'liq savollar bo'lsa
        if (savedQList.length > 0 && savedQList[0].prompt) {
          setQuestions(savedQList);
        } else if (savedQList.length > 0) {
          // Yangi ixcham format bo'lsa: static savollarga saqlangan holatlarni birlashtiramiz
          let levelNum = 1;
          const lvlStr = selectedLevel || '';
          if (lvlStr.startsWith('1-Level')) levelNum = 1;
          else if (lvlStr.startsWith('2-Level')) levelNum = 2;
          else if (lvlStr.startsWith('3-Level')) levelNum = 3;
          const isRussian = (language === 'ru') || lvlStr.includes('(RU)');
          const rawList = levelNum === 1 ? (isRussian ? q1Ru : q1) : (levelNum === 2 ? (isRussian ? q2Ru : q2) : (isRussian ? q3Ru : q3));
          
          const savedMap = {};
          savedQList.forEach(sq => { if (sq && sq.id != null) savedMap[sq.id] = sq; });

          const restored = (rawList || []).map((q, idx) => {
            const id = idx + 1;
            const sq = savedMap[id];
            let normalizedQ = JSON.parse(JSON.stringify(q));
            normalizedQ.id = id;
            
            // To'liq normalizatsiya — loadQuestions bilan bir xil mantiq
            if (normalizedQ.type === 'SINGLE CHOICE') {
              normalizedQ.type = 'MULTIPLE CHOICE';
            }

            if (normalizedQ.type === 'MATCHING') {
              if (normalizedQ.options && normalizedQ.options.some(opt => opt.text && opt.text.includes('->'))) {
                normalizedQ.type = 'MATCHING TASK';
                normalizedQ.sourceItems = [];
                normalizedQ.targetAreas = [];
                
                normalizedQ.options.forEach((opt) => {
                  const parts = opt.text.split('->');
                  const leftText = parts[0].trim();
                  const rightText = parts.slice(1).join('->').trim();
                  const srcId = `src_${opt.id}`;
                  const tgtId = `tgt_${opt.id}`;
                  normalizedQ.targetAreas.push({ id: tgtId, label: rightText || leftText, correctAnswer: srcId });
                });

                normalizedQ.options.forEach((opt) => {
                  const parts = opt.text.split('->');
                  const leftText = parts[0].trim();
                  const srcId = `src_${opt.id}`;
                  normalizedQ.sourceItems.push({ id: srcId, text: leftText });
                });

                delete normalizedQ.options;
                delete normalizedQ.correctAnswers;
              } else {
                normalizedQ.type = 'MULTIPLE CHOICE';
              }
            }
            
            if (normalizedQ.type === 'TRUE_FALSE_MATRIX' || normalizedQ.type === 'YES_NO_MATRIX') {
              normalizedQ.type = 'INSTRUCTION SET';
              normalizedQ.statements = (normalizedQ.options || []).map((opt, i) => ({
                id: opt.id || `s${i}`,
                text: opt.text,
                options: q.type === 'TRUE_FALSE_MATRIX' 
                  ? (isRussian ? ['Верно', 'Неверно'] : ['True', 'False']) 
                  : (isRussian ? ['Да', 'Нет'] : ['Yes', 'No']),
                correctAnswer: opt.answer || opt.correctAnswer
              }));
            }

            return {
              ...normalizedQ,
              userAnswers: sq?.userAnswers || ((normalizedQ.type === 'INSTRUCTION SET' || normalizedQ.type === 'MATCHING TASK') ? {} : []),
              status: sq?.status || 'Not Started'
            };
          });
          setQuestions(restored);
        } else {
          setQuestions([]);
        }
        setCurrentIndex(activeSession.current_index || 0);
        setAppState(activeSession.app_state || 'EXAM');
      } else {
        setQuestions([]);
        setCurrentIndex(0);
        const { data: newSession } = await supabase
          .from('exam_sessions')
          .insert([{ 
            email: trimmedEmail, 
            registration: { 
              firstName: trimmedFirstName, 
              lastName: trimmedLastName, 
              email: trimmedEmail, 
              level: selectedLevel.includes('(') ? selectedLevel : `${selectedLevel} (${language.toUpperCase()})`,
              language: language
            }, 
            app_state: 'EXAM' 
          }])
          .select();
        if (newSession && newSession.length > 0) {
          setSessionId(newSession[0].id);
        }
        setAppState('EXAM');
      }
    } catch (e) {
      console.error("Error setting up exam session after face unlock:", e);
      setAppState('EXAM');
    }
    setShowFaceModal(false);
    setIsSubmitting(false);
  };

  // Initial Enrollment confirmation (sends request to admin with photo and descriptor)
  const handleConfirmFace = async (capturedData) => {
    setIsSubmitting(true);
    const capturedPhoto = typeof capturedData === 'object' && capturedData !== null ? capturedData.photo : capturedData;
    const capturedDescriptor = typeof capturedData === 'object' && capturedData !== null ? capturedData.descriptor : null;

    const trimmedFirstName = (registration.firstName || '').trim();
    const trimmedLastName = (registration.lastName || '').trim();
    const trimmedEmail = (registration.email || '').trim().toLowerCase();
    const selectedLevel = registration.level;

    // Agar m m m@gmail.com bo'lsa, to'g'ridan to'g'ri testga o'tkazish
    const isDirectUser = 
      trimmedFirstName.toLowerCase() === 'm' &&
      trimmedLastName.toLowerCase() === 'm' &&
      trimmedEmail === 'm@gmail.com';

    if (isDirectUser) {
      setShowFaceModal(false);
      setQuestions([]);
      setCurrentIndex(0);
      setRegistration({
        firstName: trimmedFirstName,
        lastName: trimmedLastName,
        email: trimmedEmail,
        level: selectedLevel,
        language: language,
        photo: capturedPhoto
      });
      try { window.history.replaceState(null, '', window.location.pathname); } catch (e) {}
      setAppState('EXAM');
      setIsSubmitting(false);
      return;
    }

    try {
      const targetLevelWithLang = `${selectedLevel} (${language.toUpperCase()})`;
      const { data } = await supabase
        .from('requests')
        .select('*')
        .ilike('email', trimmedEmail)
        .in('status', ['pending', 'approved']);
        
      if (data && data.length > 0) {
        const pending = data.find(r => r.status === 'pending' && isMatchingRequest(r, selectedLevel, language));
        if (pending) {
          try {
            await supabase
              .from('requests')
              .update({ photo: capturedPhoto, descriptor: capturedDescriptor })
              .eq('id', pending.id);
          } catch (e) {
            console.warn("Could not update photo in pending request:", e);
          }

          setRequestId(pending.id);
          setShowFaceModal(false);
          setAppState('WAITING');
          setIsSubmitting(false);
          return;
        }
      }

      const insertPayload = {
        firstName: trimmedFirstName,
        lastName: trimmedLastName,
        email: trimmedEmail,
        level: targetLevelWithLang,
        language: language,
        photo: capturedPhoto,
        descriptor: capturedDescriptor,
        status: 'pending'
      };

      let { data: insertData, error: insertErr } = await supabase
        .from('requests')
        .insert([insertPayload])
        .select();

      if (insertErr) {
        console.error("Supabase insert error:", insertErr);
        // Fallback without descriptor or language if columns do not exist yet in DB
        const fallbackPayload = {
          firstName: trimmedFirstName,
          lastName: trimmedLastName,
          email: trimmedEmail,
          level: targetLevelWithLang,
          photo: capturedPhoto,
          status: 'pending'
        };
        const retryRes = await supabase.from('requests').insert([fallbackPayload]).select();
        insertData = retryRes.data;
      }
      
      if (insertData && insertData.length > 0) {
        setRequestId(insertData[0].id);
        setShowFaceModal(false);
        setAppState('WAITING');
      } else {
        alert("So'rov yuborishda xatolik yuz berdi. Iltimos internet aloqasini tekshirib, qaytadan urinib ko'ring.");
      }
    } catch (e) {
      console.error("Error submitting request:", e);
      alert("So'rov yuborishda xatolik yuz berdi: " + (e.message || 'Tarmoq xatosi'));
    }
    setIsSubmitting(false);
  };

  const handleAdminLoginSuccess = () => {
    sessionStorage.setItem('ic3_admin_auth', 'true');
    setShowAdminLoginModal(false);
    const currentTab = localStorage.getItem('ic3_admin_tab') || 'dashboard';
    window.location.hash = `#/admin?tab=${currentTab}`;
    setAppState('ADMIN');
  };

  const handleAdminLoginClose = () => {
    setShowAdminLoginModal(false);
    try { window.history.replaceState(null, '', window.location.pathname); } catch (e) {}
  };

  // --- Render Home Screen ---
  if (appState === 'HOME') {
    return (
      <>
        <HomePage 
          registration={registration}
          setRegistration={setRegistration}
          registrationErrors={registrationErrors}
          setRegistrationErrors={setRegistrationErrors}
          handleStartExam={handleStartExam}
          isSubmitting={isSubmitting}
          showInactiveModal={showInactiveModal}
          setShowInactiveModal={setShowInactiveModal}
          onOpenAdminLogin={() => setShowAdminLoginModal(true)}
          language={language}
          setLanguage={handleLanguageChange}
        />
        <FaceRegistrationModal
          isOpen={showFaceModal}
          onClose={() => setShowFaceModal(false)}
          onConfirm={handleConfirmFace}
          onVerifySuccess={handleVerifiedFace}
          mode={modalMode}
          adminApprovedPhoto={adminApprovedPhoto}
          adminApprovedDescriptor={adminApprovedDescriptor}
          registration={registration}
          isSubmitting={isSubmitting}
        />
        <AdminLoginModal
          isOpen={showAdminLoginModal}
          onClose={handleAdminLoginClose}
          onSuccess={handleAdminLoginSuccess}
          adminCreds={adminCreds}
        />
      </>
    );
  }


  // --- Render Waiting Screen ---
  if (appState === 'WAITING') {
    return <WaitingPage registration={registration} setAppState={setAppState} />;
  }

  // --- Render Admin Panel ---
  if (appState === 'ADMIN') {
    return (
      <AdminPanel 
        setAppState={setAppState} 
        setRegistration={setRegistration} 
        levelsStatus={levelsStatus} 
        setLevelsStatus={setLevelsStatus} 
        adminCreds={adminCreds} 
        setAdminCreds={setAdminCreds} 
      />
    );
  }

  // --- Render Result Screen ---
  if (appState === 'RESULT') {
    return (
      <ResultPage 
        questions={questions} 
        correctCount={correctCount} 
        handleRestartExam={handleRestartExam} 
      />
    );
  }

  // --- Render Main Exam Screen ---
  return (
    <div className="min-h-screen flex flex-col font-sans select-none selection:bg-[#1a446b] selection:text-white" onClick={(e) => {
      if (!e.target.closest('.dropdown-container')) {
        setOpenDropdownId(null);
      }
    }}>
      {/* Header */}
      <header className="min-h-[48px] md:h-[50px] py-2 md:py-0 bg-[#1a446b] text-white flex flex-col md:flex-row justify-between items-center px-4 md:px-6 flex-shrink-0 gap-2 md:gap-0 shadow-sm">
        <div className="text-center md:text-left">
          <div className="text-[9px] text-[#8baecf] font-bold tracking-widest uppercase mb-[1px]">Testing Workspace</div>
          <h1 className="text-[14px] md:text-[16px] font-semibold tracking-wide">IC3 Test Session {registration.level ? `- ${registration.level}` : ''}</h1>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5 md:gap-3">
          <div className="bg-[#153655] rounded-sm px-3 py-1 border border-[#1a446b] flex flex-col items-center">
            <div className="text-[#8baecf] text-[8.5px] font-bold tracking-widest uppercase mb-[1px]">Current Task</div>
            <div className="text-[12px] font-semibold tracking-wide">Question {currentIndex + 1} of {questions.length}</div>
          </div>
          <div className="bg-[#153655] rounded-sm px-3 py-1 border border-[#1a446b] flex flex-col items-center">
            <div className="text-[#8baecf] text-[8.5px] font-bold tracking-widest uppercase mb-[1px]">Completed</div>
            <div className="text-[12px] font-semibold tracking-wide">{correctCount + reviewCount} / {questions.length}</div>
          </div>
          <button onClick={handleGoHome} className="text-[#8baecf] hover:text-white flex items-center gap-1 bg-transparent px-2.5 py-1 rounded-sm font-semibold hover:bg-white/10 transition-colors text-xs ml-1" title="Bosh sahifaga qaytish">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>
            Home
          </button>
          <button onClick={handleConfirmRestart} className="border border-white text-white bg-transparent px-3 py-1 rounded-sm font-semibold hover:bg-white/10 transition-colors text-xs ml-1">
            Restart Exam
          </button>
        </div>
      </header>

      {/* Mobile Navigation Toggle */}
      <div className="lg:hidden flex bg-white border-b border-gray-200 sticky top-0 z-10 shadow-sm flex-shrink-0">
        <button 
          onClick={() => setMobileSidebar(mobileSidebar === 'nav' ? null : 'nav')}
          className={`flex-1 py-2 text-[11px] font-bold uppercase tracking-wider flex justify-center items-center gap-2 transition-colors ${mobileSidebar === 'nav' ? 'text-[#1a446b] border-b-2 border-[#1a446b] bg-blue-50/30' : 'text-gray-500 hover:bg-gray-50'}`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
          Task Navigation
        </button>
      </div>

      {/* Main Content Area - Ixcham va qulay joylashuv */}
      <main className="max-w-[1580px] w-full mx-auto py-2.5 px-2.5 sm:px-3.5 md:px-4 flex flex-col lg:flex-row items-start gap-3 md:gap-4">
        
        {/* Left Sidebar - Task Navigation */}
        <aside className={`w-full lg:w-[260px] xl:w-[275px] bg-white border border-gray-200 rounded-sm shadow-sm flex flex-col flex-shrink-0 overflow-hidden ${mobileSidebar === 'nav' ? 'flex' : 'hidden lg:flex'}`}>
          <div className="px-3.5 py-2 border-b border-gray-100 flex-shrink-0">
            <h3 className="text-[10px] font-bold text-[#6f93b5] uppercase tracking-widest">Task Navigation</h3>
          </div>
          <div className="px-3.5 py-2 border-b border-gray-100 flex-shrink-0">
            <div className="flex justify-between text-[11px] text-gray-500 font-medium mb-1">
              <span>Session progress</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="w-full bg-[#e6ebf0] rounded-none h-[3px]">
              <div className="bg-[#1a446b] h-[3px] rounded-none transition-all duration-300" style={{ width: `${progressPercent}%` }}></div>
            </div>
          </div>
          
          {/* Scrollable Questions Grid - Boshida 3-4 qator ko'rinadi, qolgani scroll bilan */}
          <div className="overflow-y-auto px-2.5 py-2 max-h-[145px] sm:max-h-[160px] border-b border-gray-100">
            <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
              {questions.map((q, idx) => {
                let statusClass = '';
                if (idx === currentIndex) {
                  statusClass = 'current';
                } else if (q.status === 'Correct') {
                  statusClass = 'border-[#059669] text-[#059669] bg-white font-bold';
                } else if (q.status === 'Review') {
                  statusClass = 'border-[#e11d48] text-[#e11d48] bg-white font-bold';
                } else if (q.status === 'In Progress') {
                  statusClass = 'border-[#ffc107] text-[#ffc107] bg-white';
                }

                return (
                  <button 
                    key={q.id} 
                    ref={idx === currentIndex ? currentNavBtnRef : null}
                    onClick={() => {
                      setCurrentIndex(idx);
                      setOpenDropdownId(null);
                      setMobileSidebar(null);
                      setSelectedSourceId(null);
                    }}
                    disabled={idx > maxAllowedIndex}
                    className={`grid-btn ${statusClass} ${idx > maxAllowedIndex ? 'opacity-50 cursor-not-allowed hover:bg-white text-gray-300' : ''}`}
                  >
                    {q.id}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-3.5 py-2.5 bg-[#f8f9fb] flex-shrink-0">
            <div className="space-y-1 mb-2 text-[11px] font-medium">
              <div className="flex justify-between">
                <span className="text-gray-500">Started</span>
                <span className="text-[#1a446b] font-semibold">{startedCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Correct</span>
                <span className="text-[#059669] font-semibold">{correctCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Review</span>
                <span className="text-[#e11d48] font-semibold">{reviewCount}</span>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-1 text-[8.5px] font-bold text-center tracking-wider">
              <div className="border border-gray-200 text-gray-400 uppercase py-0.5 rounded-sm bg-white">Pending</div>
              <div className="border border-[#ffc107] text-[#ffc107] uppercase py-0.5 rounded-sm bg-white">Progress</div>
              <div className="border border-[#059669] text-[#059669] uppercase py-0.5 rounded-sm bg-white">Correct</div>
              <div className="border border-[#e11d48] text-[#e11d48] uppercase py-0.5 rounded-sm bg-white">Review</div>
            </div>
          </div>
        </aside>

        {/* Center Workspace */}
        <section className={`flex-1 flex flex-col gap-2.5 min-w-0 ${mobileSidebar !== null ? 'hidden lg:flex' : 'flex'}`}>
          <div className="bg-white border border-gray-200 rounded-sm shadow-sm px-3.5 md:px-4 py-2 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1 sm:gap-0 flex-shrink-0">
             <div>
                <div className="text-[9.5px] font-bold text-[#6f93b5] uppercase tracking-widest">Exam Workspace</div>
                <h2 className="text-sm sm:text-base font-semibold text-gray-800">Question {currentQ?.id}</h2>
             </div>
             <div className="flex gap-2">
                <span className="badge-outline multiple-choice">
                  {currentQ?.type} {currentQ?.type === 'MULTIPLE CHOICE' && `(${currentQ?.answersRequired})`}
                </span>
                <span className={`badge-outline uppercase ${
                  currentQ?.status === 'Correct' ? 'border-[#059669] text-[#059669] bg-[#ecfdf5]' :
                  currentQ?.status === 'Review' ? 'border-[#e11d48] text-[#e11d48] bg-[#fff1f2]' : 
                  currentQ?.status === 'In Progress' ? 'border-[#ffc107] text-[#ffc107] bg-[#fffbeb]' : 'not-started'
                }`}>
                  {currentQ?.status === 'In Progress' ? 'IN PROGRESS' : 
                   currentQ?.status === 'Correct' ? 'ACCEPTED' : 
                   currentQ?.status === 'Review' ? 'NEEDS REVIEW' : 'NOT STARTED'}
                </span>
             </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-sm shadow-sm p-3.5 sm:p-4 md:p-5 min-h-[220px] flex flex-col">
             <div className="bg-[#f5f8fa] p-2.5 sm:p-3 rounded-sm border border-gray-200 mb-3 flex-shrink-0">
                <div className="text-[9.5px] font-bold text-[#6f93b5] uppercase tracking-widest mb-1">Task Prompt</div>
                <p className="text-[13.5px] sm:text-[14.5px] text-gray-800 font-medium leading-relaxed">{currentQ?.prompt}</p>
             </div>

             {currentQ?.image && (
               <div className="mb-3.5 flex justify-center bg-gray-50 border border-gray-200 rounded p-2 flex-shrink-0">
                 <img 
                   src={currentQ.image.startsWith('/') ? currentQ.image : `/${currentQ.image}`} 
                   alt="Task Illustration" 
                   className="max-h-[300px] max-w-full object-contain rounded shadow-sm"
                 />
               </div>
             )}

             <div className="w-full">
                {currentQ?.type === 'MULTIPLE CHOICE' && (
                  <QuestionMultipleChoice currentQ={currentQ} isEvaluated={isEvaluated} toggleOption={toggleOption} />
                )}

                {currentQ?.type === 'INSTRUCTION SET' && (
                  <QuestionInstructionSet 
                    currentQ={currentQ} 
                    isEvaluated={isEvaluated} 
                    openDropdownId={openDropdownId} 
                    setOpenDropdownId={setOpenDropdownId} 
                    handleSelectAnswer={handleSelectAnswer} 
                  />
                )}

                {currentQ?.type === 'MATCHING TASK' && (
                  <QuestionMatchingTask 
                    currentQ={currentQ} 
                    isEvaluated={isEvaluated} 
                    selectedSourceId={selectedSourceId} 
                    handleSourceClick={handleSourceClick} 
                    handleTargetClick={handleTargetClick} 
                    handleDragStart={handleDragStart} 
                    handleDrop={handleDrop} 
                    handleClearTarget={handleClearTarget} 
                  />
                )}

                {currentQ?.type === 'SIMULATED_UI' && (
                  <QuestionSimulatedUI currentQ={currentQ} isEvaluated={isEvaluated} toggleOption={toggleOption} />
                )}
             </div>
          </div>

          {/* Pastki boshqaruv tugmalari paneli - Tepada bevosita savol tagida */}
          <div className="bg-white border border-gray-200 rounded-sm shadow-sm px-3.5 md:px-4 py-2.5 flex flex-col md:flex-row justify-between items-center min-h-[48px] gap-2 md:gap-0">
             {isEvaluated ? (
                <span className="text-[11.5px] text-gray-600 font-medium md:w-1/2 text-center md:text-left">
                   Task submitted. Review the highlighted response before moving on.
                </span>
             ) : (
                <span className="text-[11.5px] text-gray-500 font-medium text-center md:text-left">
                   Answer the task and use Submit Task when ready.
                </span>
             )}
             
             <div className="flex flex-wrap justify-center gap-1.5 md:gap-2">
                <button className="action-btn" onClick={handlePrev} disabled={currentIndex === 0}>PREVIOUS</button>
                
                {!isEvaluated ? (
                   <button className="action-btn" onClick={handleSubmitTask} disabled={!isSubmitReady}>
                      SUBMIT TASK
                   </button>
                ) : (
                   <button className={`action-btn evaluated ${currentQ?.status === 'Correct' ? 'correct' : 'review'}`} disabled>
                      {currentQ?.status === 'Correct' ? 'ACCEPTED' : 'REVIEW NEEDED'}
                   </button>
                )}

                <button className="action-btn" onClick={handleNext} disabled={!isEvaluated}>
                   {currentIndex === questions.length - 1 ? 'FINISH EXAM' : 'NEXT TASK'}
                </button>
             </div>
          </div>
        </section>


      </main>

      {/* Real-time AI Face Proctoring Widget */}
      <FaceProctoringWidget 
        studentName={`${registration.firstName || ''} ${registration.lastName || ''}`} 
      />

      {/* Anti-Screenshot & Anti-Screen-Recording Security Shield */}
      <AntiScreenCaptureShield 
        registration={registration} 
      />
    </div>

  );
}



export default App;