import L from "leaflet";
import "leaflet.markercluster";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import { kind, colors, type Spot, type Point } from "./data";
type Road = [number, string, number[], number?];
export type Street = { name: string; id: number; line: L.LatLng[] };
export const center = { lat: 42.6967, lng: 23.3241 };
export function setup(
  change: (p: Point) => void,
  pick: (p: Point, street?: Street) => void,
) {
  const map = L.map("map", {
    zoomControl: false,
    minZoom: 12,
    maxZoom: 19,
    attributionControl: false,
  }).setView(center, 16);
  L.control
    .attribution({ prefix: false })
    .addTo(map)
    .addAttribution(
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · BBBike',
    );
  const tile = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
  });
  const canvas = L.DomUtil.create(
    "canvas",
    "base leaflet-zoom-hide",
    map.getPane("tilePane"),
  );
  let roads: Road[] = [];
  function draw() {
    let z = map.getZoom(),
      scale = (256 * 2 ** z) / 360 / 1e5,
      origin = map.latLngToContainerPoint([42.7, 23.3]),
      w = map.getSize().x,
      h = map.getSize().y;
    L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]));
    canvas.width = w * 2;
    canvas.height = h * 2;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    let c = canvas.getContext("2d")!;
    c.scale(2, 2);
    c.lineJoin = c.lineCap = "round";
    c.fillStyle = "#edece7";
    c.fillRect(0, 0, w, h);
    let labels: [string, number, number, number, number][] = [];
    let visible = roads
      .filter(([k]) => k >= Math.min(3, 16 - z) || z >= 15)
      .filter(([, , p]) => {
        let x = origin.x + p[1] * scale,
          y = origin.y - p[0] * scale;
        return (
          (x > -800 && x < w + 800 && y > -800 && y < h + 800) || p.length > 40
        );
      });
    for (let k of [4, 5, 1, 2, 3]) {
      c.beginPath();
      for (let [v, name, p] of visible) {
        if (v !== k) continue;
        let longest = 0,
          l: [string, number, number, number, number] | undefined,
          x0 = 0,
          y0 = 0;
        for (let i = 0; i < p.length; i += 2) {
          let x = origin.x + p[i + 1] * scale,
            y = origin.y - p[i] * scale;
          if (!i) c.moveTo(x, y);
          else {
            c.lineTo(x, y);
            let len = Math.hypot(x - x0, y - y0);
            if (name && len > longest && x > 0 && x < w && y > 0 && y < h) {
              longest = len;
              l = [
                name,
                (x + x0) / 2,
                (y + y0) / 2,
                Math.atan((y - y0) / (x - x0)),
                k,
              ];
            }
          }
          x0 = x;
          y0 = y;
        }
        if (l && longest > 45) labels.push(l);
      }
      if (k === 4) {
        c.fillStyle = "#c4e5bf";
        c.fill();
        continue;
      }
      let width =
        [0, 2, 8, 14, 0, 5][k] * Math.max(0.45, 2 ** ((z - 16) * 0.6));
      if (k === 2 || k === 3) {
        c.lineWidth = width + 2;
        c.strokeStyle = k === 3 ? "#e5d4ae" : "#e3e1da";
        c.stroke();
      }
      c.lineWidth = width;
      c.strokeStyle = k === 5 ? "#a3d4ed" : k === 3 ? "#ffedbf" : "#fff";
      c.stroke();
    }
    let used: typeof labels = [];
    for (let l of labels.reverse()) {
      let [name, x, y, a, k] = l;
      if (
        used.some(
          ([n, i, j]) => Math.hypot(x - i, y - j) < (n === name ? 340 : 96),
        )
      )
        continue;
      used.push(l);
      c.save();
      c.translate(x, y);
      c.rotate(k === 4 ? 0 : a);
      c.font = k === 4 ? "bold 13px Arial" : "12px Arial";
      c.textAlign = "center";
      c.strokeStyle = "#ffffffdd";
      c.lineWidth = 3;
      c.strokeText(name, 0, 4);
      c.fillStyle = k === 4 ? "#428158" : "#666c78";
      c.fillText(name, 0, 4);
      c.restore();
    }
  }
  fetch("roads.json")
    .then((r) => r.json())
    .then((r) => {
      roads = r;
      const base = L.CRS.EPSG3857.latLngToPoint(L.latLng(42.7, 23.3), 0).y;
      for (const [, , p] of roads)
        for (let i = 0; i < p.length; i += 2) {
          let lat = ((42.7 + p[i] / 1e5) * Math.PI) / 180;
          p[i] =
            (base / 256 - 0.5 + Math.asinh(Math.tan(lat)) / (2 * Math.PI)) *
            36e6;
        }
      draw();
    })
    .catch(() => tile.addTo(map));
  const selection = L.layerGroup().addTo(map);
  // Match the touch to the nearest segment in the same projected units as the canvas.
  function streetAt(point: L.Point): Street | undefined {
    const zoom = map.getZoom();
    if (zoom < 16) return;
    const origin = map.latLngToContainerPoint([42.7, 23.3]);
    const scale = (256 * 2 ** zoom) / 36e6;
    let best = 22,
      match: Road | undefined;
    for (const road of roads) {
      const [, , p, id] = road;
      if (!id) continue;
      let x = origin.x + p[1] * scale,
        y = origin.y - p[0] * scale;
      for (let i = 2; i < p.length; i += 2) {
        const u = origin.x + p[i + 1] * scale,
          v = origin.y - p[i] * scale;
        if (
          point.x >= Math.min(x, u) - best &&
          point.x <= Math.max(x, u) + best &&
          point.y >= Math.min(y, v) - best &&
          point.y <= Math.max(y, v) + best
        ) {
          const d = L.LineUtil.pointToSegmentDistance(
            point,
            L.point(x, y),
            L.point(u, v),
          );
          if (d < best) {
            best = d;
            match = road;
          }
        }
        x = u;
        y = v;
      }
    }
    if (!match) return;
    const [, name, p, id] = match,
      line: L.LatLng[] = [];
    for (let i = 0; i < p.length; i += 2)
      line.push(
        map.containerPointToLatLng([
          origin.x + p[i + 1] * scale,
          origin.y - p[i] * scale,
        ]),
      );
    return { id: id!, name, line };
  }
  map
    .on("moveend resize", () => {
      draw();
      change(map.getCenter());
    })
    .on("click", (e) => pick(e.latlng, streetAt(e.containerPoint)));
  let group = L.markerClusterGroup({
    maxClusterRadius: 48,
    animate: false,
    iconCreateFunction: (g) =>
      L.divIcon({
        className: "cluster",
        iconSize: [38, 38],
        html: String(g.getChildCount()),
      }),
  }).addTo(map);
  const overlay = L.layerGroup().addTo(map);
  return {
    map,
    tile,
    overlay,
    selection,
    show(spots: Spot[], select: (s: Spot) => void) {
      group.clearLayers();
      const bounds = map.getBounds().pad(0.18);
      group.addLayers(
        spots
          .filter((s) => bounds.contains(s))
          .map((s) =>
            L.marker(s, {
              title: s.tags.name || "P",
              icon: L.divIcon({
                className: "pin",
                iconAnchor: [17, 38],
                iconSize: [34, 38],
                html:
                  '<b style="background:' +
                  colors[kind(s)] +
                  '"><span>' +
                  (kind(s) === 5 ? "×" : "P") +
                  "</span></b>",
              }),
            }).on("click", () => select(s)),
          ),
      );
    },
  };
}
