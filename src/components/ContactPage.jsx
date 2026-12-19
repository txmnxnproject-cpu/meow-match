import { useEffect, useState } from 'react';
import { getPublicConfig, sendContactMessage } from '../api';

const topics = [
  'สอบถามเกี่ยวกับการรับเลี้ยง',
  'สอบถามเกี่ยวกับการประกาศหาบ้าน',
  'แจ้งปัญหาการใช้งานเว็บไซต์',
  'แจ้งข้อมูลไม่ถูกต้อง',
  'อื่น ๆ',
];

const faqs = [
  ['วิธีค้นหาสัตว์เลี้ยงทำอย่างไร', 'ไปที่หน้าค้นหาแมว แล้วใช้คำค้นหาหรือตัวกรองอายุ เพศ นิสัย และพื้นที่เพื่อเลือกดูน้องที่สนใจ'],
  ['วิธีลงประกาศหาบ้านทำอย่างไร', 'ขณะนี้ผู้ดูแลเป็นผู้เพิ่มประกาศ สามารถส่งรายละเอียดผ่านแบบฟอร์มติดต่อเพื่อให้ผู้ดูแลตรวจสอบ'],
  ['วิธีส่งคำขอรับเลี้ยงทำอย่างไร', 'สมัครสมาชิก เข้าดูรายละเอียดแมวที่สนใจ จากนั้นกรอกแบบฟอร์มคำขอและรอผู้ประกาศติดต่อกลับ'],
  ['หากพบปัญหาการใช้งานต้องทำอย่างไร', 'ส่งรายละเอียดปัญหาผ่านแบบฟอร์มนี้ ข้อความจะปรากฏในกล่องข้อความของผู้ดูแลในเว็บไซต์'],
];

export default function ContactPage({ setPage }) {
  const [config, setConfig] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', subject: '', topic: topics[0], message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentId, setSentId] = useState('');

  useEffect(() => {
    getPublicConfig().then(setConfig).catch((requestError) => setError(requestError.message));
  }, []);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSentId('');
    try {
      const result = await sendContactMessage(form);
      setSentId(result.id);
      setForm({ name: '', email: '', subject: '', topic: topics[0], message: '' });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const channels = [
    { label: 'Facebook', url: config?.facebookUrl, symbol: 'f' },
    { label: 'Instagram', url: config?.instagramUrl, symbol: '◎' },
    { label: 'LINE', url: config?.lineUrl, symbol: '◉' },
  ];

  return (
    <main className="pageShell contactPage">
      <header className="contactHero">
        <span aria-hidden="true">💌</span>
        <div><span className="eyebrow">ช่องทางติดต่อและส่งข้อความ</span><h1>ติดต่อเรา</h1>
          <p>เลือกช่องทางที่ตั้งค่าไว้ หรือติดต่อผู้ดูแลผ่านแบบฟอร์มด้านล่าง</p>
        </div>
      </header>

      <section className="contactChannels">
        <article><span aria-hidden="true">✉</span><h2>อีเมล</h2>{config?.contactEmail ? <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a> : <p>ยังไม่ได้ตั้งค่าช่องทางนี้</p>}</article>
        <article><span aria-hidden="true">☎</span><h2>โทรศัพท์</h2>{config?.contactPhone ? <a href={`tel:${config.contactPhone}`}>{config.contactPhone}</a> : <p>ยังไม่ได้ตั้งค่าช่องทางนี้</p>}</article>
        <article className="socialChannel"><span aria-hidden="true">♡</span><h2>โซเชียลมีเดีย</h2><div>{channels.filter((channel) => channel.url)
          .map((channel) => <a key={channel.label} href={channel.url} target="_blank" rel="noreferrer" aria-label={`ติดตามทาง ${channel.label}`}>{channel.symbol} {channel.label}</a>)}
          {!channels.some((channel) => channel.url) && <p>ยังไม่ได้ตั้งค่าลิงก์ Facebook หรือ LINE</p>}</div></article>
      </section>

      <div className="contactLayout">
        <section className="contactFormCard">
          <h2>ส่งข้อความถึงทีมงาน</h2>
          <p>ข้อความจะถูกบันทึกในกล่องข้อความของผู้ดูแลในเว็บไซต์ กรุณากรอกอีเมลที่ติดต่อได้หากต้องการให้ตอบกลับ</p>
          <form onSubmit={submit}>
            <div className="formGrid">
              <label>ชื่อผู้ติดต่อ<input required minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
              <label>อีเมล<input required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} /></label>
              <label className="contactWideField">หัวข้อ<input required minLength={3} maxLength={120} value={form.subject} onChange={(event) => update('subject', event.target.value)} /></label>
              <label className="contactWideField">เรื่องที่ต้องการสอบถาม<select value={form.topic} onChange={(event) => update('topic', event.target.value)}>{topics.map((topic) => <option key={topic}>{topic}</option>)}</select></label>
              <label className="contactWideField">รายละเอียด<textarea required minLength={10} maxLength={3000} rows="6" value={form.message} onChange={(event) => update('message', event.target.value)} /></label>
            </div>
            {error && <p className="formError" role="alert">{error}</p>}
            {sentId && <p className="successMessage" role="status">ส่งข้อความเรียบร้อยแล้วค่ะ หมายเลขอ้างอิง {sentId}</p>}
            <button className="primary" disabled={busy}>{busy ? 'กำลังส่งข้อความ...' : 'ส่งข้อความ'}</button>
          </form>
        </section>

        <section className="faqCard">
          <span className="eyebrow">ช่วยตอบคำถามเบื้องต้น</span><h2>คำถามที่พบบ่อย</h2>
          {faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
        </section>
      </div>

      <footer className="contactClosing">
        <span aria-hidden="true">🐾</span>
        <p>ขอบคุณที่ใส่ใจการรับเลี้ยงอย่างรับผิดชอบ และช่วยกันมอบบ้านที่ปลอดภัยให้สัตว์เลี้ยง</p>
        <button className="outline" onClick={() => setPage('home')}>กลับสู่หน้าแรก</button>
      </footer>
    </main>
  );
}
