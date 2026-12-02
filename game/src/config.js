// Every tuning number, crop, colour and label in one place. The garden is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A year is 20 days: five days in each of the four seasons. */
export const DAYS_PER_SEASON = 5;
export const DAYS_PER_YEAR = 20;

export const SEASONS = [
  { id: 'spring', name: 'Spring', color: '#7ec850', deep: '#4d8f2f', sky: '#bfe8a8', soil: '#6b4a2f' },
  { id: 'summer', name: 'Summer', color: '#f2c94c', deep: '#c78f1b', sky: '#ffe9a8', soil: '#7a5230' },
  { id: 'autumn', name: 'Autumn', color: '#e07840', deep: '#a34d1d', sky: '#f6c89a', soil: '#6e4526' },
  { id: 'winter', name: 'Winter', color: '#9fc4e8', deep: '#5b84ad', sky: '#d7e6f2', soil: '#5d4a38' },
];

/** The four crops. days: watered days to mature. price: what one sells for. */
export const CROPS = [
  { id: 'sunpetal', name: 'Sunpetal', season: 'spring', days: 2, seedCost: 2, sell: 6, color: '#f2c94c', leaf: '#3f9e4d', blurb: 'Quick spring bloom' },
  { id: 'moonmelon', name: 'Moonmelon', season: 'summer', days: 3, seedCost: 4, sell: 12, color: '#7ed491', leaf: '#2f8f4e', blurb: 'Sweet summer fruit' },
  { id: 'emberpepper', name: 'Ember Pepper', season: 'autumn', days: 3, seedCost: 5, sell: 14, color: '#e5534b', leaf: '#4d8f2f', blurb: 'Hot autumn harvest' },
  { id: 'frostberry', name: 'Frostberry', season: 'winter', days: 4, seedCost: 7, sell: 20, color: '#8fb8e8', leaf: '#5b84ad', blurb: 'Only winter crop' },
];

export const BEDS = 4;
export const PLOTS_PER_BED = 3;
export const PLOT_COUNT = BEDS * PLOTS_PER_BED;

export const CAN_CAPACITY = 8;
export const START_COINS = 20;
export const START_SEEDS = { sunpetal: 3, moonmelon: 1, emberpepper: 0, frostberry: 0 };

/** In its favourite season a harvest yields one extra crop. */
export const SEASON_BONUS_YIELD = 1;
/** In winter every crop but Frostberry is frozen and does not grow. */
export const WINTER_GROW_CROP = 'frostberry';

/** Weather odds per season, as weights over [sunny, cloudy, rain, snow]. */
export const WEATHER_ODDS = {
  spring: [0.3, 0.3, 0.4, 0],
  summer: [0.6, 0.25, 0.15, 0],
  autumn: [0.3, 0.4, 0.3, 0],
  winter: [0.2, 0.3, 0, 0.5],
};
export const WEATHER = ['sunny', 'cloudy', 'rain', 'snow'];

export const PALETTE = {
  panel: '#fff8e7',
  panelEdge: '#d8c49a',
  ink: '#3a2c1a',
  muted: '#8a7a5f',
  soil: '#6b4a2f',
  soilWet: '#4e3421',
  bedWood: '#8a5a33',
  bedWoodEdge: '#6e4526',
  grass: '#69b455',
  coin: '#f2c94c',
  button: '#4d8f2f',
  buttonEdge: '#356b1e',
  buttonText: '#ffffff',
  danger: '#c0392b',
  highlight: '#ffd94d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sprout-seasons.best';
