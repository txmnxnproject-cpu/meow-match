export function Logo() {
  return <div className="logo" aria-label="Meow Match"><span className="logoMark">🐈</span><div><b>Meow</b><strong>Match</strong></div></div>;
}

export function Header({ page, setPage, user, onLogout }) {
  return (
    <header className="topbar">
      <div className="navWrap">
        <button className="brandButton" onClick={() => setPage('home')}><Logo /></button>
        <nav>
          {[['home', 'หน้าแรก'], ['cats', 'ค้นหาแมว'], ['steps', 'ขั้นตอนรับเลี้ยง'], ['about', 'เกี่ยวกับเรา'], ['contact', 'ติดต่อเรา'], ...(user?.role === 'admin' ? [['admin', 'แอดมิน']] : [])].map(([key, label]) => (
            <button key={key} className={page === key ? 'active' : ''} onClick={() => setPage(key)}>{label}</button>
          ))}
        </nav>
        {user?.role === 'admin' && <button className="adminQuickLink" onClick={() => setPage('admin')}>แผงแอดมิน</button>}
        <div className="navActions">
          {user ? (
            <>
              <button className="ghost" onClick={() => setPage('profile')}>{user.name}</button>
              <button className="primary small" onClick={onLogout}>ออกจากระบบ</button>
            </>
          ) : (
            <>
              <button className="ghost" onClick={() => setPage('login')}>เข้าสู่ระบบ</button>
              <button className="primary small" onClick={() => setPage('register')}>สมัครสมาชิก</button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return <footer><Logo /><div className="footerText">“รักจากแมวจร... สู่บ้านอุ่นใจ”</div><div>🐾 ♡ f in</div></footer>;
}
