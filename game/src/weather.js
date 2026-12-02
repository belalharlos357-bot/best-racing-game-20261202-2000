// Six weather conditions. Weather is a handling model, not a tint:
// grip scales steering authority and the corner speed limit, drawSegments
// caps how far the road renders, and each condition dresses the sky,
// the road spray and the light differently.

export const WEATHERS = [
  {
    id: "day", name: "Clear Day", grip: 1.0, drawSegments: 150,
    skyTop: "#3d7bd6", skyMid: "#7db3ec", skyLow: "#cfe7ff",
    fog: "rgba(207,231,255,0)", sun: "#fff3b0", light: 1.0,
    blurb: "Full grip, full view. The reference condition.",
  },
  {
    id: "dusk", name: "Ember Dusk", grip: 0.98, drawSegments: 140,
    skyTop: "#3a2a63", skyMid: "#b04a6e", skyLow: "#ffb36b",
    fog: "rgba(255,160,90,0.10)", sun: "#ffd9a0", light: 0.92,
    blurb: "Long shadows, near-full grip, glare on the straights.",
  },
  {
    id: "night", name: "Neon Night", grip: 0.97, drawSegments: 110,
    skyTop: "#050914", skyMid: "#0d1b3d", skyLow: "#1d3468",
    fog: "rgba(10,18,44,0.16)", sun: "#dfe9ff", light: 0.72,
    blurb: "Headlights carve the road out of the dark.",
  },
  {
    id: "rain", name: "Monsoon Rain", grip: 0.82, drawSegments: 105,
    skyTop: "#2c3e55", skyMid: "#4d6580", skyLow: "#8fa9bd",
    fog: "rgba(140,165,185,0.20)", sun: "#cfe0ee", light: 0.82,
    blurb: "Standing water steals a fifth of your grip.",
  },
  {
    id: "fog", name: "Harbor Fog", grip: 0.95, drawSegments: 62,
    skyTop: "#5d6b73", skyMid: "#93a3a8", skyLow: "#c9d4d2",
    fog: "rgba(201,212,210,0.55)", sun: "#eef4f2", light: 0.85,
    blurb: "Corners arrive late. Brake on memory, not sight.",
  },
  {
    id: "snow", name: "Alpine Snow", grip: 0.72, drawSegments: 95,
    skyTop: "#7d94b8", skyMid: "#b9cbe4", skyLow: "#eef4fb",
    fog: "rgba(238,244,251,0.28)", sun: "#ffffff", light: 0.95,
    blurb: "Ice under powder: the slowest, slickest racing.",
  },
];

export function weatherById(id) {
  for (const weather of WEATHERS) {
    if (weather.id === id) return weather;
  }
  return WEATHERS[0];
}

// The corner speed limit shrinks with grip: snow corners are taken at
// roughly four fifths of the dry speed, rain at seven eighths.
export function gripCornerFactor(grip) {
  return Math.pow(grip, 0.7);
}
