import { useEffect, useMemo, useRef, useState } from 'react';
import CatCard from './components/CatCard';
import AuthPage from './components/AuthPage';
import AdoptionStepsPage from './components/AdoptionStepsPage';
import ContactPage from './components/ContactPage';
import { Footer, Header, Logo } from './components/SiteChrome';
import {
  authenticate, createCat, getAdoptions, getCats, getCurrentUser, getFavorites, getPublicConfig,
  getAdminSettings, getAdminUsers, getContactMessages, getMatches, logout,
  saveAdminSettings, saveFavorite, submitAdoption, updateAdoptionStatus,
  updateCat, updateCatStatus, updateContactMessage, updateProfile,
} from './api';

function PageTitle({ icon, title, description }) {
  return (
    <div className="pageTitle">
      <span>{icon}</span>
      <div><h1>{title}</h1><p>{description}</p></div>
    </div>
  );
}

function HomePage({ cats, setPage, setCat, saved, toggleSave, setSearch }) {
  const featured = cats.filter((cat) => cat.status === 'รอหาบ้าน').slice(0, 4);
  const [query, setQuery] = useState('');

  function searchCats(event) {
    event.preventDefault();
    setSearch(query);
    setPage('cats');
  }

  return (
    <>
      <section className="hero">
        <div className="heroText">
          <span className="eyebrow">หาบ้านที่อบอุ่นให้แมว</span>
          <h1>แมวจร...<br /><em>ก็มีสิทธิ์มีบ้าน</em></h1>
          <p>ใช้ Meow Match ช่วยค้นหาแมวที่เหมาะกับคุณ<br />และพร้อมดูแลในระยะยาว</p>
          <form className="searchBox" onSubmit={searchCats}>
            <span>⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาน้องแมว" aria-label="ค้นหาน้องแมว" />
            <button type="submit">ค้นหาแมว</button>
          </form>
        </div>
        <div className="heroImage">
          <div className="blob" />
          <img src={cats[0]?.image} alt="แมวที่กำลังหาบ้าน" />
        </div>
      </section>
      <section className="quickGrid">
        <button onClick={() => setPage('cats')}><b>⌕</b><strong>ค้นหาแมว</strong></button>
        <button onClick={() => setPage('questionnaire')}><b>▤</b><strong>แบบสอบถามความพร้อม</strong></button>
        <button onClick={() => setPage('questionnaire')}><b>♡</b><strong>จับคู่แมว</strong></button>
        <button onClick={() => setPage('steps')}><b>🏠</b><strong>ขั้นตอนการรับเลี้ยง</strong></button>
      </section>
      <section className="section">
        <div className="sectionHead">
          <div><span className="eyebrow">แมวพร้อมหาบ้าน</span><h2>แมวแนะนำสำหรับคุณ</h2></div>
          <button className="textBtn" onClick={() => setPage('cats')}>ดูแมวทั้งหมด →</button>
        </div>
        <div className="catGrid">
          {featured.map((cat) => (
            <CatCard key={cat.id} cat={cat} saved={saved.includes(cat.id)} onSave={toggleSave}
              onOpen={(selectedCat) => { setCat(selectedCat); setPage('profileCat'); }} />
          ))}
        </div>
      </section>
    </>
  );
}

function CatsPage({ cats, setPage, setCat, saved, toggleSave, initialSearch }) {
  const [query, setQuery] = useState(initialSearch);
  const [sex, setSex] = useState('');
  const [type, setType] = useState('');
  const [age, setAge] = useState('');
  const [area, setArea] = useState('');
  const [status, setStatus] = useState('');
  const filtered = useMemo(() => cats.filter((cat) => (
    (!query || `${cat.name} ${cat.type} ${cat.about}`.toLocaleLowerCase('th').includes(query.toLocaleLowerCase('th')))
    && (!sex || cat.sex === sex)
    && (!type || cat.type === type)
    && (!age || cat.ageGroup === age)
    && (!area || cat.area === area)
    && (!status || cat.status === status)
  )), [cats, query, sex, type, age, area, status]);

  function clearFilters() {
    setQuery('');
    setSex('');
    setType('');
    setAge('');
    setArea('');
    setStatus('');
  }

  return (
    <div className="pageShell">
      <PageTitle icon="⌕" title="หน้ารวมแมว" description="ค้นหาแมวจรที่ใช่ ในแบบของคุณ" />
      <div className="listingLayout">
        <aside className="filters">
          <h3>ตัวกรองข้อมูล</h3>
          <label>ค้นหา</label>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ชื่อหรือคำสำคัญ" />
          <label>เพศ</label>
          <div className="checks">{['ผู้', 'เมีย'].map((value) => (
            <button key={value} className={sex === value ? 'selected' : ''} onClick={() => setSex(sex === value ? '' : value)}>{value}</button>
          ))}</div>
          <label>อายุ</label>
          {['ลูกแมว', 'วัยรุ่น', 'แมวโต'].map((value) => (
            <button key={value} className={`checkRow ${age === value ? 'selected' : ''}`} onClick={() => setAge(age === value ? '' : value)}>
              <i>{age === value ? '✓' : ''}</i>{value}
            </button>
          ))}
          <label>นิสัย</label>
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">ทั้งหมด</option>{[...new Set(cats.map((cat) => cat.type))].map((value) => <option key={value}>{value}</option>)}
          </select>
          <label>พื้นที่ที่พบ</label>
          <select value={area} onChange={(event) => setArea(event.target.value)}>
            <option value="">ทั้งหมด</option>{[...new Set(cats.map((cat) => cat.area))].map((value) => <option key={value}>{value}</option>)}
          </select>
          <label>สถานะ</label>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">ทั้งหมด</option><option>รอหาบ้าน</option><option>กำลังพิจารณา</option>
          </select>
          <button className="primary full" onClick={clearFilters}>ล้างตัวกรอง</button>
        </aside>
        <main>
          <div className="resultCount">พบแมว {filtered.length} ตัว</div>
          {filtered.length > 0 ? (
            <div className="catGrid listingGrid">
              {filtered.map((cat) => (
                <CatCard key={cat.id} cat={cat} saved={saved.includes(cat.id)} onSave={toggleSave}
                  onOpen={(selectedCat) => { setCat(selectedCat); setPage('profileCat'); }} />
              ))}
            </div>
          ) : <div className="empty">ไม่พบแมวที่ตรงกับเงื่อนไข</div>}
        </main>
      </div>
    </div>
  );
}

