// === Variant 3: Editorial / Map-driven ===
// A dot-map of the Arabian peninsula, large editorial typography on the brand side,
// and a clean, focused form on the right.

function DotMap() {
  // Procedurally generated dot pattern that loosely suggests the Arabian peninsula.
  // Not a precise geographic map — just visual texture in the spirit of the original.
  const dots = React.useMemo(() => {
    const arr = [];
    const W = 600, H = 700;
    // simple parametric mask
    const inside = (x, y) => {
      const nx = (x - 320) / 280;
      const ny = (y - 360) / 320;
      // rough ellipse-like blob
      const a = nx * nx + ny * ny * 1.1;
      // carve a coast on the east
      const east = nx > 0.7 && ny > -0.2 && ny < 0.4;
      // gulf bite on top-east
      const gulf = nx > 0.4 && ny < -0.4;
      return a < 1 && !east && !gulf;
    };
    for (let y = 30; y < H - 30; y += 11) {
      for (let x = 30; x < W - 30; x += 11) {
        const jx = x + (Math.random() - 0.5) * 3;
        const jy = y + (Math.random() - 0.5) * 3;
        if (inside(jx, jy)) {
          const alpha = 0.35 + Math.random() * 0.55;
          arr.push({ x: jx, y: jy, r: 1.5 + Math.random() * 0.6, a: alpha });
        }
      }
    }
    return arr;
  }, []);

  return (
    <svg viewBox="0 0 600 700" preserveAspectRatio="xMidYMid meet">
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="white" opacity={d.a} />
      ))}
      {/* a few highlighted "city" markers */}
      {[
        { x: 280, y: 340, label: 'الرياض' },
        { x: 200, y: 290, label: 'مكة' },
        { x: 240, y: 200, label: 'المدينة' },
        { x: 380, y: 280, label: 'الدمام' },
      ].map((c, i) => (
        <g key={'c' + i}>
          <circle cx={c.x} cy={c.y} r="4" fill="#e8d9b8" />
          <circle cx={c.x} cy={c.y} r="9" fill="none" stroke="#e8d9b8" strokeWidth="1" opacity="0.5">
            <animate attributeName="r" values="4;14;4" dur="3s" repeatCount="indefinite" begin={`${i * 0.7}s`} />
            <animate attributeName="opacity" values="0.6;0;0.6" dur="3s" repeatCount="indefinite" begin={`${i * 0.7}s`} />
          </circle>
        </g>
      ))}
    </svg>
  );
}

function Variant3() {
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
      setError('الحقول مطلوبة لإكمال تسجيل الدخول');
      return;
    }
    setLoading(true);
    setTimeout(() => setLoading(false), 1400);
  };

  return (
    <div className="page v3">
      {/* Form side (right in RTL = first DOM child for visual right placement) */}
      <div className="v3-form-side">
        <div className="v3-form-wrap">
          <div className="v3-greet fade-up delay-2">— أهلاً بك في إنجاز</div>
          <h2 className="fade-up delay-2">تسجيل الدخول</h2>
          <p className="sub fade-up delay-3">سجّل دخولك بحساب المركز للوصول إلى لوحة التحكم.</p>

          {error && (
            <div className="error-msg shake">
              <Icon.Alert size={16} />
              {error}
            </div>
          )}

          <form onSubmit={submit}>
            <div className="form-group fade-up delay-3">
              <label className="field-label">اسم المستخدم</label>
              <div className="field-wrap">
                <input
                  className="field-input"
                  type="text"
                  placeholder="مثال: مدير_مركز_الرياض"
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
                  placeholder="••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <span className="field-icon"><Icon.Lock /></span>
                <button type="button" className="field-toggle" onClick={() => setShowPw(!showPw)}>
                  {showPw ? <Icon.EyeOff size={16} /> : <Icon.Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="row-between fade-up delay-4" style={{ marginBottom: 24 }}>
              <label className="checkbox-row">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span className="checkbox-box"></span>
                <span>تذكرني</span>
              </label>
              <a href="#" className="link">نسيت كلمة المرور؟</a>
            </div>

            <button type="submit" className="btn-primary fade-up delay-5" disabled={loading}>
              {loading ? <span className="spinner"></span> : <Icon.ArrowLeft size={16} />}
              <span>{loading ? 'جارٍ التحقق...' : 'الدخول إلى لوحة التحكم'}</span>
            </button>
          </form>

          <div className="v3-foot fade-up delay-6">
            بحاجة إلى مساعدة؟ تواصل مع <a href="#" className="link">الدعم الفني</a> — متاح ٢٤/٧
          </div>
        </div>
      </div>

      {/* Brand stage (visually left in RTL) */}
      <div className="v3-stage">
        <div className="v3-shape">
          <div className="v3-shape-inner">
            <img src="assets/shape.webp" alt="" />
            <svg className="v3-glints" viewBox="0 0 306 237" preserveAspectRatio="none">
              <defs>
                <linearGradient id="lineFade" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#e8d9b8" stopOpacity="0" />
                  <stop offset="50%" stopColor="#e8d9b8" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#e8d9b8" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="lineFadeSoft" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#e8d9b8" stopOpacity="0" />
                  <stop offset="50%" stopColor="#e8d9b8" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#e8d9b8" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* three subtle horizontal scan lines drifting across */}
              <rect x="0" y="80" width="110" height="0.8" fill="url(#lineFadeSoft)">
                <animate attributeName="x" values="-40;220;-40" dur="11s" repeatCount="indefinite" />
              </rect>
              <rect x="0" y="125" width="140" height="1" fill="url(#lineFade)">
                <animate attributeName="x" values="-50;230;-50" dur="9s" repeatCount="indefinite" begin="-3s" />
              </rect>
              <rect x="0" y="170" width="100" height="0.8" fill="url(#lineFadeSoft)">
                <animate attributeName="x" values="-30;240;-30" dur="13s" repeatCount="indefinite" begin="-6s" />
              </rect>
            </svg>
          </div>
        </div>

        <div className="v3-top">
          <div className="v3-org fade-up delay-1">
            <div className="v3-org-mark"><OrgSeal size={32} /></div>
            <div className="v3-org-text">
              <b>منظومة إنجاز</b>
              لوحة تحكم المراكز
            </div>
          </div>
          <div className="v3-status fade-up delay-1">
            <span className="pulse"></span>
            <span>جميع الأنظمة تعمل</span>
          </div>
        </div>

        <div className="v3-mid">
          <div className="v3-eyebrow fade-up delay-2">INJAZ · CONTROL CENTER</div>
          <h1 className="v3-headline fade-up delay-3">
            عمليات المركز<br/>
            <em>تُدار بدقة وفعالية.</em>
          </h1>
          <p className="v3-sub fade-up delay-4">
            رؤية موحدة لكل ما يجري في المركز — من الموظفين والفرق المستلمة، إلى أسطول المركبات وحالة المباني.
          </p>
        </div>
      </div>
    </div>
  );
}

window.Variant3 = Variant3;
