import { ProduceGuideItem } from '../types/smartveg';

export const PRODUCE_GUIDE_ITEMS: ProduceGuideItem[] = [
  // FRUITS (10 items)
  {
    id: 'apple',
    name: 'Apples',
    category: 'Fruits',
    image: '/images/produce/apple.jpg',
    summary:
      'Look for firm skin and avoid fruit with deep bruises or soft spots. Refrigerate apples to help them keep longer.',
    freshnessSigns: [
      'Firm, crisp skin with uniform color and natural sheen',
      'Heavy feel for its size with intact stem',
      'Clean, mild sweet aroma without fermented odor',
    ],
    spoilageSigns: [
      'Soft, sunken, or mushy brown spots under the skin',
      'Shriveled or wrinkled skin from moisture loss',
      'Sour, alcoholic, or moldy odor near the stem or core',
    ],
    storageMethod: 'Refrigerator crisp drawer (2–4 °C) in a perforated bag.',
    storageTips: [
      'Keep separate from ethylene-sensitive leafy greens and broccoli.',
      'Check stored apples weekly and remove any bruised fruit immediately.',
      'Do not wash until ready to eat to preserve the natural protective skin.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'banana',
    name: 'Bananas',
    category: 'Fruits',
    image: '/images/produce/banana.jpg',
    summary:
      'Green bananas can ripen on the counter. A few brown speckles are normal on ripe bananas.',
    freshnessSigns: [
      'Firm, plump fruit with intact stem and smooth peel',
      'Bright yellow peel for ripe fruit, or uniform green for unripe',
      'Mild, sweet aroma with no split seams',
    ],
    spoilageSigns: [
      'Blackened, leaking, or sunken mushy patches across the peel',
      'Strong fermented or vinegar-like smell',
      'White or dark mold growth at the stem crown',
    ],
    storageMethod: 'Room temperature away from direct sunlight until ripe.',
    storageTips: [
      'Hang bananas or rest on a padded surface to prevent pressure bruising.',
      'Wrap the stem crown lightly to slow ethylene release and over-ripening.',
      'Only refrigerate once fully ripe if you need to hold them 1–2 extra days.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'orange',
    name: 'Oranges',
    category: 'Fruits',
    image: '/images/produce/orange.jpg',
    summary:
      'Choose firm fruit that feels heavy for its size. Refrigerate ripe oranges if you will not eat them soon.',
    freshnessSigns: [
      'Heavy for its size, indicating high juice content',
      'Finely textured, bright peel free of soft depressions',
      'Fresh citrus scent when gently rubbed',
    ],
    spoilageSigns: [
      'Spongy, hollow, or excessively soft areas on the rind',
      'Powdery green, blue, or white mold patches',
      'Dull, dried skin or sour fermented smell',
    ],
    storageMethod: 'Room temperature for short-term use, or refrigerator crisper for 2–3 weeks.',
    storageTips: [
      'Store in an airy mesh bag rather than a tightly sealed plastic bag.',
      'Keep completely dry before refrigeration to prevent rind mold.',
      'Inspect the navel and stem ends regularly for soft spots.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'mango',
    name: 'Mangoes',
    category: 'Fruits',
    image: '/images/produce/mango.jpg',
    summary:
      'Ripe mangoes yield slightly to gentle palm pressure and release a sweet fragrance near the stem.',
    freshnessSigns: [
      'Plump, smooth skin with gentle give when pressed',
      'Sweet tropical aroma at the stem end',
      'Free of shriveled skin or dark oozing punctures',
    ],
    spoilageSigns: [
      'Deep black sunken patches or weeping sap',
      'Overly mushy flesh that collapses under light touch',
      'Sour, fermented, or musty odor',
    ],
    storageMethod: 'Ripen at room temperature; refrigerate whole ripe fruit for up to 4 days.',
    storageTips: [
      'Do not refrigerate unripe green mangoes as cold damages ripening.',
      'Keep away from direct heat so ripening stays even.',
      'Store sliced mango in a sealed container in the fridge and use within 2 days.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'grapes',
    name: 'Grapes',
    category: 'Fruits',
    image: '/images/produce/grapes.jpg',
    summary:
      'Look for plump, firmly attached berries on green, pliable stems and refrigerate unwashed.',
    freshnessSigns: [
      'Firm, plump berries with natural powdery bloom',
      'Green, flexible stems that do not snap brittlely',
      'Berries stay attached when the bunch is gently lifted',
    ],
    spoilageSigns: [
      'Wrinkled, shriveled, or leaking berries dropping off the stem',
      'Dry, brittle, blackened stems',
      'Fuzzy gray mold or vinegary odor inside the cluster',
    ],
    storageMethod: 'Unwashed in a ventilated container or perforated bag in the refrigerator.',
    storageTips: [
      'Wash grapes only right before serving; trapped moisture speeds decay.',
      'Store near the back of the refrigerator where temperatures stay steady.',
      'Remove any split berries before storing the rest of the bunch.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'strawberry',
    name: 'Strawberries',
    category: 'Fruits',
    image: '/images/produce/strawberry.jpg',
    summary:
      'Choose bright red berries with fresh green caps and refrigerate dry in a breathable container.',
    freshnessSigns: [
      'Vibrant uniform red color with fresh green leafy caps',
      'Firm, dry surface with pleasant sweet berry fragrance',
      'No crushed or wet berries at the bottom of the pack',
    ],
    spoilageSigns: [
      'Dark, water-soaked soft patches or mushy texture',
      'White or gray fuzzy mold spreading between berries',
      'Dull brownish color and wilted black caps',
    ],
    storageMethod: 'Refrigerator single layer lined with a dry paper towel.',
    storageTips: [
      'Never wash or hull strawberries before storing.',
      'Remove any bruised or moldy berry immediately—mold spreads rapidly.',
      'Allow brief airflow so condensation does not pool inside the container.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'watermelon',
    name: 'Watermelon',
    category: 'Fruits',
    image: '/images/produce/watermelon.jpg',
    summary:
      'Look for a symmetrical, heavy melon with a creamy yellow field spot and firm matte rind.',
    freshnessSigns: [
      'Heavy for its size with a deep hollow thump sound',
      'Creamy yellow ground spot indicating field ripeness',
      'Firm, intact rind without soft cracks or bruises',
    ],
    spoilageSigns: [
      'Soft, slimy, or sunken patches on the outer rind',
      'Foaming, sour juice, or alcoholic odor when cut',
      'Mealy, slimy, or darkened red flesh',
    ],
    storageMethod: 'Whole melon in a cool room spot; refrigerate cut wedges tightly wrapped.',
    storageTips: [
      'Keep whole melons away from apples and bananas to avoid over-ripening.',
      'Wrap cut watermelon tightly and consume within 3–4 days.',
      'Dry the rind surface before slicing to keep the flesh clean.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'pineapple',
    name: 'Pineapple',
    category: 'Fruits',
    image: '/images/produce/pineapple.jpg',
    summary:
      'Select a heavy pineapple with fresh green crown leaves and a mild sweet scent at the base.',
    freshnessSigns: [
      'Firm shell with bright green, crisp crown leaves',
      'Heavy feel for its size with slight golden color at the base',
      'Sweet, fresh tropical scent at the bottom stem',
    ],
    spoilageSigns: [
      'Brown, dried, or easily detached crown leaves with soft shell',
      'Vinegar-like fermented smell or leaking dark juice at the base',
      'White mold around the base or bruised soft eyes',
    ],
    storageMethod: 'Room temperature for 1–2 days; refrigerate cut pieces in an airtight container.',
    storageTips: [
      'Pineapple does not get sweeter after harvest, so avoid overly dark soft fruit.',
      'Store cut chunks in the refrigerator and consume within 3–4 days.',
      'Keep whole uncut pineapple dry and upright on the counter.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'papaya',
    name: 'Papaya',
    category: 'Fruits',
    image: '/images/produce/papaya.jpg',
    summary:
      'Choose smooth skin shifting from green to golden yellow with gentle yield near the stem.',
    freshnessSigns: [
      'Smooth, unblemished skin with orange-yellow blush',
      'Gentle softness when pressed lightly near the stem',
      'Mild, sweet aroma without sour notes',
    ],
    spoilageSigns: [
      'Deep dark sunken spots or oozing watery fluid',
      'Overly mushy skin that dents easily under light touch',
      'Unpleasant fermented odor or mold around the stem',
    ],
    storageMethod: 'Ripen at room temperature; refrigerate ripe whole or cut fruit.',
    storageTips: [
      'Keep unripe green-yellow papayas at room temperature until golden.',
      'Once ripe, store in the refrigerator crisper for 3–5 days.',
      'Wrap halved papaya with seeds removed to preserve moisture.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'pomegranate',
    name: 'Pomegranate',
    category: 'Fruits',
    image: '/images/produce/pomegranate.jpg',
    summary:
      'Pick heavy, angular fruits with taut, leathery deep-red skin and zero soft cracks.',
    freshnessSigns: [
      'Heavy for its size, packed with juicy arils',
      'Firm, taut, slightly squared-off glossy rind',
      'Free of splits, punctures, or soft brown dents',
    ],
    spoilageSigns: [
      'Spongy, soft, or leaking patches on the outer skin',
      'Mold inside the blossom crown or split seams',
      'Dry, shriveled skin or fermented sour taste in arils',
    ],
    storageMethod: 'Cool dry counter for 1 week, or refrigerator crisper up to 1–2 months.',
    storageTips: [
      'Refrigerate whole pomegranates dry without sealing in wet plastic.',
      'Store extracted arils in an airtight refrigerator container for up to 5 days.',
      'Inspect the crown area before buying for hidden moisture damage.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },

  // VEGETABLES (15 items)
  {
    id: 'carrot',
    name: 'Carrots',
    category: 'Vegetables',
    image: '/images/produce/carrot.jpg',
    summary:
      'Choose firm carrots. Trim off the leafy green tops before storing in the refrigerator.',
    freshnessSigns: [
      'Crisp, rigid roots that do not bend easily',
      'Bright orange color with smooth skin and minimal cracking',
      'Fresh earthy scent without sliminess',
    ],
    spoilageSigns: [
      'Limp, rubbery, or bendable roots',
      'Slimy film on the surface or moisture-driven rot',
      'Dark black rot spots or sprouts forming at the crown',
    ],
    storageMethod: 'Refrigerator crisper drawer inside a loosely sealed breathable bag.',
    storageTips: [
      'Cut off green tops immediately so they do not draw moisture from the root.',
      'Keep away from ethylene-producing fruits like apples and bananas.',
      'Line the container with a dry paper towel to absorb condensation.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'broccoli',
    name: 'Broccoli',
    category: 'Vegetables',
    image: '/images/produce/broccoli.jpg',
    summary:
      'Look for tight green florets and a firm stalk. Refrigerate and avoid trapping excess moisture.',
    freshnessSigns: [
      'Compact, tightly closed dark-green florets',
      'Crisp, sturdy stalk with clean cut end',
      'Fresh green scent without bitterness',
    ],
    spoilageSigns: [
      'Yellowing or flowering buds opening on the florets',
      'Limp, rubbery stalk or slimy wet florets',
      'Strong cabbage-like sulfur smell',
    ],
    storageMethod: 'Refrigerator crisper loosely wrapped in damp paper towel or perforated bag.',
    storageTips: [
      'Do not seal in an airtight wet bag; broccoli needs gentle airflow.',
      'Keep separate from apples, tomatoes, and bananas.',
      'Consume within 3–5 days for optimal freshness.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'leafy-vegetables',
    name: 'Leafy Vegetables',
    category: 'Vegetables',
    image: '/images/produce/leafy-vegetables.jpg',
    summary:
      'Choose crisp leaves and refrigerate dry in a ventilated container lined with paper towel.',
    freshnessSigns: [
      'Crisp, vibrant green leaves that stand up with natural turgor',
      'Fresh, clean stems without mushy cuts',
      'Free of dark water-soaked patches or wilting',
    ],
    spoilageSigns: [
      'Wilted, limp, yellowing, or blackened leaves',
      'Wet, slimy residue clinging to leaves inside the bag',
      'Musty, sour, or ammonia-like odor',
    ],
    storageMethod: 'Refrigerator crisper in a breathable container lined with dry paper towels.',
    storageTips: [
      'Pat dry thoroughly before storing; moisture accelerates leaf rot.',
      'Replace damp paper towels every 2 days.',
      'Use delicate greens like spinach and coriander within 3–5 days.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'onion',
    name: 'Onions',
    category: 'Vegetables',
    image: '/images/produce/onion.jpg',
    summary:
      'Select dry, firm bulbs with crisp papery skins and store in a cool, dark, ventilated space.',
    freshnessSigns: [
      'Hard, dense bulb with zero soft yield near the neck',
      'Dry, crackly outer papery layers',
      'Tight, dry neck with no green shoots emerging',
    ],
    spoilageSigns: [
      'Soft, watery, or hollow spots around the neck or base',
      'Dark powdery black mold or green sprouting',
      'Strong pungent rotting odor or wet outer skin',
    ],
    storageMethod: 'Cool, dry, well-ventilated room-temperature basket or mesh bag.',
    storageTips: [
      'Do not store whole dry onions in the refrigerator; humidity softens them.',
      'Keep onions away from potatoes, which release moisture and speed decay.',
      'Once cut, wrap tightly and refrigerate for up to 5–7 days.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'tomato',
    name: 'Tomatoes',
    category: 'Vegetables',
    image: '/images/produce/tomato.jpg',
    summary:
      'Look for smooth, taut skin and heavy feel. Keep tomatoes at room temperature away from direct sun.',
    freshnessSigns: [
      'Smooth, unblemished skin with rich color and slight give when ripe',
      'Heavy for its size with a fresh green stem scent',
      'No deep cracks or wrinkled skin around the shoulders',
    ],
    spoilageSigns: [
      'Leaking juice, broken skin, or sunken mushy areas',
      'White or dark mold forming around the stem scar',
      'Sour, fermented odor or heavily wrinkled skin',
    ],
    storageMethod: 'Room temperature stem-side down in a single layer.',
    storageTips: [
      'Avoid refrigerating unripe tomatoes as cold dulls flavor and texture.',
      'Store stem-side down to reduce moisture loss and slow air entry.',
      'Only chill very ripe tomatoes briefly if needed to delay over-softening.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'brinjal',
    name: 'Brinjal',
    category: 'Vegetables',
    image: '/images/produce/brinjal.jpg',
    summary:
      'Pick glossy, firm eggplants with bright green caps and store gently in a cool spot or crisper.',
    freshnessSigns: [
      'Smooth, glossy purple skin free of dull brown patches',
      'Firm flesh that springs back slightly when pressed lightly',
      'Fresh, bright green calyx (cap) tightly attached',
    ],
    spoilageSigns: [
      'Wrinkled, dull, or leathery skin with soft sunken bruises',
      'Dry, brown, or moldy stem cap',
      'Spongy interior, dark brown seeds, or bitter off-odor',
    ],
    storageMethod: 'Cool dry pantry for 2 days, or refrigerator crisper wrapped loosely up to 5 days.',
    storageTips: [
      'Handle gently; brinjal bruises easily and bruised areas rot fast.',
      'Keep away from extreme cold (< 4 °C) for long periods to avoid chilling injury.',
      'Store unwashed and away from ethylene-producing fruits.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'beans',
    name: 'Beans',
    category: 'Vegetables',
    image: '/images/produce/beans.jpg',
    summary:
      'Look for bright green, crisp pods that snap cleanly when bent, and store dry in the refrigerator.',
    freshnessSigns: [
      'Firm, slender, bright green pods that snap crisply',
      'Smooth velvety skin with no rust-colored spotting',
      'Uniform pod firmness from tip to stem',
    ],
    spoilageSigns: [
      'Limp, rubbery pods that bend instead of snapping',
      'Brown rust spots, slimy coating, or moisture pooling',
      'Musty odor or darkened, water-soaked tips',
    ],
    storageMethod: 'Unwashed in a breathable bag lined with a dry paper towel in the fridge.',
    storageTips: [
      'Wait until cooking to wash and trim the ends.',
      'Wrap lightly in paper towel to prevent condensation from causing sliminess.',
      'Use within 5–7 days for peak crunch and nutrients.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'potato',
    name: 'Potatoes',
    category: 'Vegetables',
    image: '/images/produce/potato.jpg',
    summary:
      'Choose firm, dry tubers without green tints or sprouts and store in a cool, dark, airy place.',
    freshnessSigns: [
      'Hard, plump tuber with dry, intact skin',
      'Clean eyes with no soft spots or sprouting',
      'Mild, earthy smell without dampness',
    ],
    spoilageSigns: [
      'Soft, mushy, or weeping patches on the skin',
      'Green skin discoloration or long sprouts',
      'Strong fishy or foul rotting odor',
    ],
    storageMethod: 'Cool, dark, well-ventilated container at room/cellar temperature.',
    storageTips: [
      'Do not store in the refrigerator; cold converts starch to sugar.',
      'Keep in the dark to prevent greening (solanine formation).',
      'Store separately from onions and ripe fruits.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'cabbage',
    name: 'Cabbage',
    category: 'Vegetables',
    image: '/images/produce/cabbage.jpg',
    summary:
      'Select dense, heavy heads with crisp outer leaves and refrigerate whole in the crisper drawer.',
    freshnessSigns: [
      'Tightly packed, heavy head for its size',
      'Crisp, vibrant outer leaves without dry brown edges',
      'Clean, freshly cut stem base with no dark rot',
    ],
    spoilageSigns: [
      'Loose, wilted, yellowing, or slimy outer leaves',
      'Black spotting or dark decay spreading along leaf veins',
      'Sharp, unpleasant sulfurous odor',
    ],
    storageMethod: 'Whole unwashed head in the refrigerator crisper drawer.',
    storageTips: [
      'Leave outer leaves intact until ready to prepare—they protect the core.',
      'Wrap cut cabbage tightly and use within 3–5 days.',
      'Keep dry to prevent black leaf-spot spoilage.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'bell-pepper',
    name: 'Bell Peppers',
    category: 'Vegetables',
    image: '/images/produce/bell-pepper.jpg',
    summary:
      'Choose glossy, thick-walled peppers with crisp green stems and refrigerate dry in the crisper.',
    freshnessSigns: [
      'Firm, taut glossy skin with vivid color and heavy feel',
      'Crisp green stem without dry shriveling',
      'No soft sunken wrinkles near the lobes',
    ],
    spoilageSigns: [
      'Shriveled, dull, or soft yielding walls',
      'Water-soaked soft spots or mold near the stem cavity',
      'Slimy interior seeds or sour smell',
    ],
    storageMethod: 'Whole unwashed peppers in the refrigerator crisper drawer.',
    storageTips: [
      'Keep completely dry; water pooling around the stem causes rapid decay.',
      'Red and yellow peppers ripen faster than green peppers.',
      'Store sliced peppers in an airtight container and use within 2–3 days.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'cucumber',
    name: 'Cucumbers',
    category: 'Vegetables',
    image: '/images/produce/cucumber.jpg',
    summary:
      'Select firm, dark-green cucumbers without soft tips and store dry in a cool part of the fridge.',
    freshnessSigns: [
      'Firm from tip to tip with bright dark-green skin',
      'No wrinkled or shriveled ends',
      'Crisp, clean scent when cut',
    ],
    spoilageSigns: [
      'Soft, squishy, or translucent watery ends',
      'Yellowing skin or sunken pitted spots',
      'Slimy film on the outer skin',
    ],
    storageMethod: 'Dry in the upper refrigerator shelf or wrapped lightly in paper towel.',
    storageTips: [
      'Keep dry and away from ethylene-producing tomatoes and bananas.',
      'Avoid the coldest back wall of the fridge to prevent chilling injury.',
      'Use within 4–6 days of purchase.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'cauliflower',
    name: 'Cauliflower',
    category: 'Vegetables',
    image: '/images/produce/cauliflower.jpg',
    summary:
      'Pick tight, creamy-white curds framed by crisp green leaves and store stem-side up in the fridge.',
    freshnessSigns: [
      'Dense, compact creamy-white florets with no brown speckles',
      'Crisp green jacket leaves tightly hugging the head',
      'Clean, mild scent without strong sulfurous odor',
    ],
    spoilageSigns: [
      'Dark brown or black moldy speckles across the florets',
      'Loose, separated florets and wilted yellowing outer leaves',
      'Slimy patches or sharp cabbage-like odor',
    ],
    storageMethod: 'Unwashed in a perforated bag in the refrigerator crisper stem-side up.',
    storageTips: [
      'Place stem-side up so condensation does not pool on the florets.',
      'Trim away minor surface spots only if the underlying curd is firm and dry.',
      'Use within 4–6 days for best texture.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'garlic',
    name: 'Garlic',
    category: 'Vegetables',
    image: '/images/produce/garlic.jpg',
    summary:
      'Choose tight, plump bulbs with intact papery skins and store in a dry, dark, airy spot.',
    freshnessSigns: [
      'Firm, tightly clustered cloves under dry papery skin',
      'No soft, hollow, or shriveled cloves when gently squeezed',
      'No green sprouts emerging from the clove tips',
    ],
    spoilageSigns: [
      'Soft, mushy, or yellowed cloves with papery skin peeling away',
      'Black powdery mold or fuzzy green-blue spots',
      'Strong sour odor or green shoots growing from the top',
    ],
    storageMethod: 'Cool, dry, well-ventilated room-temperature mesh bag or ceramic keeper.',
    storageTips: [
      'Never refrigerate whole unpeeled garlic; humidity triggers sprouting and mold.',
      'Keep bulbs whole until needed; broken cloves spoil faster.',
      'Store peeled cloves in the refrigerator in an airtight jar for up to 5 days.',
    ],
    recommendedMode: 'Room Temperature Storage',
  },
  {
    id: 'beetroot',
    name: 'Beetroot',
    category: 'Vegetables',
    image: '/images/produce/beetroot.jpg',
    summary:
      'Look for smooth, firm, deep-red roots without soft wrinkles; trim leaves leaving a short stem.',
    freshnessSigns: [
      'Hard, smooth, spherical root with deep maroon skin',
      'Firm taproot without rubbery bend',
      'Fresh, crisp leafy greens if still attached',
    ],
    spoilageSigns: [
      'Soft, spongy, or shriveled skin',
      'Slimy patches near the crown or bruised splits',
      'Moldy, blackened stem base or sour earthy smell',
    ],
    storageMethod: 'Trim tops 2 cm above root and refrigerate unwashed in a breathable bag.',
    storageTips: [
      'Leave 2 cm of stem when trimming so the root does not bleed moisture.',
      'Store trimmed greens separately in the crisper and use within 2 days.',
      'Whole roots keep fresh in the refrigerator for 2–3 weeks.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
  {
    id: 'okra',
    name: 'Okra',
    category: 'Vegetables',
    image: '/images/produce/okra.jpg',
    summary:
      'Select tender, bright green pods under 10 cm that snap cleanly at the tip and store dry.',
    freshnessSigns: [
      'Bright green, velvety tender pods without tough ridges',
      'Crisp tip that snaps easily when bent',
      'Free of dark bruised streaks or dry woody stems',
    ],
    spoilageSigns: [
      'Blackened, shriveled, or water-soaked ridges along the pod',
      'Slimy coating on the outside or limp rubbery feel',
      'Hard, fibrous, overgrown pods that bend instead of snapping',
    ],
    storageMethod: 'Unwashed and completely dry in a paper bag or towel-lined box in the fridge.',
    storageTips: [
      'Never wash okra before storing; surface moisture causes rapid blackening and slime.',
      'Keep in the warmer upper crisper rather than icy back shelves.',
      'Use within 2–3 days for peak tenderness.',
    ],
    recommendedMode: 'Refrigerator Storage',
  },
];
