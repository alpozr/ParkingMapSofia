// Source: https://api.sofiaplan.bg/datasets/34 (CGM, 2020-09-01).
// Only match non-proposed geometries by number to the two CGM galleries.
import fs from "node:fs";
const input = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const result = {};
for (const [zone, ids] of Object.entries({
  Blue: [1, 2, 3, 4, 5, 6, 7, 10, 12, 13, 14, 15, 16],
  Green: [9, 17, 18, 19, 20, 21, 22, 23, 24, 25],
})) {
  const features = ids.map((id) => {
    const matches = input.features.filter(
      (f) =>
        f.properties.podzoni_20 === "Подзона " + id &&
        ['"Синя зона"', '"Зелена зона"'].includes(f.properties.razshire_1),
    );
    if (matches.length !== 1 || matches[0].geometry.type !== "MultiPolygon")
      throw Error("Check CGM subzone " + id);
    return {
      type: "Feature",
      properties: { id, zone },
      geometry: matches[0].geometry,
    };
  });
  result[zone] = { type: "FeatureCollection", features };
}
fs.writeFileSync("src/zones.json", JSON.stringify(result) + "\n");
