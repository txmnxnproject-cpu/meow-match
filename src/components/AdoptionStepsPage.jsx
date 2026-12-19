const steps = [
  { icon: '⌕', title: 'ค้นหาสัตว์เลี้ยง', detail: 'เลือกดูแมวที่กำลังหาบ้าน แล้วใช้ตัวกรองค้นหาตามพื้นที่ อายุ และนิสัยที่เข้ากับบ้านของคุณ' },
  { icon: '♡', title: 'ศึกษาข้อมูลสัตว์เลี้ยง', detail: 'อ่านประวัติ สุขภาพ วัคซีน การทำหมัน นิสัย และความต้องการในการดูแลให้เข้าใจก่อนตัดสินใจ' },
  { icon: '♙', title: 'สมัครสมาชิกและกรอกข้อมูล', detail: 'สร้างบัญชีและตอบแบบสอบถาม เพื่อช่วยให้ผู้ประกาศเข้าใจความพร้อมและสภาพแวดล้อมของบ้าน' },
  { icon: '▤', title: 'ส่งคำขอรับเลี้ยง', detail: 'อธิบายเหตุผลและแผนดูแลอย่างตรงไปตรงมา ผู้ประกาศจะใช้ข้อมูลนี้ประกอบการพิจารณา' },
  { icon: '♡', title: 'ติดต่อและพูดคุยกับผู้ประกาศ', detail: 'สอบถามข้อมูลสุขภาพและพฤติกรรมเพิ่มเติม แลกเปลี่ยนความคาดหวัง และตกลงเงื่อนไขร่วมกัน' },
  { icon: '⌂', title: 'นัดหมายและรับไปดูแล', detail: 'นัดพบอย่างปลอดภัย เตรียมกรงเดินทาง และพาน้องเข้าสู่บ้านใหม่ด้วยความใจเย็น' },
];

export default function AdoptionStepsPage({ setPage }) {
  return (
    <main className="pageShell adoptionStepsPage">
      <header className="stepsHero">
        <span className="eyebrow">ค่อย ๆ ทำความรู้จัก แล้วเริ่มต้นบ้านหลังใหม่ด้วยกัน</span>
        <h1>6 ขั้นตอนรับเลี้ยงอย่างอบอุ่น</h1>
        <p>ทุกการรับเลี้ยงเริ่มจากความเข้าใจ และจบลงด้วยความรับผิดชอบตลอดชีวิตของเขา</p>
      </header>

      <section className="adoptionTimeline" aria-label="ลำดับขั้นตอนการรับเลี้ยง">
        {steps.map((step, index) => (
          <article className="adoptionStep" key={step.title}>
            <span className="stepNumber">{index + 1}</span>
            <span className="stepIcon" aria-hidden="true">{step.icon}</span>
            <div><h2>{step.title}</h2><p>{step.detail}</p></div>
          </article>
        ))}
      </section>

      <section className="preparationSection">
        <div className="sectionHead"><div><span className="eyebrow">เตรียมพร้อมก่อนเปิดประตูบ้าน</span><h2>ดูแลให้ดี ตั้งแต่วันแรก</h2></div></div>
        <div className="preparationGrid">
          <article><span aria-hidden="true">🩺</span><h3>ตรวจข้อมูลและสุขภาพ</h3><p>สอบถามประวัติการรักษา วัคซีน การทำหมัน และยาที่ใช้อยู่ หากมีข้อสงสัยให้ปรึกษาสัตวแพทย์ก่อนรับเลี้ยง</p></article>
          <article><span aria-hidden="true">🏠</span><h3>เตรียมสถานที่และอุปกรณ์</h3><p>จัดมุมสงบที่ปลอดภัย เตรียมอาหาร น้ำ กระบะทราย ที่ลับเล็บ และกรงเดินทาง ตรวจหน้าต่างหรือระเบียงให้เรียบร้อย</p></article>
          <article><span aria-hidden="true">🐾</span><h3>เริ่มต้นในบ้านใหม่</h3><p>ให้เวลาปรับตัว ค่อย ๆ แนะนำสมาชิกและพื้นที่ใหม่ รักษากิจวัตรเดิม และสังเกตการกิน การขับถ่าย และความเครียด</p></article>
        </div>
      </section>

      <aside className="responsibleNotice">
        <span aria-hidden="true">💛</span>
        <div><h2>การส่งคำขอไม่ใช่การยืนยันว่าจะได้รับเลี้ยงทันที</h2><p>ผู้ประกาศและผู้รับเลี้ยงควรพูดคุย ตรวจสอบข้อมูล และตกลงเงื่อนไขร่วมกันก่อนนัดรับ เพื่อให้แน่ใจว่าสวัสดิภาพของสัตว์เลี้ยงมาก่อนเสมอ</p></div>
      </aside>

      <section className="storyboardSummary">
        <h2>สรุปสั้นสำหรับ Storyboard</h2>
        <p>ค้นหา → ศึกษาข้อมูล → สมัครสมาชิก → ส่งคำขอ → พูดคุยกับผู้ประกาศ → นัดหมายและเริ่มต้นดูแล</p>
      </section>

      <section className="adoptionClosing">
        <p>หนึ่งบ้านที่พร้อม อาจเปลี่ยนทั้งชีวิตของเขาได้</p>
        <div><button className="primary" onClick={() => setPage('cats')}>ค้นหาแมวที่รอครอบครัว</button><button className="outline" onClick={() => setPage('home')}>กลับสู่หน้าแรก</button></div>
      </section>
    </main>
  );
}
