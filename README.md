# Mapa Viajes — v0.1

App de viajes con "fog of war": el mapa empieza oscuro y vas **desbloqueando zonas** por
las que pasas. Cada ciudad tiene su porcentaje de exploración y hay un porcentaje global del
mundo.

Esta primera versión está pensada para **probarla hoy en tu móvil con Expo Go**, sin Xcode
ni Android Studio.

## Qué incluye

- Mapa real (MapLibre GL JS dentro de un WebView).
- Fog of war real: niebla oscura con "agujeros" donde has estado.
- Indexado del mundo en celdas hexagonales **H3** (lo que usan apps tipo "Fog of World").
- 6 ciudades: Barcelona, Madrid, Lisboa, París, Roma y Tokio, cada una con su %.
- GPS real (`expo-location`) para desbloquear caminando.
- Botón **"Simular paseo"** para probar sin moverte.
- Persistencia local en **SQLite** (`expo-sqlite`): se guarda entre sesiones.

## Requisitos

- Node.js LTS (18 o 20).
- La app **Expo Go** instalada en tu móvil (App Store / Google Play).
- Móvil y ordenador en la **misma red WiFi**.

## Cómo arrancar

```bash
# 1. Instala dependencias
npm install

# 2. Alinea las librerías nativas con tu versión de Expo (importante)
npx expo install react-native-webview expo-location expo-sqlite expo-status-bar

# 3. Arranca
npx expo start
```

Se abrirá un QR en la terminal/navegador. Ábrelo con **Expo Go** (Android) o con la
**cámara** (iOS) y la app se carga en tu móvil.

> Si `npm install` se queja por versiones, ejecuta `npx expo install --fix` y vuelve a `npx expo start`.

## Cómo probarlo

1. Pulsa **"Simular paseo"** varias veces: verás cómo se abren zonas en el mapa y sube el % de la ciudad.
2. Cambia de ciudad con los chips de arriba (cada uno guarda su propio %).
3. Pulsa **"Usar mi ubicación"** para desbloquear de verdad por donde estés (en exterior con GPS).
4. **"Reiniciar"** borra lo explorado de la ciudad actual.

## Estructura

```
App.tsx                punto de entrada
src/
  config.ts            tiles, resolución H3, colores  ← toca aquí para ajustar
  cities.ts            las 6 ciudades (centro + bbox)
  types.ts             tipos
  h3utils.ts           celdas H3, % por ciudad, GeoJSON de la niebla
  db.ts                SQLite (guardar/cargar/borrar)
  mapHtml.ts           el HTML de MapLibre que va dentro del WebView
  MapView.tsx          componente WebView con API imperativa
  HomeScreen.tsx       pantalla principal (mapa + stats + botones)
```

## Notas / siguientes pasos

- **Tiles**: por defecto usa CARTO Voyager (sin API key) para que arranque ya. Para publicar,
  cambia `TILE_URLS` en `src/config.ts` por un proveedor con plan propio (MapTiler tiene plan
  gratis generoso). CARTO/OSM no permiten tráfico alto en una app publicada.
- **GPS en segundo plano**: esta versión solo rastrea con la app abierta. El seguimiento en
  background (desbloquear mientras viajas con el móvil en el bolsillo) requiere migrar a un
  *development build* y `expo-location` con tareas en background o
  `react-native-background-geolocation`. Lo haremos más adelante.
- **Mapa nativo**: cuando queramos máximo rendimiento migramos el WebView a
  `@maplibre/maplibre-react-native`. El resto del código (H3, DB, lógica) no cambia.
