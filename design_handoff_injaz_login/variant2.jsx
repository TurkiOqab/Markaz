// === Variant 2: Modern with motion (glassmorphism + gradient) ===
function Variant2() {
  const [tab, setTab] = React.useState('user'); // 'user' or 'mobile'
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
      setError('يرجى تعبئة جميع الحقول');
      return;
    }
    setLoading(true);
    setTimeout(() => setLoading(false), 1400);
  };

  return (
    <div className="page v2">
      <div className="blob blob-1"></div>
      <div className="blob blob-2"></div>
      <div className="blob blob-3"></div>

      <div className="container">
        {/* Glass card — appears first in DOM so it sits on the right in RTL */}
        <div className="glass-card fade-up delay-2">
          <h2 className="fade-up delay-3">أهلاً بعودتك 👋</h2>
          <p className="greet fade-up delay-3">سجّل دخولك لمتابعة عمليات المركز</p>

          <div className="seg fade-up delay-4">
            <button
              type="button"
              className={tab === 'user' ? 'active' : ''}
              onClick={() => setTab('user')}
            >
              اسم المستخدم
            </button>
            <button
              type="button"
              className={tab === 'mobile' ? 'active' : ''}
              onClick={() => setTab('mobile')}
            >
              رقم الجوال + OTP
            </button>
          </div>

          {error && (
            <div className="error-msg shake">
              <Icon.Alert size={16} />
              {error}
            </div>
          )}

          <form onSubmit={submit}>
            <div className="form-group fade-up delay-4">
              <label className="field-label">
                {tab === 'user' ? 'اسم المستخدم' : 'رقم الجوال'}
              </label>
              <div className="field-wrap">
                <input
                  className="field-input"
                  type={tab === 'mobile' ? 'tel' : 'text'}
                  placeholder={tab === 'mobile' ? '05X XXX XXXX' : 'admin@injaz.gov'}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  dir={tab === 'mobile' ? 'ltr' : 'rtl'}
                />
                <span className="field-icon">
                  {tab === 'mobile' ? <Icon.Smartphone size={16} /> : <Icon.User />}
                </span>
              </div>
            </div>

            {tab === 'user' && (
              <div className="form-group fade-up delay-5">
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
                  >
                    {showPw ? <Icon.EyeOff size={16} /> : <Icon.Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            <div className="row-between fade-up delay-5" style={{ marginBottom: 24 }}>
              <label className="checkbox-row">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span className="checkbox-box"></span>
                <span>تذكرني</span>
              </label>
              <a href="#" className="link">نسيت كلمة المرور؟</a>
            </div>

            <button type="submit" className="btn-primary fade-up delay-6" disabled={loading}>
              {loading ? <span className="spinner"></span> : null}
              <span>
                {loading
                  ? 'جارٍ التحقق...'
                  : tab === 'mobile' ? 'إرسال رمز التحقق' : 'تسجيل الدخول'}
              </span>
              {!loading && <Icon.ArrowLeft size={16} />}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, color: 'var(--ink-500)', marginTop: 20 }}>
              <Icon.Shield size={13} />
              <span>محمي بنظام التحقق متعدد العوامل</span>
            </div>
          </form>
        </div>

        {/* Brand side */}
        <div className="brand-side">
          <div className="brand-mark fade-up delay-1"><OrgSeal size={42} /></div>
          <h1 className="brand-name fade-up delay-2">إنجاز</h1>
          <div className="brand-tag fade-up delay-3">لوحة تحكم المركز الذكية</div>
          <p className="brand-desc fade-up delay-4">
            منصة شاملة لإدارة الموظفين، المركبات، والمباني في مكان واحد. اتخذ قرارات مدروسة بالاعتماد على بيانات لحظية ومؤشرات أداء واضحة.
          </p>

          <div className="feature-list">
            {[
              { icon: <Icon.Users size={12} />, text: 'متابعة الفِرق المستلمة لحظياً' },
              { icon: <Icon.Truck size={12} />, text: 'إدارة أسطول المركبات بكفاءة' },
              { icon: <Icon.Building size={12} />, text: 'تنظيم عمليات المبنى والصيانة' },
              { icon: <Icon.Sparkle size={12} />, text: 'تقارير ذكية ولوحات قابلة للتخصيص' },
            ].map((f, i) => (
              <div key={i} className={`feature-item fade-up delay-${4 + i}`}>
                <div className="feature-check"><Icon.Check size={11} /></div>
                <span>{f.text}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 32, paddingTop: 24, borderTop: '1px solid rgba(255,255,255,0.12)', opacity: 0.85 }} className="fade-up delay-6">
            <div>
              <div style={{ fontSize: 24, fontWeight: 700, fontFamily: 'Tajawal' }}>١٤٢</div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>مركز متصل</div>
            </div>
            <div>
              <div style={{ fontSize: 24, fontWeight: 700, fontFamily: 'Tajawal' }}>٨,٤٠٠+</div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>موظف نشط</div>
            </div>
            <div>
              <div style={{ fontSize: 24, fontWeight: 700, fontFamily: 'Tajawal' }}>٩٩.٩٪</div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>جاهزية</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

window.Variant2 = Variant2;
