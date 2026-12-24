# Merging into Road Sign Factory (`G1213123/TrafficSign`)

Both `hyd-street-furniture` and `roadsignfactory.hk` use **Next.js App Router + React**, so you can merge the street furniture index directly as a route or embed it inside `/sign-index`.

## 1. Install Dependency in `TrafficSign`

```bash
npm install three
```

## 2. Copy Files

Copy these directories/files into your `TrafficSign` repo (e.g., under `src/`):

- `src/models/` → `src/models/` (all 76 parametric Three.js models + materials)
- `src/data/section1Catalog.json` & `src/data/section2Catalog.json` → `src/data/` (207 official HyD drawing records)
- `src/viewer/sceneManager.js` → `src/viewer/sceneManager.js`
- `src/components/HyDStudio.jsx` → `src/components/HyDStudio.jsx`
- `src/components/ModelThumbnail.jsx` → `src/components/ModelThumbnail.jsx`
- Viewer & gallery styles from `src/app/globals.css` → `src/app/street-furniture/street-furniture.css` (skip the `.navbar` / `.footer` sections when using your existing site chrome)

## 3. Add a Route (`src/app/street-furniture/page.jsx`)

```jsx
import HyDStudio from '@/components/HyDStudio';
import './street-furniture.css';

export const metadata = {
  title: 'Street Furniture 3D Index - Road Sign Factory',
};

export default function StreetFurniturePage() {
  return (
    <HyDStudio
      embedded={true}
      defaultView="index"
      signIndexHref="/sign-index"
    />
  );
}
```

## 4. Link from `/sign-index`

Add a `.view-tab` link inside the existing `.view-tabs` bar on `/sign-index`:

```jsx
<Link href="/street-furniture" className="view-tab">
  Street Furniture <span className="tab-count">76</span>
</Link>
```

Or pass `<HyDStudio embedded defaultView="index" />` directly when a user selects a **Street Furniture** tab inside `/sign-index`.

## Notes

- **Build Mode**: `next.config.mjs` supports `NEXT_PUBLIC_BASE_PATH=""` when deploying without a subpath prefix (Firebase App Hosting / Vercel).
- **Theme Tokens**: Uses `roadsignfactory.hk`'s exact `:root` light tokens (`#f0f2f5`, `#f7faff`, `#dfe3e8`, `#0178f7`) and `@media (prefers-color-scheme: dark)` overrides (`#131d2e`, `#242526`, `#525457`, `#e4e6eb`).
- **WebGL Safety**: Only **one** WebGL context is active at a time (`ModelThumbnail` shares a single offscreen renderer lazily on the Browse Index tab and unmounts cleanly when entering `3D Studio`).
- **Props**:
  - `embedded` (`boolean`, default `false`): hides standalone navbar/footer when rendered inside Road Sign Factory.
  - `defaultView` (`'index' | 'viewer' | 'stocktake'`, default `'index'`): initial tab.
  - `initialLang` (`'en' | 'zh'`, default `'en'`): initial language.
  - `signIndexHref` (`string`): link target for returning to `/sign-index`.
