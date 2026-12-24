// Map the legacy homepage defaults to the new copy without overwriting later edits.
export function heroContent(settings = {}) {
  const { eyebrow, headline, highlightedHeadline, description, heroPoster } = settings;
  return {
    eyebrow: (!eyebrow || eyebrow === 'INDUSTRIAL CUTTING SOLUTIONS') ? 'Industrial blade manufacturer' : eyebrow,
    headline: (!headline || /^(blades that lasts|precision blades\.)$/i.test(headline.trim())) ? 'Precision Band' : headline,
    highlightedHeadline: !highlightedHeadline || highlightedHeadline === 'Built to perform.' ? 'Knife Blades' : highlightedHeadline,
    description: !description || description === 'Bandknife blades and industrial cutting solutions for standard requirements, custom dimensions and production-scale orders.' ? 'Standard and made-to-order cutting blades for foam, leather, EVA and tissue paper processing.' : description,
    art: heroPoster?.url && !heroPoster.url.includes('rueidqwf61zenvlzlvdw') ? heroPoster.url : '/steel-hero.webp'
  };
}
