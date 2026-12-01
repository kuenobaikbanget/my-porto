import cachyosDesktop from '../assets/images/cachyos-desktop.webp';
import portal65Detail from '../assets/images/portal65-detail.webp';
import portal65Weight from '../assets/images/portal65-weight.webp';
import portal65Mp3 from '../assets/sounds/portal65-soundtest.mp3';
import portal65Ogg from '../assets/sounds/portal65-soundtest.ogg';

export interface HobbySoundTest {
  board: string;
  label: string;
  durationSec: number;
  waveform: readonly number[];
  sources: {
    ogg: string;
    mp3: string;
  };
}

export interface HobbyImageSlide {
  src: string;
  alt: string;
}

export interface HobbySpecItem {
  label: string;
  value: string;
  accent?: 'mint' | 'butter' | 'pink' | 'sky';
}

export interface HobbyLinkItem {
  label: string;
  href: string;
}

export interface HobbyImage {
  src: string;
  alt: string;
  title?: string;
  caption?: string;
  specs?: readonly HobbySpecItem[];
  links?: readonly HobbyLinkItem[];
  slides?: HobbyImageSlide[];
  soundTest?: HobbySoundTest;
}

export interface HobbyCategory {
  key: 'keyboards' | 'mice' | 'desktop' | 'coffee' | 'cassettes';
  label: string;
  note: string;
  images: HobbyImage[];
}

const PORTAL65_SPECS: readonly HobbySpecItem[] = [
  { label: 'Kit', value: 'Portal65', accent: 'mint' },
  { label: 'Layout', value: '65%' },
  { label: 'Switches', value: 'Gateron Yellow KS-3X47', accent: 'butter' },
  { label: 'Keycaps', value: 'GMK Yuri 2', accent: 'pink' },
  { label: 'Plate', value: 'Carbon Fiber' },
  { label: 'Stabilizers', value: 'TX Clip-in' },
];

const FAKEKL_SPECS: readonly HobbySpecItem[] = [
  { label: 'Kit', value: 'FakeKL', accent: 'mint' },
  { label: 'Switches', value: 'Gateron KS3 Black', accent: 'butter' },
  { label: 'Keycaps', value: 'NovelKeys Cherry Taro', accent: 'pink' },
];

const CACHYOS_DESKTOP_SPECS: readonly HobbySpecItem[] = [
  { label: 'OS', value: 'CachyOS x86_64', accent: 'mint' },
  { label: 'Machine', value: 'Legion Slim 5 16APH8' },
  { label: 'CPU / GPU', value: 'Ryzen 7 7840HS · RTX 4050' },
  { label: 'DE / WM', value: 'KDE Plasma 6 · KWin Wayland', accent: 'sky' },
  { label: 'Tiling', value: 'Krohnkite (8px gaps)', accent: 'butter' },
  { label: 'Theme', value: 'Layan · Better Blur DX', accent: 'pink' },
  { label: 'Terminal', value: 'Konsole · Catppuccin Mocha' },
  { label: 'Shell', value: 'Fish 4.9 · cachyos-fish' },
  { label: 'Music TUI', value: 'rmpc · mpd · cava' },
];

const PORTAL65_SOUND_TEST: HobbySoundTest = {
  board: 'Portal65',
  label: 'Typing sound test',
  durationSec: 22,
  waveform: [
    0.27, 0.42, 0.77, 0.95, 0.75, 0.89, 0.8, 0.82, 0.87, 0.78, 0.78, 0.87,
    1.0, 1.0, 0.72, 0.99, 0.77, 0.74, 0.84, 0.95, 0.85, 0.68, 0.96, 0.83,
    0.79, 0.86, 0.89, 0.82, 0.84, 0.91, 0.89, 0.75, 0.94, 0.75, 0.8, 0.86,
    0.92, 0.78, 0.44, 0.75, 0.74, 0.66, 0.79, 0.75, 0.81, 0.86, 0.87, 0.89,
  ],
  sources: {
    ogg: portal65Ogg,
    mp3: portal65Mp3,
  },
};

const imageModules = import.meta.glob('../assets/images/hobi*.webp', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

function collectImages(prefix: string, label: string): HobbyImage[] {
  return Object.entries(imageModules)
    .filter(([path]) => path.includes(`/${prefix}`))
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, src], idx) => ({
      src,
      alt: `${label} setup photo ${idx + 1}`,
    }));
}

function buildKeyboardImages(): HobbyImage[] {
  const images = collectImages('hobikeyboard', 'Mechanical keyboard');
  if (images.length === 0) return images;

  const [cover, second, ...rest] = images;
  const portalPost: HobbyImage = {
    src: cover.src,
    alt: 'Portal65 custom mechanical keyboard — top view',
    title: 'Portal65 · Custom 65%',
    specs: PORTAL65_SPECS,
    soundTest: PORTAL65_SOUND_TEST,
    slides: [
      {
        src: cover.src,
        alt: 'Portal65 custom mechanical keyboard — top view on deskmat',
      },
      {
        src: portal65Detail,
        alt: 'Portal65 close-up — Esc, Tab, and keycap legends',
      },
      {
        src: portal65Weight,
        alt: 'Portal65 underside weight & deskmat angle',
      },
    ],
  };

  if (!second) return [portalPost];

  const fakeKlPost: HobbyImage = {
    src: second.src,
    alt: 'FakeKL custom mechanical keyboard with NovelKeys Cherry Taro keycaps',
    title: 'FakeKL',
    specs: FAKEKL_SPECS,
  };

  return [portalPost, fakeKlPost, ...rest];
}

export const hobbiesData: HobbyCategory[] = [
  {
    key: 'keyboards',
    label: 'Keyboards',
    note: 'Custom mechanical boards, tactile switches, and custom keycap colorway setups.',
    images: buildKeyboardImages(),
  },
  {
    key: 'mice',
    label: 'Mice',
    note: 'Lightweight gaming mice, skates, and grip experimentation.',
    images: collectImages('hobimouse', 'Gaming mouse'),
  },
  {
    key: 'desktop',
    label: 'Desktop',
    note: 'Daily CachyOS + KDE Plasma 6 Wayland rice with Krohnkite tiling and terminal music stack.',
    images: [
      {
        src: cachyosDesktop,
        alt: 'CachyOS KDE Plasma 6 desktop running rmpc with cava visualizer and fastfetch in Konsole',
        title: 'CachyOS · Plasma 6 Rice',
        specs: CACHYOS_DESKTOP_SPECS,
        caption:
          'Daily driver on a Legion Slim 5 running CachyOS with KWin Wayland, Krohnkite auto-tiling, Layan + Better Blur DX, and an rmpc + mpd + cava terminal audio stack.',
        links: [
          {
            label: 'cachyos-dotfiles',
            href: 'https://github.com/kuenobaikbanget/cachyos-dotfiles',
          },
          {
            label: 'my-rmpc',
            href: 'https://github.com/kuenobaikbanget/my-rmpc',
          },
        ],
      },
    ],
  },
  {
    key: 'coffee',
    label: 'Coffee',
    note: 'Daily immersion-percolation pour-over brews on a Hario Switch.',
    images: collectImages('hobikopi', 'Hario Switch coffee'),
  },
  {
    key: 'cassettes',
    label: 'Cassettes',
    note: 'Physical analog tape collecting for off-screen listening.',
    images: collectImages('hobipita', 'Cassette tape collection'),
  },
];
