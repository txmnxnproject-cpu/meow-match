import { useState } from 'react';

export default function AuthPage({ mode, onSubmit, setPage }) {
  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isRegister = mode === 'register';

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await onSubmit(values);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="pageShell">
      <div className="pageTitle"><span>♙</span><div><h1>{isRegister ? 'สร้างบัญชีผู้ใช้' : 'เข้าสู่ระบบ'}</h1><p>Meow Match เชื่อมคุณกับบ้านที่อบอุ่นสำหรับแมว</p></div></div>
      <form className="formCard authCard" onSubmit={submit}>
        <div className="formBody">
          <h2>{isRegister ? 'สมัครสมาชิก' : 'ยินดีต้อนรับกลับมา'}</h2>
          {isRegister && <div className="formGrid">
            <label>ชื่อ-นามสกุล<input required minLength={2} maxLength={80} autoComplete="name" value={values.name} onChange={(event) => update('name', event.target.value)} /></label>
            <label>เบอร์ติดต่อ<input type="tel" maxLength={30} autoComplete="tel" value={values.phone} onChange={(event) => update('phone', event.target.value)} /></label>
          </div>}
          <label className="fullLabel">อีเมล<input required type="email" autoComplete="email" maxLength={254} value={values.email} onChange={(event) => update('email', event.target.value)} /></label>
          <label className="fullLabel">รหัสผ่าน<input required type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 12 : 1} maxLength={200} value={values.password} onChange={(event) => update('password', event.target.value)} />{isRegister && <small>ใช้รหัสผ่านอย่างน้อย 12 ตัวอักษร</small>}</label>
          {error && <p className="formError" role="alert">{error}</p>}
        </div>
        <div className="formActions">
          <button type="button" className="outline" onClick={() => setPage('home')}>กลับหน้าแรก</button>
          <button className="primary" disabled={loading}>{loading ? 'กำลังดำเนินการ...' : isRegister ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}</button>
        </div>
        <p className="authSwitch">{isRegister ? 'มีบัญชีอยู่แล้ว?' : 'ยังไม่มีบัญชี?'} <button type="button" onClick={() => setPage(isRegister ? 'login' : 'register')}>{isRegister ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}</button></p>
      </form>
    </div>
  );
}
