// Art shown on the page. Every piece is openly licensed and credited here, in the demo and in the footer.
const pc = "pepper&carrot", P = "pepper_(pepper&carrot)", C = "carrot_(pepper&carrot)", S = "shichimi_(pepper&carrot)";
const revoy = (id, w, h, title, date, characters, general) => ({
  id, w, h, title, date, owner: "David Revoy", artist: "david_revoy", copyright: [pc], characters, general,
});
export const POSTS = [
  { id: "wt", w: 1080, h: 1080, title: "Looking for references", owner: "痛", artist: "痛", copyright: ["wikipedia"], characters: ["wikipe-tan"], general: ["1girl", "book", "blue_hair", "maid", "laptop", "lantern"] },
  revoy("16", 1080, 997, "Queen of Chaos", "2023-05-12", [P], ["1girl", "witch_hat", "profile", "black_hair", "wind"]),
  revoy("17", 1080, 997, "Queen of Fire", "2023-05-18", [], ["1girl", "fire", "magic", "looking_away"]),
  revoy("22", 1027, 1080, "Rain", "2025-03-17", [P], ["1girl", "rain", "hood", "black_hair", "upper_body"]),
  revoy("20", 1080, 447, "Light in the Darkness", "2024-11-11", [P, C], ["1girl", "witch_hat", "cat", "lantern", "butterfly", "forest", "night"]),
  revoy("18", 1080, 629, "Cozy", "2023-11-22", [P, C], ["1girl", "witch_hat", "cat", "book", "reading", "pillow", "window"]),
  revoy("13", 1080, 576, "Rain City", "2022-12-06", [P], ["1girl", "rain", "umbrella", "city", "scenery"]),
  revoy("24", 1080, 686, "Enchanted Pages", "2025-03-26", [P, C], ["1girl", "witch_hat", "cat", "book", "reading", "night", "forest"]),
  revoy("23", 871, 1080, "A Dreamer's Lake", "2025-03-21", [P, C], ["1girl", "cat", "lake", "lily_pad", "night", "sitting"]),
  revoy("06", 1080, 679, "Dawn", "2020-03-04", [P, C], ["1girl", "witch_hat", "cat", "cape", "wind", "black_hair"]),
  revoy("12", 1080, 1080, "In Bloom", "2022-03-02", [P, C], ["1girl", "cat", "book", "flower", "tree", "sleeping"]),
  revoy("09", 1080, 632, "Winter Fairies", "2020-12-21", [P, C], ["1girl", "cat", "snow", "forest", "hood", "night"]),
  revoy("05", 1080, 496, "Powerful", "2019-10-25", [P, C], ["1girl", "witch_hat", "cat", "magic", "lightning"]),
  revoy("10", 858, 1080, "Pepper", "2021-10-10", [P], ["1girl", "witch_hat", "fire", "black_hair", "upper_body"]),
  revoy("04", 1080, 570, "Shichimi", "2019-10-19", [S], ["1girl", "scenery", "sunset", "clouds", "bird"]),
  revoy("15", 1080, 576, "The after rain smell", "2023-01-09", [P, C], ["witch_hat", "cat", "city", "lantern", "scenery"]),
  revoy("08", 1080, 586, "Autumn Run", "2020-09-06", [P, C], ["1girl", "cat", "tree", "scenery", "running"]),
  revoy("02", 1080, 636, "Pepper", "2019-10-16", [P], ["1girl", "witch_hat", "portrait", "black_hair"]),
];
export const tagsOf = (p) => [p.artist, ...p.copyright, ...p.characters, ...p.general];
/** Shows a tag the way the app does: "-rain" is "not rain". */
export const tagTitle = (t) => (t[0] === "-" ? "not " + t.slice(1) : t).replaceAll("_", " ");
export const matches = (p, tags) => {
  const own = tagsOf(p);
  return tags.every((t) => (t[0] === "-" ? !own.includes(t.slice(1)) : own.includes(t)));
};
