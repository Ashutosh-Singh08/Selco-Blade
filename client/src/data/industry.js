// Editorial guidance only. Names, availability and links come from the catalogue.
const categoryDescriptions = {
  'bandknife-blades': 'Continuous blades for splitting leather and EVA sheets, shaping foam and cutting tissue. Match the loop length, width and thickness to your machine, then choose the edge for your material.',
  'paper-cutting-blades': 'Compare round blades for paper and tissue converting lines. Check the outside diameter, centre bore and blade thickness against your existing cutter before ordering.',
  'industrial-cutters': 'Find circular cutters for industrial cutting jobs. Start with the material and cut diameter, then check the mounting arrangement and clearance on your machine.'
};

const applicationGuides = {
  'foam-cushioning': 'For cushions and foam blocks, note the foam density and block height. Specify whether you need to cut a profile or split the block into thinner sheets.',
  'textile-fabric': 'For fabric cutting, identify the fibre, number of layers and total stack height. Include any backing or coating that the blade must cut through.',
  'leather-synthetics': 'For splitting leather or synthetic sheets, compare the blade dimensions with your splitting machine. Note both the starting thickness and the finished thickness you need.',
  'rubber-eva-cork': 'For rubber, EVA or cork sheets, note the material hardness, sheet width and target thickness. A straight cut through a sheet and a split along its thickness need different setups.',
  'tissue-conversion': 'For paper and tissue rolls, check whether your machine uses a continuous band knife or a round blade. Note the roll diameter, number of plies and finished roll width.',
  'food-processing': 'For slicing, specify the product, its temperature and the slice thickness you need. Confirm food-contact and cleaning requirements with Selco before ordering.',
  'industrial-metal-cutting': 'Identify the material grade, section shape and thickness before comparing cutters. Include your machine model and the edge or tooth pattern of the blade you use today.'
};

export function categoryDescription(category) {
  return categoryDescriptions[category.slug] || category.description || 'Compare blade sizes and materials with your machine specifications. For a non-standard size, send us your dimensions and the quantity you need.';
}

export function applicationGuide(application) {
  return applicationGuides[application.slug] || 'Check the blade dimensions against your machine. For a custom fit, share your material, its thickness and the finish you need.';
}
