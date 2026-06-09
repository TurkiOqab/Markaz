// === Variant 1: Conservative & Official ===
function Variant1() {
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPw, setShowPw] = React.useState(false);
  const [remember, setRemember] = React.useState(true);
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const submit = (e) => {
    e.preventDefault();
    setError('');
    if (!username || !password) {
      setError('يرجى إدخال اسم المستخدم وكلمة المرور');
      return;
    }
    setLoading(true);
    setTimeout(() => setLoading(false), 1400);
  };

  return (
    <div className="page v1">
      {/* Right side — brand panel (visually right in RTL = first child) */}
      <div className="right">
        <div className="seal-row fade-up delay-1">
          <div className="seal"><OrgSeal size={42} /></div>
          <div className="seal-text">
            <b>المملكة العربية السعودية</b>
            وزارة الداخلية — الإدارة العامة
          </div>
        </div>

        <div className="hero">
          <div className="hero-mark fade-up delay-2"><OrgSeal size={56} /></div>
          <h2 className="fade-up delay-3">إنجاز</h2>
          <div className="tag fade-up delay-3">لوحة تحكم المركز</div>
          <div className="rule fade-up delay-4"></div>
          <p className="fade-up delay-4">
            منظومة موحدة لإدارة الموظفين والمركبات والمباني والعمليات اليومية، مصممة لتمكين قادة المراكز من اتخاذ قرارات أسرع وأدق.
          </p>
        </div>

        <div className="stats-row fade-up delay-5">
          <div>
            <div className="stat-num">٢٤/٧</div>
            <div className="stat-label">دعم تشغيلي</div>
          </div>
          <div>
            <div className="stat-num">١٤٢</div>
            <div className="stat-label">مركز نشط</div>
          </div>
          <div>
            <div className="stat-num">٩٩.٩٪</div>
            <div className="stat-label">جاهزية النظام</div>
          </div>
        </div>

        <div className="footer-meta" style={{ color: 'rgba(255,255,255,0.5)' }}>
          <span>الإصدار 4.2.1</span>
          <span>© ١٤٤٧ هـ — جميع الحقوق محفوظة</span>
        </div>
      </div>

      {/* Left side — form */}
      <div className="left">
        <form className="form-card" onSubmit={submit}>
          <div className="gov-badge fade-up delay-1">
            <span className="dot"></span>
            بوابة آمنة — نظام حكومي
          </div>
          <h1 className="fade-up delay-2">تسجيل الدخول</h1>
          <p className="subtitle fade-up delay-2">مرحباً مجدداً، يرجى إدخال بيانات الاعتماد للمتابعة</p>
          <div className="accent-bar fade-up delay-3"></div>

          {error && (
            <div className={`error-msg shake`}>
              <Icon.Alert size={16} />
              {error}
            </div>
          )}

          <div className="form-group fade-up delay-3">
            <label className="field-label">اسم المستخدم</label>
            <div className="field-wrap">
              <input
                className="field-input"
                type="text"
                placeholder="أدخل اسم المستخدم"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <span className="field-icon"><Icon.User /></span>
            </div>
          </div>

          <div className="form-group fade-up delay-4">
            <label className="field-label">كلمة المرور</label>
            <div className="field-wrap">
              <input
                className="field-input"
                type={showPw ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <span className="field-icon"><Icon.Lock /></span>
              <button
                type="button"
                className="field-toggle"
                onClick={() => setShowPw(!showPw)}
                aria-label="إظهار كلمة المرور"
              >
                {showPw ? <Icon.EyeOff size={16} /> : <Icon.Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="row-between fade-up delay-4" style={{ marginBottom: 28 }}>
            <label className="checkbox-row">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <span className="checkbox-box"></span>
              <span>تذكرني على هذا الجهاز</span>
            </label>
            <a href="#" className="link">نسيت كلمة المرور؟</a>
          </div>

          <button type="submit" className="btn-primary fade-up delay-5" disabled={loading}>
            {loading ? <span className="spinner"></span> : <Icon.ArrowLeft size={16} />}
            <span>{loading ? 'جارٍ التحقق...' : 'تسجيل الدخول'}</span>
          </button>

          <div className="row-between fade-up delay-6" style={{ marginTop: 24, justifyContent: 'center', fontSize: 12, color: 'var(--ink-500)', gap: 6 }}>
            <Icon.Shield size={14} />
            <span>اتصال مشفر • جلستك محمية بـ TLS 1.3</span>
          </div>
        </form>
      </div>
    </div>
  );
}

window.Variant1 = Variant1;
