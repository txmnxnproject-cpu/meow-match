import { useState } from 'react';

export default function AuthPage({
  mode,
  onSubmit,
  onRequestPasswordReset,
  onCompletePasswordReset,
  resetToken,
  setPage,
}) {
  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [developmentResetUrl, setDevelopmentResetUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const isRegister = mode === 'register';
  const isForgot = mode === 'forgotPassword';
  const isReset = mode === 'resetPassword';

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    setDevelopmentResetUrl('');
    try {
      if (isForgot) {
        const result = await onRequestPasswordReset(values.email);
        setMessage(result.message);
        setDevelopmentResetUrl(result.developmentResetUrl || '');
      } else if (isReset) {
        if (values.password !== values.confirmPassword) throw new Error('รหัสผ่านใหม่ไม่ตรงกัน');
        const result = await onCompletePasswordReset(resetToken, values.password);
        setMessage(result.message);
        window.history.replaceState(null, '', window.location.pathname);
        window.setTimeout(() => setPage('login'), 1500);
      } else {
        await onSubmit(values);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="pageShell">
      <div className="pageTitle"><span>♙</span><div><h1>{isRegister ? 'สร้างบัญชีผู้ใช้' : isForgot ? 'ลืมรหัสผ่าน' : isReset ? 'ตั้งรหัสผ่านใหม่' : 'เข้าสู่ระบบ'}</h1><p>Meow Match เชื่อมคุณกับบ้านที่อบอุ่นสำหรับแมว</p></div></div>
      <form className="formCard authCard" onSubmit={submit}>
        <div className="formBody">
          <h2>{isRegister ? 'สมัครสมาชิก' : isForgot ? 'ขอลิงก์รีเซ็ตรหัสผ่าน' : isReset ? 'กำหนดรหัสผ่านใหม่' : 'ยินดีต้อนรับกลับมา'}</h2>
          {isForgot && <p>กรอกอีเมลที่ใช้สมัคร แล้วเราจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้</p>}
          {isRegister && <div className="formGrid">
            <label>ชื่อ-นามสกุล<input required minLength={2} maxLength={80} autoComplete="name" value={values.name} onChange={(event) => update('name', event.target.value)} /></label>
            <label>เบอร์ติดต่อ<input type="tel" maxLength={30} autoComplete="tel" value={values.phone} onChange={(event) => update('phone', event.target.value)} /></label>
          </div>}
          {!isReset && <label className="fullLabel">อีเมล<input required type="email" autoComplete="email" maxLength={254} value={values.email} onChange={(event) => update('email', event.target.value)} /></label>}
          {!isForgot && !isReset && <label className="fullLabel">รหัสผ่าน<input required type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 12 : 1} maxLength={200} value={values.password} onChange={(event) => update('password', event.target.value)} />{isRegister && <small>ใช้รหัสผ่านอย่างน้อย 12 ตัวอักษร</small>}</label>}
          {isReset && <>
            <label className="fullLabel">รหัสผ่านใหม่<input required type="password" autoComplete="new-password" minLength={12} maxLength={200} value={values.password} onChange={(event) => update('password', event.target.value)} /><small>ใช้รหัสผ่านอย่างน้อย 12 ตัวอักษร</small></label>
            <label className="fullLabel">ยืนยันรหัสผ่านใหม่<input required type="password" autoComplete="new-password" minLength={12} maxLength={200} value={values.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} /></label>
          </>}
          {error && <p className="formError" role="alert">{error}</p>}
          {message && <p className="successMessage" role="status">{message}</p>}
          {developmentResetUrl && <p className="developmentResetNotice"><a href={developmentResetUrl}>เปิดหน้าตั้งรหัสผ่านใหม่</a><small>ลิงก์สำหรับโหมดพัฒนาเท่านั้น ใช้ได้ 30 นาที</small></p>}
        </div>
        <div className="formActions">
          <button type="button" className="outline" onClick={() => setPage(isForgot || isReset ? 'login' : 'home')}>กลับ{isForgot || isReset ? 'เข้าสู่ระบบ' : 'หน้าแรก'}</button>
          <button className="primary" disabled={loading || (isReset && Boolean(message))}>{loading ? 'กำลังดำเนินการ...' : isRegister ? 'สมัครสมาชิก' : isForgot ? 'ส่งลิงก์รีเซ็ต' : isReset ? 'บันทึกรหัสผ่านใหม่' : 'เข้าสู่ระบบ'}</button>
        </div>
        {!isForgot && !isReset && <p className="authSwitch">{isRegister ? 'มีบัญชีอยู่แล้ว?' : 'ยังไม่มีบัญชี?'} <button type="button" onClick={() => setPage(isRegister ? 'login' : 'register')}>{isRegister ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}</button></p>}
        {mode === 'login' && <p className="authSwitch"><button type="button" onClick={() => setPage('forgotPassword')}>ลืมรหัสผ่าน?</button></p>}
      </form>
    </div>
  );
}
