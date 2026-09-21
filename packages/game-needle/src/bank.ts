export type NeedleCategory = {
  readonly id: string;
  readonly label: string;
  readonly members: readonly string[];
};

/** Disjoint member lists so any shown subset matches one category. */
export const NEEDLE_BANK: readonly NeedleCategory[] = [
  { id: 'n-trees', label: 'Trees', members: ['Oak', 'Pine', 'Maple', 'Birch', 'Cedar', 'Willow'] },
  { id: 'n-metals', label: 'Metals', members: ['Iron', 'Copper', 'Tin', 'Nickel', 'Zinc', 'Lead'] },
  {
    id: 'n-planets',
    label: 'Planets',
    members: ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Neptune'],
  },
  {
    id: 'n-birds',
    label: 'Birds',
    members: ['Robin', 'Sparrow', 'Falcon', 'Heron', 'Puffin', 'Magpie'],
  },
  {
    id: 'n-spices',
    label: 'Spices',
    members: ['Cumin', 'Ginger', 'Clove', 'Nutmeg', 'Paprika', 'Saffron'],
  },
  {
    id: 'n-fabrics',
    label: 'Fabrics',
    members: ['Cotton', 'Linen', 'Silk', 'Wool', 'Denim', 'Velvet'],
  },
  {
    id: 'n-tools',
    label: 'Tools',
    members: ['Hammer', 'Wrench', 'Chisel', 'Pliers', 'Saw', 'Drill'],
  },
  {
    id: 'n-sports',
    label: 'Sports',
    members: ['Tennis', 'Rugby', 'Hockey', 'Boxing', 'Rowing', 'Polo'],
  },
  {
    id: 'n-money',
    label: 'Currencies',
    members: ['Dollar', 'Euro', 'Yen', 'Peso', 'Rupee', 'Krona'],
  },
  {
    id: 'n-shapes',
    label: 'Shapes',
    members: ['Circle', 'Square', 'Triangle', 'Oval', 'Hexagon', 'Pentagon'],
  },
  {
    id: 'n-flowers',
    label: 'Flowers',
    members: ['Tulip', 'Daisy', 'Iris', 'Peony', 'Lilac', 'Aster'],
  },
  { id: 'n-fish', label: 'Fish', members: ['Trout', 'Salmon', 'Cod', 'Herring', 'Tuna', 'Carp'] },
  {
    id: 'n-cheeses',
    label: 'Cheeses',
    members: ['Cheddar', 'Brie', 'Gouda', 'Feta', 'Swiss', 'Havarti'],
  },
  {
    id: 'n-nuts',
    label: 'Nuts',
    members: ['Almond', 'Pecan', 'Walnut', 'Cashew', 'Hazelnut', 'Pistachio'],
  },
  {
    id: 'n-rivers',
    label: 'Rivers',
    members: ['Nile', 'Amazon', 'Danube', 'Thames', 'Seine', 'Volga'],
  },
  {
    id: 'n-ranges',
    label: 'Ranges',
    members: ['Alps', 'Andes', 'Rockies', 'Urals', 'Atlas', 'Pyrenees'],
  },
  {
    id: 'n-islands',
    label: 'Islands',
    members: ['Malta', 'Crete', 'Sicily', 'Bali', 'Guam', 'Cuba'],
  },
  {
    id: 'n-languages',
    label: 'Languages',
    members: ['Danish', 'Finnish', 'Polish', 'Greek', 'Welsh', 'Basque'],
  },
  { id: 'n-cities', label: 'Cities', members: ['Oslo', 'Lima', 'Doha', 'Riga', 'Bern', 'Accra'] },
  {
    id: 'n-grains',
    label: 'Grains',
    members: ['Wheat', 'Barley', 'Oats', 'Rye', 'Millet', 'Spelt'],
  },
  {
    id: 'n-citrus',
    label: 'Citrus',
    members: ['Lemon', 'Lime', 'Orange', 'Grapefruit', 'Pomelo', 'Citron'],
  },
  {
    id: 'n-pasta',
    label: 'Pasta',
    members: ['Penne', 'Fusilli', 'Orzo', 'Farfalle', 'Rigatoni', 'Linguine'],
  },
  {
    id: 'n-breads',
    label: 'Breads',
    members: ['Baguette', 'Sourdough', 'Focaccia', 'Brioche', 'Ciabatta', 'Pita'],
  },
  { id: 'n-gems', label: 'Gems', members: ['Ruby', 'Opal', 'Topaz', 'Garnet', 'Jade', 'Agate'] },
  {
    id: 'n-rocks',
    label: 'Rocks',
    members: ['Granite', 'Marble', 'Slate', 'Basalt', 'Quartz', 'Gneiss'],
  },
  {
    id: 'n-gases',
    label: 'Noble gases',
    members: ['Neon', 'Argon', 'Helium', 'Radon', 'Xenon', 'Krypton'],
  },
  {
    id: 'n-bones',
    label: 'Bones',
    members: ['Femur', 'Tibia', 'Radius', 'Ulna', 'Sternum', 'Clavicle'],
  },
  {
    id: 'n-chess',
    label: 'Chess pieces',
    members: ['King', 'Queen', 'Rook', 'Bishop', 'Knight', 'Pawn'],
  },
  {
    id: 'n-condiments',
    label: 'Condiments',
    members: ['Mustard', 'Ketchup', 'Relish', 'Chutney', 'Aioli', 'Salsa'],
  },
  {
    id: 'n-soups',
    label: 'Soups',
    members: ['Minestrone', 'Chowder', 'Broth', 'Gazpacho', 'Borscht', 'Consomme'],
  },
  {
    id: 'n-berries',
    label: 'Berries',
    members: ['Raspberry', 'Blueberry', 'Cranberry', 'Gooseberry', 'Mulberry', 'Blackberry'],
  },
  {
    id: 'n-dances',
    label: 'Dances',
    members: ['Waltz', 'Samba', 'Rumba', 'Foxtrot', 'Jive', 'Merengue'],
  },
  {
    id: 'n-winds',
    label: 'Winds',
    members: ['Mistral', 'Sirocco', 'Chinook', 'Bora', 'Haboob', 'Norther'],
  },
  {
    id: 'n-clouds',
    label: 'Clouds',
    members: ['Cirrus', 'Cumulus', 'Stratus', 'Nimbus', 'Contrail', 'Altostratus'],
  },
  {
    id: 'n-boats',
    label: 'Boat parts',
    members: ['Hull', 'Keel', 'Rudder', 'Mast', 'Boom', 'Cleat'],
  },
  {
    id: 'n-fasteners',
    label: 'Fasteners',
    members: ['Button', 'Zipper', 'Buckle', 'Snap', 'Clasp', 'Toggle'],
  },
  {
    id: 'n-writing',
    label: 'Writing tools',
    members: ['Quill', 'Pencil', 'Marker', 'Crayon', 'Chalk', 'Stylus'],
  },
  {
    id: 'n-dogs',
    label: 'Dog groups',
    members: ['Spaniel', 'Terrier', 'Mastiff', 'Collie', 'Pointer', 'Setter'],
  },
  {
    id: 'n-photo',
    label: 'Camera words',
    members: ['Aperture', 'Shutter', 'Exposure', 'Bokeh', 'Grain', 'Focus'],
  },
  {
    id: 'n-fencing',
    label: 'Fencing',
    members: ['Parry', 'Riposte', 'Lunge', 'Feint', 'Remise', 'Counter'],
  },
  {
    id: 'n-ballet',
    label: 'Ballet steps',
    members: ['Plie', 'Arabesque', 'Pirouette', 'Releve', 'Fondu', 'Glissade'],
  },
  {
    id: 'n-yarn',
    label: 'Knit stitches',
    members: ['Knit', 'Purl', 'Cable', 'Ribbing', 'Moss', 'Basketweave'],
  },
  {
    id: 'n-footwear',
    label: 'Footwear',
    members: ['Boot', 'Sandal', 'Clog', 'Loafer', 'Slipper', 'Mule'],
  },
  {
    id: 'n-hats',
    label: 'Headwear',
    members: ['Beret', 'Fedora', 'Beanie', 'Turban', 'Bonnet', 'Cloche'],
  },
  {
    id: 'n-rooms',
    label: 'Rooms',
    members: ['Kitchen', 'Attic', 'Cellar', 'Pantry', 'Study', 'Porch'],
  },
  {
    id: 'n-desserts',
    label: 'Desserts',
    members: ['Tart', 'Custard', 'Mousse', 'Brownie', 'Trifle', 'Sorbet'],
  },
  {
    id: 'n-insects',
    label: 'Insects',
    members: ['Beetle', 'Moth', 'Cricket', 'Gnat', 'Wasp', 'Locust'],
  },
  {
    id: 'n-vehicles',
    label: 'Vehicles',
    members: ['Truck', 'Ferry', 'Scooter', 'Tram', 'Wagon', 'Barge'],
  },
  {
    id: 'n-weather',
    label: 'Weather',
    members: ['Rain', 'Snow', 'Hail', 'Fog', 'Sleet', 'Drizzle'],
  },
  {
    id: 'n-months',
    label: 'Months',
    members: ['March', 'April', 'June', 'July', 'August', 'October'],
  },
  {
    id: 'n-teas',
    label: 'Teas',
    members: ['Sencha', 'Assam', 'Keemun', 'Oolong', 'Darjeeling', 'Gyokuro'],
  },
  {
    id: 'n-sails',
    label: 'Sails',
    members: ['Jib', 'Spinnaker', 'Mainsail', 'Genoa', 'Topsail', 'Staysail'],
  },
  {
    id: 'n-glass',
    label: 'Glassware',
    members: ['Goblet', 'Carafe', 'Decanter', 'Flute', 'Snifter', 'Pitcher'],
  },
  {
    id: 'n-locks',
    label: 'Locks',
    members: ['Padlock', 'Deadbolt', 'Latch', 'Hasp', 'Tumbler', 'Keyhole'],
  },
  {
    id: 'n-paper',
    label: 'Paper',
    members: ['Vellum', 'Newsprint', 'Kraft', 'Tissue', 'Cardstock', 'Parchment'],
  },
  {
    id: 'n-mail',
    label: 'Mail',
    members: ['Envelope', 'Stamp', 'Parcel', 'Postcard', 'Courier', 'Satchel'],
  },
  {
    id: 'n-maps',
    label: 'Map parts',
    members: ['Legend', 'Scale', 'Contour', 'Inset', 'Northing', 'Easting'],
  },
  {
    id: 'n-pottery',
    label: 'Pottery',
    members: ['Kiln', 'Glaze', 'Coil', 'Slip', 'Bisque', 'Sgraffito'],
  },
  {
    id: 'n-stage',
    label: 'Stage',
    members: ['Apron', 'Wings', 'Orchestra', 'Flytower', 'Trapdoor', 'Catwalk'],
  },
  {
    id: 'n-degrees',
    label: 'Scale degrees',
    members: ['Tonic', 'Supertonic', 'Mediant', 'Subdominant', 'Dominant', 'Submediant'],
  },
];

export function categoriesMatching(members: readonly string[]): NeedleCategory[] {
  return NEEDLE_BANK.filter((category) => members.every((word) => category.members.includes(word)));
}
