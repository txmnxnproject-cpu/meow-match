export default function CatCard({ cat, onOpen, saved, onSave }) {
  return (
    <article className="catCard">
      <div className="cardImage" onClick={() => onOpen(cat)}>
        <img src={cat.image} alt={cat.name} />
        <button
          className={saved ? 'saved' : ''}
          aria-label={saved ? `นำ${cat.name}ออกจากรายการโปรด` : `บันทึก${cat.name}เป็นแมวโปรด`}
          onClick={(event) => {
            event.stopPropagation();
            onSave(cat);
          }}
        >
          {saved ? '♥' : '♡'}
        </button>
      </div>
      <div className="cardBody">
        <h3>{cat.name}</h3>
        <p>{cat.age} • เพศ{cat.sex}</p>
        <span className="tag">{cat.type}</span>
        <span className={`status ${cat.status === 'รอหาบ้าน' ? 'green' : 'orange'}`}>{cat.status}</span>
        <button className="detailBtn" onClick={() => onOpen(cat)}>ดูรายละเอียด</button>
      </div>
    </article>
  );
}
