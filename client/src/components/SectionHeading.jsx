import Reveal from './Reveal';

export default function SectionHeading({ eyebrow, title, copy, align = 'left' }) {
  return (
    <Reveal className={`section-heading ${align === 'center' ? 'center' : ''}`}>
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h2>{title}</h2>
      {copy && <p>{copy}</p>}
    </Reveal>
  );
}
