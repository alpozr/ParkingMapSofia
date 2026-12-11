import { expect, it } from "vitest";
import { zoneAt, areas } from "./zone";
it("matches selected Tsar Asen segments by point, not street name", () => {
  expect(zoneAt({ lat: 42.685836, lng: 23.315234 })).toEqual({
    zone: "Blue",
    id: 10,
  });
  expect(zoneAt({ lat: 42.688357, lng: 23.317473 })).toEqual({
    zone: "Blue",
    id: 2,
  });
});
it("green zone and missing geometry", () => {
  expect(zoneAt({ lat: 42.708, lng: 23.316 })).toEqual({
    zone: "Green",
    id: 19,
  });
  expect(zoneAt({ lat: 42.63, lng: 23.32 })).toBeNull();
});
it("excludes proposed or unmatched subzones and flags boundary", () => {
  expect(areas.Blue.features.length).toBe(13);
  expect(areas.Green.features.length).toBe(10);
  const [lng, lat] = areas.Green.features[0].geometry.coordinates[0][0][0];
  expect(zoneAt({ lat, lng })).toBe("edge");
});
