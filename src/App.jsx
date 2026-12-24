import { useEffect, useMemo, useRef, useState } from 'react';
import CatCard from './components/CatCard';
import AuthPage from './components/AuthPage';
import AdoptionStepsPage from './components/AdoptionStepsPage';
import ContactPage from './components/ContactPage';
import { Footer, Header, Logo } from './components/SiteChrome';
import {
  authenticate, completePasswordReset, createAdminIntake, createCat, getAdoptions, getAdoptionUpdates,
  getAdminCatUpdates, getAdminIntakes, getAdminSettings, getAdminStats, getAdminUsers,
  getCatUpdates, getCats, getContactMessages, getCurrentUser, getFavorites, getMatches,
  logout, removeProfileAvatar, requestPasswordReset, saveAdminSettings, saveFavorite,
  submitAdoption, submitCatUpdate, updateAdoptionStatus, updateAdminCatUpdate,
  updateCat, updateCatStatus, updateContactMessage, updateProfile, uploadProfileAvatar,
} from './api';

function PageTitle({ icon, title, description }) {
  return (
    <div className="pageTitle">
      <span>{icon}</span>
      <div><h1>{title}</h1><p>{description}</p></div>
    </div>
  );
}

function formatAddress(address) {
  const parts = [
    address.addressHouseNumber && `บ้านเลขที่ ${address.addressHouseNumber}`,
    address.address && `รายละเอียด ${address.address}`,
    address.addressSubdistrict && `ตำบล/แขวง ${address.addressSubdistrict}`,
    address.addressDistrict && `อำเภอ/เขต ${address.addressDistrict}`,
    address.addressProvince && `จังหวัด ${address.addressProvince}`,
    address.addressPostalCode,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'ยังไม่ได้ระบุ';
}

function formatThaiDate(value, emptyText = 'ยังไม่ระบุ') {
  if (!value) return emptyText;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function catCardNumber(cat) {
  const id = String(cat?.id || '');
  return id.startsWith('ML') ? id : `ML${id.replace(/^M/, '')}`;
}

function CatCardPage({ cat, setPage, canEdit, onSave }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  if (!cat) return <div className="pageShell empty">ไม่พบข้อมูลบัตรประจำตัวแมว</div>;
  const ownerName = cat.ownerNickname || 'ยังไม่มีผู้รับเลี้ยง';
  const adoptionDate = cat.ownerNickname ? formatThaiDate(cat.adoptionDate) : 'ยังไม่มีผู้รับเลี้ยง';

  function startEditing() {
    setForm({
      name: cat.name || '',
      species: cat.species || 'แมว',
      breed: cat.breed || '',
      sex: cat.sex || 'ผู้',
      birthDate: cat.birthDate || '',
      color: cat.color || '',
    });
    setError('');
    setSaved(false);
    setEditing(true);
  }

  async function saveCard(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      await onSave(cat.id, form);
      setEditing(false);
      setSaved(true);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pageShell catCardPage">
      <button className="back" onClick={() => setPage('profileCat')}>← กลับไปหน้าข้อมูลแมว</button>
      <div className="catCardToolbar">
        <div><h1>บัตรประจำตัวแมว</h1><p>Match Love · {cat.name}</p></div>
        <div className="catCardToolbarActions">
          {canEdit && <button className="outline" onClick={editing ? () => setEditing(false) : startEditing}>{editing ? 'ยกเลิกแก้ไข' : 'แก้ไขข้อมูลบัตร'}</button>}
          <button className="primary" onClick={() => window.print()}>พิมพ์บัตร</button>
        </div>
      </div>
      {editing && <form className="catCardEditor" onSubmit={saveCard}>
        <h2>แก้ไขข้อมูลบนบัตร</h2>
        <p>แก้ไขชื่อ ชนิด สายพันธุ์ เพศ วันที่เกิด และสี ข้อมูลผู้รับเลี้ยงจะอัปเดตจากคำขอที่แอดมินอนุมัติ</p>
        <div className="formGrid">
          <label>ชื่อแมว<input required maxLength={80} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label>
          <label>ชนิดสัตว์<input required maxLength={40} value={form.species} onChange={(event) => setForm((current) => ({ ...current, species: event.target.value }))} /></label>
          <label>สายพันธุ์<input maxLength={80} value={form.breed} onChange={(event) => setForm((current) => ({ ...current, breed: event.target.value }))} /></label>
          <label>เพศ<select value={form.sex} onChange={(event) => setForm((current) => ({ ...current, sex: event.target.value }))}><option>ผู้</option><option>เมีย</option></select></label>
          <label>วันที่เกิด<input type="date" max={new Date().toISOString().slice(0, 10)} value={form.birthDate} onChange={(event) => setForm((current) => ({ ...current, birthDate: event.target.value }))} /></label>
          <label>สี<input maxLength={80} value={form.color} onChange={(event) => setForm((current) => ({ ...current, color: event.target.value }))} /></label>
        </div>
        {error && <p className="formError" role="alert">{error}</p>}
        <button className="primary" disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลบัตร'}</button>
      </form>}
      {saved && <p className="successMessage" role="status">บันทึกข้อมูลบัตรเรียบร้อยแล้ว</p>}
      <article className="petIdentityCard" aria-label={`บัตรประจำตัวแมว ${cat.name}`}>
        <header className="petCardHeader">
          <div className="petCardBrand">
            <span className="petCardHouse">⌂</span>
            <div><b>Match Love</b><small>Meow Match</small></div>
          </div>
          <div className="petCardTitle"><strong>บัตรประจำตัวแมว</strong><span>โครงการหาบ้านให้สัตว์เลี้ยง</span></div>
        </header>
        <div className="petCardBody">
          <div className="petCardPhoto"><img src={cat.image} alt={cat.name} /></div>
          <div className="petCardDetails">
            <div className="petCardId"><span>เลขประจำตัวแมว</span><strong>{catCardNumber(cat)}</strong></div>
            <dl>
              <div><dt>ชื่อแมว</dt><dd>{cat.name || 'ยังไม่ระบุ'}</dd></div>
              <div><dt>ชนิดสัตว์</dt><dd>{cat.species || 'แมว'}</dd></div>
              <div><dt>สายพันธุ์</dt><dd>{cat.breed || 'ยังไม่ระบุ'}</dd></div>
              <div><dt>เพศ</dt><dd>{cat.sex || 'ยังไม่ระบุ'}</dd></div>
              <div><dt>วันที่เกิด</dt><dd>{formatThaiDate(cat.birthDate)}</dd></div>
              <div><dt>สี</dt><dd>{cat.color || 'ยังไม่ระบุ'}</dd></div>
            </dl>
          </div>
        </div>
        <footer className="petCardFooter">
          <div><span>ผู้รับเลี้ยง</span><strong>{ownerName}</strong></div>
          <div><span>วันที่รับเลี้ยง</span><strong>{adoptionDate}</strong></div>
        </footer>
      </article>
      {!canEdit && <p className="catCardEditHint">หากต้องการแก้ไขข้อมูลบนบัตร กรุณาให้ผู้ดูแลระบบดำเนินการ</p>}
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

function CatProfilePage({ cat, setPage, saved, toggleSave, onAdoption }) {
  const [image, setImage] = useState(cat?.image);
  const [updates, setUpdates] = useState([]);
  const [updateError, setUpdateError] = useState('');
  useEffect(() => setImage(cat?.image), [cat?.id, cat?.image]);
  useEffect(() => {
    if (cat?.id) getCatUpdates(cat.id).then(setUpdates).catch((requestError) => setUpdateError(requestError.message));
  }, [cat?.id]);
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
          {updates.length > 0 && <section><h3>บันทึกความเป็นอยู่หลังรับเลี้ยง</h3>{updates.map((item) => <article className="catCareUpdate" key={item.id}><small>{new Date(item.createdAt).toLocaleDateString('th-TH')}</small><p>{item.content}</p></article>)}</section>}
          {updateError && <p className="formError" role="alert">{updateError}</p>}
          <section><h3>ความต้องการในการดูแล</h3><p>เหมาะกับบ้านที่จัดพื้นที่ปลอดภัย และมีเวลาเล่นร่วมกับแมวอย่างสม่ำเสมอ</p></section>
          <div className="profileActions">
            <button className="primary" disabled={cat.status !== 'รอหาบ้าน'} onClick={() => onAdoption(cat)}>
              {cat.status === 'รอหาบ้าน' ? 'ยื่นคำขอรับเลี้ยง' : cat.status === 'รับเลี้ยงแล้ว' ? 'แมวตัวนี้มีผู้รับเลี้ยงแล้ว' : 'แมวกำลังอยู่ระหว่างพิจารณา'}
            </button>
            <button className="outline" onClick={() => toggleSave(cat)}>{saved.includes(cat.id) ? '♥ บันทึกแล้ว' : '♡ บันทึกเป็นแมวโปรด'}</button>
            <button className="outline" onClick={() => setPage('catCard')}>ดูบัตรประจำตัวแมว</button>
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
    address: user?.address || '',
    addressHouseNumber: user?.addressHouseNumber || '',
    addressSubdistrict: user?.addressSubdistrict || '',
    addressDistrict: user?.addressDistrict || '',
    addressProvince: user?.addressProvince || '',
    addressPostalCode: user?.addressPostalCode || '',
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
            <label>ชื่อผู้รับเลี้ยง<input required minLength={2} maxLength={80} value={application.name} onChange={(event) => update('name', event.target.value)} /></label>
            <label>เบอร์ติดต่อ<input required type="tel" minLength={8} maxLength={30} value={application.phone} onChange={(event) => update('phone', event.target.value)} /></label>
            <label>อีเมล<input required type="email" maxLength={254} value={application.email} onChange={(event) => update('email', event.target.value)} /></label>
            <label>ประเภทที่อยู่อาศัย<select required value={application.housing} onChange={(event) => update('housing', event.target.value)}><option>บ้านเดี่ยว</option><option>ทาวน์เฮาส์</option><option>ห้องพัก</option></select></label>
          </div>
          <h3>ที่อยู่ผู้รับเลี้ยง</h3>
          <div className="formGrid addressFieldsGrid">
            <label>บ้านเลขที่<input required maxLength={80} autoComplete="address-line1" value={application.addressHouseNumber} onChange={(event) => update('addressHouseNumber', event.target.value)} /></label>
            <label>ตำบล/แขวง<input required maxLength={100} autoComplete="address-level3" value={application.addressSubdistrict} onChange={(event) => update('addressSubdistrict', event.target.value)} /></label>
            <label>อำเภอ/เขต<input required maxLength={100} autoComplete="address-level2" value={application.addressDistrict} onChange={(event) => update('addressDistrict', event.target.value)} /></label>
            <label>จังหวัด<input required maxLength={100} autoComplete="address-level1" value={application.addressProvince} onChange={(event) => update('addressProvince', event.target.value)} /></label>
            <label>รหัสไปรษณีย์<input required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} autoComplete="postal-code" value={application.addressPostalCode} onChange={(event) => update('addressPostalCode', event.target.value)} /></label>
          </div>
          <label className="fullLabel">หมู่บ้าน/หมู่/ซอย/ถนน หรือรายละเอียดที่อยู่เพิ่มเติม (ถ้ามี)<input maxLength={300} autoComplete="address-line2" value={application.address} onChange={(event) => update('address', event.target.value)} /></label>
          <label className="fullLabel">เหตุผลที่ต้องการรับเลี้ยง<textarea required minLength={5} maxLength={2000} placeholder="ระบุเหตุผลอย่างน้อย 5 ตัวอักษร" value={application.reason} onChange={(event) => update('reason', event.target.value)} /></label>
          <label className="fullLabel">แนวทางการดูแล<textarea required minLength={5} maxLength={2000} placeholder="ระบุแผนการดูแล อาหาร และเวลาเล่น" value={application.carePlan} onChange={(event) => update('carePlan', event.target.value)} /></label>
          <div className="confirmBox"><label><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> ยืนยันว่าข้อมูลเป็นความจริงและตั้งใจดูแลแมวอย่างต่อเนื่อง</label></div>
          {error && <p role="alert" className="formError">{error}</p>}
          <div className="formActions"><button type="button" className="outline" onClick={() => setPage('results')}>ย้อนกลับ</button><button className="primary" disabled={!confirmed || loading}>{loading ? 'กำลังส่ง...' : 'ส่งคำขอรับเลี้ยง'}</button></div>
        </form>
      </div>
    </div>
  );
}

function ProfilePage({ cats, user, setPage, setCat, saved, toggleSave, onSaveProfile, onUploadAvatar, onRemoveAvatar }) {
  const [requests, setRequests] = useState([]);
  const [updatesByRequest, setUpdatesByRequest] = useState({});
  const [updateDrafts, setUpdateDrafts] = useState({});
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState({
    name: user.name,
    phone: user.phone || '',
    address: user.address || '',
    addressHouseNumber: user.addressHouseNumber || '',
    addressSubdistrict: user.addressSubdistrict || '',
    addressDistrict: user.addressDistrict || '',
    addressProvince: user.addressProvince || '',
    addressPostalCode: user.addressPostalCode || '',
  });
  const [error, setError] = useState('');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const savedCats = cats.filter((cat) => saved.includes(cat.id));
  const savedCatsSection = useRef(null);
  const adoptionHistorySection = useRef(null);

  useEffect(() => {
    getAdoptions()
      .then(async (items) => {
        setRequests(items);
        const approved = items.filter((item) => item.status === 'อนุมัติ');
        const updates = await Promise.all(approved.map(async (item) => [
          item.requestId,
          await getAdoptionUpdates(item.requestId),
        ]));
        setUpdatesByRequest(Object.fromEntries(updates));
      })
      .catch((requestError) => setError(requestError.message));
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

  async function submitUpdate(event, requestId) {
    event.preventDefault();
    setError('');
    try {
      const update = await submitCatUpdate(requestId, updateDrafts[requestId] || '');
      setUpdatesByRequest((current) => ({ ...current, [requestId]: [...(current[requestId] || []), update] }));
      setUpdateDrafts((current) => ({ ...current, [requestId]: '' }));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changeAvatar(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      setError('เลือกรูป PNG, JPEG หรือ WebP ที่มีขนาดไม่เกิน 1 MB');
      return;
    }
    setSavingAvatar(true);
    setError('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await onUploadAvatar(reader.result);
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setSavingAvatar(false);
      }
    };
    reader.onerror = () => {
      setError('อ่านไฟล์รูปภาพไม่สำเร็จ');
      setSavingAvatar(false);
    };
    reader.readAsDataURL(file);
  }

  async function clearAvatar() {
    setError('');
    try {
      await onRemoveAvatar();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="profileShell">
      <aside className="sideMenu"><Logo /><button className="active" onClick={() => setPage('profile')}>♙ หน้าหลัก</button><button onClick={() => savedCatsSection.current?.scrollIntoView({ behavior: 'smooth' })}>♡ แมวที่บันทึกไว้</button><button onClick={() => adoptionHistorySection.current?.scrollIntoView({ behavior: 'smooth' })}>▤ คำขอรับเลี้ยง</button><button onClick={() => setPage('questionnaire')}>⌕ แบบสอบถามความพร้อม</button><button onClick={() => setPage('home')}>↪ กลับหน้าแรก</button></aside>
      <main className="profileMain">
        <div className="profileHeader"><div><h1>ข้อมูลผู้ใช้</h1><p>จัดการข้อมูลและติดตามคำขอรับเลี้ยง</p></div><span className="avatar">{user.avatarUrl ? <img src={user.avatarUrl} alt="รูปโปรไฟล์" /> : '♡'}</span></div>
        <section className="userCard avatarEditor"><h3>รูปโปรไฟล์</h3><label>เลือกรูปภาพ<input type="file" accept="image/png,image/jpeg,image/webp" onChange={changeAvatar} disabled={savingAvatar} /></label><small>รองรับ PNG, JPEG หรือ WebP ขนาดไม่เกิน 1 MB รูปนี้เห็นได้เฉพาะคุณและผู้ดูแลระบบ</small>{user.avatarUrl && <button type="button" className="outline" onClick={clearAvatar}>ลบรูปโปรไฟล์</button>}{savingAvatar && <span role="status">กำลังบันทึกรูป...</span>}</section>
        <form className="userCard" onSubmit={saveProfile}>
          <h3>ข้อมูลส่วนตัว {!editing && <button type="button" onClick={() => setEditing(true)}>แก้ไขข้อมูลส่วนตัว</button>}</h3>
          {editing ? <div className="profileEdit">
            <label>ชื่อ-นามสกุล<input required minLength={2} maxLength={80} value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} /></label>
            <label>เบอร์ติดต่อ<input type="tel" maxLength={30} value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} /></label>
            <div className="addressFieldsGrid">
              <label>บ้านเลขที่<input required maxLength={80} autoComplete="address-line1" value={profile.addressHouseNumber} onChange={(event) => setProfile((current) => ({ ...current, addressHouseNumber: event.target.value }))} /></label>
              <label>ตำบล/แขวง<input required maxLength={100} autoComplete="address-level3" value={profile.addressSubdistrict} onChange={(event) => setProfile((current) => ({ ...current, addressSubdistrict: event.target.value }))} /></label>
              <label>อำเภอ/เขต<input required maxLength={100} autoComplete="address-level2" value={profile.addressDistrict} onChange={(event) => setProfile((current) => ({ ...current, addressDistrict: event.target.value }))} /></label>
              <label>จังหวัด<input required maxLength={100} autoComplete="address-level1" value={profile.addressProvince} onChange={(event) => setProfile((current) => ({ ...current, addressProvince: event.target.value }))} /></label>
              <label>รหัสไปรษณีย์<input required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} autoComplete="postal-code" value={profile.addressPostalCode} onChange={(event) => setProfile((current) => ({ ...current, addressPostalCode: event.target.value }))} /></label>
            </div>
            <label className="profileAddress">หมู่บ้าน/หมู่/ซอย/ถนน หรือรายละเอียดที่อยู่เพิ่มเติม<textarea maxLength={300} autoComplete="address-line2" value={profile.address} onChange={(event) => setProfile((current) => ({ ...current, address: event.target.value }))} /></label>
            <button className="primary small">บันทึกข้อมูล</button><button type="button" className="outline" onClick={() => { setProfile({ name: user.name, phone: user.phone || '', address: user.address || '', addressHouseNumber: user.addressHouseNumber || '', addressSubdistrict: user.addressSubdistrict || '', addressDistrict: user.addressDistrict || '', addressProvince: user.addressProvince || '', addressPostalCode: user.addressPostalCode || '' }); setEditing(false); }}>ยกเลิก</button>
          </div> : <div className="formGrid"><div><small>ชื่อ-นามสกุล</small><b>{user.name}</b></div><div><small>อีเมล</small><b>{user.email}</b></div><div><small>เบอร์ติดต่อ</small><b>{user.phone || 'ยังไม่ได้ระบุ'}</b></div><div className="profileAddressValue"><small>ที่อยู่สำหรับติดต่อ</small><div className="addressSummaryGrid"><div><small>บ้านเลขที่</small><b>{user.addressHouseNumber || 'ยังไม่ได้ระบุ'}</b></div><div><small>ตำบล/แขวง</small><b>{user.addressSubdistrict || 'ยังไม่ได้ระบุ'}</b></div><div><small>อำเภอ/เขต</small><b>{user.addressDistrict || 'ยังไม่ได้ระบุ'}</b></div><div><small>จังหวัด</small><b>{user.addressProvince || 'ยังไม่ได้ระบุ'}</b></div><div><small>รหัสไปรษณีย์</small><b>{user.addressPostalCode || 'ยังไม่ได้ระบุ'}</b></div><div><small>รายละเอียดเพิ่มเติม</small><b>{user.address || 'ไม่ระบุ'}</b></div></div></div></div>}
        </form>
        {error && <p role="alert" className="formError">{error}</p>}
        <div className="profileSections">
          <section ref={savedCatsSection}><h3>แมวที่บันทึกไว้</h3>{savedCats.length ? savedCats.map((cat) => <div className="savedRow" key={cat.id}><img src={cat.image} alt={cat.name} /><b>{cat.name}</b><button onClick={() => setPage('cats')}>ดูแมว</button><button aria-label={`ลบ${cat.name}จากแมวโปรด`} onClick={() => toggleSave(cat)}>ลบ</button></div>) : <div className="emptyBox">ยังไม่มีแมวที่บันทึกไว้</div>}</section>
          <section ref={adoptionHistorySection}><h3>ประวัติคำขอรับเลี้ยง</h3>{requests.length ? requests.map((request) => {
            const requestedCat = cats.find((cat) => cat.id === request.catId);
            return <article className="adoptionHistoryCard" key={request.requestId}>
              <div className="requestRow"><img src={requestedCat?.image || ''} alt={request.catName} /><div><b>{request.catName}</b><small>รหัสแมว {request.catId} · {request.requestId}</small><small>{new Date(request.createdAt).toLocaleDateString('th-TH')}</small></div><span className="orange">{request.status}</span></div>
              {request.status === 'อนุมัติ' && requestedCat && <button className="outline smallProfileCardButton" onClick={() => { setCat(requestedCat); setPage('catCard'); }}>ดูบัตรประจำตัวแมว</button>}
              {request.status === 'อนุมัติ' && <div className="adoptionUpdates">
                {(updatesByRequest[request.requestId] || []).map((update) => <p key={update.id}><b>{update.status}</b> · {update.content}</p>)}
                <form onSubmit={(event) => submitUpdate(event, request.requestId)}><label>ส่งอัปเดตความเป็นอยู่ของ {request.catName}<textarea required minLength={5} maxLength={2000} value={updateDrafts[request.requestId] || ''} onChange={(event) => setUpdateDrafts((current) => ({ ...current, [request.requestId]: event.target.value }))} /></label><small>แอดมินจะตรวจสอบก่อนเผยแพร่ โดยไม่แสดงชื่อหรือข้อมูลติดต่อของคุณ</small><button className="primary small">ส่งอัปเดต</button></form>
              </div>}
            </article>;
          }) : <div className="emptyBox">ยังไม่มีคำขอรับเลี้ยง</div>}</section>
        </div>
      </main>
    </div>
  );
}

function AdminPage({ cats, setCats, onSessionExpired }) {
  const [adoptions, setAdoptions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({});
  const [intakes, setIntakes] = useState([]);
  const [catUpdates, setCatUpdates] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ contactEmail: '', contactPhone: '', facebookUrl: '', instagramUrl: '', lineUrl: '' });
  const [intakeForm, setIntakeForm] = useState({ catId: '', source: '', intakeDate: new Date().toISOString().slice(0, 10), notes: '' });
  const [editingCatId, setEditingCatId] = useState('');
  const emptyCat = {
    name: '', age: '', ageGroup: 'แมวโต', sex: 'ผู้', type: 'ขี้เล่น', status: 'รอหาบ้าน',
    species: 'แมว', breed: '', birthDate: '', color: '',
    area: '', image: '', health: '', neutered: 'ยังไม่ทำหมัน', about: '',
    timeNeed: 2, safeNeed: 2, budgetNeed: 2,
  };
  const [catForm, setCatForm] = useState(emptyCat);
  const catSection = useRef(null);
  const requestSection = useRef(null);
  const userSection = useRef(null);
  const contactSection = useRef(null);
  const settingsSection = useRef(null);
  const statsSection = useRef(null);
  const intakeSection = useRef(null);
  const updateSection = useRef(null);
  const catStatuses = ['รอหาบ้าน', 'กำลังพิจารณา', 'รับเลี้ยงแล้ว'].map((status) => ({
    status,
    count: cats.filter((cat) => cat.status === status).length,
  }));
  const maxStatusCount = Math.max(1, ...catStatuses.map((item) => item.count));

  useEffect(() => {
    Promise.all([
      getAdoptions(), getAdminUsers(), getContactMessages(), getAdminSettings(),
      getAdminStats(), getAdminIntakes(), getAdminCatUpdates(),
    ])
      .then(([requests, registeredUsers, contactMessages, adminSettings, adminStats, registeredIntakes, pendingUpdates]) => {
        setAdoptions(requests);
        setUsers(registeredUsers);
        setMessages(contactMessages);
        setSettings(adminSettings);
        setStats(adminStats);
        setIntakes(registeredIntakes);
        setCatUpdates(pendingUpdates);
      })
      .catch((requestError) => {
        if (requestError.status === 401) onSessionExpired();
        else setError(requestError.message);
      });
  }, []);

  async function refreshStats() {
    setStats(await getAdminStats());
  }

  async function changeCatStatus(catId, status) {
    try {
      const updatedCat = await updateCatStatus(catId, status);
      setCats((current) => current.map((cat) => cat.id === updatedCat.id ? updatedCat : cat));
      setAdoptions(await getAdoptions());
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
      await refreshStats();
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

  async function saveIntake(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const savedIntake = await createAdminIntake(intakeForm);
      setIntakes((current) => [savedIntake, ...current]);
      setIntakeForm({ catId: '', source: '', intakeDate: new Date().toISOString().slice(0, 10), notes: '' });
      await refreshStats();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function reviewCatUpdate(id, status) {
    try {
      const reviewed = await updateAdminCatUpdate(id, status);
      setCatUpdates((current) => current.map((item) => item.id === id ? { ...item, ...reviewed } : item));
      await refreshStats();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="adminShell">
      <aside className="adminMenu"><Logo /><button className="active" onClick={() => statsSection.current?.scrollIntoView({ behavior: 'smooth' })}>▦ แดชบอร์ด</button><button onClick={() => catSection.current?.scrollIntoView({ behavior: 'smooth' })}>🐈 จัดการแมว</button><button onClick={() => requestSection.current?.scrollIntoView({ behavior: 'smooth' })}>▤ คำขอรับเลี้ยง</button><button onClick={() => intakeSection.current?.scrollIntoView({ behavior: 'smooth' })}>⌂ บันทึกแมวที่ช่วยเหลือ</button><button onClick={() => updateSection.current?.scrollIntoView({ behavior: 'smooth' })}>♥ ติดตามหลังรับเลี้ยง</button><button onClick={() => userSection.current?.scrollIntoView({ behavior: 'smooth' })}>♙ จัดการผู้ใช้</button><button onClick={() => contactSection.current?.scrollIntoView({ behavior: 'smooth' })}>✉ ข้อความติดต่อ</button><button onClick={() => settingsSection.current?.scrollIntoView({ behavior: 'smooth' })}>⚙ ตั้งค่า</button></aside>
      <main><div className="adminHead"><div><h1>แดชบอร์ด</h1><p>จัดการแมว ผู้ใช้ และการรับเลี้ยง · เข้าถึงได้เฉพาะบัญชีแอดมิน</p></div><div className="adminAvatar">AD</div></div>
        <div className="statsGrid" ref={statsSection}><div><small>แมวทั้งหมด</small><b>{stats.cats ?? cats.length} ตัว</b></div><div><small>กำลังหาบ้าน</small><b>{stats.availableCats ?? 0} ตัว</b></div><div><small>รับเลี้ยงสำเร็จ</small><b>{stats.successfulAdoptions ?? 0} รายการ</b></div><div><small>แมวที่ช่วยเหลือและตรวจสอบแล้ว</small><b>{stats.verifiedIntakes ?? 0} ตัว</b></div><div><small>คำขอรอตรวจสอบ</small><b>{stats.pendingAdoptions ?? 0} รายการ</b></div><div><small>อัปเดตที่รอตรวจ</small><b>{stats.pendingCatUpdates ?? 0} รายการ</b></div><div><small>ผู้ใช้ทั้งหมด</small><b>{stats.users ?? users.length} คน</b></div><div><small>ข้อความที่ต้องตอบ</small><b>{stats.openContactMessages ?? 0} ข้อความ</b></div></div>
        {error && <p role="alert">{error}</p>}
        <div className="adminContent">
          <section><h3>ภาพรวมสถานะแมว</h3><div className="bars" aria-label="จำนวนแมวแยกตามสถานะ">{catStatuses.map((item) => <div key={item.status}><span style={{ height: `${Math.max(4, item.count / maxStatusCount * 100)}%` }} /><small>{item.status}</small><b>{item.count}</b></div>)}</div></section>
          <section ref={requestSection}><h3>คำขอรับเลี้ยงและผู้สมัคร (ข้อมูลส่วนตัวเห็นเฉพาะแอดมิน)</h3>{adoptions.length ? adoptions.map((item) => <article className="adminAdoptionRecord" key={item.requestId}>
            <div><b>{item.catName} · รหัสแมว {item.catId}</b><small>{item.requestId} · {new Date(item.createdAt).toLocaleDateString('th-TH')}</small><p>{item.name} · {item.email} · {item.phone}</p><small>ที่อยู่: {formatAddress(item)}</small>{item.status === 'อนุมัติ' && <small>รับเลี้ยงสำเร็จ{item.approvedAt ? ` · ${new Date(item.approvedAt).toLocaleDateString('th-TH')}` : ''}</small>}</div>
            <div className="adminAdoptionActions">
              {item.status === 'รอตรวจสอบ' && <><button type="button" className="primary small" onClick={() => changeAdoptionStatus(item.requestId, 'อนุมัติ')}>อนุมัติรับเลี้ยง</button><button type="button" className="outline" onClick={() => changeAdoptionStatus(item.requestId, 'ปฏิเสธ')}>ปฏิเสธ</button></>}
              {item.status === 'อนุมัติ' && <><span className="adoptionApprovedBadge">อนุมัติแล้ว</span><button type="button" className="outline" onClick={() => changeAdoptionStatus(item.requestId, 'ปฏิเสธ')}>ยกเลิกการอนุมัติ</button></>}
              {item.status === 'ปฏิเสธ' && <><span className="adoptionRejectedBadge">ปฏิเสธแล้ว</span><button type="button" className="primary small" onClick={() => changeAdoptionStatus(item.requestId, 'อนุมัติ')}>อนุมัติรับเลี้ยง</button></>}
            </div>
          </article>) : <div className="emptyBox">ยังไม่มีคำขอรับเลี้ยง</div>}</section>
          <section ref={catSection}><h3>จัดการแมว</h3>{cats.map((item) => {
            const hasApprovedAdoption = adoptions.some((request) => request.catId === item.id && request.status === 'อนุมัติ');
            const hasPendingAdoption = adoptions.some((request) => request.catId === item.id && request.status === 'รอตรวจสอบ');
            const canMarkAdopted = hasApprovedAdoption || hasPendingAdoption;
            return <div className="adminRow manageCat" key={item.id}>
              <button className="adminEditCat" onClick={() => editCat(item)}>{item.name} · {item.id}</button>
              <select aria-label={`สถานะแมว ${item.name}`} value={item.status} onChange={(event) => changeCatStatus(item.id, event.target.value)}><option>รอหาบ้าน</option><option>กำลังพิจารณา</option><option disabled={!canMarkAdopted}>รับเลี้ยงแล้ว</option></select>
              {canMarkAdopted && item.status !== 'รับเลี้ยงแล้ว' && <button type="button" className="primary small" onClick={() => changeCatStatus(item.id, 'รับเลี้ยงแล้ว')}>{hasPendingAdoption ? 'อนุมัติและรับเลี้ยงแล้ว' : 'ยืนยันรับเลี้ยงแล้ว'}</button>}
              {item.status === 'รับเลี้ยงแล้ว' && <span className="adoptionApprovedBadge">รับเลี้ยงแล้ว</span>}
            </div>;
          })}</section>
          <section className="adminCatEditor"><h3>{editingCatId ? `แก้ไขข้อมูล ${catForm.name}` : 'เพิ่มแมวใหม่'}</h3>
            <form onSubmit={saveCat}>
              <div className="formGrid adminCatGrid">
                <label>ชื่อ<input required maxLength={80} value={catForm.name} onChange={(event) => setCatForm((current) => ({ ...current, name: event.target.value }))} /></label>
                <label>อายุ<input required value={catForm.age} onChange={(event) => setCatForm((current) => ({ ...current, age: event.target.value }))} /></label>
                <label>ชนิดสัตว์<input required maxLength={40} value={catForm.species || 'แมว'} onChange={(event) => setCatForm((current) => ({ ...current, species: event.target.value }))} /></label>
                <label>สายพันธุ์<input maxLength={80} value={catForm.breed || ''} onChange={(event) => setCatForm((current) => ({ ...current, breed: event.target.value }))} /></label>
                <label>วันที่เกิด<input type="date" max={new Date().toISOString().slice(0, 10)} value={catForm.birthDate || ''} onChange={(event) => setCatForm((current) => ({ ...current, birthDate: event.target.value }))} /></label>
                <label>สี<input maxLength={80} value={catForm.color || ''} onChange={(event) => setCatForm((current) => ({ ...current, color: event.target.value }))} /></label>
                <label>กลุ่มอายุ<select value={catForm.ageGroup} onChange={(event) => setCatForm((current) => ({ ...current, ageGroup: event.target.value }))}><option>ลูกแมว</option><option>วัยรุ่น</option><option>แมวโต</option></select></label>
                <label>เพศ<select value={catForm.sex} onChange={(event) => setCatForm((current) => ({ ...current, sex: event.target.value }))}><option>ผู้</option><option>เมีย</option></select></label>
                <label>นิสัย<input required value={catForm.type} onChange={(event) => setCatForm((current) => ({ ...current, type: event.target.value }))} /></label>
                <label>พื้นที่<input required value={catForm.area} onChange={(event) => setCatForm((current) => ({ ...current, area: event.target.value }))} /></label>
                <label>สถานะ<select value={catForm.status} onChange={(event) => setCatForm((current) => ({ ...current, status: event.target.value }))}><option>รอหาบ้าน</option><option>กำลังพิจารณา</option><option disabled={!adoptions.some((item) => item.catId === catForm.id && item.status === 'อนุมัติ')}>รับเลี้ยงแล้ว</option></select></label>
                <label>สถานะทำหมัน<input required value={catForm.neutered} onChange={(event) => setCatForm((current) => ({ ...current, neutered: event.target.value }))} /></label>
                <label className="adminWideField">URL รูปภาพ<input required type="url" value={catForm.image} onChange={(event) => setCatForm((current) => ({ ...current, image: event.target.value }))} /></label>
                <label className="adminWideField">สุขภาพ<input required value={catForm.health} onChange={(event) => setCatForm((current) => ({ ...current, health: event.target.value }))} /></label>
                <label className="adminWideField">ข้อมูลนิสัย<textarea required value={catForm.about} onChange={(event) => setCatForm((current) => ({ ...current, about: event.target.value }))} /></label>
                {['timeNeed', 'safeNeed', 'budgetNeed'].map((field) => <label key={field}>{({ timeNeed: 'ความต้องการเวลา', safeNeed: 'ความต้องการพื้นที่ปลอดภัย', budgetNeed: 'ความต้องการงบประมาณ' })[field]}<select value={catForm[field]} onChange={(event) => setCatForm((current) => ({ ...current, [field]: Number(event.target.value) }))}><option value="1">ระดับ 1 · ต่ำ</option><option value="2">ระดับ 2 · ปานกลาง</option><option value="3">ระดับ 3 · สูง</option></select></label>)}
              </div>
              <div className="formActions"><button type="button" className="outline" onClick={() => { setCatForm(emptyCat); setEditingCatId(''); }}>ล้างข้อมูล</button><button className="primary" disabled={saving}>{saving ? 'กำลังบันทึก...' : editingCatId ? 'บันทึกการแก้ไข' : 'เพิ่มแมว'}</button></div>
            </form>
          </section>
          <section className="adminWideSection" ref={intakeSection}><h3>บันทึกแมวที่ช่วยเหลือ (นับสถิติเฉพาะรายการที่แอดมินยืนยัน)</h3><form className="adminIntakeForm" onSubmit={saveIntake}><label>แมว<select required value={intakeForm.catId} onChange={(event) => setIntakeForm((current) => ({ ...current, catId: event.target.value }))}><option value="">เลือกแมว</option>{cats.filter((item) => !intakes.some((intake) => intake.catId === item.id)).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.id}</option>)}</select></label><label>วันที่รับเข้าระบบ<input required type="date" max={new Date().toISOString().slice(0, 10)} value={intakeForm.intakeDate} onChange={(event) => setIntakeForm((current) => ({ ...current, intakeDate: event.target.value }))} /></label><label>แหล่งที่มา<input required maxLength={120} placeholder="เช่น พบถูกทอดทิ้งที่..." value={intakeForm.source} onChange={(event) => setIntakeForm((current) => ({ ...current, source: event.target.value }))} /></label><label className="adminWideField">บันทึกเพิ่มเติม<textarea maxLength={1000} value={intakeForm.notes} onChange={(event) => setIntakeForm((current) => ({ ...current, notes: event.target.value }))} /></label><button className="primary" disabled={saving || !cats.some((item) => !intakes.some((intake) => intake.catId === item.id))}>{saving ? 'กำลังบันทึก...' : 'ยืนยันและบันทึกรับเข้า'}</button></form>{intakes.length ? intakes.map((intake) => <div className="adminRow manageRequest" key={intake.id}><b>{intake.catName} · {intake.catId}</b><span>{intake.intakeDate} · {intake.source}</span><span>{intake.notes || 'ไม่มีบันทึกเพิ่มเติม'}</span></div>) : <div className="emptyBox">ยังไม่มีรายการที่ยืนยัน</div>}</section>
          <section className="adminWideSection" ref={updateSection}><h3>อัปเดตความเป็นอยู่หลังรับเลี้ยง</h3><p>ตรวจสอบและลบข้อมูลส่วนบุคคลออกก่อนเผยแพร่ เนื้อหาที่เผยแพร่จะแสดงบนหน้าแมวโดยไม่แสดงชื่อผู้รับเลี้ยง</p>{catUpdates.length ? catUpdates.map((item) => <article className="adminCareUpdate" key={item.id}><div><b>{item.catName} · {item.catId}</b><small>ผู้รับเลี้ยง: {item.adopterName} · {new Date(item.createdAt).toLocaleString('th-TH')}</small><p>{item.content}</p></div><label>สถานะ<select aria-label={`สถานะอัปเดต ${item.catName}`} value={item.status} onChange={(event) => reviewCatUpdate(item.id, event.target.value)}><option>รอตรวจสอบ</option><option>เผยแพร่</option><option>ปฏิเสธ</option></select></label></article>) : <div className="emptyBox">ยังไม่มีอัปเดตจากผู้รับเลี้ยง</div>}</section>
          <section className="adminWideSection" ref={userSection}><h3>บัญชีผู้ใช้และข้อมูลโปรไฟล์ (ข้อมูลส่วนตัวสำหรับแอดมินเท่านั้น)</h3>{users.length ? users.map((user) => <div className="adminUserRecord" key={user.id}><b>{user.name}</b><span>{user.email} · {user.phone || 'ไม่ระบุเบอร์'}</span><small>ที่อยู่: {formatAddress(user)}</small></div>) : <div className="emptyBox">ยังไม่มีบัญชีผู้ใช้</div>}</section>
          <section className="adminWideSection" ref={contactSection}><h3>ข้อความจากหน้า “ติดต่อเรา”</h3>{messages.length ? messages.map((message) => <article className="adminContactMessage" key={message.id}>
            <div className="adminContactMessageHead"><div><b>{message.subject}</b><small>{message.name} · <a href={`mailto:${message.email}`}>{message.email}</a> · {new Date(message.createdAt).toLocaleString('th-TH')}</small></div>
              <select aria-label={`สถานะข้อความ ${message.subject}`} value={message.status} onChange={(event) => changeMessageStatus(message.id, event.target.value)}><option>ใหม่</option><option>กำลังดำเนินการ</option><option>เสร็จแล้ว</option></select>
            </div><span className="tag">{message.topic}</span><p>{message.message}</p>
          </article>) : <div className="emptyBox">ยังไม่มีข้อความติดต่อ</div>}</section>
          <section className="adminWideSection" ref={settingsSection}><h3>ตั้งค่าเว็บไซต์</h3><p>ช่องทางที่กรอกจะแสดงบนหน้า “ติดต่อเรา” กรอกเฉพาะข้อมูลจริงที่พร้อมให้ผู้เข้าชมติดต่อได้ ช่องที่เว้นว่างจะไม่แสดง ส่วนระบบส่งอีเมลรีเซ็ตรหัสผ่านต้องตั้งค่า SMTP ใน environment ของโฮสต์ ห้ามใส่รหัสหรือ API key ในหน้านี้</p>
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

function AboutPage() {
  return <div className="pageShell simplePage">
    <h1>เกี่ยวกับ Meow Match</h1>
    <div className="aboutContent">
      <section>
        <h2>โครงงานนี้ทำอะไร</h2>
        <p>Meow Match เป็นเว็บไซต์ต้นแบบที่ช่วยให้ผู้สนใจค้นหาข้อมูลแมว อ่านรายละเอียด และส่งคำขอรับเลี้ยงอย่างเป็นขั้นตอน พร้อมให้ผู้ดูแลจัดการข้อมูลและติดตามคำขอในที่เดียว</p>
      </section>
      <section>
        <h2>แนวทางการรับเลี้ยง</h2>
        <p>ผู้สนใจควรพิจารณาความพร้อมด้านเวลา ที่อยู่อาศัย และค่าใช้จ่ายก่อนส่งคำขอ ผู้ดูแลควรตรวจสอบรายละเอียดและพูดคุยกับผู้สมัครก่อนตัดสินใจจับคู่</p>
      </section>
      <section className="aboutNotice">
        <h2>หมายเหตุเกี่ยวกับข้อมูล</h2>
        <p>เนื่องจากเว็บไซต์นี้จัดทำเป็นโครงงาน ข้อมูลแมวและรูปภาพที่ใช้สาธิตอาจไม่ใช่ข้อมูลของแมวจริงหรือแมวที่พร้อมรับเลี้ยง โปรดตรวจสอบและระบุให้ชัดเจนก่อนนำข้อมูลไปใช้ประกาศหาบ้านจริง</p>
      </section>
    </div>
  </div>;
}

export default function App() {
  const resetToken = new URLSearchParams(window.location.search).get('reset') || '';
  const [page, setPage] = useState(() => resetToken ? 'resetPassword' : 'home');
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

  async function saveUserAvatar(image) {
    const result = await uploadProfileAvatar(image);
    setUser(result.user);
  }

  async function deleteUserAvatar() {
    const result = await removeProfileAvatar();
    setUser(result.user);
  }

  async function saveCatCard(catId, details) {
    const updatedCat = await updateCat(catId, details);
    setCats((current) => current.map((item) => item.id === catId ? { ...item, ...updatedCat } : item));
    setCat((current) => current?.id === catId ? { ...current, ...updatedCat } : current);
  }

  async function sendPasswordReset(email) {
    return requestPasswordReset(email);
  }

  async function saveNewPassword(token, password) {
    return completePasswordReset(token, password);
  }

  function handleAdminSessionExpired() {
    setUser(null);
    setNextPage('admin');
    setPage('login');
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
        content = <CatProfilePage cat={cat} setPage={setPage} saved={saved} toggleSave={toggleSave} onAdoption={startAdoption} />;
        break;
      case 'catCard':
        content = <CatCardPage cat={cat} setPage={setPage} canEdit={user?.role === 'admin'} onSave={saveCatCard} />;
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
          : <AuthPage mode="login" setPage={setPage} onSubmit={authenticateUser} onRequestPasswordReset={sendPasswordReset} onCompletePasswordReset={saveNewPassword} resetToken={resetToken} />;
        break;
      case 'profile':
        content = user
          ? <ProfilePage cats={cats} user={user} setPage={setPage} setCat={setCat} saved={saved} toggleSave={toggleSave} onSaveProfile={saveUserProfile} onUploadAvatar={saveUserAvatar} onRemoveAvatar={deleteUserAvatar} />
          : <AuthPage mode="login" setPage={setPage} onSubmit={authenticateUser} onRequestPasswordReset={sendPasswordReset} onCompletePasswordReset={saveNewPassword} resetToken={resetToken} />;
        break;
      case 'admin':
        content = user?.role === 'admin'
          ? <AdminPage cats={cats} setCats={setCats} onSessionExpired={handleAdminSessionExpired} />
          : <div className="pageShell empty" role="alert">ส่วนนี้สำหรับผู้ดูแลระบบเท่านั้น <p><button className="primary" onClick={() => { setNextPage('admin'); setPage('login'); }}>เข้าสู่ระบบผู้ดูแล</button></p></div>;
        break;
      case 'login':
      case 'register':
        content = <AuthPage mode={page} setPage={setPage} onSubmit={authenticateUser} onRequestPasswordReset={sendPasswordReset} onCompletePasswordReset={saveNewPassword} resetToken={resetToken} />;
        break;
      case 'forgotPassword':
      case 'resetPassword':
        content = <AuthPage mode={page} setPage={setPage} onRequestPasswordReset={sendPasswordReset} onCompletePasswordReset={saveNewPassword} resetToken={resetToken} />;
        break;
      case 'about':
        content = <AboutPage />;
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
