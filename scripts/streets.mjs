import fs from "node:fs";
const read = (k) => JSON.parse(fs.readFileSync("public/" + k + ".json"));
let spots = read("spots"),
  grid = new Map();
const cell = (x, y) => Math.floor(x / 100) + "," + Math.floor(y / 100);
for (let [k, n, p] of read("roads")) {
  if (!n || ![2, 3].includes(k)) continue;
  for (let i = 2; i < p.length; i += 2) {
    let count = Math.ceil(
      Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 20,
    );
    for (let j = 0; j < count; j++) {
      let a = p[i] + ((p[i - 2] - p[i]) * j) / count,
        b = p[i + 1] + ((p[i - 1] - p[i + 1]) * j) / count,
        key = cell(a, b);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push([a, b, n]);
    }
  }
}
for (let s of spots) {
  let x = (s.lat - 42.7) * 1e5,
    y = (s.lon - 23.3) * 1e5,
    min = 90;
  for (let i of [-100, 0, 100])
    for (let j of [-100, 0, 100])
      for (let [a, b, n] of grid.get(cell(x + i, y + j)) || []) {
        let d = Math.hypot(1.11 * (x - a), 0.82 * (y - b));
        if (d < min) {
          min = d;
          s.tags.near = n;
        }
      }
}
fs.writeFileSync("public/spots.json", JSON.stringify(spots));
