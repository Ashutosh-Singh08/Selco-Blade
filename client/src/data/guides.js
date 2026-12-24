export const guides = [
  {
    slug: 'band-knife-blade-dimensions',
    topic: 'Band knives',
    diagram: 'band',
    title: 'How to specify band knife length, width and thickness',
    description: 'Read a band knife size in millimetres, distinguish loop length from machine dimensions and flag the measurements a worn blade can hide.',
    sections: [
      {
        heading: 'Start with the finished loop',
        text: 'For an endless band knife, length means one complete trip around the finished loop. The distance between the wheel centres leaves out the arcs around the wheels. The length of a folded loop is not an ordering dimension either. Look for the blade schedule in the machine manual, a drawing or the label from a known good spare.',
        points: [
          'Record the machine model and station. Two stations on the same line may take different loops.',
          'State whether you need a welded endless loop or open strip. A coil length alone does not specify a finished loop.',
          'If two records disagree, send both with their sources. Do not average the lengths or assume the tensioner will take up the difference.'
        ]
      },
      {
        heading: 'Separate width from gauge',
        text: 'Width runs from the back of the band to the cutting edge. Thickness, also called gauge, is measured across the flat body, away from the bevel. A resharpened knife can be narrower than it was when new. On a toothed or scalloped profile, identify the point on the edge used as the width reference on the drawing.',
        points: [
          'Use an approved drawing for nominal values and tolerances. Label measurements from a used knife as observations.',
          'Ask trained maintenance staff to verify uncertain dimensions under the site’s isolation and blade-handling procedure. Never measure on a moving machine.'
        ]
      },
      {
        heading: 'Write the order so the units travel with it',
        text: 'The Selco 5 metre tissue band knife illustrates the difference between a listing title and a complete size. Five metres gives the length only. The other two dimensions describe how the band sits in its guides. Keep the decimals when transferring the gauge into a purchase order and label each dimension rather than relying on the order of three numbers.'
      }
    ],
    example: 'Example from the tissue band knife listing: length 5,000 mm × width 40 mm × thickness 0.6 mm. For a replacement, add the edge profile, machine model and quantity. This example is not a size recommendation for other tissue lines.',
    product: { slug: 'tissue-paper-cutting-band-knives-5-meter', name: 'Tissue paper cutting band knives (5 metre)' },
    catalogue: { to: '/products?category=bandknife-blades', label: 'Browse band knife blades' }
  },
  {
    slug: 'round-paper-cutting-blade-size',
    topic: 'Circular blades',
    diagram: 'round',
    title: 'Ordering a round paper cutting blade: diameter, bore and bevel',
    description: 'Convert inch sizes to millimetres and check the mounting drawing, edge orientation and running limits before ordering a circular paper knife.',
    sections: [
      {
        heading: 'Translate the nominal diameter',
        text: 'An inch size in a round blade title usually identifies the outside diameter (OD). It does not describe the centre hole. Multiply inches by 25.4 to compare a title with a metric drawing. These are exact unit conversions, not manufacturing tolerances.',
        points: [
          '10 inch OD = 254 mm',
          '14 inch OD = 355.6 mm',
          '15 inch OD = 381 mm'
        ]
      },
      {
        heading: 'Read the mounting face as a pattern',
        text: 'Two discs with the same OD may locate on different arbors. Check the bore diameter and its fit tolerance, body thickness and any recess that seats against the flange. For a bolt pattern, the pitch circle diameter (PCD) is the diameter of the circle through the hole centres, not the distance between adjacent holes.',
        points: [
          'List hole count, hole diameter, PCD, keyway and any countersink or counterbore. Mark which face carries each feature.',
          'Provide a section view for a dished or stepped disc. Overall height can differ from body thickness.',
          'Compare with the new-blade drawing. Regrinding can reduce OD, so a used disc can suggest the wrong nominal size.'
        ]
      },
      {
        heading: 'Make the cutting side unambiguous',
        text: 'A single-bevel blade has a distinct ground face. “Left” changes when the viewer walks to the other side of the line. Mark the operator side, direction of rotation and material travel on the same sketch. Describe whether the knife works against a counter-knife or an anvil, and identify the mating part.',
        points: [
          'Send the spindle speed and machine limits for review. Confirm the blade rating, guard clearance and permitted diameter range with the machine and blade suppliers before use.',
          'Do not enlarge a bore or substitute a larger disc to make a stock item fit.'
        ]
      }
    ],
    example: 'A drawing calling for 355.6 mm OD corresponds to a 14 inch listing. If the catalogue gives no bore size, mark the bore as “confirmation required”. Matching the diameter alone does not clear the part for purchase.',
    product: { slug: '14inch-round-paper-cutting-blade', name: '14 inch round paper cutting blade' },
    catalogue: { to: '/products?category=paper-cutting-blades', label: 'Compare paper cutting blades' }
  },
  {
    slug: 'eva-foam-sheet-splitting-blades',
    topic: 'Foam & EVA',
    diagram: 'foam',
    title: 'Choosing a blade for EVA foam sheet splitting',
    description: 'Define the split, describe the foam grade and agree on a thickness check that accounts for compression and recovery in EVA sheets.',
    sections: [
      {
        heading: 'Describe the cut in cross-section',
        text: 'Splitting divides a sheet through its thickness to create thinner layers. Trimming the outline or cutting a block to length presents the edge with a different task. Tell the supplier which surface must be usable after the cut. A skin on one face, a fabric backing or adhesive between layers can change what counts as a clean split.',
        points: [
          'Record the incoming thickness range, usable sheet width, target layer thickness and tolerance.',
          'Identify which layer is the saleable product and whether the remainder must also meet a thickness specification.',
          'List the machine model and approved band size separately from the sheet size.'
        ]
      },
      {
        heading: 'Distinguish density from hardness',
        text: 'Density describes mass per volume. Hardness describes resistance to indentation under a particular test. Two foam grades with similar densities can compress differently in the feed system. Send a grade code or data sheet, density with units and, if available, the hardness value together with its scale. A number without the scale is hard to compare.'
      },
      {
        heading: 'Compare thickness after the same recovery time',
        text: 'A soft sheet can read thinner under a small, heavily loaded gauge foot than under a broad, lightly loaded one. Agree on the gauge, contact pressure and time after splitting before comparing two blades. Keep the same material lot and approved machine conditions for the trial.',
        points: [
          'Mark feed direction. Record left, centre and right readings at the leading end, middle and trailing end.',
          'Keep individual readings as well as the average. A persistent left-to-right slope may warrant a machine alignment check before changing blade grade.',
          'Photograph torn cells, ridges or pick-up with a scale and note where each defect occurred.'
        ]
      }
    ],
    example: 'For an illustrative 3.0 ± 0.2 mm layer, readings of 2.7, 3.0 and 3.3 mm average exactly 3.0 mm. Two points still fall outside the specified band. Agree whether the limit applies to every point before accepting the trial.',
    product: { slug: 'eva-sheet-splitting-machine-blade', name: 'EVA sheet splitting machine blade' },
    catalogue: { to: '/products?application=rubber-eva-cork', label: 'Browse rubber, EVA & cork blades' }
  },
  {
    slug: 'tissue-paper-cutting-knives',
    topic: 'Tissue converting',
    diagram: 'tissue',
    title: 'Tissue paper cutting knives: band or round blade?',
    description: 'Identify the cutting station on a converting line and document dust, crushed edges and roll distortion for a replacement knife enquiry.',
    sections: [
      {
        heading: 'Identify the station before the knife',
        text: 'A tissue line may slit a continuous web into lanes and later cut wound logs into individual rolls. “Paper cutting blade” could describe either station. A web slitter specification starts with the cutting arrangement across the web. A log cutting enquiry needs the roll geometry and the quality required on both cut faces.',
        points: [
          'For a web, record paper grade, basis weight in g/m² per ply, ply count, finished lane width and the mating knife or anvil.',
          'For a log, record outside diameter, core dimensions if present, winding firmness, target roll width and whether the core is cut with the tissue.'
        ]
      },
      {
        heading: 'Match the blade format to the machine',
        text: 'An endless band travels around wheels. A circular knife mounts on a spindle or hub. These formats are not interchangeable options for a given holder. Identify the part on the station drawing rather than choosing by a photograph of a coiled band.',
        points: [
          'For a band, list finished loop length, width, thickness and edge profile. Identify any on-machine sharpening arrangement.',
          'For a disc, give outside diameter, bore, body thickness, mounting pattern and bevel orientation.'
        ]
      },
      {
        heading: 'Turn “not cutting cleanly” into evidence',
        text: 'Compare samples from the first accepted cut and the point where quality changes. Label the two faces, stock lot and output since the last blade change or sharpening. Distinguish loose fibres on the face from a compressed rim, a distorted core or a tapered roll. These symptoms call for different checks and do not establish blade wear by themselves.',
        points: [
          'Note any simultaneous change in paper grade, moisture, winding or support conditions.',
          'Use the same lighting and scale for sample photos. Keep dust collection and guarding in service under the approved site procedure.'
        ]
      }
    ],
    example: 'A useful fault report: “On two-ply stock the first rolls pass. After 600 logs, loose fibres appear on the exit face only. Core shape and finished width still pass.” This separates the defect, its location and its onset from the suspected cause.',
    product: { slug: 'band-knife-blade-for-tissue', name: 'Band knife blade for tissue' },
    catalogue: { to: '/products?application=tissue-conversion', label: 'Browse tissue converting knives' }
  },
  {
    slug: 'leather-splitting-band-knife',
    topic: 'Leather & synthetics',
    diagram: 'leather',
    title: 'How to specify a leather splitting band knife',
    description: 'Separate splitting from skiving, record the retained layer and compare thickness readings across variable hides or synthetic sheet stock.',
    sections: [
      {
        heading: 'Name the operation and retained face',
        text: 'A splitting machine separates layers across the working width. Skiving usually thins a local area such as a seam allowance. An enquiry for “thinning leather” leaves both the machine and the expected finish uncertain. Describe which face enters uppermost and which layer needs to meet the finished specification.',
        points: [
          'For natural leather, identify the hide type, process stage, condition and incoming thickness range. State whether the grain layer, flesh split or both are used.',
          'For synthetics, describe the coating, backing and bond line. Mark any layer the edge must not break through.'
        ]
      },
      {
        heading: 'Keep machine and material dimensions apart',
        text: 'Working width describes the stock the machine can accept. Blade width describes the distance from the knife back to its edge. Neither gives the finished loop length. Supply the machine make, model, part reference, loop dimensions and approved grind profile. If a sharpening system is fitted, include its specification for the supplier to review.'
      },
      {
        heading: 'Map the variation before changing steel grade',
        text: 'Natural leather varies across a hide. A comparison between a firm back section on one trial and a softer belly section on the next tells little about the knives. Pair comparable areas and mark feed direction. Use the same thickness gauge, contact conditions and conditioning period on both sets.',
        points: [
          'Record thickness before and after splitting at identified positions. Check whether variation follows the hide region or repeats on one side of the machine.',
          'Grade the split face separately for grooves, chatter marks and local breakthrough. A thickness pass does not necessarily mean the surface is usable.',
          'Ask maintenance to review a repeating machine-side pattern before attributing it to blade material.'
        ]
      }
    ],
    example: 'Instead of “uneven split”, report: “The retained grain layer is consistently thin on the operator side across three comparable panels. Centre and far-side readings meet the drawing.” Include the location map and individual readings with the enquiry.',
    product: { slug: 'band-knife-blades-for-splitting-leather', name: 'Band knife blades for splitting leather' },
    catalogue: { to: '/products?application=leather-synthetics', label: 'Browse leather splitting blades' }
  },
  {
    slug: 'industrial-blade-cost-per-cut',
    topic: 'Purchasing',
    diagram: 'cost',
    title: 'Comparing industrial blades by cost per accepted cut',
    description: 'Use a worked example to compare blade prices, changeover time, regrinding and rejected output against the same production target.',
    sections: [
      {
        heading: 'Choose a useful unit of output',
        text: 'Blade life in hours can favour a slower line. Cuts per blade can favour a trial that keeps running after the finish falls outside specification. Set a common stopping rule with quality and maintenance teams before the trial, and count only accepted output. Never exceed the machine or blade supplier’s service limits.',
        points: [
          'For tissue logs, count accepted rolls of the same width and grade.',
          'For foam or leather, compare usable square metres meeting the same thickness and surface limits.',
          'Record the stock lot, line, shift and reason for each change. Repeat trials to see how typical the result is.'
        ]
      },
      {
        heading: 'Price one complete service life',
        text: 'Add delivered blade cost, approved regrinding and transport charges, changeover cost and incremental scrap cost. Divide by accepted units over the same period. If the blade is reground, include output from each service interval and the associated changes. Count the purchase price only once.',
        points: [
          'Calculate changeover cost as minutes stopped multiplied by an agreed cost per minute. Use the same cost basis for both candidates.',
          'Check what the downtime rate already includes before adding labour or lost production. Do not charge twice for the same loss.',
          'Record accepted output separately from the cost of spoiled material. A rejected roll consumes stock even though it contributes no saleable output.'
        ]
      },
      {
        heading: 'Find the break-even output',
        text: 'Divide the alternative’s total service-life cost by the current cost per accepted unit. The answer is the accepted output the alternative must reach to tie the current blade at those costs. Check this against repeat trials, then compare delivery lead time, minimum order quantity and spare stock needs separately.'
      }
    ],
    example: 'Illustrative totals: blade A costs ₹1,800 over 9,000 accepted cuts, or ₹0.20 per cut. Blade B costs ₹2,400 and must reach 12,000 accepted cuts to break even. At 15,000 accepted cuts it costs ₹0.16 per cut, 20% less than A.',
    product: { slug: 'eva-sheet-band-knives', name: 'EVA sheet band knives' },
    catalogue: { to: '/products', label: 'Compare catalogue listings' }
  }
];
