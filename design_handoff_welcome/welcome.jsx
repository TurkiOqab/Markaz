// === Welcome Page — same identity as V3 (editorial dark stage) ===

function Sun({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function arabicDate() {
  const d = new Date();
  const days = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const months = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const toAR = (n) => String(n).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]);
  return `${days[d.getDay()]}، ${toAR(d.getDate())} ${months[d.getMonth()]} ${toAR(d.getFullYear())}`;
}

function timeNow() {
  const d = new Date();
  const toAR = (n) => String(n).padStart(2,'0').replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]);
  return `${toAR(d.getHours() % 12 || 12)}:${toAR(d.getMinutes())} ${d.getHours() >= 12 ? 'م' : 'ص'}`;
}

function WelcomePage() {
  const userName = 'العقيد فهد العتيبي';
  const [team, setTeam] = React.useState('ب');           // أ / ب / ج
  const [alert, setAlert] = React.useState('white');     // white / orange / red
  const [now, setNow] = React.useState(timeNow());
  const [entering, setEntering] = React.useState(true);

  React.useEffect(() => {
    const t = setInterval(() => setNow(timeNow()), 30000);
    const r = setTimeout(() => setEntering(false), 1000);
    return () => { clearInterval(t); clearTimeout(r); };
  }, []);

  const teams = [
    { id: 'أ', name: 'الفرقة الأولى', count: '٢٤' },
    { id: 'ب', name: 'الفرقة الثانية', count: '٢٨' },
    { id: 'ج', name: 'الفرقة الثالثة', count: '٢١' },
  ];

  const alertCopy = {
    white:  { label: 'الإنذار: أبيض', sub: 'الوضع طبيعي، لا توجد بلاغات نشطة' },
    orange: { label: 'الإنذار: برتقالي', sub: 'تأهب جزئي، متابعة مستمرة للحالة' },
    red:    { label: 'الإنذار: أحمر', sub: 'تأهب قصوى، استدعاء كامل للفرق' },
  };

  const goToDashboard = () => {
    // page exit, then a real navigation could go here
    document.querySelector('.welcome')?.classList.add('leaving');
  };

  return (
    <div className={`welcome ${entering ? 'entering' : ''}`} data-screen-label="welcome">
      {/* decorative backdrop — matches the shared InjazAuraBackdrop */}
      <div className="w-shape">
        <div className="w-shape-inner">
          <img src="assets/shape-ksa.webp" alt="" />
        </div>
        <svg className="w-glints" viewBox="0 0 1600 900" preserveAspectRatio="none">
          <defs>
            <linearGradient id="wLineFade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#e8d9b8" stopOpacity="0" />
              <stop offset="50%" stopColor="#e8d9b8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#e8d9b8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="wLineFadeSoft" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#e8d9b8" stopOpacity="0" />
              <stop offset="50%" stopColor="#e8d9b8" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#e8d9b8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect x="0" y="200" width="560" height="1.2" fill="url(#wLineFadeSoft)">
            <animate attributeName="x" values="-300;1700;-300" dur="22s" repeatCount="indefinite" />
          </rect>
          <rect x="0" y="380" width="720" height="1.6" fill="url(#wLineFade)">
            <animate attributeName="x" values="-360;1700;-360" dur="18s" repeatCount="indefinite" begin="-5s" />
          </rect>
          <rect x="0" y="560" width="500" height="1.2" fill="url(#wLineFadeSoft)">
            <animate attributeName="x" values="-280;1700;-280" dur="26s" repeatCount="indefinite" begin="-10s" />
          </rect>
          <rect x="0" y="720" width="640" height="1.4" fill="url(#wLineFade)">
            <animate attributeName="x" values="-340;1700;-340" dur="20s" repeatCount="indefinite" begin="-13s" />
          </rect>
        </svg>
      </div>

      {/* TOP — org + meta */}
      <div className="w-top">
        <div className="w-org fade-up delay-1">
          <div className="w-org-mark"><OrgSeal size={28} /></div>
          <div className="w-org-text">
            <b>منظومة إنجاز</b>
            لوحة تحكم المراكز
          </div>
        </div>

        <div className="w-meta fade-up delay-1">
          <div className="alert-switch" role="tablist" aria-label="مستوى الإنذار">
            {['white','orange','red'].map(a => (
              <button
                key={a}
                onClick={() => setAlert(a)}
                className={alert === a ? `active-${a}` : ''}
              >
                {a === 'white' ? 'أبيض' : a === 'orange' ? 'برتقالي' : 'أحمر'}
              </button>
            ))}
          </div>
          <div className="w-time-pill">
            <span className="clock-dot"></span>
            <span>{now}</span>
          </div>
        </div>
      </div>

      {/* MAIN — greet + cards */}
      <div className="w-main">
        <div className="w-greet-block">
          <div className="w-eyebrow fade-up delay-2">INJAZ · CONTROL CENTER</div>
          <h1 className="w-greet fade-up delay-2">
            مرحباً يعودك<br/>
            <em>إنجاز ٢٢.</em>
          </h1>
          <div className="w-date fade-up delay-3">
            <span>{arabicDate()}</span>
            <span className="dot"></span>
            <span>{userName}</span>
          </div>

          <div className={`alert-pill alert-${alert} fade-up delay-3`} style={{marginBottom: 28}}>
            <span className="alert-dot"></span>
            <span>{alertCopy[alert].label} — {alertCopy[alert].sub}</span>
          </div>

          <div className="fade-up delay-4">
            <button className="w-cta" onClick={goToDashboard}>
              <span>الانتقال إلى لوحة التحكم</span>
              <span className="arrow"><Icon.ArrowLeft size={18} /></span>
            </button>
          </div>
        </div>

        <div className="w-cards">
          {/* Team card */}
          <div className="w-card fade-up delay-3">
            <div className="w-card-head">
              <span className="w-card-label">الفرقة المستلمة لهذا اليوم</span>
              <Icon.Users size={16} />
            </div>
            <div className="w-team-row">
              {teams.map(t => (
                <div
                  key={t.id}
                  className={`w-team-cell ${team === t.id ? 'active' : ''}`}
                  onClick={() => setTeam(t.id)}
                >
                  <div className="w-team-letter">{t.id}</div>
                  <div className="w-team-name">{t.name}</div>
                </div>
              ))}
            </div>
            <div className="w-team-foot">
              <span>قائد الفرقة: <b>الرائد سلمان الشهري</b></span>
              <span>{teams.find(t => t.id === team)?.count} فرد</span>
            </div>
          </div>

          {/* Weather card */}
          <div className="w-card fade-up delay-4">
            <div className="w-card-head">
              <span className="w-card-label">حالة الجو · الرياض</span>
              <span style={{fontSize: 11, opacity: 0.5}}>محدّث الآن</span>
            </div>
            <div className="w-weather">
              <div className="w-weather-icon"><Sun size={32} /></div>
              <div>
                <div className="w-weather-temp">٣٤<small>°م</small></div>
                <div className="w-weather-meta">صحو · رياح خفيفة من الشمال</div>
              </div>
            </div>
            <div className="w-weather-foot">
              <div className="w-weather-stat">الرطوبة <b>١٨٪</b></div>
              <div className="w-weather-stat">الرياح <b>١٢ كم/س</b></div>
              <div className="w-weather-stat">الرؤية <b>ممتازة</b></div>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div className="w-foot fade-up delay-5">
        <span>منظومة إنجاز · مركز عمليات الرياض</span>
        <span>الإصدار ٢٢.٤.١</span>
      </div>
    </div>
  );
}

window.WelcomePage = WelcomePage;