function CatProfilePage({ cat, setPage, saved, toggleSave }) {
  const [image, setImage] = useState(cat?.image);
  useEffect(() => setImage(cat?.image), [cat?.id, cat?.image]);
  if (!cat) return <div className="pageShell empty">ไม่พบข้อมูลแมว <button onClick={() => setPage('cats')}>กลับไปหน้ารวมแมว</button></div>;
  const images = [cat.image];

  return (
    <div className="pageShell catProfile">
      <button className="back" onClick={() => setPage('cats')}>← กลับไปหน้ารวมแมว</button>
      <div className="profileLayout">
        <div className="gallery">
          <img className="mainImg" src={image} alt={cat.name} />
          <div className="thumbs">{images.map((src, index) => (
            <button key={`${src}-${index}`} className={image === src ? 'active' : ''} onClick={() => setImage(src)}><img src={src} alt={`รูปที่ ${index + 1} ของ${cat.name}`} /></button>
          ))}</div>
        </div>
        <div className="profileInfo">
          <span className={`status ${cat.status === 'รอหาบ้าน' ? 'green' : 'orange'}`}>{cat.status}</span>
          <h1>{cat.name}</h1><p className="catId">รหัส {cat.id}</p>
          <div className="infoGrid">
            <div><small>อายุ</small><b>{cat.age}</b></div><div><small>เพศ</small><b>{cat.sex}</b></div>
            <div><small>พื้นที่ที่พบ</small><b>{cat.area}</b></div><div><small>สถานะ</small><b>{cat.status}</b></div>
          </div>
          <section><h3>ข้อมูลนิสัย</h3><p>{cat.about}</p></section>
          <section><h3>ข้อมูลสุขภาพ</h3><p>{cat.health}</p><p>{cat.neutered}</p></section>
          <section><h3>ความต้องการในการดูแล</h3><p>เหมาะกับบ้านที่จัดพื้นที่ปลอดภัย และมีเวลาเล่นร่วมกับแมวอย่างสม่ำเสมอ</p></section>
          <div className="profileActions">
            <button className="primary" onClick={() => setPage('questionnaire')}>จับคู่กับฉัน</button>
            <button className="outline" onClick={() => toggleSave(cat)}>{saved.includes(cat.id) ? '♥ บันทึกแล้ว' : '♡ บันทึกเป็นแมวโปรด'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuestionnairePage({ setPage, setAnswers, user }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [time, setTime] = useState('วันละ 2–4 ชั่วโมง');
  const [safe, setSafe] = useState('จัดได้');
  const [budget, setBudget] = useState('พร้อมดูแล');

  function submit() {
    setAnswers({ name, phone, email, time, safe, budget });
    setPage('results');
  }

  return (
    <div className="pageShell">
      <PageTitle icon="▤" title="แบบสอบถามความพร้อม" description="ให้ข้อมูลเพื่อค้นหาแมวที่เหมาะกับคุณ" />
      <div className="formCard">
        <div className="steps"><div className={step >= 1 ? 'active' : ''}>1 ข้อมูลทั่วไป</div><div className={step >= 2 ? 'active' : ''}>2 ที่อยู่อาศัย</div><div className={step >= 3 ? 'active' : ''}>3 ความพร้อม</div></div>
        {step === 1 && <div className="formBody"><h2>ข้อมูลผู้รับเลี้ยง</h2><div className="formGrid">
          <label>ชื่อ-นามสกุล<input value={name} onChange={(event) => setName(event.target.value)} placeholder="ชื่อผู้รับเลี้ยง" /></label>
          <label>เบอร์ติดต่อ<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="08xxxxxxxx" /></label>
          <label>อีเมล<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="example@email.com" /></label>
          <label>ประเภทที่อยู่อาศัย<select><option>บ้านเดี่ยว</option><option>ทาวน์เฮาส์</option><option>ห้องพัก</option></select></label>
        </div></div>}
        {step === 2 && <div className="formBody"><h2>ข้อมูลที่อยู่อาศัย</h2>
          <label className="fullLabel">พื้นที่ที่แมวสามารถอยู่ได้<select><option>บ้านพร้อมพื้นที่ปลอดภัย</option><option>คอนโดหรือห้องพัก</option><option>บ้านพร้อมพื้นที่รอบนอก</option></select></label>
          <label className="fullLabel">สามารถจัดพื้นที่ปลอดภัยให้แมวได้หรือไม่<select value={safe} onChange={(event) => setSafe(event.target.value)}><option>จัดได้</option><option>จัดได้บางส่วน</option><option>ยังจัดไม่ได้</option></select></label>
        </div>}
        {step === 3 && <div className="formBody"><h2>เวลาและความพร้อม</h2>
          <label className="fullLabel">เวลาที่มีให้แมว<select value={time} onChange={(event) => setTime(event.target.value)}><option>วันละ 2–4 ชั่วโมง</option><option>วันละมากกว่า 4 ชั่วโมง</option><option>วันละ 1 ชั่วโมง</option></select></label>
          <label className="fullLabel">ความพร้อมด้านค่าอาหารและอุปกรณ์<select value={budget} onChange={(event) => setBudget(event.target.value)}><option>พร้อมดูแล</option><option>ควบคุมงบประมาณได้</option><option>ต้องปรึกษาครอบครัว</option></select></label>
        </div>}
        <div className="formActions">
          <button className="outline" onClick={() => step > 1 ? setStep(step - 1) : setPage('cats')}>ย้อนกลับ</button>
          {step < 3 ? <button className="primary" onClick={() => setStep(step + 1)}>ถัดไป</button> : <button className="primary" onClick={submit}>ดูผลการจับคู่</button>}
        </div>
      </div>
    </div>
  );
}

function ResultsPage({ setPage, setCat, onAdoption, answers, saved, toggleSave }) {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getMatches(answers).then((results) => {
      if (active) setMatches(results);
    }).catch((requestError) => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [answers]);

  if (loading) return <div className="pageShell"><p role="status">กำลังค้นหาแมวที่เหมาะกับคุณ...</p></div>;
  if (error) return <div className="pageShell"><div className="empty" role="alert">{error}<p><button className="outline" onClick={() => setPage('questionnaire')}>กลับไปแก้แบบสอบถาม</button></p></div></div>;
  if (!matches.length) return <div className="pageShell empty">ยังไม่มีแมวที่พร้อมรับเลี้ยงในขณะนี้</div>;
  const top = matches[0];

  return (
    <div className="pageShell">
      <PageTitle icon="✦" title="แมวที่เหมาะสมกับคุณ" description="คะแนนนี้ช่วยประกอบการตัดสินใจ ไม่ใช่การรับประกันความเข้ากัน" />
      <div className="resultsLayout">
        <div className="matchMain">
          <div className="rank">อันดับ 1</div><img src={top.image} alt={top.name} />
          <div className="matchMainBody"><h2>{top.name}</h2><p>{top.age} • {top.type}</p><span className="scoreRing">{top.score}%</span>
            <h3>เหตุผลที่ระบบแนะนำ</h3><ul>{top.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
            <div className="profileActions">
              <button className="outline" onClick={() => toggleSave(top)}>{saved.includes(top.id) ? '♥ บันทึกแล้ว' : '♡ บันทึกแมวโปรด'}</button>
              <button className="primary" onClick={() => onAdoption(top)}>ยื่นคำขอรับเลี้ยง</button>
            </div>
          </div>
        </div>
        <aside className="matchList"><h3>แมวที่แนะนำเพิ่มเติม</h3>{matches.slice(1).map((cat, index) => (
          <button key={cat.id} className="matchRow" onClick={() => { setCat(cat); setPage('profileCat'); }}>
            <span className="rankNum">{index + 2}</span><img src={cat.image} alt="" /><div><b>{cat.name}</b><p>{cat.age} • {cat.type}</p></div><strong>{cat.score}%</strong>
          </button>
        ))}</aside>
      </div>
    </div>
  );
}

function AdoptionPage({ cat, user, answers, setPage, onSubmit }) {
  const [application, setApplication] = useState({
    name: user?.name || answers.name || '',
    phone: user?.phone || answers.phone || '',
    email: user?.email || answers.email || '',
    housing: 'บ้านเดี่ยว',
    reason: '',
    carePlan: '',
  });
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function update(field, value) {
    setApplication((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const request = await onSubmit({ ...application, catId: cat.id });
      setPage('profile');
      return request;
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  if (!cat) return <div className="pageShell empty">กรุณาเลือกแมวก่อนส่งคำขอ <button onClick={() => setPage('cats')}>ค้นหาแมว</button></div>;

  return (
    <div className="pageShell">
      <PageTitle icon="🏠" title="คำขอรับเลี้ยง" description="กรอกข้อมูลเพื่อส่งคำขอให้ผู้ดูแลพิจารณา" />
      <div className="adoptionLayout">
        <aside className="adoptCat"><h3>แมวที่คุณเลือก</h3><img src={cat.image} alt={cat.name} /><h2>{cat.name}</h2><p>{cat.age} • เพศ{cat.sex}</p></aside>
        <form className="adoptForm" onSubmit={submit}>
          <h3>ข้อมูลผู้รับเลี้ยง</h3>
          <div className="formGrid">
            <label>ชื่อผู้รับเลี้ยง<input required value={application.name} onChange={(event) => update('name', event.target.value)} /></label>
            <label>เบอร์ติดต่อ<input required type="tel" value={application.phone} onChange={(event) => update('phone', event.target.value)} /></label>
            <label>อีเมล<input required type="email" value={application.email} onChange={(event) => update('email', event.target.value)} /></label>
            <label>ประเภทที่อยู่อาศัย<select required value={application.housing} onChange={(event) => update('housing', event.target.value)}><option>บ้านเดี่ยว</option><option>ทาวน์เฮาส์</option><option>ห้องพัก</option></select></label>
          </div>
          <label className="fullLabel">เหตุผลที่ต้องการรับเลี้ยง<textarea required value={application.reason} onChange={(event) => update('reason', event.target.value)} /></label>
          <label className="fullLabel">แนวทางการดูแล<textarea required placeholder="ระบุแผนการดูแล อาหาร และเวลาเล่น" value={application.carePlan} onChange={(event) => update('carePlan', event.target.value)} /></label>
          <div className="confirmBox"><label><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> ยืนยันว่าข้อมูลเป็นความจริงและตั้งใจดูแลแมวอย่างต่อเนื่อง</label></div>
          {error && <p role="alert" className="formError">{error}</p>}
          <div className="formActions"><button type="button" className="outline" onClick={() => setPage('results')}>ย้อนกลับ</button><button className="primary" disabled={!confirmed || loading}>{loading ? 'กำลังส่ง...' : 'ส่งคำขอรับเลี้ยง'}</button></div>
        </form>
      </div>
    </div>
  );
}

function ProfilePage({ cats, user, setPage, saved, toggleSave, onSaveProfile }) {
  const [requests, setRequests] = useState([]);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone || '' });
  const [error, setError] = useState('');
  const savedCats = cats.filter((cat) => saved.includes(cat.id));

  useEffect(() => {
    getAdoptions().then(setRequests).catch((requestError) => setError(requestError.message));
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setError('');
    try {
      await onSaveProfile(profile);
      setEditing(false);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="profileShell">
      <aside className="sideMenu"><Logo /><button className="active" onClick={() => setPage('profile')}>♙ หน้าหลัก</button><button onClick={() => setPage('cats')}>♡ แมวที่บันทึกไว้</button><button onClick={() => setPage('cats')}>▤ คำขอรับเลี้ยง</button><button onClick={() => setPage('questionnaire')}>⌕ แบบสอบถามความพร้อม</button><button onClick={() => setPage('home')}>↪ กลับหน้าแรก</button></aside>
      <main className="profileMain">
        <div className="profileHeader"><div><h1>ข้อมูลผู้ใช้</h1><p>จัดการข้อมูลและติดตามคำขอรับเลี้ยง</p></div><span className="avatar">♡</span></div>
        <form className="userCard" onSubmit={saveProfile}>
          <h3>ข้อมูลส่วนตัว {!editing && <button type="button" onClick={() => setEditing(true)}>แก้ไข</button>}</h3>
          {editing ? <div className="profileEdit">
            <label>ชื่อ<input required minLength={2} maxLength={80} value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} /></label>
            <label>เบอร์ติดต่อ<input type="tel" maxLength={30} value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} /></label>
            <button className="primary small">บันทึกข้อมูล</button><button type="button" className="outline" onClick={() => { setProfile({ name: user.name, phone: user.phone || '' }); setEditing(false); }}>ยกเลิก</button>
          </div> : <div className="formGrid"><div><small>ชื่อ</small><b>{user.name}</b></div><div><small>อีเมล</small><b>{user.email}</b></div><div><small>เบอร์ติดต่อ</small><b>{user.phone || 'ยังไม่ได้ระบุ'}</b></div></div>}
        </form>
        {error && <p role="alert" className="formError">{error}</p>}
        <div className="profileSections">
          <section><h3>แมวที่บันทึกไว้</h3>{savedCats.length ? savedCats.map((cat) => <div className="savedRow" key={cat.id}><img src={cat.image} alt={cat.name} /><b>{cat.name}</b><button onClick={() => setPage('cats')}>ดูแมว</button><button aria-label={`ลบ${cat.name}จากแมวโปรด`} onClick={() => toggleSave(cat)}>ลบ</button></div>) : <div className="emptyBox">ยังไม่มีแมวที่บันทึกไว้</div>}</section>
          <section><h3>ประวัติคำขอรับเลี้ยง</h3>{requests.length ? requests.map((request) => {
            const requestedCat = cats.find((cat) => cat.id === request.catId);
            return <div className="requestRow" key={request.requestId}><img src={requestedCat?.image || ''} alt={request.catName} /><div><b>{request.catName}</b><small>{request.requestId} · {new Date(request.createdAt).toLocaleDateString('th-TH')}</small></div><span className="orange">{request.status}</span></div>;
          }) : <div className="emptyBox">ยังไม่มีคำขอรับเลี้ยง</div>}</section>
        </div>
      </main>
    </div>
  );
}

function AdminPage({ cats, setCats }) {
  const [adoptions, setAdoptions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ contactEmail: '', contactPhone: '', facebookUrl: '', instagramUrl: '', lineUrl: '' });
  const [editingCatId, setEditingCatId] = useState('');
  const emptyCat = {
    name: '', age: '', ageGroup: 'แมวโต', sex: 'ผู้', type: 'ขี้เล่น', status: 'รอหาบ้าน',
    area: '', image: '', health: '', neutered: 'ยังไม่ทำหมัน', about: '',
    timeNeed: 2, safeNeed: 2, budgetNeed: 2,
  };
  const [catForm, setCatForm] = useState(emptyCat);
  const catSection = useRef(null);
  const requestSection = useRef(null);
  const userSection = useRef(null);
  const contactSection = useRef(null);
  const settingsSection = useRef(null);
  const catStatuses = ['รอหาบ้าน', 'กำลังพิจารณา', 'รับเลี้ยงแล้ว'].map((status) => ({
    status,
    count: cats.filter((cat) => cat.status === status).length,
  }));
  const maxStatusCount = Math.max(1, ...catStatuses.map((item) => item.count));

  useEffect(() => {
    Promise.all([getAdoptions(), getAdminUsers(), getContactMessages(), getAdminSettings()])
      .then(([requests, registeredUsers, contactMessages, adminSettings]) => {
        setAdoptions(requests);
        setUsers(registeredUsers);
        setMessages(contactMessages);
        setSettings(adminSettings);
      })
      .catch((requestError) => setError(requestError.message));
  }, []);

  async function changeCatStatus(catId, status) {
    try {
      const updatedCat = await updateCatStatus(catId, status);
      setCats((current) => current.map((cat) => cat.id === updatedCat.id ? updatedCat : cat));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changeAdoptionStatus(requestId, status) {
    try {
      const updatedRequest = await updateAdoptionStatus(requestId, status);
      setAdoptions((current) => current.map((item) => item.requestId === requestId ? updatedRequest : item));
      setCats(await getCats());
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changeMessageStatus(id, status) {
    try {
      const updatedMessage = await updateContactMessage(id, status);
      setMessages((current) => current.map((message) => message.id === id ? updatedMessage : message));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      setSettings(await saveAdminSettings(settings));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  function editCat(cat) {
    setEditingCatId(cat.id);
    setCatForm({ ...cat });
    catSection.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function saveCat(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const savedCat = editingCatId
        ? await updateCat(editingCatId, catForm)
        : await createCat(catForm);
      setCats((current) => editingCatId
        ? current.map((cat) => cat.id === savedCat.id ? savedCat : cat)
        : [savedCat, ...current]);
      setCatForm(emptyCat);
      setEditingCatId('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="adminShell">
      <aside className="adminMenu"><Logo /><button className="active">▦ ภาพรวมระบบ</button><button onClick={() => catSection.current?.scrollIntoView({ behavior: 'smooth' })}>🐈 จัดการข้อมูลแมว</button><button onClick={() => requestSection.current?.scrollIntoView({ behavior: 'smooth' })}>▤ จัดการคำขอ</button><button onClick={() => contactSection.current?.scrollIntoView({ behavior: 'smooth' })}>✉ ข้อความติดต่อ</button><button onClick={() => userSection.current?.scrollIntoView({ behavior: 'smooth' })}>♙ จัดการผู้ใช้</button><button onClick={() => settingsSection.current?.scrollIntoView({ behavior: 'smooth' })}>⚙ ช่องทางติดต่อ</button></aside>
      <main><div className="adminHead"><div><h1>ภาพรวมระบบ</h1><p>ระบบจัดการ Meow Match</p></div><div className="adminAvatar">AD</div></div>
        <div className="statsGrid"><div><small>แมวทั้งหมด</small><b>{cats.length} ตัว</b></div><div><small>กำลังหาบ้าน</small><b>{cats.filter((item) => item.status === 'รอหาบ้าน').length} ตัว</b></div><div><small>คำขอรอตรวจสอบ</small><b>{adoptions.filter((item) => item.status === 'รอตรวจสอบ').length} รายการ</b></div><div><small>ผู้ใช้ทั้งหมด</small><b>{users.length} คน</b></div><div><small>ข้อความที่ต้องตอบ</small><b>{messages.filter((message) => message.status !== 'เสร็จแล้ว').length} ข้อความ</b></div></div>
        {error && <p role="alert">{error}</p>}
        <div className="adminContent">
          <section><h3>ภาพรวมสถานะแมว</h3><div className="bars" aria-label="จำนวนแมวแยกตามสถานะ">{catStatuses.map((item) => <div key={item.status}><span style={{ height: `${Math.max(4, item.count / maxStatusCount * 100)}%` }} /><small>{item.status}</small><b>{item.count}</b></div>)}</div></section>
          <section ref={requestSection}><h3>คำขอรับเลี้ยง</h3>{adoptions.length ? adoptions.map((item) => <div className="adminRow manageRequest" key={item.requestId}><b>{item.catName}</b><span>{item.name}</span><select aria-label={`สถานะคำขอ ${item.requestId}`} value={item.status} onChange={(event) => changeAdoptionStatus(item.requestId, event.target.value)}><option>รอตรวจสอบ</option><option>อนุมัติ</option><option>ปฏิเสธ</option></select></div>) : <div className="emptyBox">ยังไม่มีคำขอรับเลี้ยง</div>}</section>
          <section ref={catSection}><h3>จัดการแมว</h3>{cats.map((item) => <div className="adminRow manageCat" key={item.id}><button className="adminEditCat" onClick={() => editCat(item)}>{item.name} · {item.id}</button><select aria-label={`สถานะแมว ${item.name}`} value={item.status} onChange={(event) => changeCatStatus(item.id, event.target.value)}><option>รอหาบ้าน</option><option>กำลังพิจารณา</option><option>รับเลี้ยงแล้ว</option></select></div>)}</section>
          <section className="adminCatEditor"><h3>{editingCatId ? `แก้ไขข้อมูล ${catForm.name}` : 'เพิ่มแมวใหม่'}</h3>
            <form onSubmit={saveCat}>
              <div className="formGrid adminCatGrid">
                <label>ชื่อ<input required maxLength={80} value={catForm.name} onChange={(event) => setCatForm((current) => ({ ...current, name: event.target.value }))} /></label>
                <label>อายุ<input required value={catForm.age} onChange={(event) => setCatForm((current) => ({ ...current, age: event.target.value }))} /></label>
                <label>กลุ่มอายุ<select value={catForm.ageGroup} onChange={(event) => setCatForm((current) => ({ ...current, ageGroup: event.target.value }))}><option>ลูกแมว</option><option>วัยรุ่น</option><option>แมวโต</option></select></label>
                <label>เพศ<select value={catForm.sex} onChange={(event) => setCatForm((current) => ({ ...current, sex: event.target.value }))}><option>ผู้</option><option>เมีย</option></select></label>
                <label>นิสัย<input required value={catForm.type} onChange={(event) => setCatForm((current) => ({ ...current, type: event.target.value }))} /></label>
                <label>พื้นที่<input required value={catForm.area} onChange={(event) => setCatForm((current) => ({ ...current, area: event.target.value }))} /></label>
                <label>สถานะ<select value={catForm.status} onChange={(event) => setCatForm((current) => ({ ...current, status: event.target.value }))}><option>รอหาบ้าน</option><option>กำลังพิจารณา</option><option>รับเลี้ยงแล้ว</option></select></label>
                <label>สถานะทำหมัน<input required value={catForm.neutered} onChange={(event) => setCatForm((current) => ({ ...current, neutered: event.target.value }))} /></label>
                <label className="adminWideField">URL รูปภาพ<input required type="url" value={catForm.image} onChange={(event) => setCatForm((current) => ({ ...current, image: event.target.value }))} /></label>
                <label className="adminWideField">สุขภาพ<input required value={catForm.health} onChange={(event) => setCatForm((current) => ({ ...current, health: event.target.value }))} /></label>
                <label className="adminWideField">ข้อมูลนิสัย<textarea required value={catForm.about} onChange={(event) => setCatForm((current) => ({ ...current, about: event.target.value }))} /></label>
                {['timeNeed', 'safeNeed', 'budgetNeed'].map((field) => <label key={field}>{({ timeNeed: 'ความต้องการเวลา', safeNeed: 'ความต้องการพื้นที่ปลอดภัย', budgetNeed: 'ความต้องการงบประมาณ' })[field]}<select value={catForm[field]} onChange={(event) => setCatForm((current) => ({ ...current, [field]: Number(event.target.value) }))}><option value="1">ระดับ 1 · ต่ำ</option><option value="2">ระดับ 2 · ปานกลาง</option><option value="3">ระดับ 3 · สูง</option></select></label>)}
              </div>
              <div className="formActions"><button type="button" className="outline" onClick={() => { setCatForm(emptyCat); setEditingCatId(''); }}>ล้างข้อมูล</button><button className="primary" disabled={saving}>{saving ? 'กำลังบันทึก...' : editingCatId ? 'บันทึกการแก้ไข' : 'เพิ่มแมว'}</button></div>
            </form>
          </section>
          <section ref={userSection}><h3>บัญชีผู้ใช้</h3>{users.length ? users.map((user) => <div className="adminRow manageRequest" key={user.id}><b>{user.name}</b><span>{user.email}</span><span>{user.phone || 'ไม่ระบุเบอร์'}</span></div>) : <div className="emptyBox">ยังไม่มีบัญชีผู้ใช้</div>}</section>
          <section className="adminWideSection" ref={contactSection}><h3>ข้อความจากหน้า “ติดต่อเรา”</h3>{messages.length ? messages.map((message) => <article className="adminContactMessage" key={message.id}>
            <div className="adminContactMessageHead"><div><b>{message.subject}</b><small>{message.name} · <a href={`mailto:${message.email}`}>{message.email}</a> · {new Date(message.createdAt).toLocaleString('th-TH')}</small></div>
              <select aria-label={`สถานะข้อความ ${message.subject}`} value={message.status} onChange={(event) => changeMessageStatus(message.id, event.target.value)}><option>ใหม่</option><option>กำลังดำเนินการ</option><option>เสร็จแล้ว</option></select>
            </div><span className="tag">{message.topic}</span><p>{message.message}</p>
          </article>) : <div className="emptyBox">ยังไม่มีข้อความติดต่อ</div>}</section>
          <section className="adminWideSection" ref={settingsSection}><h3>ตั้งค่าช่องทางติดต่อสาธารณะ</h3><p>ข้อมูลเหล่านี้จะแสดงบนหน้า “ติดต่อเรา” ตั้งค่าเฉพาะช่องทางที่ใช้งานได้จริง</p>
            <form onSubmit={saveSettings}><div className="formGrid adminCatGrid">
              <label>อีเมลติดต่อ<input type="email" value={settings.contactEmail} onChange={(event) => setSettings((current) => ({ ...current, contactEmail: event.target.value }))} /></label>
              <label>เบอร์โทรศัพท์<input type="tel" value={settings.contactPhone} onChange={(event) => setSettings((current) => ({ ...current, contactPhone: event.target.value }))} /></label>
              <label>Facebook URL<input type="url" value={settings.facebookUrl} onChange={(event) => setSettings((current) => ({ ...current, facebookUrl: event.target.value }))} /></label>
              <label>Instagram URL<input type="url" value={settings.instagramUrl} onChange={(event) => setSettings((current) => ({ ...current, instagramUrl: event.target.value }))} /></label>
              <label>LINE URL<input type="url" value={settings.lineUrl} onChange={(event) => setSettings((current) => ({ ...current, lineUrl: event.target.value }))} /></label>
            </div><div className="formActions"><button className="primary" disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึกช่องทางติดต่อ'}</button></div></form>
          </section>
        </div>
      </main>
    </div>
  );
}

function AboutPage({ page }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getPublicConfig().then(setConfig).catch((requestError) => setError(requestError.message));
  }, []);

  return <div className="pageShell simplePage">
    <h1>{page === 'about' ? 'เกี่ยวกับ Meow Match' : 'ติดต่อเรา'}</h1>
    {page === 'about'
      ? <p>Meow Match ช่วยเชื่อมโยงแมวจรกับผู้รับเลี้ยงที่เหมาะสม ผ่านข้อมูลและคะแนนที่ช่วยประกอบการตัดสินใจ</p>
      : error
        ? <p role="alert">{error}</p>
        : <div className="contactDetails">
          {config?.contactEmail && <p>อีเมล: <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a></p>}
          {config?.contactPhone && <p>โทร: <a href={`tel:${config.contactPhone}`}>{config.contactPhone}</a></p>}
          {!config?.contactEmail && !config?.contactPhone && <p>ผู้ดูแลยังไม่ได้ตั้งค่าช่องทางติดต่อ</p>}
        </div>}
  </div>;
}

export default function App() {
  const [page, setPage] = useState('home');
  const [cats, setCats] = useState([]);
  const [cat, setCat] = useState(null);
  const [user, setUser] = useState(null);
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('meow-match-saved') || '[]');
    } catch {
      return [];
    }
  });
  const [answers, setAnswers] = useState({ safe: 'จัดได้', budget: 'พร้อมดูแล', time: 'วันละ 2–4 ชั่วโมง' });
  const [search, setSearch] = useState('');
  const [nextPage, setNextPage] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getCats(), getCurrentUser()])
      .then(async ([catList, session]) => {
        if (!active) return;
        setCats(catList);
        setUser(session.user);
        if (session.user) {
          const favorites = await getFavorites();
          if (active) setSaved(favorites.map((favorite) => favorite.id));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user) localStorage.setItem('meow-match-saved', JSON.stringify(saved));
  }, [saved, user]);

  async function toggleSave(selectedCat) {
    const alreadySaved = saved.includes(selectedCat.id);
    setNotice('');
    try {
      if (user) await saveFavorite(selectedCat.id, !alreadySaved);
      setSaved((current) => alreadySaved
        ? current.filter((id) => id !== selectedCat.id)
        : [...current, selectedCat.id]);
    } catch (requestError) {
      setNotice(requestError.message);
    }
  }

  async function authenticateUser(credentials) {
    const result = await authenticate(page === 'register' ? 'register' : 'login', credentials);
    setUser(result.user);
    const favorites = await getFavorites();
    setSaved(favorites.map((favorite) => favorite.id));
    setPage(nextPage);
    setNotice('');
  }

  async function signOut() {
    setNotice('');
    try {
      await logout();
      setUser(null);
      setSaved([]);
      setPage('home');
    } catch (requestError) {
      setNotice(requestError.message);
    }
  }

  async function saveUserProfile(profile) {
    const result = await updateProfile(profile);
    setUser(result.user);
  }

  let content;
  if (loading) {
    content = <div className="pageShell" role="status">กำลังโหลดข้อมูลแมว...</div>;
  } else if (error) {
    content = <div className="pageShell empty" role="alert">{error}<p><button className="outline" onClick={() => window.location.reload()}>ลองอีกครั้ง</button></p></div>;
  } else {
    switch (page) {
      case 'home':
        content = <HomePage cats={cats} setPage={setPage} setCat={setCat} saved={saved} toggleSave={toggleSave} setSearch={setSearch} />;
        break;
      case 'cats':
        content = <CatsPage cats={cats} setPage={setPage} setCat={setCat} saved={saved} toggleSave={toggleSave} initialSearch={search} />;
        break;
      case 'profileCat':
        content = <CatProfilePage cat={cat} setPage={setPage} saved={saved} toggleSave={toggleSave} />;
        break;
      case 'questionnaire':
        content = <QuestionnairePage setPage={setPage} setAnswers={setAnswers} user={user} />;
        break;
      case 'results':
        content = <ResultsPage setPage={setPage} setCat={setCat} onAdoption={startAdoption} answers={answers} saved={saved} toggleSave={toggleSave} />;
        break;
      case 'adoption':
        content = user
          ? <AdoptionPage cat={cat} user={user} answers={answers} setPage={setPage} onSubmit={submitAdoption} />
          : <AuthPage mode="login" setPage={setPage} onSubmit={authenticateUser} />;
        break;
      case 'profile':
        content = user
          ? <ProfilePage cats={cats} user={user} setPage={setPage} saved={saved} toggleSave={toggleSave} onSaveProfile={saveUserProfile} />
          : <AuthPage mode="login" setPage={setPage} onSubmit={authenticateUser} />;
        break;
      case 'admin':
        content = user?.role === 'admin'
          ? <AdminPage cats={cats} setCats={setCats} />
          : <div className="pageShell empty" role="alert">ส่วนนี้สำหรับผู้ดูแลระบบเท่านั้น <p><button className="primary" onClick={() => { setNextPage('admin'); setPage('login'); }}>เข้าสู่ระบบผู้ดูแล</button></p></div>;
        break;
      case 'login':
      case 'register':
        content = <AuthPage mode={page} setPage={setPage} onSubmit={authenticateUser} />;
        break;
      case 'about':
        content = <AboutPage page={page} />;
        break;
      case 'steps':
        content = <AdoptionStepsPage setPage={setPage} />;
        break;
      case 'contact':
        content = <ContactPage setPage={setPage} />;
        break;
      default:
        content = <HomePage cats={cats} setPage={setPage} setCat={setCat} saved={saved} toggleSave={toggleSave} setSearch={setSearch} />;
    }
  }

  function startAdoption(selectedCat) {
    setCat(selectedCat);
    if (!user) {
      setNextPage('adoption');
      setPage('login');
      return;
    }
    setPage('adoption');
  }

  function navigate(nextPageName) {
    if (nextPageName === 'admin' && !user) setNextPage('admin');
    if (nextPageName === 'adoption' && !user) setNextPage('adoption');
    setPage(nextPageName);
  }

  return <div className="app">
    <Header page={page} setPage={navigate} user={user} onLogout={signOut} />
    {notice && <p className="pageShell formError" role="alert">{notice}</p>}
    {content}
    <Footer />
  </div>;
}
